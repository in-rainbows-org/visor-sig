import { API_BASE_URL } from "@/features/shared/config/api.config";
import type {
  ApiActionResult,
  ApiMaybeResult,
  ApiResult,
} from "@/features/shared/domain/types/api-results";
import {
  apiRequestData,
  apiRequestFormData,
  apiRequestMaybeData,
  apiRequestStatus,
} from "@/features/shared/infrastructure/http/api-client";
import type {
  AssignmentCoverageFilter,
  WeeklyAssignmentCoverage,
} from "../../domain/entities/assignment-coverage.entity";
import type { AssignmentDetail } from "../../domain/entities/assignment-detail.entity";
import type { CompleteStopInput, CompletedStopResult } from "../../domain/entities/assignment-execution.entity";
import type {
  PaginatedRouteAssignments,
  RouteAssignmentFilter,
} from "../../domain/entities/route-assignment.entity";
import type { RouteTechnicianOption } from "../../domain/entities/route-technician.entity";
import type { CalculatedRoute } from "../../domain/entities/route-wizard.entity";
import type {
  CalculateRouteRequestParams,
  CreateAssignmentRequestParams,
  CreatedAssignmentResult,
  RouteAssignmentRepository,
} from "../../domain/repositories/route-assignment.repository";
import { assignmentCoverageMapper } from "../mappers/assignment-coverage.mapper";
import { AssignmentDetailMapper } from "../mappers/assignment-detail.mapper";
import { routeAssignmentMapper } from "../mappers/route-assignment.mapper";
import { weeklyAssignmentCoverageReadSchema } from "../schemas/assignment-coverage.schemas";
import {
  assignmentDetailReadSchema,
  completedAssignmentStopReadSchema,
} from "../schemas/assignment-detail.schemas";
import {
  calculateRouteReadSchema,
  createdAssignmentReadSchema,
  paginatedAssignmentsReadSchema,
  techniciansListReadSchema,
} from "../schemas/route-assignment.schemas";

export class RouteAssignmentRepositoryImpl implements RouteAssignmentRepository {
  private readonly baseUrl = `${API_BASE_URL}/api/route-assignments`;

  async getAssignments(
    filter?: RouteAssignmentFilter
  ): Promise<ApiResult<PaginatedRouteAssignments>> {
    const url = new URL(`${this.baseUrl}/assignments`);
    url.searchParams.set("page", String(filter?.page ?? 1));
    url.searchParams.set("page_size", String(filter?.pageSize ?? 10));

    if (filter?.technicianId && filter.technicianId.trim().length > 0) {
      url.searchParams.set("technician_id", filter.technicianId.trim());
    }
    if (filter?.scheduledDateFrom && filter.scheduledDateFrom.trim().length > 0) {
      url.searchParams.set("scheduled_date_from", filter.scheduledDateFrom.trim());
    }
    if (filter?.scheduledDateTo && filter.scheduledDateTo.trim().length > 0) {
      url.searchParams.set("scheduled_date_to", filter.scheduledDateTo.trim());
    }

    return apiRequestData({
      url: url.toString(),
      method: "GET",
      responseSchema: paginatedAssignmentsReadSchema,
      fallbackMessage: "No se pudieron obtener las asignaciones de rutas.",
      mapData: (data) => routeAssignmentMapper.toPaginatedAssignments(data),
    });
  }

  async getTechnicians(): Promise<ApiResult<RouteTechnicianOption[]>> {
    const url = `${this.baseUrl}/technicians`;

    return apiRequestData({
      url,
      method: "GET",
      responseSchema: techniciansListReadSchema,
      fallbackMessage: "No se pudo obtener el listado de técnicos.",
      mapData: (data) => routeAssignmentMapper.toTechniciansList(data),
    });
  }

  async calculateRoute(
    params: CalculateRouteRequestParams
  ): Promise<ApiResult<CalculatedRoute>> {
    const url = `${this.baseUrl}/routes/calculate`;
    const payload = routeAssignmentMapper.toCalculateApiRequest(params);

    return apiRequestData({
      url,
      method: "POST",
      body: payload,
      responseSchema: calculateRouteReadSchema,
      fallbackMessage: "No se pudo calcular la ruta con el proveedor de navegación.",
      mapData: (data) => routeAssignmentMapper.toCalculatedRoute(data),
    });
  }

  async createAssignment(
    params: CreateAssignmentRequestParams
  ): Promise<ApiResult<CreatedAssignmentResult>> {
    const url = `${this.baseUrl}/assignments`;
    const payload = routeAssignmentMapper.toCreateAssignmentApiRequest(params);

    return apiRequestData({
      url,
      method: "POST",
      body: payload,
      responseSchema: createdAssignmentReadSchema,
      fallbackMessage: "No se pudo registrar la asignación de ruta.",
      mapData: (data) => ({
        id: data.id,
        technicianId: data.technician_id,
        status: data.status,
        scheduledDate: data.scheduled_date,
      }),
    });
  }

