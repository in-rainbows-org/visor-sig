from datetime import date, datetime, timedelta, timezone
from unittest.mock import MagicMock, patch
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.security.auth import AuthUser, Role, get_current_user
from app.main import app
from app.modules.layers.domain.enums import CodigoFijoStatus
from app.modules.layers.infrastructure.persistence.models.codigo_fijo_model import CodigoFijoModel
from app.modules.route_assignments.application.dtos.assignment_coverage_dto import (
    AssignmentCoverageItemDTO,
    AssignmentCoverageStopDTO,
)
from app.modules.route_assignments.application.dtos.assignment_detail_dto import (
    AssignmentDetailDTO,
)
from app.modules.route_assignments.application.ports.readers.assignment_coverage_reader import (
    AssignmentCoverageReader,
)
from app.modules.route_assignments.application.queries.list_assignments_coverage import (
    BOLIVIA_TZ,
    ListAssignmentsCoverageQuery,
    ListAssignmentsCoverageQueryHandler,
)
from app.modules.route_assignments.application.use_cases.create_assignment import (
    CreateAssignmentCommand,
    CreateAssignmentStopCommand,
    CreateAssignmentUseCase,
)
from app.modules.route_assignments.domain.entities.assignment import Assignment
from app.modules.route_assignments.domain.exceptions import InvalidDateRangeException
from app.modules.route_assignments.domain.repositories.assignment_repository import (
    AssignmentRepository,
)
from app.modules.route_assignments.domain.repositories.assignment_stop_repository import (
    AssignmentStopRepository,
)
from app.modules.route_assignments.domain.value_objects.assignment_status import AssignmentStatus
from app.modules.route_assignments.domain.value_objects.assignment_type import AssignmentType
from app.modules.route_assignments.domain.value_objects.stop_status import StopStatus
from app.modules.route_assignments.infrastructure.api.schemas.assignment_schemas import (
    CreateAssignmentRequest,
)
from app.modules.route_assignments.infrastructure.persistence.mappers.assignment_mapper import (
    AssignmentMapper,
)
from app.shared.domain.exceptions import ValidationException
from app.shared.infrastructure.db.better_auth import BetterAuthUser


@pytest.fixture
def client():
    return TestClient(app)


def _valid_create_payload(**overrides):
    base = {
        "technician_id": "tech-01",
        "assignment_type": "CUT",
        "scheduled_date": "2026-12-16",
        "start_latitude": -17.7812,
        "start_longitude": -63.1804,
        "total_distance_km": 3.5,
        "stops": [
            {
                "codigo_fijo_id": str(uuid4()),
                "order_index": 1,
                "target_status": 3,
                "route_geometry": {"type": "LineString", "coordinates": []},
            }
        ],
    }
    base.update(overrides)
    return base


# ──────────────────────────────────────────────────────────────────────────────
# Schema & Domain & Mapper Tests
# ──────────────────────────────────────────────────────────────────────────────


def test_create_assignment_request_allows_all_three_or_none_coverage_fields():
    req_without = CreateAssignmentRequest.model_validate(_valid_create_payload())
    assert req_without.coverage_center_lat is None
    assert req_without.coverage_center_lng is None
    assert req_without.coverage_radius_meters is None

    req_with = CreateAssignmentRequest.model_validate(
        _valid_create_payload(
            coverage_center_lat=-17.7833,
            coverage_center_lng=-63.1821,
            coverage_radius_meters=750.0,
        )
    )
    assert req_with.coverage_center_lat == -17.7833
    assert req_with.coverage_center_lng == -63.1821
    assert req_with.coverage_radius_meters == 750.0


@pytest.mark.parametrize(
    "partial_fields",
    [
        {"coverage_center_lat": -17.78},
        {"coverage_center_lng": -63.18},
        {"coverage_radius_meters": 500.0},
        {"coverage_center_lat": -17.78, "coverage_center_lng": -63.18},
        {"coverage_center_lat": -17.78, "coverage_radius_meters": 500.0},
        {"coverage_center_lng": -63.18, "coverage_radius_meters": 500.0},
    ],
)
def test_create_assignment_request_rejects_partial_coverage_payload(partial_fields):
    with pytest.raises(ValidationError) as exc_info:
        CreateAssignmentRequest.model_validate(_valid_create_payload(**partial_fields))
    assert "área de cobertura" in str(exc_info.value)


