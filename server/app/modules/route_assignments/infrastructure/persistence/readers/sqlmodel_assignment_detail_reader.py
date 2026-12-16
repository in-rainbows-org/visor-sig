import logging
from uuid import UUID

from sqlmodel import Session, select

from app.core.config import settings
from app.modules.layers.infrastructure.persistence.models.codigo_fijo_model import CodigoFijoModel
from app.modules.route_assignments.application.dtos.assignment_detail_dto import (
    AssignmentDetailDTO,
    AssignmentStopDetailItemDTO,
)
from app.modules.route_assignments.application.dtos.route_dtos import (
    RouteCalculationRequestDTO,
    WaypointInputDTO,
)
from app.modules.route_assignments.application.ports.readers.assignment_detail_reader import (
    AssignmentDetailReader,
)
from app.modules.route_assignments.domain.value_objects.stop_status import StopStatus
from app.modules.route_assignments.infrastructure.external.stadia_valhalla_route_provider import (
    StadiaValhallaRouteProvider,
)
from app.modules.route_assignments.infrastructure.persistence.models.assignment_model import (
    AssignmentModel,
)
from app.modules.route_assignments.infrastructure.persistence.models.assignment_stop_model import (
    AssignmentStopModel,
)
from app.shared.infrastructure.db.better_auth import BetterAuthUser

logger = logging.getLogger(__name__)


class SqlModelAssignmentDetailReader(AssignmentDetailReader):
    """Implementación SQLModel del lector de detalle de asignaciones con outer joins eficientes."""

    def __init__(self, session: Session) -> None:
        self.session = session

    def get_by_id(self, assignment_id: UUID) -> AssignmentDetailDTO | None:
        # 1. Consultar la cabecera con el perfil del técnico
        assignment_stmt = (
            select(
                AssignmentModel,
                BetterAuthUser.name,
                BetterAuthUser.image,
            )
            .outerjoin(BetterAuthUser, AssignmentModel.technician_id == BetterAuthUser.id)
            .where(
                AssignmentModel.id == assignment_id,
                AssignmentModel.deleted_date.is_(None),
            )
        )
        assignment_row = self.session.exec(assignment_stmt).first()
        if not assignment_row:
            return None

        assignment, tech_name, tech_image = assignment_row

        # 2. Consultar paradas ordenadas correlativamente con outer join a codigos_fijos
        stops_stmt = (
            select(
                AssignmentStopModel,
                CodigoFijoModel.fixed_code,
                CodigoFijoModel.name,
                CodigoFijoModel.latitude,
                CodigoFijoModel.longitude,
            )
            .outerjoin(CodigoFijoModel, AssignmentStopModel.codigo_fijo_id == CodigoFijoModel.id)
            .where(
                AssignmentStopModel.assignment_id == assignment_id,
                AssignmentStopModel.deleted_date.is_(None),
            )
            .order_by(AssignmentStopModel.order_index.asc())
        )
        stop_rows = self.session.exec(stops_stmt).all()

        # Si alguna parada carece de route_geometry con coordenadas viales, autocalcular con Stadia Maps / Valhalla
        missing_geom = any(
            not stop.route_geometry or not stop.route_geometry.get("coordinates")
            for stop, *_ in stop_rows
        )
        if missing_geom and stop_rows and assignment.start_latitude and assignment.start_longitude:
            self._backfill_missing_geometries(assignment, stop_rows)

        stops: list[AssignmentStopDetailItemDTO] = []
        completed_stops = 0

        for stop, cf_fixed_code, cf_name, cf_lat, cf_lon in stop_rows:
            if stop.status in (StopStatus.COMPLETED.value, StopStatus.FAILED.value):
                completed_stops += 1

            stops.append(
                AssignmentStopDetailItemDTO(
                    id=stop.id,
                    codigo_fijo_id=stop.codigo_fijo_id,
                    fixed_code=cf_fixed_code,
                    name=cf_name,
                    latitude=cf_lat if cf_lat is not None else 0.0,
                    longitude=cf_lon if cf_lon is not None else 0.0,
                    order_index=stop.order_index,
                    status=stop.status,
                    in_transit_at=stop.in_transit_at,
                    arrived_at=stop.arrived_at,
                    completed_at=stop.completed_at,
                    route_geometry=stop.route_geometry or {},
                    meter_reading=stop.meter_reading,
                    evidence_photo_url=stop.evidence_photo_url,
                    observation=stop.observation,
                )
            )

        return AssignmentDetailDTO(
            id=assignment.id,
            technician_name=tech_name,
            technician_image=tech_image,
            scheduled_date=assignment.scheduled_date,
            started_at=assignment.started_at,
            completed_at=assignment.completed_at,
            status=assignment.status,
            assignment_type=assignment.assignment_type,
            total_stops=assignment.total_stops,
            total_distance_km=assignment.total_distance_km,
            start_latitude=assignment.start_latitude,
            start_longitude=assignment.start_longitude,
            completed_stops=completed_stops,
            stops=tuple(stops),
            technician_id=str(assignment.technician_id),
            coverage_center_lat=assignment.coverage_center_lat,
            coverage_center_lng=assignment.coverage_center_lng,
            coverage_radius_meters=assignment.coverage_radius_meters,
        )

    def _backfill_missing_geometries(
        self,
        assignment: AssignmentModel,
        stop_rows: list[tuple[AssignmentStopModel, int | None, str | None, float | None, float | None]],
    ) -> None:
        if not settings.STADIA_MAPS_API_KEY:
            return

        try:
            waypoints: list[WaypointInputDTO] = []
            for stop, _, _, lat, lon in stop_rows:
                if lat is not None and lon is not None:
                    waypoints.append(
                        WaypointInputDTO(
                            codigo_fijo_id=stop.codigo_fijo_id,
                            latitude=lat,
                            longitude=lon,
                        )
                    )
                else:
                    return

            provider = StadiaValhallaRouteProvider(
                api_key=settings.STADIA_MAPS_API_KEY,
                base_url=settings.STADIA_MAPS_BASE_URL,
                costing=settings.STADIA_MAPS_COSTING,
                timeout_seconds=min(settings.STADIA_MAPS_TIMEOUT_SECONDS, 8.0),
            )
            result = provider.calculate_route(
                RouteCalculationRequestDTO(
                    start_latitude=assignment.start_latitude,
                    start_longitude=assignment.start_longitude,
                    waypoints=tuple(waypoints),
                    optimize_waypoint_order=False,
                )
            )

            for idx, (stop, _, _, _, _) in enumerate(stop_rows):
                if idx < len(result.ordered_stops):
                    leg_geometry = result.ordered_stops[idx].leg_geometry
                    coords = leg_geometry.get("coordinates", []) if isinstance(leg_geometry, dict) else []
                    if len(coords) >= 2:
                        stop.route_geometry = leg_geometry
                        self.session.add(stop)
            self.session.commit()
        except Exception as exc:
            logger.warning("No fue posible autocalcular las geometrías viales faltantes: %s", exc)

