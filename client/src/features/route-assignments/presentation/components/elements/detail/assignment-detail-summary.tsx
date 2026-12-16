"use client";

import React from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { User } from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  AssignmentDetailStatus,
  AssignmentDetailType,
} from "@/features/route-assignments/domain/entities/assignment-detail.entity";

export type AssignmentDetailSummaryProps = {
  technicianName: string | null;
  technicianImage: string | null;
  scheduledDate: string;
  assignmentType: AssignmentDetailType;
  totalStops?: number;
  totalDistanceKm?: number;
  status: AssignmentDetailStatus;
  showMetricsCards?: boolean;
  showScheduledDate?: boolean;
  twoColumnTechnicianDate?: boolean;
  compact?: boolean;
};

export type AssignmentDetailMetricsProps = {
  totalStops: number;
  totalDistanceKm: number;
  className?: string;
};

const SUMMARY_LAYOUT_TRANSITION = {
  duration: 0.32,
  ease: [0.22, 1, 0.36, 1] as const,
};

function formatSummaryDate(dateStr: string | null): string {
  if (!dateStr) return "Sin fecha";
  try {
    const [year, month, day] = dateStr.split("-").map(Number);
    const date = new Date(year, month - 1, day);
    const weekday = new Intl.DateTimeFormat("es-BO", {
      weekday: "long",
    }).format(date);
    const capitalizedWeekday = weekday.charAt(0).toUpperCase() + weekday.slice(1);
    const dd = String(day).padStart(2, "0");
    const mm = String(month).padStart(2, "0");
    const yy = String(year).slice(-2);
    return `${capitalizedWeekday}, ${dd}/${mm}/${yy}`;
  } catch {
    return dateStr;
  }
}

export function AssignmentDetailMetrics({
  totalStops,
  totalDistanceKm,
  className = "",
}: AssignmentDetailMetricsProps) {
  return (
    <div className={cn("grid grid-cols-2 gap-2.5 shrink-0", className)}>
      {/* Card Casas */}
      <div className="bg-[#ebf3ff] rounded-2xl p-2.5 sm:p-3 flex items-center border-0 shadow-none gap-2 sm:gap-2.5 min-w-0">
        <div className="relative w-9 sm:w-10 h-9 sm:h-10 shrink-0 flex items-center justify-center">
          <Image
            src="/assignment-route/casas.webp"
            alt="Casas seleccionadas"
            fill
            sizes="40px"
            priority
            unoptimized
            className="object-contain pointer-events-none"
          />
        </div>
        <div className="min-w-0 flex-1 text-left">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 block leading-tight">
            Casas
          </span>
          <h4 className="text-sm sm:text-[15px] font-bold text-slate-900 leading-tight mt-0.5 break-words">
            {totalStops} {totalStops === 1 ? "casa" : "casas"}
          </h4>
        </div>
      </div>

      {/* Card Distancia */}
      <div className="bg-[#f5f3ff] rounded-2xl p-2.5 sm:p-3 flex items-center border-0 shadow-none gap-2 sm:gap-2.5 min-w-0">
        <div className="relative w-9 sm:w-10 h-9 sm:h-10 shrink-0 flex items-center justify-center">
          <Image
            src="/assignment-route/distancia.webp"
            alt="Distancia en kilómetros"
            fill
            sizes="40px"
            priority
            unoptimized
            className="object-contain pointer-events-none"
          />
        </div>
        <div className="min-w-0 flex-1 text-left">
          <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700/80 block leading-tight">
            Distancia
          </span>
          <h4 className="text-sm sm:text-[15px] font-bold text-purple-950 leading-tight mt-0.5 break-words">
            {totalDistanceKm} km
          </h4>
        </div>
      </div>
    </div>
  );
}

