import type {
  AssignmentCoverageItem,
  WeeklyAssignmentCoverage,
} from "../../domain/entities/assignment-coverage.entity";
import type {
  AssignmentDetailStatus,
  AssignmentStopDetail,
} from "../../domain/entities/assignment-detail.entity";
import type {
  AssignmentCoverageItemReadDTO,
  AssignmentCoverageStopReadDTO,
  WeeklyAssignmentCoverageReadDTO,
} from "../schemas/assignment-coverage.schemas";

function parseNullableDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function normalizeCoverageStatus(
  status: AssignmentCoverageItemReadDTO["status"]
): AssignmentDetailStatus {
  if (status === "PENDING") return "ASSIGNED";
  return status;
}

export const assignmentCoverageMapper = {
  toStopDomain(dto: AssignmentCoverageStopReadDTO): AssignmentStopDetail {
    return {
      id: dto.id,
      codigoFijoId: dto.codigo_fijo_id,
      fixedCode: dto.fixed_code ?? null,
      name: dto.name ?? null,
      latitude: dto.latitude,
      longitude: dto.longitude,
      orderIndex: dto.order_index,
      status: dto.status,
      inTransitAt: parseNullableDate(dto.in_transit_at),
      arrivedAt: parseNullableDate(dto.arrived_at),
      completedAt: parseNullableDate(dto.completed_at),
      routeGeometry: {},
      coordinates: [],
    };
  },

  toItemDomain(dto: AssignmentCoverageItemReadDTO): AssignmentCoverageItem {
    return {
      id: dto.id,
      technicianId: dto.technician_id,
      technicianName: dto.technician_name ?? null,
      technicianImage: dto.technician_image ?? null,
      scheduledDate: dto.scheduled_date,
      startedAt: parseNullableDate(dto.started_at),
      completedAt: parseNullableDate(dto.completed_at),
      status: normalizeCoverageStatus(dto.status),
      assignmentType: dto.assignment_type,
      totalStops: dto.total_stops,
      completedStops: dto.completed_stops,
      totalDistanceKm: dto.total_distance_km,
      startLatitude: dto.start_latitude,
      startLongitude: dto.start_longitude,
      coverageCenterLat: dto.coverage_center_lat,
      coverageCenterLng: dto.coverage_center_lng,
      coverageRadiusMeters: dto.coverage_radius_meters,
      stops: dto.stops.map((stop) => assignmentCoverageMapper.toStopDomain(stop)),
    };
  },

  toWeeklyCoverage(dto: WeeklyAssignmentCoverageReadDTO): WeeklyAssignmentCoverage {
    return {
      weekStart: dto.week_start,
      weekEnd: dto.week_end,
      items: dto.items.map((item) => assignmentCoverageMapper.toItemDomain(item)),
    };
  },
};
