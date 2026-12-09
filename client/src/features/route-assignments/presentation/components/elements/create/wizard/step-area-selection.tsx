"use client";

import React from "react";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  Crosshair,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import {
  AREA_RADIUS_MAX_METERS,
  AREA_RADIUS_MIN_METERS,
  AREA_RADIUS_STEP_METERS,
  AREA_STOPS_MAX,
  AREA_STOPS_MIN,
} from "@/features/route-assignments/domain/entities/route-wizard.entity";
import { useRouteCreationWizard } from "@/features/route-assignments/presentation/state/route-creation-wizard-store";

function formatRadius(meters: number): string {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(2).replace(/\.00$/, "")} km`;
  }
  return `${meters} m`;
}

export function StepAreaSelection() {
  const {
    areaCenter,
    areaRadiusMeters,
    areaMaxStops,
    areaSearchState,
    areaSearchDirty,
    cartStops,
    serviceType,
    canAdvance,
    setAreaRadiusMeters,
    setAreaMaxStops,
    searchStopsInArea,
    nextStep,
    prevStep,
  } = useRouteCreationWizard();

  const isSearching = areaSearchState === "searching";
  const hasSearched = areaSearchState === "searched";
  const needsRecalculate = areaSearchDirty;
  const isCutService = serviceType !== "RECONNECTION";

  const handleMaxStopsInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/[^0-9]/g, "");
    if (!raw) return;
    const parsed = parseInt(raw, 10);
    if (!isNaN(parsed)) {
      setAreaMaxStops(parsed);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 justify-between select-none">
      {/* 1. Título y descripción limpia */}
      <div className="px-6 pt-1 pb-2 shrink-0">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-2xl font-bold text-slate-900 tracking-tight">
              Área de cobertura
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed mt-1">
              {areaCenter
                ? "Ajusta el radio del área y la cantidad de viviendas a incluir. Puedes hacer clic en otro punto del mapa para mover el centro."
                : "Haz clic en cualquier ubicación del mapa para fijar el centro del área de búsqueda."}
            </p>
          </div>

          {areaCenter && (
            <button
              type="button"
              onClick={() => {
                window.dispatchEvent(new CustomEvent("minimize-wizard-sheet"));
              }}
              className="lg:hidden mt-1 h-8 px-3 rounded-full bg-blue-50 text-[#0e4dcb] text-[11px] font-bold flex items-center gap-1 border-0 shrink-0 cursor-pointer active:scale-95"
              title="Mover centro en el mapa"
            >
              <Crosshair className="size-3.5" />
              <span>Mover</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Cuerpo: antes de hacer clic solo ilustración limpia (como Paso 4); tras hacer clic solo controles */}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 pt-3 sm:pt-4 pb-2 scrollbar-thin scrollbar-thumb-slate-200">
        {!areaCenter ? (
          <div className="flex flex-col items-center justify-start pt-2">
            <div className="relative w-44 h-44 sm:w-52 sm:h-52 flex items-center justify-center">
              <Image
                src="/assignment-route/center-area.png"
                alt="Seleccionar centro del área en el mapa"
                fill
                sizes="208px"
                priority
                unoptimized
                className="object-contain"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-3.5 animate-in fade-in-50 duration-200">
            {/* A. Card del filtro activo (Corte en rojito suave, Reconexión en verdoso suave) */}
            <div
              className={cn(
                "w-full rounded-2xl p-3 flex items-center gap-3 border-0 shadow-none transition-colors",
                isCutService ? "bg-[#fef2f2]" : "bg-[#f0fdf4]"
              )}
            >
              <div className="relative w-12 h-10 shrink-0 flex items-center justify-center">
                <Image
                  src={
                    isCutService
                      ? "/assignment-route/corte.webp"
                      : "/assignment-route/reconexion.webp"
                  }
                  alt={isCutService ? "Corte de servicio" : "Reconexión de servicio"}
                  fill
                  sizes="48px"
                  priority
                  unoptimized
                  className="object-contain pointer-events-none"
                />
              </div>
              <div className="min-w-0 flex-1">
                <span
                  className={cn(
                    "text-[10px] font-bold uppercase tracking-wider block leading-tight",
                    isCutService ? "text-rose-700" : "text-emerald-700"
                  )}
                >
                  Filtro activo
                </span>
                <h4
                  className={cn(
                    "text-sm font-bold truncate leading-tight mt-0.5",
                    isCutService ? "text-rose-950" : "text-emerald-950"
                  )}
                >
                  {isCutService ? "Corte de servicio" : "Reconexión de servicio"}
                </h4>
                <span
                  className={cn(
                    "text-[11px] block leading-tight mt-0.5",
                    isCutService ? "text-rose-700/80" : "text-emerald-700/80"
                  )}
                >
                  {isCutService ? "Excluye estado Cortado" : "Excluye estado Normal"}
                </span>
              </div>
            </div>

            {/* B. Slider de radio del área (Shadcn UI con thumb circular) */}
            <div className="w-full rounded-2xl bg-slate-100/80 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800">
                  Radio de búsqueda
                </span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#0e4dcb] text-white text-xs font-bold font-mono">
                  {formatRadius(areaRadiusMeters)}
                </span>
              </div>

              <Slider
                value={[areaRadiusMeters]}
                min={AREA_RADIUS_MIN_METERS}
                max={AREA_RADIUS_MAX_METERS}
                step={AREA_RADIUS_STEP_METERS}
                disabled={isSearching}
                onValueChange={(values) => {
                  if (typeof values[0] === "number") {
                    setAreaRadiusMeters(values[0]);
                  }
                }}
                className="py-1 [&_[data-slot=slider-range]]:bg-[#0e4dcb] [&_[data-slot=slider-track]]:bg-slate-200 [&_[data-slot=slider-thumb]]:size-5 [&_[data-slot=slider-thumb]]:rounded-full [&_[data-slot=slider-thumb]]:border-2 [&_[data-slot=slider-thumb]]:border-[#0e4dcb]"
                aria-label="Radio de búsqueda en metros"
              />

              <div className="flex items-center justify-between text-[10px] font-semibold text-slate-400">
                <span>{formatRadius(AREA_RADIUS_MIN_METERS)}</span>
                <span>{formatRadius(AREA_RADIUS_MAX_METERS)}</span>
              </div>
            </div>

            {/* C. Cantidad de paradas / casas a buscar dentro del área */}
            <div className="w-full rounded-2xl bg-slate-100/80 p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <label
                  htmlFor="area-max-stops-input"
                  className="text-xs font-bold text-slate-800 block"
                >
                  Cantidad de paradas
                </label>
                <span className="text-[11px] text-slate-500 block mt-0.5">
                  Entre {AREA_STOPS_MIN} y {AREA_STOPS_MAX} viviendas del área
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={isSearching || areaMaxStops <= AREA_STOPS_MIN}
                  onClick={() => setAreaMaxStops(areaMaxStops - 1)}
                  aria-label="Disminuir cantidad de paradas"
                  className="size-9 rounded-full bg-white text-slate-700 hover:bg-slate-200/70 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center border-0 transition active:scale-95 cursor-pointer"
                >
                  <Minus className="size-3.5 stroke-[2.5]" />
                </button>

                <input
                  id="area-max-stops-input"
                  type="number"
                  inputMode="numeric"
                  min={AREA_STOPS_MIN}
                  max={AREA_STOPS_MAX}
                  disabled={isSearching}
                  value={areaMaxStops}
                  onChange={handleMaxStopsInputChange}
                  className="w-12 h-9 rounded-xl bg-white text-center text-sm font-bold text-slate-900 font-mono border border-slate-200/80 focus:outline-none focus:ring-2 focus:ring-[#0e4dcb]/30"
                />

                <button
                  type="button"
                  disabled={isSearching || areaMaxStops >= AREA_STOPS_MAX}
                  onClick={() => setAreaMaxStops(areaMaxStops + 1)}
                  aria-label="Aumentar cantidad de paradas"
                  className="size-9 rounded-full bg-white text-slate-700 hover:bg-slate-200/70 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center border-0 transition active:scale-95 cursor-pointer"
                >
                  <Plus className="size-3.5 stroke-[2.5]" />
                </button>
              </div>
            </div>

            {/* D. Estado simple de resultados o aviso de recálculo */}
            {needsRecalculate && (
              <div className="w-full rounded-2xl bg-amber-50 px-3.5 py-2.5 text-[11px] font-semibold text-amber-800 leading-snug">
                Modificaste el área o la cantidad de paradas. Presiona{" "}
                <span className="font-bold">Recalcular paradas</span> para actualizar.
              </div>
            )}

            {hasSearched && !needsRecalculate && (
              <div
                className={cn(
                  "w-full rounded-2xl px-4 py-2.5 text-xs font-semibold text-center",
                  cartStops.length > 0
                    ? "bg-[#eef9f2] text-emerald-800"
                    : "bg-amber-50 text-amber-800"
                )}
              >
                {cartStops.length}{" "}
                {cartStops.length === 1 ? "parada encontrada" : "paradas encontradas"}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. Barra inferior fija */}
      <div className="px-6 py-3 pb-6 sm:pb-4 flex items-center justify-between gap-3 border-t border-slate-100 bg-white shrink-0">
        <button
          type="button"
          onClick={prevStep}
          disabled={isSearching}
          className="h-11 px-5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200/80 border-0 shadow-none flex items-center gap-1.5 transition active:scale-95 cursor-pointer shrink-0 disabled:opacity-50"
        >
          <ArrowLeft className="size-3.5 stroke-[2.5]" />
          <span>Atrás</span>
        </button>

        {!areaCenter ? (
          <>
            <button
              type="button"
              disabled
              className="hidden lg:flex h-11 px-6 rounded-full font-semibold text-xs items-center gap-2 border-0 shadow-none bg-slate-100 text-slate-400 cursor-not-allowed shrink-0"
            >
              <Search className="size-3.5 stroke-[2.2]" />
              <span>Buscar paradas</span>
            </button>

            <button
              type="button"
              onClick={() => {
                window.dispatchEvent(new CustomEvent("minimize-wizard-sheet"));
              }}
              className="lg:hidden h-11 px-6 rounded-full font-semibold text-xs flex items-center gap-2 border-0 shadow-none bg-gradient-to-r from-[#0e4dcb] via-[#1a66e5] to-[#2579f6] text-white hover:opacity-95 active:scale-[0.98] cursor-pointer shrink-0"
            >
              <span>Ir al mapa</span>
              <ArrowRight className="size-3.5 stroke-[2.5]" />
            </button>
          </>
        ) : isSearching ? (
          <button
            type="button"
            disabled
            className="h-11 px-6 rounded-full font-semibold text-xs flex items-center gap-2 border-0 shadow-none bg-gradient-to-r from-[#0e4dcb] via-[#1a66e5] to-[#2579f6] text-white opacity-90 cursor-wait shrink-0"
          >
            <Loader2 className="size-3.5 animate-spin" />
            <span>Buscando paradas...</span>
          </button>
        ) : canAdvance ? (
          <button
            type="button"
            onClick={nextStep}
            className="h-11 px-6 rounded-full bg-gradient-to-r from-[#0e4dcb] via-[#1a66e5] to-[#2579f6] text-white font-semibold text-xs border-0 shadow-none flex items-center gap-2 transition hover:opacity-95 active:scale-[0.98] cursor-pointer animate-in fade-in zoom-in-95 shrink-0"
          >
            <span>Siguiente</span>
            <ArrowRight className="size-3.5 stroke-[2.5]" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void searchStopsInArea()}
            className="h-11 px-6 rounded-full bg-gradient-to-r from-[#0e4dcb] via-[#1a66e5] to-[#2579f6] text-white font-semibold text-xs border-0 shadow-none flex items-center gap-2 transition hover:opacity-95 active:scale-[0.98] cursor-pointer shrink-0"
          >
            {needsRecalculate ? (
              <>
                <RefreshCw className="size-3.5 stroke-[2.2]" />
                <span>Recalcular paradas</span>
              </>
            ) : (
              <>
                <Search className="size-3.5 stroke-[2.2]" />
                <span>Buscar paradas</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

export default StepAreaSelection;
