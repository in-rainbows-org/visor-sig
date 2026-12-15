"use client";

import React, { useEffect, useRef, useSyncExternalStore } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { BellOff, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  getLiveEventSoundState,
  getServerLiveEventSoundState,
  initLiveEventNotificationSound,
  playLiveEventNotificationSound,
  subscribeLiveEventSoundState,
  unlockLiveEventNotificationSound,
} from "../../../utils/notification-sound";

export type AssignmentLiveEventKind =
  | "IN_TRANSIT"
  | "ARRIVED"
  | "COMPLETED"
  | "FAILED"
  | "ASSIGNMENT_COMPLETED";

export interface AssignmentLiveEvent {
  readonly id: string;
  readonly kind: AssignmentLiveEventKind;
  readonly title: string;
  readonly description: string;
}

export interface AssignmentLiveEventCardProps {
  event: AssignmentLiveEvent | null;
  onDismiss: () => void;
  /** Muestra un aviso si el navegador mantiene el audio bloqueado hasta el primer clic */
  showSoundHint?: boolean;
  className?: string;
}

interface LiveEventVisualConfig {
  readonly imageSrc: string;
  readonly imageAlt: string;
  readonly surfaceClassName: string;
  readonly titleClassName: string;
  readonly descriptionClassName: string;
  readonly closeButtonClassName: string;
}

const LIVE_EVENT_VISUALS: Record<AssignmentLiveEventKind, LiveEventVisualConfig> = {
  IN_TRANSIT: {
    imageSrc: "/stop-status/in_transit.gif",
    imageAlt: "Técnico en camino",
    surfaceClassName: "bg-[#efe8ff] border-[#d8c7ff]",
    titleClassName: "text-[#3c1e70]",
    descriptionClassName: "text-[#4c2889]/80",
    closeButtonClassName: "bg-[#e0d2ff]/80 hover:bg-[#d2beff] text-[#4c2889]",
  },
  ARRIVED: {
    imageSrc: "/stop-status/in_process.webp",
    imageAlt: "Técnico en parada",
    surfaceClassName: "bg-[#fef3dc] border-[#f6d9a0]",
    titleClassName: "text-[#6b4008]",
    descriptionClassName: "text-[#7c4d0f]/80",
    closeButtonClassName: "bg-[#fde4b3]/80 hover:bg-[#fbd58e] text-[#6b4008]",
  },
  COMPLETED: {
    imageSrc: "/stop-status/completed.webp",
    imageAlt: "Parada completada",
    surfaceClassName: "bg-[#e5f8ee] border-[#bcead2]",
    titleClassName: "text-[#145338]",
    descriptionClassName: "text-[#196645]/80",
    closeButtonClassName: "bg-[#c9efd9]/80 hover:bg-[#b0e6c7] text-[#145338]",
  },
  FAILED: {
    imageSrc: "/stop-status/failed.webp",
    imageAlt: "Parada fallida",
    surfaceClassName: "bg-[#fdeaea] border-[#f6c9c9]",
    titleClassName: "text-[#7f1d27]",
    descriptionClassName: "text-[#962632]/80",
    closeButtonClassName: "bg-[#fad0d0]/80 hover:bg-[#f6b8b8] text-[#7f1d27]",
  },
  ASSIGNMENT_COMPLETED: {
    imageSrc: "/assignment-route/start_or_finished.webp",
    imageAlt: "Asignación finalizada",
    surfaceClassName: "bg-[#dff6ee] border-[#b2e5d4]",
    titleClassName: "text-[#0f5140]",
    descriptionClassName: "text-[#156450]/80",
    closeButtonClassName: "bg-[#c0ebdc]/80 hover:bg-[#a5e0cc] text-[#0f5140]",
  },
};

export function AssignmentLiveEventCard({
  event,
  onDismiss,
  showSoundHint = false,
  className = "",
}: AssignmentLiveEventCardProps) {
  const visual = event ? LIVE_EVENT_VISUALS[event.kind] : null;
  const lastPlayedEventIdRef = useRef<string | null>(null);
  const soundState = useSyncExternalStore(
    subscribeLiveEventSoundState,
    getLiveEventSoundState,
    getServerLiveEventSoundState
  );

  useEffect(() => {
    initLiveEventNotificationSound();
  }, []);

  useEffect(() => {
    const eventId = event?.id ?? null;
    if (!eventId || lastPlayedEventIdRef.current === eventId) return;
    lastPlayedEventIdRef.current = eventId;

    void playLiveEventNotificationSound();
  }, [event?.id]);

  return (
    <div className={cn("w-[400px] xl:w-[468px] max-w-full pointer-events-none", className)}>
      <AnimatePresence mode="wait">
        {event && visual && (
          <motion.div
            key={event.id}
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, x: 48, y: 0 }}
            animate={{
              opacity: 1,
              x: 0,
              y: 0,
              transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] },
            }}
            exit={{
              opacity: 0,
              x: 0,
              y: 24,
              transition: { duration: 0.22, ease: [0.4, 0, 1, 1] },
            }}
            className={cn(
              "relative w-full pointer-events-auto select-none rounded-3xl px-4 py-3.5 xl:px-5 xl:py-4 min-h-[80px] xl:min-h-[96px] border shadow-none flex items-center gap-3.5 xl:gap-4",
              visual.surfaceClassName
            )}
          >
            {/* Imagen del estado a la izquierda */}
            <div className="relative size-14 xl:size-16 shrink-0 flex items-center justify-center">
              <Image
                src={visual.imageSrc}
                alt={visual.imageAlt}
                fill
                sizes="64px"
                unoptimized
                className="object-contain pointer-events-none"
              />
            </div>

            {/* Título y descripción a la derecha */}
            <div className="min-w-0 flex-1 pr-8">
              <h4
                className={cn(
                  "text-sm xl:text-[15px] font-semibold leading-snug truncate",
                  visual.titleClassName
                )}
              >
                {event.title}
              </h4>
              <p
                className={cn(
                  "text-xs xl:text-[13px] font-normal leading-snug mt-1 line-clamp-2",
                  visual.descriptionClassName
                )}
              >
                {event.description}
              </p>
            </div>

            {/* Botón de cierre en la esquina superior derecha */}
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Cerrar notificación"
              className={cn(
                "absolute top-3 right-3 size-7 rounded-full flex items-center justify-center transition-colors active:scale-95 cursor-pointer border-0 outline-none",
                visual.closeButtonClassName
              )}
            >
              <X className="size-4 stroke-[2.4]" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Aviso discreto: el navegador exige un clic en la página antes de permitir audio */}
      {showSoundHint && soundState === "locked" && (
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            onClick={() => {
              void unlockLiveEventNotificationSound();
            }}
            className="pointer-events-auto inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-white border border-slate-200 text-[11px] xl:text-xs font-medium text-slate-600 hover:bg-slate-50 active:scale-95 transition cursor-pointer select-none outline-none"
          >
            <BellOff className="size-3.5" />
            <span>Activar sonido de alertas</span>
          </button>
        </div>
      )}
    </div>
  );
}

export default AssignmentLiveEventCard;
