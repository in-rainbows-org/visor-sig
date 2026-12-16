"use client";

import React, { useCallback, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  Loader2,
  MapPinOff,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { AssignmentStopDetail } from "@/features/route-assignments/domain/entities/assignment-detail.entity";
import { useAssignmentCoverage } from "../../hooks/use-assignment-coverage";
import { AssignmentDetailCard } from "../elements/detail/assignment-detail-card";

const AssignmentCoverageMapDynamic = dynamic(
  () =>
    import("../elements/coverage/assignment-coverage-map").then(
      (mod) => mod.AssignmentCoverageMap
    ),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full bg-slate-100 flex items-center justify-center">
        <span className="text-xs text-slate-400 font-medium animate-pulse">
          Cargando mapa de cobertura...
        </span>
      </div>
    ),
  }
);

function parseLocalIsoDate(dateStr: string): Date | null {
  const parts = dateStr.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  const [year, month, day] = parts;
  return new Date(year, month - 1, day);
}

function formatWeekRangeLabel(weekStart: string | null, weekEnd: string | null): string {
  if (!weekStart || !weekEnd) return "Semana actual";

  const startDate = parseLocalIsoDate(weekStart);
  const endDate = parseLocalIsoDate(weekEnd);
  if (!startDate || !endDate) {
    return `${weekStart} – ${weekEnd}`;
  }

  try {
    const fmt = new Intl.DateTimeFormat("es-BO", {
      day: "numeric",
      month: "short",
    });
    const startLabel = fmt.format(startDate).replace(/\.$/, "");
    const endLabel = fmt.format(endDate).replace(/\.$/, "");
    return `${startLabel} – ${endLabel}`;
  } catch {
    return `${weekStart} – ${weekEnd}`;
  }
}

