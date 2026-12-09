from unittest.mock import MagicMock
from uuid import uuid4

from app.modules.consultations.application.ports.readers.consultation_reader import (
    ConsultationReader,
)
from app.modules.consultations.application.queries.search_codigos_fijos_by_area import (
    SearchCodigosFijosByAreaQuery,
    SearchCodigosFijosByAreaQueryHandler,
)
from app.modules.consultations.application.queries.search_codigos_fijos_for_assignment import (
    CodigoFijoAssignmentCandidateDTO,
)


def test_search_codigos_fijos_by_area_clamps_limit_and_radius_and_normalizes_service():
    reader = MagicMock(spec=ConsultationReader)
    expected = [
        CodigoFijoAssignmentCandidateDTO(
            id=uuid4(),
            fixed_code=1001,
            name="Módulo 225",
            status=3,
            latitude=-17.7757,
            longitude=-63.1959,
        )
    ]
    reader.search_codigos_fijos_by_area.return_value = expected

    handler = SearchCodigosFijosByAreaQueryHandler(reader)
    result = handler.execute(
        SearchCodigosFijosByAreaQuery(
            center_latitude=-17.77575,
            center_longitude=-63.19590,
            radius_meters=250.0,
            limit=25,
            service_type=" reconnection ",
        )
    )

    assert result == expected
    reader.search_codigos_fijos_by_area.assert_called_once_with(
        center_latitude=-17.77575,
        center_longitude=-63.19590,
        radius_meters=250.0,
        limit=10,
        service_type="RECONNECTION",
    )


def test_search_codigos_fijos_by_area_enforces_minimum_bounds():
    reader = MagicMock(spec=ConsultationReader)
    reader.search_codigos_fijos_by_area.return_value = []

    handler = SearchCodigosFijosByAreaQueryHandler(reader)
    result = handler.execute(
        SearchCodigosFijosByAreaQuery(
            center_latitude=-17.77575,
            center_longitude=-63.19590,
            radius_meters=10.0,
            limit=0,
            service_type="cut",
        )
    )

    assert result == []
    reader.search_codigos_fijos_by_area.assert_called_once_with(
        center_latitude=-17.77575,
        center_longitude=-63.19590,
        radius_meters=50.0,
        limit=1,
        service_type="CUT",
    )
