import { z } from "zod";

/**
 * Esquema de validación para una parada dentro de la respuesta de cobertura semanal.
 */
export const assignmentCoverageStopReadSchema = z.object({
  id: z.string(),
  codigo_fijo_id: z.string(),
  fixed_code: z.number().nullable().optional(),
  name: z.string().nullable().optional(),
  latitude: z.number(),
  longitude: z.number(),
  order_index: z.number().int().positive(),
  status: z.enum(["PENDING", "IN_TRANSIT", "ARRIVED", "COMPLETED", "FAILED"]),
  in_transit_at: z.string().nullable().optional(),
  arrived_at: z.string().nullable().optional(),
  completed_at: z.string().nullable().optional(),
});

/**
 * Esquema de validación para una asignación con circunferencia de cobertura.
 */
export const assignmentCoverageItemReadSchema = z.object({
  id: z.string(),
  technician_id: z.string(),
  technician_name: z.string().nullable().optional(),
  technician_image: z.string().nullable().optional(),
  scheduled_date: z.string(),
  started_at: z.string().nullable().optional(),
  completed_at: z.string().nullable().optional(),
  status: z.enum(["ASSIGNED", "PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"]),
  assignment_type: z.enum(["CUT", "RECONNECTION"]),
  total_stops: z.number().int().nonnegative(),
  completed_stops: z.number().int().nonnegative(),
  total_distance_km: z.number().nonnegative(),
  start_latitude: z.number(),
  start_longitude: z.number(),
  coverage_center_lat: z.number(),
  coverage_center_lng: z.number(),
  coverage_radius_meters: z.number().positive(),
  stops: z.array(assignmentCoverageStopReadSchema),
});

/**
 * Esquema de validación para GET /api/route-assignments/assignments/coverage.
 */
export const weeklyAssignmentCoverageReadSchema = z.object({
  week_start: z.string(),
  week_end: z.string(),
  items: z.array(assignmentCoverageItemReadSchema),
});

export type AssignmentCoverageStopReadDTO = z.infer<typeof assignmentCoverageStopReadSchema>;
export type AssignmentCoverageItemReadDTO = z.infer<typeof assignmentCoverageItemReadSchema>;
export type WeeklyAssignmentCoverageReadDTO = z.infer<typeof weeklyAssignmentCoverageReadSchema>;
