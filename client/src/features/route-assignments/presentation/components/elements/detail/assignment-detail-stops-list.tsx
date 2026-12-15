"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Calendar, CheckCircle2, Inbox } from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  AssignmentStopDetail,
  AssignmentStopStatus,
} from "@/features/route-assignments/domain/entities/assignment-detail.entity";
import type { StopsFilterOption } from "@/features/route-assignments/domain/entities/assignment-execution.entity";
import { TechnicianStopsFilterTabs } from "../technician-portal/technician-stops-filter-tabs";

export type AssignmentDetailStopsListProps = {
  stops: readonly AssignmentStopDetail[];
  selectedStop: AssignmentStopDetail | null;
  onSelectStop?: (stop: AssignmentStopDetail) => void;
};

const STOPS_TAB_ORDER: Record<StopsFilterOption, number> = {
  PENDING: 0,
  FAILED: 1,
  COMPLETED: 2,
};

const filteredListVariants = {
  initial: (direction: number) => ({
    opacity: 0,
    x: direction * 18,
  }),
  animate: {
    opacity: 1,
    x: 0,
    transition: {
      duration: 0.22,
      ease: [0.22, 1, 0.36, 1] as const,
      staggerChildren: 0.04,
    },
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction * -18,
    transition: {
      duration: 0.16,
      ease: [0.4, 0, 1, 1] as const,
    },
  }),
};

const filteredStopItemVariants = {
  initial: {
    opacity: 0,
    y: 10,
    scale: 0.985,
  },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.22,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  },
  exit: {
    opacity: 0,
    y: -6,
    scale: 0.985,
    transition: {
      duration: 0.14,
      ease: [0.4, 0, 1, 1] as const,
    },
  },
};

function normalizeStopStatus(status: AssignmentStopStatus): AssignmentStopStatus {
  return (status ? String(status).toUpperCase().trim() : "PENDING") as AssignmentStopStatus;
}

function formatTime(date: Date | null): string {
  if (!date) return "--";
  try {
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");
    return `${hours}:${minutes}`;
  } catch {
    return "--";
  }
}

interface StopCardVisuals {
  readonly cardClassName: string;
  readonly orderBadgeClassName: string;
  readonly codeClassName: string;
  readonly titleClassName: string;
  readonly dividerClassName: string;
  readonly timeBoxClassName: string;
}

function getStopCardVisuals(
  status: AssignmentStopStatus,
  isSelected: boolean
): StopCardVisuals {
  const normalized = normalizeStopStatus(status);

  if (normalized === "IN_TRANSIT") {
    return {
      cardClassName: isSelected
        ? "bg-[#e7ddff]"
        : "bg-[#f2ecff] hover:bg-[#ebe2ff]",
      orderBadgeClassName: "bg-[#6d28d9] text-white",
      codeClassName: "text-[#5b21b6]/75",
      titleClassName: "text-[#2e1065]",
      dividerClassName: "border-[#dfd2ff]/70",
      timeBoxClassName: "bg-white/80",
    };
  }

  if (normalized === "ARRIVED") {
    return {
      cardClassName: isSelected
        ? "bg-[#fdebc8]"
        : "bg-[#fef6e4] hover:bg-[#fdefd2]",
      orderBadgeClassName: "bg-amber-500 text-white",
      codeClassName: "text-amber-800/75",
      titleClassName: "text-amber-950",
      dividerClassName: "border-amber-200/60",
      timeBoxClassName: "bg-white/80",
    };
  }

  return {
    cardClassName: isSelected
      ? "bg-blue-100/75"
      : "bg-slate-100/75 hover:bg-slate-200/60",
    orderBadgeClassName: isSelected
      ? "bg-blue-600 text-white"
      : "bg-[#0e4dcb] text-white",
    codeClassName: "text-slate-500",
    titleClassName: "text-slate-900",
    dividerClassName: "border-slate-200/60",
    timeBoxClassName: "bg-white/80",
  };
}

