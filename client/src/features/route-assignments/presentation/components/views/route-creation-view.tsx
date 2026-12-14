"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Spinner } from "@/components/ui/spinner";
import { RouteCreationWizardCard } from "../elements/create/route-creation-wizard-card";
import {
  RouteCreationMobileTrigger,
  RouteCreationMobileWizard,
} from "../elements/create/mobile";
import {
  RouteCreationWizardProvider,
  useRouteCreationWizard,
} from "@/features/route-assignments/presentation/state/route-creation-wizard-store";
import { RouteWizardStep } from "@/features/route-assignments/domain/entities/route-wizard.entity";

// Carga dinámica exclusiva en cliente para Leaflet (evitar errores de window / SSR)
const RouteCreationMapDynamic = dynamic(
  () => import("../elements/create/route-creation-map").then((mod) => mod.RouteCreationMap),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full bg-slate-100 flex flex-col items-center justify-center gap-3">
        <Spinner className="w-8 h-8 text-blue-600 animate-spin" />
        <span className="text-xs text-slate-500 font-medium">
          Cargando mapa base y herramientas de asignación...
        </span>
      </div>
    ),
  }
);

const MOBILE_SHEET_AUTO_OPEN_DELAY_MS = 750;

/**
 * Abre automáticamente el bottom sheet en móviles y tablets (< 1024px) poco después
 * de fijar un punto en el mapa, dando tiempo breve para visualizar el nuevo marcador.
 */
function useAutoOpenMobileSheetOnPick<T>(
  isStepActive: boolean,
  pickedValue: T | null,
  onOpen: () => void
) {
  const prevValueRef = useRef<T | null>(pickedValue);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;

    if (isStepActive && pickedValue && pickedValue !== prevValueRef.current) {
      const isMobileOrTablet =
        typeof window !== "undefined" && window.innerWidth < 1024;
      if (isMobileOrTablet) {
        timer = setTimeout(onOpen, MOBILE_SHEET_AUTO_OPEN_DELAY_MS);
      }
    }
    prevValueRef.current = pickedValue;

    return () => {
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [isStepActive, pickedValue, onOpen]);
}

function RouteCreationInner() {
  const {
    currentStep,
    cartStops,
    startingPoint,
    areaCenter,
    calculationState,
  } = useRouteCreationWizard();
  const [isWizardSheetOpen, setIsWizardSheetOpen] = useState(false);

  const handleOpenWizard = useCallback(() => {
    setIsWizardSheetOpen(true);
  }, []);

  // Auto-apertura rápida en móviles/tablets tras marcar el Punto de Partida (Paso 4) o Centro de Área (Paso 5)
  useAutoOpenMobileSheetOnPick(
    currentStep === RouteWizardStep.STARTING_POINT,
    startingPoint,
    handleOpenWizard
  );
  useAutoOpenMobileSheetOnPick(
    currentStep === RouteWizardStep.AREA_SELECTION,
    areaCenter,
    handleOpenWizard
  );

  // Auto-cierre del bottom sheet en móviles y tablets al completar el cálculo de rutas (Paso 6)
  // Permite apreciar el trazado de las rutas en el mapa sin obstrucciones.
  const prevCalculationStateRef = useRef(calculationState);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    if (
      prevCalculationStateRef.current === "calculating" &&
      calculationState === "calculated"
    ) {
      const isMobileOrTablet =
        typeof window !== "undefined" && window.innerWidth < 1024;
      if (isMobileOrTablet) {
        timer = setTimeout(() => {
          setIsWizardSheetOpen(false);
        }, 0);
      }
    }
    prevCalculationStateRef.current = calculationState;
    return () => {
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [calculationState]);

  // Escuchar eventos de solicitud de minimizado desde el interior de los pasos
  useEffect(() => {
    const handleMinimize = () => setIsWizardSheetOpen(false);
    window.addEventListener("minimize-wizard-sheet", handleMinimize);
    return () => window.removeEventListener("minimize-wizard-sheet", handleMinimize);
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden select-none touch-none overscroll-none bg-slate-100">
      {/* 1. Tarjeta Flotante del Asistente Guiado (Lado Izquierdo - Exclusivo Desktop) */}
      <RouteCreationWizardCard />

      {/* 2. Botón Flotante Inferior Móvil y Asistente en Bottom Sheet */}
      <RouteCreationMobileTrigger
        currentStep={currentStep}
        cartStopsCount={cartStops.length}
        isOpen={isWizardSheetOpen}
        onOpen={handleOpenWizard}
      />

      <RouteCreationMobileWizard
        isOpen={isWizardSheetOpen}
        onOpenChange={setIsWizardSheetOpen}
      />

      {/* 3. Mapa Cartográfico a Pantalla Completa */}
      <div className="absolute inset-0 w-full h-full z-0">
        <RouteCreationMapDynamic />
      </div>
    </div>
  );
}

export function RouteCreationView() {
  return (
    <RouteCreationWizardProvider>
      <RouteCreationInner />
    </RouteCreationWizardProvider>
  );
}

export default RouteCreationView;