def test_create_assignment_request_rejects_out_of_range_coverage_values():
    with pytest.raises(ValidationError):
        CreateAssignmentRequest.model_validate(
            _valid_create_payload(
                coverage_center_lat=-95.0,
                coverage_center_lng=-63.18,
                coverage_radius_meters=500.0,
            )
        )

    with pytest.raises(ValidationError):
        CreateAssignmentRequest.model_validate(
            _valid_create_payload(
                coverage_center_lat=-17.78,
                coverage_center_lng=185.0,
                coverage_radius_meters=500.0,
            )
        )

    with pytest.raises(ValidationError):
        CreateAssignmentRequest.model_validate(
            _valid_create_payload(
                coverage_center_lat=-17.78,
                coverage_center_lng=-63.18,
                coverage_radius_meters=0.0,
            )
        )


def test_assignment_entity_and_mapper_preserve_coverage_fields():
    assignment = Assignment.create(
        technician_id="tech-01",
        assignment_type=AssignmentType.CUT,
        scheduled_date=date(2026, 12, 16),
        start_latitude=-17.78,
        start_longitude=-63.18,
        total_stops=2,
        total_distance_km=4.2,
        coverage_center_lat=-17.785,
        coverage_center_lng=-63.185,
        coverage_radius_meters=600.0,
    )

    model = AssignmentMapper.to_model(assignment)
    assert model.coverage_center_lat == -17.785
    assert model.coverage_center_lng == -63.185
    assert model.coverage_radius_meters == 600.0

    roundtrip = AssignmentMapper.to_domain(model)
    assert roundtrip.coverage_center_lat == -17.785
    assert roundtrip.coverage_center_lng == -63.185
    assert roundtrip.coverage_radius_meters == 600.0


def test_create_assignment_use_case_persists_coverage_and_rejects_partial():
    assignment_repo = MagicMock(spec=AssignmentRepository)
    stop_repo = MagicMock(spec=AssignmentStopRepository)
    uow = MagicMock()

    uow.session.get.return_value = BetterAuthUser(
        id="tech-01",
        name="Tech One",
        email="tech1@example.com",
        role=Role.TECHNICIAN.value,
    )
    cf_id = uuid4()
    cf_model = MagicMock(spec=CodigoFijoModel)
    cf_model.id = cf_id
    cf_model.status = CodigoFijoStatus.NORMAL.value
    uow.session.exec.return_value.all.return_value = [cf_model]

    use_case = CreateAssignmentUseCase(assignment_repo, stop_repo, uow)

    # Partial coverage fails
    partial_cmd = CreateAssignmentCommand(
        technician_id="tech-01",
        assignment_type=AssignmentType.CUT,
        scheduled_date=date(2026, 12, 16),
        start_latitude=-17.78,
        start_longitude=-63.18,
        total_distance_km=3.0,
        coverage_center_lat=-17.785,
        coverage_center_lng=None,
        coverage_radius_meters=500.0,
        stops=[
            CreateAssignmentStopCommand(
                codigo_fijo_id=cf_id,
                order_index=1,
                target_status=CodigoFijoStatus.CORTADO.value,
                route_geometry={},
            )
        ],
    )
    with pytest.raises(ValidationException):
        use_case.execute(partial_cmd)

    # Full coverage succeeds
    full_cmd = CreateAssignmentCommand(
        technician_id="tech-01",
        assignment_type=AssignmentType.CUT,
        scheduled_date=date(2026, 12, 16),
        start_latitude=-17.78,
        start_longitude=-63.18,
        total_distance_km=3.0,
        coverage_center_lat=-17.785,
        coverage_center_lng=-63.185,
        coverage_radius_meters=500.0,
        stops=[
            CreateAssignmentStopCommand(
                codigo_fijo_id=cf_id,
                order_index=1,
                target_status=CodigoFijoStatus.CORTADO.value,
                route_geometry={},
            )
        ],
    )
    created = use_case.execute(full_cmd)
    assert created.coverage_center_lat == -17.785
    assert created.coverage_center_lng == -63.185
    assert created.coverage_radius_meters == 500.0
    saved_entity = assignment_repo.save.call_args[0][0]
    assert saved_entity.coverage_radius_meters == 500.0


# ──────────────────────────────────────────────────────────────────────────────
# Query Handler Tests
# ──────────────────────────────────────────────────────────────────────────────