function StopStatusBadge({ status }: { status: AssignmentStopStatus }) {
  const normalized = normalizeStopStatus(status);
  switch (normalized) {
    case "COMPLETED":
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-bold bg-emerald-50 text-emerald-700 border-0 shadow-none shrink-0">
          <span className="size-1.5 rounded-full bg-emerald-500 shrink-0" />
          <span>Completa</span>
        </span>
      );
    case "ARRIVED":
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-bold bg-white/85 text-amber-800 border-0 shadow-none shrink-0">
          <span className="size-1.5 rounded-full bg-amber-500 shrink-0" />
          <span>En proceso</span>
        </span>
      );
    case "IN_TRANSIT":
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-bold bg-white/85 text-[#5b21b6] border-0 shadow-none shrink-0">
          <span className="size-1.5 rounded-full bg-[#7c3aed] shrink-0" />
          <span>En tránsito</span>
        </span>
      );
    case "FAILED":
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-bold bg-rose-50 text-rose-700 border-0 shadow-none shrink-0">
          <span className="size-1.5 rounded-full bg-rose-500 shrink-0" />
          <span>Fallida</span>
        </span>
      );
    case "PENDING":
    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-bold bg-slate-100 text-slate-600 border-0 shadow-none shrink-0">
          <span className="size-1.5 rounded-full bg-slate-400 shrink-0" />
          <span>Pendiente</span>
        </span>
      );
  }
}

