from datetime import date, datetime, timedelta, timezone
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event, text
from sqlmodel import Session

from app.core.database import get_session
from app.core.security.auth import AuthUser, Role, get_current_user
from app.main import app
from app.modules.layers.infrastructure.persistence.models.codigo_fijo_model import CodigoFijoModel
from app.modules.route_assignments.application.queries.list_assignments_coverage import BOLIVIA_TZ
from app.modules.route_assignments.infrastructure.persistence.models.assignment_model import (
    AssignmentModel,
)
from app.modules.route_assignments.infrastructure.persistence.models.assignment_stop_model import (
    AssignmentStopModel,
)
from app.shared.infrastructure.db.better_auth import BetterAuthUser


def _seed_technician(db_session: Session, suffix: str) -> BetterAuthUser:
    tech_id = f"tech-cov-{suffix}-{uuid4().hex[:8]}"
    tech_name = f"Técnico Cobertura {suffix}"
    tech_email = f"tech-cov-{suffix}-{uuid4().hex[:8]}@example.com"
    tech_image = f"https://example.com/avatar-{suffix}.png"
    now = datetime.now(timezone.utc)
    db_session.execute(
        text(
            'INSERT INTO "user" (id, name, email, "emailVerified", image, "createdAt", "updatedAt", role, banned) '
            "VALUES (:id, :name, :email, :email_verified, :image, :created_at, :updated_at, :role, :banned)"
        ),
        {
            "id": tech_id,
            "name": tech_name,
            "email": tech_email,
            "email_verified": True,
            "image": tech_image,
            "created_at": now,
            "updated_at": now,
            "role": Role.TECHNICIAN.value,
            "banned": False,
        },
    )
    db_session.flush()
    return BetterAuthUser(
        id=tech_id,
        name=tech_name,
        email=tech_email,
        emailVerified=True,
        image=tech_image,
        role=Role.TECHNICIAN.value,
        banned=False,
    )


def _seed_codigo_fijo(
    db_session: Session,
    *,
    fixed_code: int,
    name: str,
    lat: float,
    lng: float,
    status: int = 1,
) -> CodigoFijoModel:
    cf = CodigoFijoModel(
        id=uuid4(),
        fixed_code=fixed_code,
        name=name,
        latitude=lat,
        longitude=lng,
        status=status,
        geometry=f"SRID=4326;MULTIPOINT(({lng} {lat}))",
        properties={},
    )
    db_session.add(cf)
    db_session.flush()
    return cf