def test_list_assignments_coverage_query_handler_defaults_to_bolivia_current_week():
    reader = MagicMock(spec=AssignmentCoverageReader)
    reader.list_by_date_range.return_value = []

    handler = ListAssignmentsCoverageQueryHandler(reader=reader, tz=BOLIVIA_TZ)
    result = handler.execute(ListAssignmentsCoverageQuery())

    today_bo = datetime.now(BOLIVIA_TZ).date()
    expected_start = today_bo - timedelta(days=today_bo.weekday())
    expected_end = expected_start + timedelta(days=6)

    assert result.week_start == expected_start
    assert result.week_end == expected_end
    assert result.week_start.weekday() == 0  # Lunes
    assert result.week_end.weekday() == 6  # Domingo
    reader.list_by_date_range.assert_called_once_with(
        week_start=expected_start,
        week_end=expected_end,
    )


def test_list_assignments_coverage_query_handler_partial_and_invalid_ranges():
    reader = MagicMock(spec=AssignmentCoverageReader)
    reader.list_by_date_range.return_value = []
    handler = ListAssignmentsCoverageQueryHandler(reader=reader)

    # Solo fecha inicio (miércoles 2026-12-16 -> domingo 2026-12-20)
    res_from = handler.execute(
        ListAssignmentsCoverageQuery(scheduled_date_from=date(2026, 12, 16))
    )
    assert res_from.week_start == date(2026, 12, 16)
    assert res_from.week_end == date(2026, 12, 20)

    # Solo fecha fin (miércoles 2026-12-16 -> lunes 2026-12-14)
    res_to = handler.execute(
        ListAssignmentsCoverageQuery(scheduled_date_to=date(2026, 12, 16))
    )
    assert res_to.week_start == date(2026, 12, 14)
    assert res_to.week_end == date(2026, 12, 16)

    # Rango invertido
    with pytest.raises(InvalidDateRangeException):
        handler.execute(
            ListAssignmentsCoverageQuery(
                scheduled_date_from=date(2026, 12, 20),
                scheduled_date_to=date(2026, 12, 14),
            )
        )


# ──────────────────────────────────────────────────────────────────────────────
# Endpoint Tests (Auth, Routing Order & Response Contracts)
# ──────────────────────────────────────────────────────────────────────────────


def test_coverage_endpoint_requires_auth_and_admin_role(client):
    app.dependency_overrides.pop(get_current_user, None)
    resp_unauth = client.get("/api/route-assignments/assignments/coverage")
    assert resp_unauth.status_code == 401

    for forbidden_role in (Role.TECHNICIAN, Role.CONSULTANT):
        app.dependency_overrides[get_current_user] = lambda r=forbidden_role: AuthUser(
            user_id="user-1",
            email="u@example.com",
            role=r,
        )
        try:
            resp = client.get("/api/route-assignments/assignments/coverage")
            assert resp.status_code == 403
            assert resp.json()["error"]["code"] == "AUTH_FORBIDDEN"
        finally:
            app.dependency_overrides.pop(get_current_user, None)


