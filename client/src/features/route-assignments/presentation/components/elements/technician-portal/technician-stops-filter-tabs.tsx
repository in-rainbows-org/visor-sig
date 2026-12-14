"use client";

import React from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import type { StopsFilterOption } from "@/features/route-assignments/domain/entities/assignment-execution.entity";
import type { AssignmentStopDetail } from "@/features/route-assignments/domain/entities/assignment-detail.entity";

export interface TechnicianStopsFilterTabsProps {
  activeTab: StopsFilterOption;
  onChangeTab: (tab: StopsFilterOption) => void;
  stops: readonly AssignmentStopDetail[];
  className?: string;
}

const FILTER_TABS: { key: StopsFilterOption; label: string }[] = [
  { key: "PENDING", label: "Pendientes" },
  { key: "FAILED", label: "Fallidas" },
  { key: "COMPLETED", label: "Completadas" },
];

export function TechnicianStopsFilterTabs({
  activeTab,
  onChangeTab,
  stops,
  className = "",
}: TechnicianStopsFilterTabsProps) {
  const counts: Record<StopsFilterOption, number> = {
    PENDING: stops.filter(
      (s) => s.status === "PENDING" || s.status === "IN_TRANSIT" || s.status === "ARRIVED"
    ).length,
    FAILED: stops.filter((s) => s.status === "FAILED").length,
    COMPLETED: stops.filter((s) => s.status === "COMPLETED").length,
  };

  const activeIndex = Math.max(
    0,
    FILTER_TABS.findIndex((t) => t.key === activeTab)
  );
  const activeCount = counts[activeTab];

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div
        role="tablist"
        aria-label="Filtro de paradas"
        className="relative w-full grid grid-cols-3 p-[2px] rounded-full bg-slate-200/75 select-none shadow-none border-0"
      >
        {/* Píldora azul deslizante */}
        <motion.div
          aria-hidden="true"
          initial={false}
          animate={{ x: `${activeIndex * 100}%` }}
          transition={{
            type: "spring",
            stiffness: 420,
            damping: 34,
            mass: 0.85,
          }}
          className="pointer-events-none absolute inset-y-[2px] left-[2px] w-[calc((100%-4px)/3)] rounded-full bg-gradient-to-r from-[#0d5eed] to-[#2582fb] shadow-sm"
        />

        {FILTER_TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChangeTab(tab.key)}
              className={cn(
                "relative z-10 h-9 px-2 rounded-full text-xs inline-flex items-center justify-center transition-colors duration-200 cursor-pointer border-0 bg-transparent outline-none shadow-none",
                isActive
                  ? "text-white font-semibold"
                  : "text-slate-600 font-medium hover:text-slate-900"
              )}
            >
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Conteo discreto debajo del switch */}
      <p className="text-xs font-medium text-slate-400 px-1">
        {activeCount} {activeCount === 1 ? "encontrada" : "encontradas"}
      </p>
    </div>
  );
}

export default TechnicianStopsFilterTabs;
