"use client";

import React, { useState } from "react";
import Link from "next/link";
import { LayoutGroup, motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Maximize2,
  Minimize2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  AssignmentDetail,
  AssignmentDetailStatus,
  AssignmentStopDetail,
} from "@/features/route-assignments/domain/entities/assignment-detail.entity";
import {
  AssignmentDetailMetrics,
  AssignmentDetailSummary,
} from "./assignment-detail-summary";
import { AssignmentDetailProgress } from "./assignment-detail-progress";
import { AssignmentDetailStopsList } from "./assignment-detail-stops-list";

const PANEL_LAYOUT_TRANSITION = {
  duration: 0.32,
  ease: [0.22, 1, 0.36, 1] as const,
};

export type AssignmentDetailCardProps = {
  assignment: AssignmentDetail;
  selectedStop?: AssignmentStopDetail | null;
  onSelectStop?: (stop: AssignmentStopDetail) => void;
  showBackButton?: boolean;
  backHref?: string;
  backLabel?: string;
  className?: string;
  cardClassName?: string;
  layout?: "floating" | "sheet";
  showMetricsCards?: boolean;
  showScheduledDate?: boolean;
  twoColumnTechnicianDate?: boolean;
  headerExtra?: React.ReactNode;
  onClose?: () => void;
  customStopsList?: React.ReactNode;
  children?: React.ReactNode;
};

function StatusBadge({ status }: { status: AssignmentDetailStatus }) {
  switch (status) {
    case "COMPLETED":
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border-0 shadow-none">
          <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
          <span>Completada</span>
        </span>
      );
    case "IN_PROGRESS":
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border-0 shadow-none">
          <span className="inline-flex rounded-full size-2 bg-amber-500 shrink-0" />
          <span>En Proceso</span>
        </span>
      );
    case "CANCELLED":
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border-0 shadow-none">
          <AlertCircle className="size-3.5 text-rose-500 shrink-0" />
          <span>Cancelada</span>
        </span>
      );
    case "ASSIGNED":
    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border-0 shadow-none">
          <Clock className="size-3.5 text-blue-600 shrink-0" />
          <span>Asignada</span>
        </span>
      );
  }
}

