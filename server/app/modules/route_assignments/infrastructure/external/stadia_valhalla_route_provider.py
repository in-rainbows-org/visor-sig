import logging
import math
from typing import Any

import httpx

from app.modules.route_assignments.application.dtos.route_dtos import (
    OptimizedStopDTO,
    RouteCalculationRequestDTO,
    RouteCalculationResultDTO,
    WaypointInputDTO,
)
from app.modules.route_assignments.application.ports.providers.route_calculator_provider import (
    RouteCalculatorProvider,
)
from app.modules.route_assignments.domain.exceptions import RouteProviderException

logger = logging.getLogger(__name__)


def encode_polyline(coordinates: list[list[float]]) -> str:
    """
    Codifica una lista de coordenadas GeoJSON [lon, lat] en formato estándar
    Google Encoded Polyline (precisión 1e-5) consumido por el frontend.
    """
    result: list[str] = []
    prev_lat, prev_lon = 0, 0
    for lon, lat in coordinates:
        lat_i = int(round(lat * 1e5))
        lon_i = int(round(lon * 1e5))
        d_lat = lat_i - prev_lat
        d_lon = lon_i - prev_lon
        prev_lat, prev_lon = lat_i, lon_i
        for val in (d_lat, d_lon):
            val = ~(val << 1) if val < 0 else (val << 1)
            while val >= 0x20:
                result.append(chr((0x20 | (val & 0x1F)) + 63))
                val >>= 5
            result.append(chr(val + 63))
    return "".join(result)


def decode_polyline6(encoded: str) -> list[list[float]]:
    """
    Decodifica una cadena shape de Valhalla (precisión 1e-6) hacia una lista
    de coordenadas GeoJSON [lon, lat].
    """
    if not encoded:
        return []

    coords: list[list[float]] = []
    index = 0
    length = len(encoded)
    lat = 0
    lon = 0

    while index < length:
        for is_lon in (False, True):
            shift = 0
            result = 0
            while index < length:
                b = ord(encoded[index]) - 63
                index += 1
                result |= (b & 0x1F) << shift
                shift += 5
                if b < 0x20:
                    break
            delta = ~(result >> 1) if (result & 1) else (result >> 1)
            if is_lon:
                lon += delta
            else:
                lat += delta
        coords.append([round(lon / 1e6, 6), round(lat / 1e6, 6)])

    return coords