export function AssignmentCoverageView() {
  const { weekStart, weekEnd, items, isLoading, error, refetch } =
    useAssignmentCoverage();

  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string | null>(
    null
  );
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState<boolean>(false);

  const selectedAssignment = useMemo(
    () => items.find((item) => item.id === selectedAssignmentId) ?? null,
    [items, selectedAssignmentId]
  );

  const selectedStop = useMemo(
    () =>
      selectedAssignment?.stops.find((stop) => stop.id === selectedStopId) ?? null,
    [selectedAssignment, selectedStopId]
  );

  const weekLabel = useMemo(
    () => formatWeekRangeLabel(weekStart, weekEnd),
    [weekStart, weekEnd]
  );

  const handleSelectAssignment = useCallback((assignmentId: string) => {
    setSelectedAssignmentId(assignmentId);
    setSelectedStopId(null);
  }, []);

  const handleDeselectAssignment = useCallback(() => {
    setSelectedAssignmentId(null);
    setSelectedStopId(null);
    setIsMobileSheetOpen(false);
  }, []);

  const handleSelectStop = useCallback((stop: AssignmentStopDetail) => {
    setSelectedStopId((current) => (current === stop.id ? null : stop.id));
  }, []);

  const zonesCountLabel =
    items.length === 1 ? "1 zona" : `${items.length} zonas`;

  return (
    <div className="relative w-full h-full overflow-hidden select-none touch-none overscroll-none bg-slate-100">
      {/* 1. Mapa interactivo Stadia Maps OSM Bright a pantalla completa */}
      <div className="absolute inset-0 w-full h-full z-0">
        <AssignmentCoverageMapDynamic
          items={items}
          selectedAssignment={selectedAssignment}
          selectedStop={selectedStop}
          hideZoomControls={isMobileSheetOpen}
          onSelectAssignment={handleSelectAssignment}
          onDeselectAssignment={handleDeselectAssignment}
          onSelectStop={handleSelectStop}
        />
      </div>

      {/* 2A. Escritorio (>= lg): Botón Volver alineado a la izquierda cuando no hay zona seleccionada */}
      <AnimatePresence>
        {!selectedAssignment && (
          <motion.div
            key="coverage-desktop-back"
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="hidden lg:flex absolute top-[93px] lg:left-[88px] xl:left-[96px] z-[950] pointer-events-auto"
          >
            <Link
              href="/asignacion-rutas"
              className="inline-flex h-10 px-4 rounded-full text-xs font-semibold bg-white text-slate-700 hover:bg-slate-50 hover:text-[#0e4dcb] active:scale-95 border-0 shadow-none items-center gap-2 transition cursor-pointer"
            >
              <ArrowLeft className="size-3.5 stroke-[2.5]" />
              <span>Volver a asignaciones</span>
            </Link>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2B. Escritorio (>= lg): Card estructurado superior derecho (Semana, Zonas y Estados) */}
      <div className="hidden lg:flex absolute top-[93px] right-4 xl:right-6 z-[950] pointer-events-auto select-none bg-white rounded-3xl p-2 xl:p-2.5 border-0 shadow-none items-center gap-1.5 xl:gap-2 max-w-[calc(100vw-510px)] xl:max-w-[calc(100vw-560px)] 2xl:max-w-none">
        {/* Bloque 1: Rango de fechas de la semana */}
        <div className="bg-slate-100/80 rounded-2xl px-2.5 xl:px-3.5 py-2 flex items-center gap-2 xl:gap-2.5 min-h-[48px] xl:min-h-[54px] shrink-0">
          <div className="relative size-7 xl:size-8 shrink-0 flex items-center justify-center">
            <Image
              src="/assignment-route/fecha.webp"
              alt="Semana actual"
              fill
              sizes="32px"
              priority
              unoptimized
              className="object-contain pointer-events-none"
            />
          </div>
          <div className="min-w-0">
            <span className="text-[9px] xl:text-[10px] font-bold uppercase tracking-wider text-slate-500 block leading-tight">
              Semana actual
            </span>
            {isLoading ? (
              <div className="h-3.5 w-24 rounded-full bg-slate-200/80 animate-pulse mt-1" />
            ) : (
              <h4 className="text-[11px] xl:text-[13px] font-bold text-slate-900 leading-tight mt-0.5 whitespace-nowrap">
                {weekLabel}
              </h4>
            )}
          </div>
        </div>

        {/* Bloque 2: Cantidad de zonas */}
        <div className="bg-slate-100/80 rounded-2xl px-2.5 xl:px-3.5 py-2 flex flex-col justify-center min-h-[48px] xl:min-h-[54px] shrink-0">
          <span className="text-[9px] xl:text-[10px] font-bold uppercase tracking-wider text-slate-500 block leading-tight">
            Cobertura
          </span>
          {isLoading ? (
            <div className="h-3.5 w-14 rounded-full bg-slate-200/80 animate-pulse mt-1" />
          ) : (
            <h4 className="text-[11px] xl:text-[13px] font-bold text-[#0e4dcb] leading-tight mt-0.5 whitespace-nowrap">
              {zonesCountLabel}
            </h4>
          )}
        </div>

        {/* Bloque 3: Leyenda de estados */}
        <div className="bg-slate-100/80 rounded-2xl px-3 xl:px-3.5 py-2 flex items-center gap-3 xl:gap-3.5 min-h-[48px] xl:min-h-[54px] shrink-0">
          <span className="inline-flex items-center gap-1.5 text-[11px] xl:text-xs font-semibold text-slate-700 whitespace-nowrap">
            <span className="size-2.5 rounded-full bg-[#2579f6] shrink-0" />
            <span>Pendiente</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11px] xl:text-xs font-semibold text-slate-700 whitespace-nowrap">
            <span className="size-2.5 rounded-full bg-[#f59e0b] shrink-0" />
            <span>En proceso</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11px] xl:text-xs font-semibold text-slate-700 whitespace-nowrap">
            <span className="size-2.5 rounded-full bg-[#10b981] shrink-0" />
            <span>Completada</span>
          </span>
        </div>
      </div>

      {/* 2C. Móvil (< lg): Botón Volver a la izquierda y resumen compacto arriba */}
      <div className="lg:hidden absolute top-[88px] inset-x-3 sm:inset-x-4 z-[950] pointer-events-none flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/asignacion-rutas"
            className="pointer-events-auto inline-flex h-9 px-3.5 rounded-full text-xs font-semibold bg-white text-slate-700 hover:bg-slate-50 active:scale-95 border-0 shadow-none items-center gap-1.5 transition shrink-0 cursor-pointer"
          >
            <ArrowLeft className="size-3.5 stroke-[2.5]" />
            <span>Volver</span>
          </Link>

          <div className="pointer-events-auto bg-white rounded-full px-3 py-1.5 border-0 shadow-none flex items-center gap-2 min-w-0">
            <Calendar className="size-3.5 text-[#0e4dcb] shrink-0" />
            {isLoading ? (
              <div className="h-3.5 w-24 rounded-full bg-slate-200/80 animate-pulse" />
            ) : (
              <>
                <span className="text-[11px] font-bold text-slate-800 whitespace-nowrap">
                  {weekLabel}
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-[#0e4dcb] whitespace-nowrap">
                  {zonesCountLabel}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="pointer-events-auto self-end bg-white rounded-full px-3.5 py-1.5 border-0 shadow-none flex items-center gap-3 text-[11px] font-semibold text-slate-700">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="size-2 rounded-full bg-[#2579f6] shrink-0" />
            <span>Pendiente</span>
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="size-2 rounded-full bg-[#f59e0b] shrink-0" />
            <span>En proceso</span>
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="size-2 rounded-full bg-[#10b981] shrink-0" />
            <span>Completada</span>
          </span>
        </div>
      </div>

      {/* 3. Indicador de carga flotante */}
      <AnimatePresence>
        {isLoading && (
          <motion.div
            key="coverage-loading-pill"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.2 }}
            className="absolute bottom-6 left-1/2 -translate-x-1/2 z-[950] pointer-events-none"
          >
            <div className="bg-white/95 backdrop-blur-md border border-slate-200/80 shadow-lg shadow-slate-900/10 rounded-full px-4 py-2.5 flex items-center gap-2.5">
              <Loader2 className="size-4 text-[#0e4dcb] animate-spin shrink-0" />
              <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">
                Cargando cobertura semanal...
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 4. Estado de error con reintento */}
      {!isLoading && error && (
        <div className="absolute inset-0 z-[960] pointer-events-none flex items-center justify-center p-4">
          <div className="pointer-events-auto max-w-sm w-full bg-white/95 backdrop-blur-md rounded-3xl p-6 text-center border border-rose-100 shadow-xl shadow-slate-900/10 space-y-3">
            <div className="size-12 rounded-2xl bg-rose-50 text-rose-500 mx-auto flex items-center justify-center">
              <AlertCircle className="size-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900">
                No se pudo cargar la cobertura
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">{error}</p>
            </div>
            <div className="pt-1 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => void refetch()}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full text-xs font-semibold bg-[#0e4dcb] text-white hover:bg-blue-700 active:scale-95 transition cursor-pointer"
              >
                <RefreshCw className="size-3.5" />
                <span>Reintentar</span>
              </button>
              <Link
                href="/asignacion-rutas"
                className="inline-flex items-center h-9 px-4 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200/80 transition"
              >
                Volver
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* 5. Estado vacío amigable cuando no hay áreas de cobertura esta semana */}
      {!isLoading && !error && items.length === 0 && (
        <div className="absolute bottom-6 inset-x-4 z-[950] pointer-events-none flex justify-center">
          <div className="pointer-events-auto max-w-md w-full bg-white/95 backdrop-blur-md rounded-3xl px-5 py-4 border border-slate-200/80 shadow-lg shadow-slate-900/10 flex flex-col sm:flex-row items-center gap-3.5 text-center sm:text-left">
            <div className="size-10 rounded-2xl bg-blue-50 text-[#0e4dcb] flex items-center justify-center shrink-0">
              <MapPinOff className="size-5" />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="text-sm font-bold text-slate-900">
                Sin zonas de cobertura esta semana
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Las asignaciones creadas con área de cobertura aparecerán aquí.
              </p>
            </div>
            <Link
              href="/asignacion-rutas/nueva-asignacion"
              className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-full text-xs font-semibold bg-gradient-to-r from-[#0e4dcb] via-[#1a66e5] to-[#2579f6] text-white hover:opacity-95 active:scale-95 transition shrink-0"
            >
              <Plus className="size-3.5 stroke-[2.5]" />
              <span>Nueva asignación</span>
            </Link>
          </div>
        </div>
      )}

      {/* 6. Panel lateral izquierdo animado en dos cards (Escritorio >= lg) */}
      <AnimatePresence>
        {selectedAssignment && (
          <motion.div
            key={selectedAssignment.id}
            initial={{ opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="hidden lg:flex absolute lg:left-[88px] xl:left-[96px] lg:w-[390px] xl:w-[428px] 2xl:w-[468px] top-[93px] bottom-4 z-[1000] pointer-events-none"
          >
            <AssignmentDetailCard
              assignment={selectedAssignment}
              selectedStop={selectedStop}
              onSelectStop={handleSelectStop}
              showBackButton={true}
              backHref="/asignacion-rutas"
              backLabel="Volver a asignaciones"
              showScheduledDate={true}
              onClose={handleDeselectAssignment}
              className="flex relative inset-auto top-auto bottom-auto left-auto lg:left-auto xl:left-auto w-full lg:w-full xl:w-full 2xl:w-full h-full"
              cardClassName="shadow-lg shadow-slate-900/10"
            >
              <div className="pt-1 shrink-0">
                <Link
                  href={`/asignacion-rutas/${selectedAssignment.id}`}
                  className="w-full h-11 rounded-full bg-gradient-to-r from-[#0e4dcb] via-[#1a66e5] to-[#2579f6] text-white hover:opacity-95 active:scale-[0.98] font-semibold text-xs sm:text-sm px-4 gap-2 flex items-center justify-center transition-all cursor-pointer"
                >
                  <span>Abrir seguimiento completo</span>
                  <ArrowUpRight className="size-4 stroke-[2.3]" />
                </Link>
              </div>
            </AssignmentDetailCard>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 7. Móvil (< lg): Botón flotante inferior al seleccionar una circunferencia */}
      <AnimatePresence>
        {selectedAssignment && !isMobileSheetOpen && (
          <motion.div
            key="coverage-mobile-trigger"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="lg:hidden fixed bottom-4 left-4 right-4 z-[1000] pointer-events-auto select-none flex items-center gap-2"
          >
            <button
              type="button"
              onClick={() => setIsMobileSheetOpen(true)}
              className="flex-1 h-12 min-h-[48px] rounded-full bg-gradient-to-r from-[#0e4dcb] via-[#1a66e5] to-[#2579f6] text-white font-semibold text-xs sm:text-sm shadow-lg shadow-blue-900/20 border-0 outline-none ring-0 flex items-center justify-center active:scale-[0.99] transition-transform duration-150 cursor-pointer select-none"
            >
              <span>Ver detalle de asignación</span>
            </button>
            <button
              type="button"
              onClick={handleDeselectAssignment}
              aria-label="Deseleccionar área"
              title="Deseleccionar área"
              className="size-12 rounded-full bg-white text-slate-700 hover:bg-slate-50 active:scale-95 border border-slate-200/80 shadow-md shadow-slate-900/10 flex items-center justify-center shrink-0 transition cursor-pointer"
            >
              <X className="size-5 stroke-[2.3]" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 8. Sheet móvil desplegable con AssignmentDetailCard */}
      <Sheet
        open={isMobileSheetOpen && Boolean(selectedAssignment)}
        onOpenChange={setIsMobileSheetOpen}
      >
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="fixed bottom-0 left-0 right-0 h-[88vh] max-h-[88vh] w-full p-0 m-0 bg-white border-0 shadow-2xl rounded-t-3xl flex flex-col z-[2000] overflow-hidden outline-none data-[side=bottom]:inset-x-0 data-[side=bottom]:bottom-0 data-[side=bottom]:top-auto data-[side=bottom]:h-[88vh] data-[side=bottom]:max-h-[88vh]"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Detalle de Asignación en Cobertura</SheetTitle>
          </SheetHeader>

          <div className="flex items-center justify-between px-5 pt-3 pb-2 shrink-0 bg-white border-b border-slate-100">
            <button
              type="button"
              onClick={handleDeselectAssignment}
              className="h-8 px-3 rounded-full text-xs font-semibold bg-slate-100 hover:bg-slate-200/80 active:scale-95 text-slate-700 transition-all cursor-pointer border-0"
            >
              Deseleccionar área
            </button>

            <button
              type="button"
              onClick={() => setIsMobileSheetOpen(false)}
              className="size-8 rounded-full flex items-center justify-center bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-600 transition-all cursor-pointer border-0"
              aria-label="Cerrar detalle"
            >
              <X className="size-4 stroke-[2.5]" />
            </button>
          </div>

          {selectedAssignment && (
            <div className="flex-1 min-h-0 overflow-hidden relative bg-slate-100/80 flex flex-col">
              <AssignmentDetailCard
                assignment={selectedAssignment}
                selectedStop={selectedStop}
                layout="sheet"
                onSelectStop={(stop) => {
                  handleSelectStop(stop);
                  setIsMobileSheetOpen(false);
                }}
                showBackButton={false}
                showScheduledDate={true}
              >
                <div className="pt-1 pb-1 shrink-0">
                  <Link
                    href={`/asignacion-rutas/${selectedAssignment.id}`}
                    className="w-full h-11 rounded-full bg-gradient-to-r from-[#0e4dcb] via-[#1a66e5] to-[#2579f6] text-white hover:opacity-95 active:scale-[0.98] font-semibold text-xs sm:text-sm px-4 gap-2 flex items-center justify-center transition-all cursor-pointer"
                  >
                    <span>Abrir seguimiento completo</span>
                    <ArrowUpRight className="size-4 stroke-[2.3]" />
                  </Link>
                </div>
              </AssignmentDetailCard>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

export default AssignmentCoverageView;
