"use client";

import React from "react";
import { ListOrdered, Play } from "lucide-react";
import type { AssignmentStatus } from "@/features/route-assignments/domain/entities/route-assignment.entity";

export interface TechnicianViewStopsButtonProps {
  totalStops?: number;
  assignmentStatus?: AssignmentStatus | string;
  onClick: () => void;
  className?: string;
}

export function TechnicianViewStopsButton({
  assignmentStatus,
  onClick,
  className = "",
}: TechnicianViewStopsButtonProps) {
  const isAssigned = assignmentStatus === "ASSIGNED";
  const label = isAssigned ? "Comenzar" : "Ver detalles";

  return (
    <div
      className={`fixed bottom-6 inset-x-0 z-40 pointer-events-none select-none flex justify-center px-4 ${className}`}
    >
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        className="pointer-events-auto min-w-[224px] h-11 px-9 rounded-full bg-gradient-to-r from-[#0e4dcb] via-[#1660dc] to-[#2d83f3] text-white font-medium text-sm shadow-xl hover:shadow-2xl active:scale-[0.98] transition-all duration-200 inline-flex items-center justify-center gap-2 cursor-pointer border-0 ring-0 outline-none"
      >
        {isAssigned ? (
          <Play className="size-4 stroke-[2.2] fill-current" />
        ) : (
          <ListOrdered className="size-4 stroke-[2.2]" />
        )}
        <span>{label}</span>
      </button>
    </div>
  );
}

export default TechnicianViewStopsButton;