class StadiaValhallaRouteProvider(RouteCalculatorProvider):
    """
    Adaptador de infraestructura para cálculo y optimización de rutas viales
    utilizando Stadia Maps (motor Valhalla: /matrix/v1 + /route/v1).
    """

    def __init__(
        self,
        api_key: str = "",
        base_url: str = "https://api.stadiamaps.com",
        costing: str = "auto",
        timeout_seconds: float = 10.0,
    ) -> None:
        self.api_key = (api_key or "").strip()
        self.base_url = (base_url or "https://api.stadiamaps.com").rstrip("/")
        self.costing = (costing or "auto").strip()
        self.timeout_seconds = timeout_seconds

    def calculate_route(self, request: RouteCalculationRequestDTO) -> RouteCalculationResultDTO:
        if not request.waypoints:
            raise RouteProviderException("Debe proporcionar al menos una parada para calcular la ruta.")

        if not self.api_key:
            logger.warning(
                "STADIA_MAPS_API_KEY no configurada. Utilizando estimación local de respaldo."
            )
            return self._calculate_fallback_route(request)

        return self._call_stadia_valhalla(request)

    def _call_stadia_valhalla(self, request: RouteCalculationRequestDTO) -> RouteCalculationResultDTO:
        waypoints = list(request.waypoints)

        if request.optimize_waypoint_order and len(waypoints) > 1:
            ordered_waypoints = self._optimize_waypoint_order(request, waypoints)
        else:
            ordered_waypoints = waypoints

        locations = [
            {
                "lat": request.start_latitude,
                "lon": request.start_longitude,
                "type": "break",
            }
        ] + [
            {
                "lat": wp.latitude,
                "lon": wp.longitude,
                "type": "break",
            }
            for wp in ordered_waypoints
        ]

        payload: dict[str, Any] = {
            "locations": locations,
            "costing": self.costing,
            "units": "kilometers",
        }

        try:
            with httpx.Client(timeout=self.timeout_seconds) as client:
                response = client.post(
                    f"{self.base_url}/route/v1",
                    params={"api_key": self.api_key},
                    json=payload,
                )
        except Exception as exc:
            logger.warning(
                "No fue posible conectar con Stadia Maps /route/v1 (%s). Utilizando respaldo local.",
                type(exc).__name__,
            )
            return self._calculate_fallback_route(request)

        if response.status_code != 200:
            logger.warning(
                "Stadia Maps /route/v1 respondió con HTTP %s. Utilizando respaldo local.",
                response.status_code,
            )
            return self._calculate_fallback_route(request)

        try:
            data = response.json()
        except Exception:
            logger.warning(
                "Respuesta JSON inválida desde Stadia Maps /route/v1. Utilizando respaldo local."
            )
            return self._calculate_fallback_route(request)

        trip = data.get("trip")
        if not isinstance(trip, dict) or not trip.get("legs"):
            logger.warning(
                "Stadia Maps /route/v1 no devolvió tramos válidos. Utilizando respaldo local."
            )
            return self._calculate_fallback_route(request)

        legs = trip.get("legs", [])
        ordered_stops: list[OptimizedStopDTO] = []
        trip_coords: list[list[float]] = []

        for seq_idx, wp in enumerate(ordered_waypoints):
            leg = legs[seq_idx] if seq_idx < len(legs) else {}
            leg_summary = leg.get("summary", {}) if isinstance(leg, dict) else {}
            leg_dist_km = float(leg_summary.get("length", 0.0))
            leg_dist_meters = leg_dist_km * 1000.0
            leg_duration_seconds = int(round(float(leg_summary.get("time", 0.0))))

            leg_shape = leg.get("shape", "") if isinstance(leg, dict) else ""
            leg_coords = decode_polyline6(leg_shape)

            if leg_coords:
                if not trip_coords:
                    trip_coords.extend(leg_coords)
                else:
                    trip_coords.extend(
                        leg_coords[1:] if leg_coords[0] == trip_coords[-1] else leg_coords
                    )

            leg_encoded = encode_polyline(leg_coords) if leg_coords else ""
            leg_geometry = {
                "type": "LineString",
                "coordinates": leg_coords,
                "distance_meters": round(leg_dist_meters, 2),
                "duration_seconds": leg_duration_seconds,
                "polyline": leg_encoded,
            }

            ordered_stops.append(
                OptimizedStopDTO(
                    codigo_fijo_id=wp.codigo_fijo_id,
                    order_index=seq_idx + 1,
                    latitude=wp.latitude,
                    longitude=wp.longitude,
                    leg_distance_km=round(leg_dist_km, 3),
                    leg_duration_seconds=leg_duration_seconds,
                    leg_geometry=leg_geometry,
                )
            )

        trip_summary = trip.get("summary", {})
        total_dist_km = float(trip_summary.get("length", 0.0))
        total_duration_sec = int(round(float(trip_summary.get("time", 0.0))))
        total_encoded_polyline = encode_polyline(trip_coords) if trip_coords else ""

        return RouteCalculationResultDTO(
            total_distance_km=round(total_dist_km, 3),
            total_duration_seconds=total_duration_sec,
            encoded_polyline=total_encoded_polyline,
            ordered_stops=tuple(ordered_stops),
        )

    def _optimize_waypoint_order(
        self,
        request: RouteCalculationRequestDTO,
        waypoints: list[WaypointInputDTO],
    ) -> list[WaypointInputDTO]:
        """
        Determina la secuencia óptima abierta (origen fijo, destino final libre)
        usando la matriz real de tiempos viales de Stadia Maps (/matrix/v1).
        """
        cost_matrix = self._fetch_road_cost_matrix(request, waypoints)
        if cost_matrix is None:
            cost_matrix = self._build_haversine_cost_matrix(request, waypoints)

        order_indices = self._solve_open_tsp(cost_matrix)
        return [waypoints[idx] for idx in order_indices]

    def _fetch_road_cost_matrix(
        self,
        request: RouteCalculationRequestDTO,
        waypoints: list[WaypointInputDTO],
    ) -> list[list[float]] | None:
        all_points = [
            {"lat": request.start_latitude, "lon": request.start_longitude}
        ] + [
            {"lat": wp.latitude, "lon": wp.longitude}
            for wp in waypoints
        ]

        payload: dict[str, Any] = {
            "sources": all_points,
            "targets": all_points,
            "costing": self.costing,
            "units": "kilometers",
        }

        try:
            with httpx.Client(timeout=self.timeout_seconds) as client:
                response = client.post(
                    f"{self.base_url}/matrix/v1",
                    params={"api_key": self.api_key},
                    json=payload,
                )
        except Exception as exc:
            logger.warning(
                "No fue posible consultar Stadia Maps /matrix/v1 (%s). Usando matriz Haversine.",
                type(exc).__name__,
            )
            return None

        if response.status_code != 200:
            logger.warning(
                "Stadia Maps /matrix/v1 respondió con HTTP %s. Usando matriz Haversine.",
                response.status_code,
            )
            return None

        try:
            data = response.json()
            raw_matrix = data.get("sources_to_targets")
        except Exception:
            return None

        n_total = len(all_points)
        if not isinstance(raw_matrix, list) or len(raw_matrix) != n_total:
            return None

        fallback_matrix = self._build_haversine_cost_matrix(request, waypoints)
        cost_matrix: list[list[float]] = []

        for i, row in enumerate(raw_matrix):
            if not isinstance(row, list) or len(row) != n_total:
                return None
            cost_row: list[float] = []
            for j, cell in enumerate(row):
                if i == j:
                    cost_row.append(0.0)
                    continue
                if isinstance(cell, dict):
                    time_val = cell.get("time")
                    dist_val = cell.get("distance")
                    if time_val is not None:
                        cost_row.append(float(time_val))
                        continue
                    if dist_val is not None:
                        cost_row.append(float(dist_val) * 120.0)
                        continue
                # Fallback penalizado si un par de puntos no fue enrutable en la matriz
                cost_row.append(fallback_matrix[i][j] + 10_000.0)
            cost_matrix.append(cost_row)

        return cost_matrix

    def _build_haversine_cost_matrix(
        self,
        request: RouteCalculationRequestDTO,
        waypoints: list[WaypointInputDTO],
    ) -> list[list[float]]:
        coords = [(request.start_latitude, request.start_longitude)] + [
            (wp.latitude, wp.longitude) for wp in waypoints
        ]
        n_total = len(coords)
        matrix: list[list[float]] = []
        for i in range(n_total):
            row: list[float] = []
            for j in range(n_total):
                if i == j:
                    row.append(0.0)
                else:
                    dist_km = self._haversine(
                        coords[i][0], coords[i][1], coords[j][0], coords[j][1]
                    )
                    # Tiempo estimado en segundos a 30 km/h
                    row.append((dist_km / 30.0) * 3600.0)
            matrix.append(row)
        return matrix

    @staticmethod
    def _solve_open_tsp(cost_matrix: list[list[float]]) -> list[int]:
        """
        Resuelve el TSP de extremo abierto (origen=0 fijo, última parada libre).
        Retorna los índices de paradas (0..N-1) en orden óptimo.
        """
        n_stops = len(cost_matrix) - 1
        if n_stops <= 1:
            return list(range(n_stops))

        # Programación dinámica exacta (Held-Karp) para hasta 12 paradas
        if n_stops <= 12:
            full_mask = (1 << n_stops) - 1
            inf = float("inf")
            dp: dict[tuple[int, int], float] = {}
            parent: dict[tuple[int, int], int] = {}

            for i in range(n_stops):
                dp[(1 << i, i)] = cost_matrix[0][i + 1]

            for mask in range(1, full_mask + 1):
                for last in range(n_stops):
                    if not (mask & (1 << last)):
                        continue
                    curr_cost = dp.get((mask, last), inf)
                    if curr_cost == inf:
                        continue
                    for nxt in range(n_stops):
                        if mask & (1 << nxt):
                            continue
                        nxt_mask = mask | (1 << nxt)
                        cand = curr_cost + cost_matrix[last + 1][nxt + 1]
                        if cand < dp.get((nxt_mask, nxt), inf):
                            dp[(nxt_mask, nxt)] = cand
                            parent[(nxt_mask, nxt)] = last

            best_last = min(range(n_stops), key=lambda i: dp.get((full_mask, i), inf))
            order: list[int] = []
            mask = full_mask
            curr = best_last
            while True:
                order.append(curr)
                prev = parent.get((mask, curr))
                if prev is None:
                    break
                mask ^= 1 << curr
                curr = prev
            order.reverse()
            return order

        # Heurística Nearest Neighbor para conjuntos grandes (> 12 paradas)
        remaining = set(range(n_stops))
        order = []
        current_node = 0
        while remaining:
            nxt = min(remaining, key=lambda idx: cost_matrix[current_node][idx + 1])
            order.append(nxt)
            remaining.remove(nxt)
            current_node = nxt + 1
        return order

    def _calculate_fallback_route(self, request: RouteCalculationRequestDTO) -> RouteCalculationResultDTO:
        """Cálculo sintético basado en Haversine cuando Stadia Maps no está accesible."""
        waypoints = list(request.waypoints)

        if request.optimize_waypoint_order:
            ordered_wps: list[WaypointInputDTO] = []
            current_lat = request.start_latitude
            current_lon = request.start_longitude
            remaining = waypoints.copy()

            while remaining:
                nearest_idx = min(
                    range(len(remaining)),
                    key=lambda i: self._haversine(
                        current_lat, current_lon, remaining[i].latitude, remaining[i].longitude
                    ),
                )
                nearest = remaining.pop(nearest_idx)
                ordered_wps.append(nearest)
                current_lat = nearest.latitude
                current_lon = nearest.longitude
        else:
            ordered_wps = waypoints

        total_distance_km = 0.0
        total_duration_seconds = 0
        ordered_stops: list[OptimizedStopDTO] = []

        prev_lat = request.start_latitude
        prev_lon = request.start_longitude

        for i, wp in enumerate(ordered_wps):
            leg_km = self._haversine(prev_lat, prev_lon, wp.latitude, wp.longitude)
            leg_duration = max(30, int((leg_km / 30.0) * 3600))

            total_distance_km += leg_km
            total_duration_seconds += leg_duration

            coords = [
                [round(prev_lon, 6), round(prev_lat, 6)],
                [round(wp.longitude, 6), round(wp.latitude, 6)],
            ]
            leg_geometry = {
                "type": "LineString",
                "coordinates": coords,
                "distance_meters": round(leg_km * 1000.0, 2),
                "duration_seconds": leg_duration,
                "polyline": encode_polyline(coords),
            }

            ordered_stops.append(
                OptimizedStopDTO(
                    codigo_fijo_id=wp.codigo_fijo_id,
                    order_index=i + 1,
                    latitude=wp.latitude,
                    longitude=wp.longitude,
                    leg_distance_km=round(leg_km, 3),
                    leg_duration_seconds=leg_duration,
                    leg_geometry=leg_geometry,
                )
            )

            prev_lat = wp.latitude
            prev_lon = wp.longitude

        all_trip_coords = [[round(request.start_longitude, 6), round(request.start_latitude, 6)]] + [
            [round(s.longitude, 6), round(s.latitude, 6)] for s in ordered_stops
        ]

        return RouteCalculationResultDTO(
            total_distance_km=round(total_distance_km, 3),
            total_duration_seconds=total_duration_seconds,
            encoded_polyline=encode_polyline(all_trip_coords),
            ordered_stops=tuple(ordered_stops),
        )

    @staticmethod
    def _haversine(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        r = 6371.0
        dlat = math.radians(lat2 - lat1)
        dlon = math.radians(lon2 - lon1)
        a = (
            math.sin(dlat / 2.0) ** 2
            + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2.0) ** 2
        )
        c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
        return r * c
