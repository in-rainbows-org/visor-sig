from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone, tzinfo

try:
    from zoneinfo import ZoneInfo

    BOLIVIA_TZ: tzinfo = ZoneInfo("America/La_Paz")
except Exception:
    BOLIVIA_TZ = timezone(timedelta(hours=-4))

from app.modules.route_assignments.application.dtos.assignment_coverage_dto import (
    AssignmentCoverageListDTO,
)
from app.modules.route_assignments.application.ports.readers.assignment_coverage_reader import (
    AssignmentCoverageReader,
)
from app.modules.route_assignments.domain.exceptions import InvalidDateRangeException


@dataclass(frozen=True, slots=True)
class ListAssignmentsCoverageQuery:
    """Consulta para listar asignaciones con cobertura persistida en un rango de fechas."""

    scheduled_date_from: date | None = None
    scheduled_date_to: date | None = None


class ListAssignmentsCoverageQueryHandler:
    """Manejador que resuelve la ventana semanal en zona horaria Bolivia y consulta coberturas."""

    def __init__(
        self,
        reader: AssignmentCoverageReader,
        tz: tzinfo = BOLIVIA_TZ,
    ) -> None:
        self.reader = reader
        self.tz = tz

    def execute(self, query: ListAssignmentsCoverageQuery) -> AssignmentCoverageListDTO:
        week_start, week_end = self._resolve_date_range(
            query.scheduled_date_from,
            query.scheduled_date_to,
        )
        items = self.reader.list_by_date_range(week_start=week_start, week_end=week_end)
        return AssignmentCoverageListDTO(
            week_start=week_start,
            week_end=week_end,
            items=tuple(items),
        )

    def _resolve_date_range(
        self,
        scheduled_date_from: date | None,
        scheduled_date_to: date | None,
    ) -> tuple[date, date]:
        if scheduled_date_from is None and scheduled_date_to is None:
            today = datetime.now(self.tz).date()
            week_start = today - timedelta(days=today.weekday())
            week_end = week_start + timedelta(days=6)
            return week_start, week_end

        if scheduled_date_from is not None and scheduled_date_to is None:
            week_start = scheduled_date_from
            week_end = week_start + timedelta(days=6 - week_start.weekday())
            return week_start, week_end

        if scheduled_date_from is None and scheduled_date_to is not None:
            week_end = scheduled_date_to
            week_start = week_end - timedelta(days=week_end.weekday())
            return week_start, week_end

        assert scheduled_date_from is not None and scheduled_date_to is not None
        if scheduled_date_from > scheduled_date_to:
            raise InvalidDateRangeException(
                "La fecha inicial del rango no puede ser posterior a la fecha final."
            )

        return scheduled_date_from, scheduled_date_to