def test_create_assignment_with_coverage_and_weekly_coverage_filtering(db_session: Session):
    """
    Prueba de integración contra PostgreSQL real (con rollback automático):
    1. POST /assignments persiste coverage_center_lat, coverage_center_lng, coverage_radius_meters.
    2. GET /assignments/{id} devuelve los campos de cobertura persistidos.
    3. GET /assignments/coverage retorna SOLO asignaciones de la semana actual con cobertura
       persistida (>0), no canceladas y no eliminadas, con paradas ordenadas y en <= 2 consultas SQL.
    """
    today_bo = datetime.now(BOLIVIA_TZ).date()
    week_start = today_bo - timedelta(days=today_bo.weekday())
    week_end = week_start + timedelta(days=6)

    tech = _seed_technician(db_session, "main")
    cf1 = _seed_codigo_fijo(
        db_session, fixed_code=9001, name="Predio Norte", lat=-17.781, lng=-63.181, status=1
    )
    cf2 = _seed_codigo_fijo(
        db_session, fixed_code=9002, name="Predio Sur", lat=-17.784, lng=-63.184, status=1
    )

    def _override_session():
        yield db_session

    app.dependency_overrides[get_session] = _override_session
    app.dependency_overrides[get_current_user] = lambda: AuthUser(
        user_id="admin-cov-1",
        email="admin@example.com",
        role=Role.ADMIN,
    )

    client = TestClient(app)

    try:
        # 1. Crear asignación vía POST con área de cobertura persistida
        create_resp = client.post(
            "/api/route-assignments/assignments",
            json={
                "technician_id": tech.id,
                "assignment_type": "CUT",
                "scheduled_date": week_start.isoformat(),
                "start_latitude": -17.780,
                "start_longitude": -63.180,
                "total_distance_km": 2.8,
                "coverage_center_lat": -17.7825,
                "coverage_center_lng": -63.1825,
                "coverage_radius_meters": 650.0,
                "stops": [
                    {
                        "codigo_fijo_id": str(cf2.id),
                        "order_index": 2,
                        "target_status": 3,
                        "route_geometry": {"type": "LineString", "coordinates": [[-63.181, -17.781], [-63.184, -17.784]]},
                    },
                    {
                        "codigo_fijo_id": str(cf1.id),
                        "order_index": 1,
                        "target_status": 3,
                        "route_geometry": {"type": "LineString", "coordinates": [[-63.180, -17.780], [-63.181, -17.781]]},
                    },
                ],
            },
        )
        assert create_resp.status_code == 201, create_resp.text
        created_data = create_resp.json()
        created_id = created_data["id"]
        assert created_data["coverage_center_lat"] == -17.7825
        assert created_data["coverage_center_lng"] == -63.1825
        assert created_data["coverage_radius_meters"] == 650.0

        # 2. Verificar GET /assignments/{id}
        detail_resp = client.get(f"/api/route-assignments/assignments/{created_id}")
        assert detail_resp.status_code == 200
        detail_data = detail_resp.json()
        assert detail_data["coverage_center_lat"] == -17.7825
        assert detail_data["coverage_center_lng"] == -63.1825
        assert detail_data["coverage_radius_meters"] == 650.0

        # Sembrar otra asignación válida dentro de la misma semana (más reciente) con 1 parada COMPLETED y 1 FAILED
        valid_second = AssignmentModel(
            id=uuid4(),
            technician_id=tech.id,
            status="IN_PROGRESS",
            assignment_type="RECONNECTION",
            scheduled_date=week_end,
            start_latitude=-17.770,
            start_longitude=-63.170,
            total_stops=2,
            total_distance_km=5.1,
            coverage_center_lat=-17.772,
            coverage_center_lng=-63.172,
            coverage_radius_meters=900.0,
        )
        db_session.add(valid_second)
        db_session.flush()
        db_session.add(
            AssignmentStopModel(
                id=uuid4(),
                assignment_id=valid_second.id,
                codigo_fijo_id=cf1.id,
                order_index=1,
                status="COMPLETED",
                current_status=3,
                target_status=1,
                completed_at=datetime.now(timezone.utc),
            )
        )
        db_session.add(
            AssignmentStopModel(
                id=uuid4(),
                assignment_id=valid_second.id,
                codigo_fijo_id=cf2.id,
                order_index=2,
                status="FAILED",
                current_status=3,
                target_status=1,
                completed_at=datetime.now(timezone.utc),
            )
        )

        # Sembrar casos que DEBEN ser excluidos:
        # a) Sin cobertura persistida (NULL)
        no_coverage = AssignmentModel(
            id=uuid4(),
            technician_id=tech.id,
            status="ASSIGNED",
            assignment_type="CUT",
            scheduled_date=today_bo,
            start_latitude=-17.78,
            start_longitude=-63.18,
            total_stops=1,
            total_distance_km=1.0,
            coverage_center_lat=None,
            coverage_center_lng=None,
            coverage_radius_meters=None,
        )
        # b) Radio == 0
        zero_radius = AssignmentModel(
            id=uuid4(),
            technician_id=tech.id,
            status="ASSIGNED",
            assignment_type="CUT",
            scheduled_date=today_bo,
            start_latitude=-17.78,
            start_longitude=-63.18,
            total_stops=1,
            total_distance_km=1.0,
            coverage_center_lat=-17.78,
            coverage_center_lng=-63.18,
            coverage_radius_meters=0.0,
        )
        # c) Estado CANCELLED
        cancelled = AssignmentModel(
            id=uuid4(),
            technician_id=tech.id,
            status="CANCELLED",
            assignment_type="CUT",
            scheduled_date=today_bo,
            start_latitude=-17.78,
            start_longitude=-63.18,
            total_stops=1,
            total_distance_km=1.0,
            coverage_center_lat=-17.78,
            coverage_center_lng=-63.18,
            coverage_radius_meters=500.0,
        )
        # d) Fuera de la semana actual (semana pasada y próxima semana)
        last_week = AssignmentModel(
            id=uuid4(),
            technician_id=tech.id,
            status="ASSIGNED",
            assignment_type="CUT",
            scheduled_date=week_start - timedelta(days=1),
            start_latitude=-17.78,
            start_longitude=-63.18,
            total_stops=1,
            total_distance_km=1.0,
            coverage_center_lat=-17.78,
            coverage_center_lng=-63.18,
            coverage_radius_meters=500.0,
        )
        next_week = AssignmentModel(
            id=uuid4(),
            technician_id=tech.id,
            status="ASSIGNED",
            assignment_type="CUT",
            scheduled_date=week_end + timedelta(days=1),
            start_latitude=-17.78,
            start_longitude=-63.18,
            total_stops=1,
            total_distance_km=1.0,
            coverage_center_lat=-17.78,
            coverage_center_lng=-63.18,
            coverage_radius_meters=500.0,
        )
        # e) Soft-deleted
        soft_deleted = AssignmentModel(
            id=uuid4(),
            technician_id=tech.id,
            status="ASSIGNED",
            assignment_type="CUT",
            scheduled_date=today_bo,
            start_latitude=-17.78,
            start_longitude=-63.18,
            total_stops=1,
            total_distance_km=1.0,
            coverage_center_lat=-17.78,
            coverage_center_lng=-63.18,
            coverage_radius_meters=500.0,
            deleted_date=datetime.now(timezone.utc),
        )
        db_session.add_all(
            [no_coverage, zero_radius, cancelled, last_week, next_week, soft_deleted]
        )
        db_session.flush()

        # 3. Contar consultas SQL ejecutadas por GET /assignments/coverage
        executed_sql: list[str] = []

        def _count_queries(conn, cursor, statement, parameters, context, executemany):
            executed_sql.append(statement)

        engine = db_session.get_bind()
        event.listen(engine, "before_cursor_execute", _count_queries)
        try:
            cov_resp = client.get("/api/route-assignments/assignments/coverage")
        finally:
            event.remove(engine, "before_cursor_execute", _count_queries)

        assert cov_resp.status_code == 200, cov_resp.text
        assert len(executed_sql) <= 2, f"Se esperaban como máximo 2 consultas SQL, se ejecutaron {len(executed_sql)}"

        cov_body = cov_resp.json()
        assert cov_body["week_start"] == week_start.isoformat()
        assert cov_body["week_end"] == week_end.isoformat()

        returned_ids = [item["id"] for item in cov_body["items"]]
        # Las 2 válidas están presentes (y ninguna de las excluidas)
        assert str(valid_second.id) in returned_ids
        assert created_id in returned_ids
        for excluded in (no_coverage, zero_radius, cancelled, last_week, next_week, soft_deleted):
            assert str(excluded.id) not in returned_ids

        # Verificar orden descendente por scheduled_date (valid_second tiene week_end >= week_start)
        idx_second = returned_ids.index(str(valid_second.id))
        idx_created = returned_ids.index(created_id)
        assert idx_second < idx_created

        # Verificar stops ordenadas ASC y conteo completed_stops
        item_created = cov_body["items"][idx_created]
        assert item_created["technician_name"] == tech.name
        assert item_created["technician_image"] == tech.image
        assert item_created["completed_stops"] == 0
        assert [s["order_index"] for s in item_created["stops"]] == [1, 2]
        assert item_created["stops"][0]["fixed_code"] == 9001
        assert item_created["stops"][0]["name"] == "Predio Norte"
        assert item_created["stops"][1]["fixed_code"] == 9002

        item_second = cov_body["items"][idx_second]
        assert item_second["completed_stops"] == 2  # COMPLETED + FAILED
        assert [s["order_index"] for s in item_second["stops"]] == [1, 2]
    finally:
        app.dependency_overrides.pop(get_session, None)
        app.dependency_overrides.pop(get_current_user, None)
