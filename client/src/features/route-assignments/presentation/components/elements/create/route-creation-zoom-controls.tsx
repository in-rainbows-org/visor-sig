"use client";

import React from "react";
import { Plus, Minus, LocateFixed, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export type RouteCreationZoomControlsProps = {
  onZoomIn: () => void;
  onZoomOut: () => void;
  showLocateButton?: boolean;
  isLocating?: boolean;
  locateDisabled?: boolean;
  locateLabel?: string;
  locateIcon?: React.ReactNode;
  onLocateCurrentUser?: () => void;
  className?: string;
};

export function RouteCreationZoomControls({
  onZoomIn,
  onZoomOut,
  showLocateButton = false,
  isLocating = false,
  locateDisabled = false,
  locateLabel = "Usar mi ubicación actual",
  locateIcon,
  onLocateCurrentUser,
  className = "",
}: RouteCreationZoomControlsProps) {
  return (
    <div className={cn("flex flex-col items-center gap-2 select-none", className)}>
      {showLocateButton && onLocateCurrentUser && (
        <button
          type="button"
          onClick={onLocateCurrentUser}
          disabled={isLocating || locateDisabled}
          aria-label={locateLabel}
          title={locateLabel}
          className={cn(
            "size-10 rounded-full bg-white shadow-md shadow-slate-900/10 border border-slate-200/60 flex items-center justify-center transition",
            locateDisabled
              ? "text-slate-300 opacity-75 cursor-not-allowed"
              : isLocating
                ? "text-[#0e4dcb] opacity-80 cursor-wait"
                : "text-slate-600 hover:text-blue-600 hover:bg-slate-50 active:bg-blue-50 active:scale-95 cursor-pointer"
          )}
        >
          {isLocating ? (
            <Loader2 className="w-4 h-4 animate-spin text-[#0e4dcb]" />
          ) : (
            locateIcon ?? <LocateFixed className="w-4 h-4" />
          )}
        </button>
      )}

      <div className="bg-white rounded-2xl shadow-md shadow-slate-900/10 border border-slate-200/60 flex flex-col items-center overflow-hidden w-10 divide-y divide-slate-100">
        <button
          type="button"
          onClick={onZoomIn}
          aria-label="Acercar mapa"
          title="Acercar mapa"
          className="w-10 h-10 flex items-center justify-center transition text-slate-600 hover:text-blue-600 hover:bg-slate-50 active:bg-blue-50 active:scale-95 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onZoomOut}
          aria-label="Alejar mapa"
          title="Alejar mapa"
          className="w-10 h-10 flex items-center justify-center transition text-slate-600 hover:text-blue-600 hover:bg-slate-50 active:bg-blue-50 active:scale-95 cursor-pointer"
        >
          <Minus className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export default RouteCreationZoomControls;
