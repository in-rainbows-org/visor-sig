from abc import ABC, abstractmethod
from datetime import date

from app.modules.route_assignments.application.dtos.assignment_coverage_dto import (
    AssignmentCoverageItemDTO,
)


class AssignmentCoverageReader(ABC):
    """Puerto de lectura para asignaciones con área de cobertura persistida."""

    @abstractmethod
    def list_by_date_range(
        self,
        week_start: date,
        week_end: date,
    ) -> list[AssignmentCoverageItemDTO]:
        """Obtiene asignaciones no canceladas dentro del rango con área de cobertura persistida."""