def test_coverage_endpoint_admin_returns_200_and_exact_schema(client):
    assignment_id = uuid4()
    stop_id = uuid4()
    cf_id = uuid4()
    started_at = datetime(2026, 12, 16, 12, 0, tzinfo=timezone.utc)

    mock_item = AssignmentCoverageItemDTO(
        id=assignment_id,
        technician_id="tech-01",
        technician_name="Carlos Técnico",
        technician_image="https://example.com/tech.png",
        scheduled_date=date(2026, 12, 16),
        started_at=started_at,
        completed_at=None,
        status=AssignmentStatus.IN_PROGRESS.value,
        assignment_type=AssignmentType.CUT.value,
        total_stops=2,
        completed_stops=1,
        total_distance_km=4.5,
        start_latitude=-17.781,
        start_longitude=-63.181,
        coverage_center_lat=-17.785,
        coverage_center_lng=-63.185,
        coverage_radius_meters=850.0,
        stops=(
            AssignmentCoverageStopDTO(
                id=stop_id,
                codigo_fijo_id=cf_id,
                fixed_code=4050,
                name="Abonado Central",
                latitude=-17.784,
                longitude=-63.184,
                order_index=1,
                status=StopStatus.COMPLETED.value,
                in_transit_at=started_at,
                arrived_at=started_at,
                completed_at=started_at,
            ),
        ),
    )

    app.dependency_overrides[get_current_user] = lambda: AuthUser(
        user_id="admin-01",
        email="admin@example.com",
        role=Role.ADMIN,
    )

    with patch(
        "app.modules.route_assignments.infrastructure.api.routers.route_assignments_router.SqlModelAssignmentCoverageReader"
    ) as mock_reader_cls:
        mock_reader = MagicMock()
        mock_reader.list_by_date_range.return_value = [mock_item]
        mock_reader_cls.return_value = mock_reader

        try:
            response = client.get(
                "/api/route-assignments/assignments/coverage",
                params={
                    "scheduled_date_from": "2026-12-14",
                    "scheduled_date_to": "2026-12-20",
                },
            )
            assert response.status_code == 200
            body = response.json()
            assert body["week_start"] == "2026-12-14"
            assert body["week_end"] == "2026-12-20"
            assert len(body["items"]) == 1

            item = body["items"][0]
            assert item["id"] == str(assignment_id)
            assert item["technician_id"] == "tech-01"
            assert item["technician_name"] == "Carlos Técnico"
            assert item["technician_image"] == "https://example.com/tech.png"
            assert item["scheduled_date"] == "2026-12-16"
            assert item["status"] == "IN_PROGRESS"
            assert item["assignment_type"] == "CUT"
            assert item["total_stops"] == 2
            assert item["completed_stops"] == 1
            assert item["total_distance_km"] == 4.5
            assert item["start_latitude"] == -17.781
            assert item["start_longitude"] == -63.181
            assert item["coverage_center_lat"] == -17.785
            assert item["coverage_center_lng"] == -63.185
            assert item["coverage_radius_meters"] == 850.0
            assert len(item["stops"]) == 1
            assert item["stops"][0]["id"] == str(stop_id)
            assert item["stops"][0]["codigo_fijo_id"] == str(cf_id)
            assert item["stops"][0]["fixed_code"] == 4050
            assert item["stops"][0]["name"] == "Abonado Central"
            assert item["stops"][0]["order_index"] == 1
            assert item["stops"][0]["status"] == "COMPLETED"
            assert "route_geometry" not in item["stops"][0]
        finally:
            app.dependency_overrides.pop(get_current_user, None)


def test_assignment_detail_endpoint_returns_coverage_fields(client):
    assignment_id = uuid4()
    mock_dto = AssignmentDetailDTO(
        id=assignment_id,
        technician_name="Juan Perez",
        technician_image=None,
        scheduled_date=date(2026, 12, 16),
        started_at=None,
        completed_at=None,
        status=AssignmentStatus.ASSIGNED.value,
        assignment_type=AssignmentType.CUT.value,
        total_stops=0,
        total_distance_km=0.0,
        start_latitude=-17.7812,
        start_longitude=-63.1804,
        completed_stops=0,
        stops=(),
        technician_id="tech-01",
        coverage_center_lat=-17.782,
        coverage_center_lng=-63.183,
        coverage_radius_meters=550.0,
    )

    app.dependency_overrides[get_current_user] = lambda: AuthUser(
        user_id="admin-01",
        email="admin@example.com",
        role=Role.ADMIN,
    )

    with patch(
        "app.modules.route_assignments.infrastructure.api.routers.route_assignments_router.SqlModelAssignmentDetailReader"
    ) as mock_reader_cls:
        mock_reader = MagicMock()
        mock_reader.get_by_id.return_value = mock_dto
        mock_reader_cls.return_value = mock_reader

        try:
            response = client.get(f"/api/route-assignments/assignments/{assignment_id}")
            assert response.status_code == 200
            data = response.json()
            assert data["coverage_center_lat"] == -17.782
            assert data["coverage_center_lng"] == -63.183
            assert data["coverage_radius_meters"] == 550.0
        finally:
            app.dependency_overrides.pop(get_current_user, None)


def test_create_assignment_endpoint_rejects_partial_coverage_with_422(client):
    app.dependency_overrides[get_current_user] = lambda: AuthUser(
        user_id="admin-01",
        email="admin@example.com",
        role=Role.ADMIN,
    )
    try:
        response = client.post(
            "/api/route-assignments/assignments",
            json=_valid_create_payload(coverage_center_lat=-17.785),
        )
        assert response.status_code == 422
    finally:
        app.dependency_overrides.pop(get_current_user, None)
