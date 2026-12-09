import type { ApiResult } from "@/features/shared/domain/types/api-results";
import type { FixedCodeCandidate } from "../entities/fixed-code-candidate.entity";

export type SearchCodigosFijosByAreaParams = {
  centerLatitude: number;
  centerLongitude: number;
  radiusMeters: number;
  limit: number;
  serviceType?: string | null;
};

export type RouteCandidateRepository = {
  searchCodigosFijosForAssignment(
    fixedCode: number,
    limit?: number,
    serviceType?: string
  ): Promise<ApiResult<FixedCodeCandidate[]>>;

  searchCodigosFijosByArea(
    params: SearchCodigosFijosByAreaParams
  ): Promise<ApiResult<FixedCodeCandidate[]>>;
};
