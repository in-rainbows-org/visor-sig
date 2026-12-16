import type { AssignmentDetail } from "./assignment-detail.entity";

/**
 * Entidad de dominio para una asignación dentro del mapa de cobertura semanal.
 * Extiende AssignmentDetail para reutilizar directamente AssignmentDetailCard.
 */
export interface AssignmentCoverageItem extends AssignmentDetail {
  readonly technicianId: string;
  readonly coverageCenterLat: number;
  readonly coverageCenterLng: number;
  readonly coverageRadiusMeters: number;
}

/**
 * Respuesta agregada de cobertura semanal de asignaciones.
 */
export interface WeeklyAssignmentCoverage {
  readonly weekStart: string; // YYYY-MM-DD
  readonly weekEnd: string; // YYYY-MM-DD
  readonly items: readonly AssignmentCoverageItem[];
}

/**
 * Parámetros opcionales para filtrar la cobertura por rango de fechas programadas.
 */
export type AssignmentCoverageFilter = {
  scheduledDateFrom?: string; // YYYY-MM-DD
  scheduledDateTo?: string; // YYYY-MM-DD
};
