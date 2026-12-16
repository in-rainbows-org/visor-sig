"use client";

import React from "react";
import { cn } from "@/lib/utils";

export type AssignmentDetailProgressProps = {
  totalStops: number;
  completedStops?: number;
  stops?: readonly { status: string }[];
  className?: string;
  title?: string;
  titleClassName?: string;
  compact?: boolean;
};

export function AssignmentDetailProgress({
  totalStops,
  completedStops = 0,
  stops,
  className,
  title = "Progreso de la asignación",
  titleClassName,
  compact = false,
}: AssignmentDetailProgressProps) {
  // Se cuentan únicamente las paradas en estado COMPLETED o FAILED
  const effectiveCompleted = stops
    ? stops.filter(
        (s) =>
          s.status?.toUpperCase() === "COMPLETED" ||
          s.status?.toUpperCase() === "FAILED"
      ).length
    : completedStops;

  const effectiveTotal = stops && stops.length > 0 ? stops.length : totalStops;

  const percentage =
    effectiveTotal > 0
      ? Math.min(100, Math.round((effectiveCompleted / effectiveTotal) * 100))
      : 0;

  return (
    <div
      className={cn(
        "shrink-0 transition-all duration-300",
        compact ? "pt-0 space-y-1.5" : "pt-1.5 space-y-2",
        className
      )}
    >
      {/* Fila de Título y Conteo */}
      <div className="flex items-center justify-between text-xs">
        <h5 className={cn("font-semibold text-slate-800 tracking-tight", titleClassName)}>
          {title}
        </h5>
        <span className="font-medium text-slate-500 text-[11px] sm:text-xs">
          {effectiveCompleted} de {effectiveTotal} completadas
        </span>
      </div>

      {/* Barra de Progreso que crece de izquierda a derecha con porcentaje blanco centrado únicamente dentro del espacio verde */}
      <div
        className={cn(
          "w-full bg-slate-100 rounded-full overflow-hidden p-0.5 border-0 shadow-none relative flex items-center justify-start transition-all duration-300",
          compact ? "h-6" : "h-7 sm:h-[30px]"
        )}
      >
        {percentage === 0 && (
          <span
            className={cn(
              "absolute inset-0 flex items-center justify-center text-slate-600 font-semibold select-none tracking-tight",
              compact ? "text-[11px]" : "text-xs sm:text-sm"
            )}
          >
            0%
          </span>
        )}
        <div
          className={cn(
            "h-full bg-emerald-500 rounded-full transition-all duration-500 ease-out flex items-center justify-center overflow-hidden z-10",
            percentage > 0 ? "min-w-[40px]" : "w-0 min-w-0"
          )}
          style={{ width: `${percentage}%` }}
        >
          {percentage > 0 && (
            <span
              className={cn(
                "text-white font-semibold leading-none select-none tracking-tight px-1.5 whitespace-nowrap",
                compact ? "text-[11px]" : "text-xs sm:text-sm"
              )}
            >
              {percentage}%
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export default AssignmentDetailProgress;
