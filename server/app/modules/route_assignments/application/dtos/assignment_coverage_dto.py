from dataclasses import dataclass
from datetime import date, datetime
from uuid import UUID


@dataclass(frozen=True, slots=True)
class AssignmentCoverageStopDTO:
    """Información liviana de una parada dentro de una asignación con cobertura."""

    id: UUID
    codigo_fijo_id: UUID
    fixed_code: int | None
    name: str | None
    latitude: float
    longitude: float
    order_index: int
    status: str
    in_transit_at: datetime | None
    arrived_at: datetime | None
    completed_at: datetime | None


@dataclass(frozen=True, slots=True)
class AssignmentCoverageItemDTO:
    """Asignación semanal con área de cobertura persistida y paradas ordenadas."""

    id: UUID
    technician_id: str
    technician_name: str | None
    technician_image: str | None
    scheduled_date: date
    started_at: datetime | None
    completed_at: datetime | None
    status: str
    assignment_type: str
    total_stops: int
    completed_stops: int
    total_distance_km: float
    start_latitude: float
    start_longitude: float
    coverage_center_lat: float
    coverage_center_lng: float
    coverage_radius_meters: float
    stops: tuple[AssignmentCoverageStopDTO, ...]


@dataclass(frozen=True, slots=True)
class AssignmentCoverageListDTO:
    """Resultado de cobertura semanal de asignaciones."""

    week_start: date
    week_end: date
    items: tuple[AssignmentCoverageItemDTO, ...]
