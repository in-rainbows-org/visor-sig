"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Briefcase, CheckCircle2, ClipboardList } from "lucide-react";
import type { TechnicianFeedItem } from "../../../../domain/entities/technician-dashboard.entity";
import { TechnicianFeedCard, type FeedTab } from "./technician-feed-card";

export interface TechnicianAssignmentsFeedProps {
  assignedItems: TechnicianFeedItem[];
  completedItems: TechnicianFeedItem[];
  defaultTab?: FeedTab;
  onSelectAssignment?: (item: TechnicianFeedItem) => void;
  className?: string;
}

const listContainerVariants = {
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
      staggerChildren: 0.045,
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

const listItemVariants = {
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
      duration: 0.24,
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

export function TechnicianAssignmentsFeed({
  assignedItems,
  completedItems,
  defaultTab = "ASSIGNED",
  onSelectAssignment,
  className = "",
}: TechnicianAssignmentsFeedProps) {
  const [activeTab, setActiveTab] = useState<FeedTab>(defaultTab);
  const [direction, setDirection] = useState<number>(1);

  const handleTabChange = (nextTab: FeedTab) => {
    if (nextTab === activeTab) return;
    setDirection(nextTab === "COMPLETED" ? 1 : -1);
    setActiveTab(nextTab);
  };

  const currentItems = activeTab === "ASSIGNED" ? assignedItems : completedItems;

  return (
    <div className={`space-y-4 ${className}`}>
      {/* 1. Título de la sección */}
      <h3 className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-tight">
        Mis asignaciones
      </h3>

      {/* 2. Switch de pestañas con indicador deslizante azul totalmente redondeado */}
      <div className="flex flex-col gap-2">
        <div
          role="tablist"
          aria-label="Filtrar asignaciones por estado"
          className="relative grid grid-cols-2 p-[2px] rounded-full bg-slate-200/75 w-full sm:w-[380px] select-none"
        >
          {/* Píldora azul deslizante */}
          <motion.div
            aria-hidden="true"
            initial={false}
            animate={{ x: activeTab === "ASSIGNED" ? "0%" : "100%" }}
            transition={{
              type: "spring",
              stiffness: 420,
              damping: 34,
              mass: 0.85,
            }}
            className="pointer-events-none absolute inset-y-[2px] left-[2px] w-[calc(50%-2px)] rounded-full bg-gradient-to-r from-[#0d5eed] to-[#2582fb] shadow-sm"
          />

          {/* Botón Asignadas */}
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "ASSIGNED"}
            onClick={() => handleTabChange("ASSIGNED")}
            className={`relative z-10 h-10 rounded-full inline-flex items-center justify-center gap-2 px-4 text-sm transition-colors duration-200 cursor-pointer border-0 bg-transparent shadow-none ${
              activeTab === "ASSIGNED"
                ? "text-white font-semibold"
                : "text-slate-600 font-medium hover:text-slate-900"
            }`}
          >
            <Briefcase className="size-4 stroke-[2.2]" />
            <span>Asignadas</span>
          </button>

          {/* Botón Completadas */}
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "COMPLETED"}
            onClick={() => handleTabChange("COMPLETED")}
            className={`relative z-10 h-10 rounded-full inline-flex items-center justify-center gap-2 px-4 text-sm transition-colors duration-200 cursor-pointer border-0 bg-transparent shadow-none ${
              activeTab === "COMPLETED"
                ? "text-white font-semibold"
                : "text-slate-600 font-medium hover:text-slate-900"
            }`}
          >
            <CheckCircle2 className="size-4 stroke-[2.2]" />
            <span>Completadas</span>
          </button>
        </div>

        {/* Texto gris simple indicando el total encontradas */}
        <p className="text-xs font-medium text-slate-400 px-1 pt-0.5">
          {currentItems.length} {currentItems.length === 1 ? "encontrada" : "encontradas"}
        </p>
      </div>

      {/* 3. Listado de tarjetas de asignación o Estado Vacío con entrada y salida animada */}
      <div className="overflow-x-clip">
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          {currentItems.length === 0 ? (
            <motion.div
              key={`${activeTab}-empty`}
              custom={direction}
              variants={listContainerVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="rounded-[28px] sm:rounded-[36px] border border-dashed border-slate-200 bg-white/70 p-8 sm:p-10 text-center space-y-2"
            >
              <ClipboardList className="size-8 text-slate-300 stroke-[1.5] mx-auto" />
              <h4 className="text-sm sm:text-base font-medium text-slate-700">
                {activeTab === "ASSIGNED"
                  ? "No tienes asignaciones pendientes"
                  : "Aún no hay asignaciones completadas"}
              </h4>
            </motion.div>
          ) : (
            <motion.div
              key={`${activeTab}-list`}
              custom={direction}
              variants={listContainerVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="space-y-3 sm:space-y-3.5 pt-1"
            >
              {currentItems.map((item) => (
                <motion.div key={item.id} variants={listItemVariants}>
                  <TechnicianFeedCard
                    item={item}
                    tab={activeTab}
                    onClick={
                      onSelectAssignment ? () => onSelectAssignment(item) : undefined
                    }
                  />
                </motion.div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