export function AssignmentDetailCard({
  assignment,
  selectedStop = null,
  onSelectStop,
  showBackButton = true,
  backHref = "/asignacion-rutas",
  backLabel = "Volver a asignaciones",
  className = "",
  cardClassName = "",
  layout = "floating",
  showMetricsCards = true,
  showScheduledDate = true,
  twoColumnTechnicianDate = false,
  headerExtra,
  onClose,
  customStopsList,
  children,
}: AssignmentDetailCardProps) {
  const isSheet = layout === "sheet";
  const [isStopsExpanded, setIsStopsExpanded] = useState<boolean>(false);
  const isCompactSummary = isStopsExpanded && !isSheet;

  return (
    <LayoutGroup>
      <div
        className={cn(
          isSheet
            ? "flex flex-col gap-3 w-full h-full min-h-0 overflow-y-auto p-3 bg-slate-100/80 select-none overscroll-contain scrollbar-thin scrollbar-thumb-slate-200"
            : "hidden lg:flex absolute lg:left-[88px] xl:left-[96px] lg:w-[390px] xl:w-[428px] 2xl:w-[468px] top-[93px] bottom-4 z-[1000] pointer-events-none flex-col gap-3 bg-transparent select-none",
          className
        )}
      >
        {/* Card 1: Resumen (se compacta suavemente al expandir Paradas) */}
        <motion.section
          layout
          transition={PANEL_LAYOUT_TRANSITION}
          style={{ borderRadius: 16 }}
          aria-label="Resumen de asignación"
          className={cn(
            "pointer-events-auto shrink-0 bg-white border-0 shadow-none px-4 xl:px-5 2xl:px-6 overflow-hidden transition-[padding] duration-300",
            isCompactSummary ? "pt-3 pb-3" : "pt-3.5 pb-4",
            cardClassName
          )}
        >
          <motion.div
            layout="position"
            transition={PANEL_LAYOUT_TRANSITION}
          >
            {showBackButton && (
              <Link
                href={backHref}
                className={cn(
                  "hidden lg:inline-flex rounded-full text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200/80 border-0 shadow-none items-center gap-1.5 transition active:scale-95 cursor-pointer",
                  isCompactSummary ? "h-7 px-2.5" : "h-8 px-3"
                )}
              >
                <ArrowLeft className="size-3.5 stroke-[2.5]" />
                <span>{backLabel}</span>
              </Link>
            )}

            <div
              className={cn(
                "flex items-center justify-between gap-3",
                showBackButton
                  ? isCompactSummary
                    ? "mt-1 lg:mt-1.5"
                    : "mt-1 lg:mt-2"
                  : "mt-0"
              )}
            >
              <h3 className="text-lg font-bold text-slate-900 tracking-tight">
                Resumen
              </h3>
              <div className="flex items-center gap-2 shrink-0">
                {headerExtra}
                <StatusBadge status={assignment.status} />
                {onClose && (
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Cerrar detalle"
                    title="Cerrar detalle"
                    className="size-8 rounded-full flex items-center justify-center bg-slate-100 hover:bg-slate-200/80 active:scale-95 text-slate-600 transition-all cursor-pointer border-0"
                  >
                    <X className="size-4 stroke-[2.4]" />
                  </button>
                )}
              </div>
            </div>
          </motion.div>

          <div
            className={cn(
              "transition-[padding] duration-300",
              isCompactSummary ? "pt-2 space-y-2" : "pt-2.5 space-y-2.5"
            )}
          >
            <AssignmentDetailSummary
              technicianName={assignment.technicianName}
              technicianImage={assignment.technicianImage}
              scheduledDate={assignment.scheduledDate}
              assignmentType={assignment.assignmentType}
              totalStops={assignment.totalStops}
              totalDistanceKm={assignment.totalDistanceKm}
              status={assignment.status}
              showMetricsCards={false}
              showScheduledDate={showScheduledDate}
              twoColumnTechnicianDate={twoColumnTechnicianDate}
              compact={isCompactSummary}
            />

            <motion.div layout="position" transition={PANEL_LAYOUT_TRANSITION}>
              <AssignmentDetailProgress
                totalStops={assignment.totalStops}
                completedStops={assignment.completedStops}
                stops={assignment.stops}
                compact={isCompactSummary}
                className={isCompactSummary ? "pt-0" : "pt-0.5"}
              />
            </motion.div>
          </div>
        </motion.section>

        {/* Card 2: Paradas (crece suavemente hacia arriba al pulsar "Ver más") */}
        <motion.section
          layout
          transition={PANEL_LAYOUT_TRANSITION}
          style={{ borderRadius: 16 }}
          aria-label="Paradas de la asignación"
          className={cn(
            "pointer-events-auto bg-white border-0 shadow-none px-4 xl:px-5 2xl:px-6 pt-3.5 pb-4 flex flex-col",
            isSheet ? "shrink-0" : "flex-1 min-h-0 overflow-hidden",
            cardClassName
          )}
        >
          <motion.div
            layout="position"
            transition={PANEL_LAYOUT_TRANSITION}
            className="shrink-0 flex items-center justify-between gap-2"
          >
            <h3 className="text-lg font-bold text-slate-900 tracking-tight">
              Paradas
            </h3>

            {!isSheet && (
              <button
                type="button"
                onClick={() => setIsStopsExpanded((prev) => !prev)}
                aria-expanded={isStopsExpanded}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-semibold bg-slate-100 hover:bg-slate-200/80 active:scale-95 text-slate-700 transition-colors cursor-pointer border-0 outline-none select-none shrink-0"
              >
                {isStopsExpanded ? (
                  <>
                    <Minimize2 className="size-3.5 stroke-[2.2]" />
                    <span>Ver menos</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="size-3.5 stroke-[2.2]" />
                    <span>Ver más</span>
                  </>
                )}
              </button>
            )}
          </motion.div>

          <div
            className={cn(
              "pt-2.5 flex flex-col gap-2.5",
              isSheet ? "" : "flex-1 min-h-0 overflow-hidden"
            )}
          >
            {showMetricsCards && (
              <AssignmentDetailMetrics
                totalStops={assignment.totalStops}
                totalDistanceKm={assignment.totalDistanceKm}
              />
            )}

            {customStopsList ? (
              <div
                className={cn(
                  isSheet
                    ? ""
                    : "flex-1 min-h-0 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-slate-200 overscroll-contain"
                )}
              >
                {customStopsList}
              </div>
            ) : (
              <AssignmentDetailStopsList
                stops={assignment.stops}
                selectedStop={selectedStop}
                onSelectStop={onSelectStop}
                showHeader={false}
                fillHeight={!isSheet}
              />
            )}

            {children}
          </div>
        </motion.section>
      </div>
    </LayoutGroup>
  );
}

export default AssignmentDetailCard;