  async getAssignmentsCoverage(
    filter?: AssignmentCoverageFilter
  ): Promise<ApiResult<WeeklyAssignmentCoverage>> {
    const url = new URL(`${this.baseUrl}/assignments/coverage`);

    if (filter?.scheduledDateFrom && filter.scheduledDateFrom.trim().length > 0) {
      url.searchParams.set("scheduled_date_from", filter.scheduledDateFrom.trim());
    }
    if (filter?.scheduledDateTo && filter.scheduledDateTo.trim().length > 0) {
      url.searchParams.set("scheduled_date_to", filter.scheduledDateTo.trim());
    }

    return apiRequestData({
      url: url.toString(),
      method: "GET",
      responseSchema: weeklyAssignmentCoverageReadSchema,
      fallbackMessage: "No se pudo obtener la cobertura semanal de asignaciones.",
      mapData: (data) => assignmentCoverageMapper.toWeeklyCoverage(data),
    });
  }

  async getAssignmentDetail(id: string): Promise<ApiMaybeResult<AssignmentDetail>> {
    const url = `${this.baseUrl}/assignments/${encodeURIComponent(id)}`;

    return apiRequestMaybeData({
      url,
      method: "GET",
      responseSchema: assignmentDetailReadSchema,
      fallbackMessage: "No se pudo obtener el detalle de la asignación.",
      mapData: (data) => AssignmentDetailMapper.toDomain(data),
    });
  }

  async startAssignment(
    assignmentId: string,
    startedAt?: Date | string | null
  ): Promise<ApiActionResult> {
    const url = `${this.baseUrl}/assignments/${encodeURIComponent(assignmentId)}/start`;
    const startedAtIso =
      startedAt instanceof Date
        ? startedAt.toISOString()
        : typeof startedAt === "string" && startedAt.trim()
        ? startedAt.trim()
        : undefined;

    return apiRequestStatus({
      url,
      method: "POST",
      ...(startedAtIso ? { body: { started_at: startedAtIso } } : {}),
      fallbackMessage: "No se pudo iniciar la asignación de ruta.",
    });
  }

  async startStopTransit(assignmentId: string, stopId: string): Promise<ApiActionResult> {
    const url = `${this.baseUrl}/assignments/${encodeURIComponent(assignmentId)}/stops/${encodeURIComponent(stopId)}/transit`;
    return apiRequestStatus({
      url,
      method: "POST",
      fallbackMessage: "No se pudo iniciar el traslado hacia la parada.",
    });
  }

  async arriveAtStop(assignmentId: string, stopId: string): Promise<ApiActionResult> {
    const url = `${this.baseUrl}/assignments/${encodeURIComponent(assignmentId)}/stops/${encodeURIComponent(stopId)}/arrive`;
    return apiRequestStatus({
      url,
      method: "POST",
      fallbackMessage: "No se pudo registrar el arribo a la parada.",
    });
  }

  async completeStop(
    assignmentId: string,
    stopId: string,
    data: CompleteStopInput
  ): Promise<ApiResult<CompletedStopResult>> {
    const url = `${this.baseUrl}/assignments/${encodeURIComponent(assignmentId)}/stops/${encodeURIComponent(stopId)}/complete`;

    const formData = new FormData();
    formData.append("status", data.status);
    if (data.observation && data.observation.trim()) {
      formData.append("observation", data.observation.trim());
    }
    if (data.meterReading && data.meterReading.trim()) {
      formData.append("meter_reading", data.meterReading.trim());
    }
    if (data.evidenceFile) {
      formData.append("file", data.evidenceFile);
    }
    if (data.evidencePhotoUrl && data.evidencePhotoUrl.trim()) {
      formData.append("evidence_photo_url", data.evidencePhotoUrl.trim());
    }
    const appendOptionalDate = (key: string, value: Date | string | null | undefined) => {
      if (!value) return;
      const iso = value instanceof Date ? value.toISOString() : value.trim();
      if (iso) {
        formData.append(key, iso);
      }
    };
    appendOptionalDate("in_transit_at", data.inTransitAt);
    appendOptionalDate("arrived_at", data.arrivedAt);
    appendOptionalDate("completed_at", data.completedAt);

    return apiRequestFormData({
      url,
      method: "POST",
      body: formData,
      responseSchema: completedAssignmentStopReadSchema,
      fallbackMessage: "No se pudo concluir la visita a la parada.",
      mapData: (dto): CompletedStopResult => ({
        id: dto.id,
        status: dto.status,
        completedAt: dto.completed_at ? new Date(dto.completed_at) : new Date(),
        meterReading: dto.meter_reading ?? null,
        observation: dto.observation ?? null,
        evidencePhotoUrl: dto.evidence_photo_url ?? null,
      }),
    });
  }
}

export const routeAssignmentRepository = new RouteAssignmentRepositoryImpl();