export function AssignmentDetailStopsList({
  stops,
  selectedStop,
  onSelectStop,
}: AssignmentDetailStopsListProps) {
  const [activeTab, setActiveTab] = useState<StopsFilterOption>("PENDING");
  const [tabDirection, setTabDirection] = useState<number>(1);

  const handleChangeTab = (nextTab: StopsFilterOption) => {
    if (nextTab === activeTab) return;
    setTabDirection(STOPS_TAB_ORDER[nextTab] > STOPS_TAB_ORDER[activeTab] ? 1 : -1);
    setActiveTab(nextTab);
  };

  if (stops.length === 0) {
    return (
      <div className="pt-2 text-center py-6 text-xs text-slate-400">
        No hay paradas registradas en esta asignación.
      </div>
    );
  }

  let filteredStops: AssignmentStopDetail[] = [];
  let emptySubtext = "";

  if (activeTab === "PENDING") {
    filteredStops = stops.filter((s) => {
      const normalized = normalizeStopStatus(s.status);
      return normalized !== "COMPLETED" && normalized !== "FAILED";
    });
    emptySubtext = "Todas las paradas han sido concluidas.";
  } else if (activeTab === "FAILED") {
    filteredStops = stops.filter((s) => normalizeStopStatus(s.status) === "FAILED");
    emptySubtext = "No se registran visitas fallidas en esta ruta.";
  } else {
    filteredStops = stops.filter((s) => normalizeStopStatus(s.status) === "COMPLETED");
    emptySubtext = "Aún no se han completado paradas con éxito.";
  }

  return (
    <div className="pt-1 space-y-2.5 shrink-0 flex flex-col">
      <div className="flex items-center justify-between px-0.5 shrink-0">
        <h5 className="text-xs font-bold text-slate-800 tracking-tight">
          Detalle de paradas
        </h5>
      </div>

      {/* Switch de pestañas (Pendientes / Fallidas / Completadas) */}
      <TechnicianStopsFilterTabs
        activeTab={activeTab}
        onChangeTab={handleChangeTab}
        stops={stops}
      />

      {/* Contenedor ampliado de paradas con scroll interno y transiciones por pestaña */}
      <div className="min-h-[140px] max-h-[390px] overflow-y-auto overflow-x-clip pr-1 scrollbar-thin scrollbar-thumb-slate-200">
        <AnimatePresence mode="wait" initial={false} custom={tabDirection}>
          {filteredStops.length === 0 ? (
            <motion.div
              key={`${activeTab}-empty`}
              custom={tabDirection}
              variants={filteredListVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="flex flex-col items-center justify-center py-8 px-4 text-center rounded-2xl bg-slate-50 border-0 select-none"
            >
              <div className="size-11 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-2">
                <Inbox className="size-5 stroke-[1.8]" />
              </div>
              <p className="text-xs font-medium text-slate-600">
                No hay paradas en este estado
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">{emptySubtext}</p>
            </motion.div>
          ) : (
            <motion.div
              key={`${activeTab}-list`}
              custom={tabDirection}
              variants={filteredListVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="space-y-2.5"
            >
              {filteredStops.map((stop) => {
                const isSelected = selectedStop?.id === stop.id;
                const normalizedStatus = normalizeStopStatus(stop.status);
                const visuals = getStopCardVisuals(normalizedStatus, isSelected);

                let llegadaLabel = "Llegada:";
                let llegadaText = "--";
                let completadoText = "--";

                if (normalizedStatus === "COMPLETED") {
                  llegadaText = formatTime(stop.arrivedAt ?? stop.inTransitAt);
                  completadoText = formatTime(stop.completedAt);
                } else if (normalizedStatus === "IN_TRANSIT") {
                  llegadaLabel = "Ida:";
                  llegadaText = formatTime(stop.inTransitAt);
                  completadoText = "--";
                } else if (normalizedStatus === "ARRIVED") {
                  llegadaLabel = "Llegada:";
                  llegadaText = formatTime(stop.arrivedAt ?? stop.inTransitAt);
                  completadoText = "--";
                } else if (normalizedStatus === "FAILED") {
                  llegadaText = formatTime(stop.arrivedAt ?? stop.inTransitAt);
                  completadoText = formatTime(stop.completedAt);
                }

                return (
                  <motion.div key={stop.id} variants={filteredStopItemVariants}>
                    <div
                      onClick={() => onSelectStop?.(stop)}
                      className={cn(
                        "w-full rounded-2xl p-3 sm:p-3.5 border-0 shadow-none outline-none ring-0 transition-colors duration-300 cursor-pointer select-none space-y-2.5",
                        visuals.cardClassName
                      )}
                    >
                      {/* 1. Código fijo arriba (con número de orden de parada) */}
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            "size-6 rounded-full font-bold text-[11px] flex items-center justify-center shrink-0 transition-colors",
                            visuals.orderBadgeClassName
                          )}
                        >
                          {stop.orderIndex}
                        </span>
                        <span
                          className={cn(
                            "text-[11px] font-bold font-mono tracking-tight transition-colors",
                            visuals.codeClassName
                          )}
                        >
                          Código #{stop.fixedCode ?? "S/C"}
                        </span>
                      </div>

                      {/* 2. Parte superior: Debajo el name (1 o 2 filas máx) y a la derecha el status */}
                      <div className="flex items-start justify-between gap-2.5">
                        <h6
                          className={cn(
                            "text-xs sm:text-[13px] font-bold leading-snug line-clamp-2 break-words flex-1 min-w-0 transition-colors",
                            visuals.titleClassName
                          )}
                        >
                          {stop.name || "Sin titular registrado"}
                        </h6>
                        <div className="shrink-0 pt-0.5">
                          <StopStatusBadge status={normalizedStatus} />
                        </div>
                      </div>

                      {/* 3. Fila inferior: Llegada y fin en dos columnas */}
                      <div
                        className={cn(
                          "grid grid-cols-2 gap-2 pt-2 border-t transition-colors",
                          visuals.dividerClassName
                        )}
                      >
                        <div
                          className={cn(
                            "flex items-center gap-2 rounded-xl px-2.5 py-1.5 border-0 shadow-none",
                            visuals.timeBoxClassName
                          )}
                        >
                          <Calendar className="size-3.5 sm:size-4 text-slate-400 shrink-0" />
                          <div className="flex items-baseline gap-1.5 min-w-0">
                            <span className="text-[11px] sm:text-xs text-slate-500 font-medium">
                              {llegadaLabel}
                            </span>
                            <span className="text-xs sm:text-[13px] font-bold text-slate-800 font-mono truncate">
                              {llegadaText}
                            </span>
                          </div>
                        </div>

                        <div
                          className={cn(
                            "flex items-center gap-2 rounded-xl px-2.5 py-1.5 border-0 shadow-none",
                            visuals.timeBoxClassName
                          )}
                        >
                          <CheckCircle2 className="size-3.5 sm:size-4 text-emerald-600/90 shrink-0" />
                          <div className="flex items-baseline gap-1.5 min-w-0">
                            <span className="text-[11px] sm:text-xs text-slate-500 font-medium">
                              Fin:
                            </span>
                            <span className="text-xs sm:text-[13px] font-bold text-slate-800 font-mono truncate">
                              {completadoText}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default AssignmentDetailStopsList;
