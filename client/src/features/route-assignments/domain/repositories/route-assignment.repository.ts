import type {
  ApiActionResult,
  ApiMaybeResult,
  ApiResult,
} from "@/features/shared/domain/types/api-results";
import type {
  AssignmentCoverageFilter,
  WeeklyAssignmentCoverage,
} from "../entities/assignment-coverage.entity";
import type { AssignmentDetail } from "../entities/assignment-detail.entity";
import type { CompleteStopInput, CompletedStopResult } from "../entities/assignment-execution.entity";
import type {
  PaginatedRouteAssignments,
  RouteAssignmentFilter,
} from "../entities/route-assignment.entity";

import type { RouteTechnicianOption } from "../entities/route-technician.entity";
import type { CalculatedRoute, RouteServiceType } from "../entities/route-wizard.entity";

export type CalculateRouteRequestParams = {
  startLatitude: number;
  startLongitude: number;
  optimizeWaypointOrder?: boolean;
  waypoints: {
    codigoFijoId: string;
    latitude: number;
    longitude: number;
  }[];
};

export type CreateAssignmentStopParams = {
  codigoFijoId: string;
  orderIndex: number;
  targetStatus: number;
  currentStatus: number;
  routeGeometry?: Record<string, unknown> | string | null;
};

export type CreateAssignmentRequestParams = {
  technicianId: string;
  assignmentType: RouteServiceType;
  scheduledDate: string; // YYYY-MM-DD
  startLatitude: number;
  startLongitude: number;
  totalDistanceKm: number;
  coverageCenterLat?: number | null;
  coverageCenterLng?: number | null;
  coverageRadiusMeters?: number | null;
  stops: CreateAssignmentStopParams[];
};

export type CreatedAssignmentResult = {
  id: string;
  technicianId: string;
  status: string;
  scheduledDate: string;
};

export interface RouteAssignmentRepository {
  /**
   * Obtiene la lista paginada de asignaciones con filtros opcionales.
   */
  getAssignments(filter?: RouteAssignmentFilter): Promise<ApiResult<PaginatedRouteAssignments>>;

  /**
   * Obtiene el listado de técnicos del sistema para selectores de asignación.
   */
  getTechnicians(): Promise<ApiResult<RouteTechnicianOption[]>>;

  /**
   * Calcula y optimiza la ruta vial a través del backend / OSRM.
   */
  calculateRoute(params: CalculateRouteRequestParams): Promise<ApiResult<CalculatedRoute>>;

  /**
   * Crea y persiste atómicamente una asignación de ruta con sus paradas.
   */
  createAssignment(params: CreateAssignmentRequestParams): Promise<ApiResult<CreatedAssignmentResult>>;

  /**
   * Obtiene el listado de áreas de cobertura de asignaciones para la semana actual o un rango dado.
   */
  getAssignmentsCoverage(
    filter?: AssignmentCoverageFilter
  ): Promise<ApiResult<WeeklyAssignmentCoverage>>;

  /**
   * Obtiene el detalle integral de una asignación específica por su ID.
   */
  getAssignmentDetail(id: string): Promise<ApiMaybeResult<AssignmentDetail>>;

  /**
   * Inicia formalmente la jornada de trabajo de la asignación.
   */
  startAssignment(assignmentId: string, startedAt?: Date | string | null): Promise<ApiActionResult>;

  /**
   * Marca el inicio de traslado hacia una parada.
   */
  startStopTransit(assignmentId: string, stopId: string): Promise<ApiActionResult>;

  /**
   * Notifica el arribo al predio de la parada.
   */
  arriveAtStop(assignmentId: string, stopId: string): Promise<ApiActionResult>;

  /**
   * Concluye la visita a una parada como exitosa o fallida.
   */
  completeStop(
    assignmentId: string,
    stopId: string,
    data: CompleteStopInput
  ): Promise<ApiResult<CompletedStopResult>>;
}

