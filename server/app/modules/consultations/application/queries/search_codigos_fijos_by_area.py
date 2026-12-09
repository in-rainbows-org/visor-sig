from __future__ import annotations

from dataclasses import dataclass
from typing import TYPE_CHECKING

from app.modules.consultations.application.queries.search_codigos_fijos_for_assignment import (
    CodigoFijoAssignmentCandidateDTO,
)

if TYPE_CHECKING:
    from app.modules.consultations.application.ports.readers.consultation_reader import (
        ConsultationReader,
    )


@dataclass(frozen=True, slots=True)
class SearchCodigosFijosByAreaQuery:
    """Parámetros para búsqueda espacial de códigos fijos dentro de un área circular."""

    center_latitude: float
    center_longitude: float
    radius_meters: float
    limit: int = 10
    service_type: str | None = None


class SearchCodigosFijosByAreaQueryHandler:
    """Manejador para buscar códigos fijos elegibles dentro de un radio geográfico."""

    def __init__(self, reader: ConsultationReader) -> None:
        self.reader = reader

    def execute(
        self, query: SearchCodigosFijosByAreaQuery
    ) -> list[CodigoFijoAssignmentCandidateDTO]:
        clamped_limit = min(max(query.limit, 1), 10)
        clamped_radius = min(max(float(query.radius_meters), 50.0), 5000.0)
        normalized_service = (
            query.service_type.strip().upper() if query.service_type else None
        )
        return self.reader.search_codigos_fijos_by_area(
            center_latitude=query.center_latitude,
            center_longitude=query.center_longitude,
            radius_meters=clamped_radius,
            limit=clamped_limit,
            service_type=normalized_service,
        )
