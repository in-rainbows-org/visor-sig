"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  AssignmentCoverageItem,
  WeeklyAssignmentCoverage,
} from "../../domain/entities/assignment-coverage.entity";
import { routeAssignmentRepository } from "../../infrastructure/repositories/route-assignment.repository-impl";

const EMPTY_COVERAGE_ITEMS: readonly AssignmentCoverageItem[] = [];

export function useAssignmentCoverage() {
  const [coverage, setCoverage] = useState<WeeklyAssignmentCoverage | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function loadInitialCoverage() {
      try {
        const res = await routeAssignmentRepository.getAssignmentsCoverage();
        if (!isMounted) return;

        if (res.ok) {
          setCoverage(res.data);
          setError(null);
        } else {
          setError(
            res.errors?.[0] || "No se pudo obtener la cobertura semanal de asignaciones."
          );
        }
      } catch {
        if (!isMounted) return;
        setError("Error de conexión al consultar las áreas de cobertura.");
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadInitialCoverage();

    return () => {
      isMounted = false;
    };
  }, []);

  const refetch = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const res = await routeAssignmentRepository.getAssignmentsCoverage();
      if (res.ok) {
        setCoverage(res.data);
        setError(null);
      } else {
        setError(
          res.errors?.[0] || "No se pudo obtener la cobertura semanal de asignaciones."
        );
      }
    } catch {
      setError("Error de conexión al consultar las áreas de cobertura.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    weekStart: coverage?.weekStart ?? null,
    weekEnd: coverage?.weekEnd ?? null,
    items: coverage?.items ?? EMPTY_COVERAGE_ITEMS,
    isLoading,
    error,
    refetch,
  };
}
