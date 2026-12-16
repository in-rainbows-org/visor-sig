from collections import defaultdict
from datetime import date
from uuid import UUID

from sqlmodel import Session, select

from app.modules.layers.infrastructure.persistence.models.codigo_fijo_model import CodigoFijoModel
from app.modules.route_assignments.application.dtos.assignment_coverage_dto import (
    AssignmentCoverageItemDTO,
    AssignmentCoverageStopDTO,
)
from app.modules.route_assignments.application.ports.readers.assignment_coverage_reader import (
    AssignmentCoverageReader,
)
from app.modules.route_assignments.domain.value_objects.stop_status import StopStatus
from app.modules.route_assignments.infrastructure.persistence.models.assignment_model import (
    AssignmentModel,
)
from app.modules.route_assignments.infrastructure.persistence.models.assignment_stop_model import (
    AssignmentStopModel,
)
from app.shared.infrastructure.db.better_auth import BetterAuthUser


class SqlModelAssignmentCoverageReader(AssignmentCoverageReader):
    """Lector SQLModel optimizado (máximo 2 consultas SQL) para cobertura semanal de asignaciones."""

    def __init__(self, session: Session) -> None:
        self.session = session

    def list_by_date_range(
        self,
        week_start: date,
        week_end: date,
    ) -> list[AssignmentCoverageItemDTO]:
        # 1. Consulta de asignaciones con cobertura persistida + perfil del técnico
        assignments_stmt = (
            select(
                AssignmentModel,
                BetterAuthUser.name,
                BetterAuthUser.image,
            )
            .outerjoin(BetterAuthUser, AssignmentModel.technician_id == BetterAuthUser.id)
            .where(
                AssignmentModel.deleted_date.is_(None),
                AssignmentModel.status != "CANCELLED",
                AssignmentModel.scheduled_date >= week_start,
                AssignmentModel.scheduled_date <= week_end,
                AssignmentModel.coverage_center_lat.is_not(None),
                AssignmentModel.coverage_center_lng.is_not(None),
                AssignmentModel.coverage_radius_meters.is_not(None),
                AssignmentModel.coverage_radius_meters > 0,
            )
            .order_by(
                AssignmentModel.scheduled_date.desc(),
                AssignmentModel.created_date.desc(),
            )
        )
        assignment_rows = self.session.exec(assignments_stmt).all()
        if not assignment_rows:
            return []

        assignment_ids = [assignment.id for assignment, _, _ in assignment_rows]

        # 2. Consulta batch única de paradas ordenadas por order_index ASC + datos del código fijo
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
                AssignmentStopModel.assignment_id.in_(assignment_ids),
                AssignmentStopModel.deleted_date.is_(None),
            )
            .order_by(AssignmentStopModel.order_index.asc())
        )
        stop_rows = self.session.exec(stops_stmt).all()

        stops_by_assignment: dict[UUID, list[AssignmentCoverageStopDTO]] = defaultdict(list)
        completed_counts: dict[UUID, int] = defaultdict(int)
        terminal_statuses = (StopStatus.COMPLETED.value, StopStatus.FAILED.value)

        for stop, cf_fixed_code, cf_name, cf_lat, cf_lon in stop_rows:
            if stop.status in terminal_statuses:
                completed_counts[stop.assignment_id] += 1

            stops_by_assignment[stop.assignment_id].append(
                AssignmentCoverageStopDTO(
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
                )
            )

        items: list[AssignmentCoverageItemDTO] = []
        for assignment, tech_name, tech_image in assignment_rows:
            assert assignment.coverage_center_lat is not None
            assert assignment.coverage_center_lng is not None
            assert assignment.coverage_radius_meters is not None

            items.append(
                AssignmentCoverageItemDTO(
                    id=assignment.id,
                    technician_id=str(assignment.technician_id),
                    technician_name=tech_name,
                    technician_image=tech_image,
                    scheduled_date=assignment.scheduled_date,
                    started_at=assignment.started_at,
                    completed_at=assignment.completed_at,
                    status=assignment.status,
                    assignment_type=assignment.assignment_type,
                    total_stops=assignment.total_stops,
                    completed_stops=completed_counts.get(assignment.id, 0),
                    total_distance_km=assignment.total_distance_km,
                    start_latitude=assignment.start_latitude,
                    start_longitude=assignment.start_longitude,
                    coverage_center_lat=assignment.coverage_center_lat,
                    coverage_center_lng=assignment.coverage_center_lng,
                    coverage_radius_meters=assignment.coverage_radius_meters,
                    stops=tuple(stops_by_assignment.get(assignment.id, [])),
                )
            )

        return items