export function AssignmentDetailSummary({
  technicianName,
  technicianImage,
  scheduledDate,
  assignmentType,
  totalStops = 0,
  totalDistanceKm = 0,
  showMetricsCards = false,
  showScheduledDate = true,
  compact = false,
}: AssignmentDetailSummaryProps) {
  const isCut = assignmentType === "CUT";
  const showDateTile = showScheduledDate && !compact;

  return (
    <div className="space-y-2.5 shrink-0">
      {/* Grid animado: en modo normal Técnico ocupa 2 cols arriba y Fecha + Servicio abajo;
          en modo compacto Fecha se oculta y Técnico + Servicio pasan a una sola fila */}
      <div className="grid grid-cols-2 gap-2.5 shrink-0">
        {/* 1. Técnico asignado */}
        <motion.div
          layout
          transition={SUMMARY_LAYOUT_TRANSITION}
          style={{ borderRadius: 16 }}
          className={cn(
            "w-full bg-gradient-to-r from-[#0e4dcb] via-[#1a66e5] to-[#2579f6] text-white flex items-center border-0 shadow-none min-w-0",
            compact
              ? "col-span-1 px-2.5 py-2 gap-2 min-h-[58px]"
              : "col-span-2 p-3 gap-3 min-h-[60px]"
          )}
        >
          <motion.div
            layout="position"
            transition={SUMMARY_LAYOUT_TRANSITION}
            className={cn(
              "relative rounded-full overflow-hidden bg-white/20 shrink-0 ring-2 ring-white/30 transition-[width,height] duration-300",
              compact ? "size-8" : "size-10"
            )}
          >
            {technicianImage ? (
              <Image
                src={technicianImage}
                alt={technicianName || "Técnico"}
                fill
                sizes="40px"
                unoptimized
                className="object-cover"
              />
            ) : (
              <div className="size-full flex items-center justify-center text-white">
                <User className={cn(compact ? "size-4" : "size-5")} />
              </div>
            )}
          </motion.div>
          <motion.div
            layout="position"
            transition={SUMMARY_LAYOUT_TRANSITION}
            className="min-w-0 flex-1"
          >
            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-100 block leading-tight">
              {compact ? "Técnico" : "Técnico asignado"}
            </span>
            <h4
              className={cn(
                "text-xs xl:text-[13px] font-bold text-white break-words leading-snug mt-0.5",
                compact && "line-clamp-2"
              )}
            >
              {technicianName ?? "Técnico no asignado"}
            </h4>
          </motion.div>
        </motion.div>

        {/* 2. Fecha programada (oculta suavemente al compactar) */}
        <AnimatePresence mode="popLayout" initial={false}>
          {showDateTile && (
            <motion.div
              key="summary-scheduled-date"
              layout
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={SUMMARY_LAYOUT_TRANSITION}
              style={{ borderRadius: 16 }}
              className="col-span-1 w-full bg-[#ebf3ff] px-3 py-2.5 flex items-center border-0 shadow-none gap-2.5 min-h-[72px] xl:min-h-[76px] min-w-0"
            >
              <div className="relative size-9 xl:size-10 shrink-0 flex items-center justify-center">
                <Image
                  src="/assignment-route/fecha.webp"
                  alt="Fecha programada"
                  fill
                  sizes="40px"
                  priority
                  unoptimized
                  className="object-contain pointer-events-none"
                />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 block leading-tight">
                  Fecha programada
                </span>
                <h4 className="text-xs xl:text-[13px] font-bold text-slate-900 whitespace-normal break-words leading-snug mt-1">
                  {formatSummaryDate(scheduledDate)}
                </h4>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 3. Tipo de servicio (pasa junto al Técnico en modo compacto) */}
        <motion.div
          layout
          transition={SUMMARY_LAYOUT_TRANSITION}
          style={{ borderRadius: 16 }}
          className={cn(
            "w-full flex items-center border-0 shadow-none min-w-0 transition-colors",
            isCut ? "bg-[#fef2f2]" : "bg-[#f0fdf4]",
            compact
              ? "col-span-1 px-2.5 py-2 gap-2 min-h-[58px]"
              : showScheduledDate
                ? "col-span-1 px-3 py-2.5 gap-2.5 min-h-[72px] xl:min-h-[76px]"
                : "col-span-2 px-3 py-2.5 gap-2.5 min-h-[64px]"
          )}
        >
          <motion.div
            layout="position"
            transition={SUMMARY_LAYOUT_TRANSITION}
            className={cn(
              "relative shrink-0 flex items-center justify-center transition-[width,height] duration-300",
              compact ? "size-8" : "size-9 xl:size-10"
            )}
          >
            <Image
              src={isCut ? "/assignment-route/corte.webp" : "/assignment-route/reconexion.webp"}
              alt={isCut ? "Corte" : "Reconexión"}
              fill
              sizes="40px"
              priority
              unoptimized
              className="object-contain pointer-events-none"
            />
          </motion.div>
          <motion.div
            layout="position"
            transition={SUMMARY_LAYOUT_TRANSITION}
            className="min-w-0 flex-1"
          >
            <span
              className={cn(
                "text-[10px] font-bold uppercase tracking-wider block leading-tight",
                isCut ? "text-rose-700" : "text-emerald-700"
              )}
            >
              {compact ? "Servicio" : "Tipo de servicio"}
            </span>
            <h4
              className={cn(
                "text-xs xl:text-[13px] font-bold whitespace-normal break-words leading-snug mt-0.5",
                isCut ? "text-rose-950" : "text-emerald-950"
              )}
            >
              {isCut ? "Corte" : "Reconexión"}
            </h4>
          </motion.div>
        </motion.div>
      </div>

      {/* Métricas opcionales */}
      {showMetricsCards && (
        <AssignmentDetailMetrics
          totalStops={totalStops}
          totalDistanceKm={totalDistanceKm}
        />
      )}
    </div>
  );
}

export default AssignmentDetailSummary;
