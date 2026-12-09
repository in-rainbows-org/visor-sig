import type { FixedCodeCandidate } from "../../domain/entities/fixed-code-candidate.entity";
import {
  AREA_RADIUS_DEFAULT_METERS,
  AREA_RADIUS_MAX_METERS,
  AREA_RADIUS_MIN_METERS,
  AREA_STOPS_DEFAULT,
  AREA_STOPS_MAX,
  AREA_STOPS_MIN,
  CalculatedRoute,
  RouteAreaCenter,
  RouteCartStop,
  RouteCreationWizardState,
  RouteServiceType,
  RouteStartingPoint,
  RouteTechnician,
  RouteWizardStep,
} from "../../domain/entities/route-wizard.entity";

export type RouteWizardAction =
  | { type: "START_WIZARD" }
  | { type: "SELECT_TECHNICIAN"; payload: RouteTechnician }
  | { type: "SET_SCHEDULED_DATE"; payload: string }
  | { type: "SELECT_SERVICE_TYPE"; payload: RouteServiceType }
  | { type: "SET_STARTING_POINT"; payload: RouteStartingPoint }
  | { type: "SET_AREA_CENTER"; payload: RouteAreaCenter }
  | { type: "SET_AREA_RADIUS"; payload: number }
  | { type: "SET_AREA_MAX_STOPS"; payload: number }
  | { type: "START_AREA_SEARCH" }
  | { type: "SET_AREA_STOPS"; payload: FixedCodeCandidate[] }
  | { type: "FAIL_AREA_SEARCH" }
  | { type: "ADD_STOP"; payload: FixedCodeCandidate }
  | { type: "REMOVE_STOP"; payload: { id: string } }
  | { type: "REORDER_STOPS"; payload: RouteCartStop[] }
  | { type: "START_CALCULATION" }
  | { type: "FINISH_CALCULATION" }
  | { type: "SET_CALCULATED_ROUTE"; payload: CalculatedRoute }
  | { type: "FAIL_CALCULATION" }
  | { type: "START_SAVING" }
  | { type: "FAIL_SAVING"; payload: string }
  | { type: "FINISH_SAVING" }
  | { type: "GO_TO_STEP"; payload: RouteWizardStep }
  | { type: "RESET_WIZARD" };

function getTodayDateString(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export const initialWizardState: RouteCreationWizardState = {
  isStarted: false,
  currentStep: RouteWizardStep.WELCOME,
  selectedTechnician: null,
  scheduledDate: getTodayDateString(),
  serviceType: null,
  startingPoint: null,
  areaCenter: null,
  areaRadiusMeters: AREA_RADIUS_DEFAULT_METERS,
  areaMaxStops: AREA_STOPS_DEFAULT,
  areaSearchState: "idle",
  areaSearchDirty: false,
  cartStops: [],
  calculationState: "idle",
  calculatedRoute: null,
  isSaving: false,
  saveError: null,
};

/**
 * Re-indexa una lista de paradas asignando orden ascendente del 1 al N.
 */
function reindexStops(stops: RouteCartStop[]): RouteCartStop[] {
  return stops.map((stop, index) => ({
    ...stop,
    orderIndex: index + 1,
  }));
}

export function routeCreationWizardReducer(
  state: RouteCreationWizardState,
  action: RouteWizardAction
): RouteCreationWizardState {
  switch (action.type) {
    case "START_WIZARD": {
      return {
        ...state,
        isStarted: true,
        currentStep: RouteWizardStep.TECHNICIAN,
      };
    }

    case "SELECT_TECHNICIAN": {
      return {
        ...state,
        selectedTechnician: action.payload,
      };
    }

    case "SET_SCHEDULED_DATE": {
      return {
        ...state,
        scheduledDate: action.payload,
      };
    }

    case "SELECT_SERVICE_TYPE": {
      const nextServiceType = action.payload;
      const serviceChanged =
        state.serviceType !== null && state.serviceType !== nextServiceType;

      if (serviceChanged) {
        const hadResults =
          state.areaSearchState === "searched" ||
          state.cartStops.length > 0 ||
          state.calculatedRoute !== null;
        return {
          ...state,
          serviceType: nextServiceType,
          cartStops: [],
          calculationState: "idle",
          calculatedRoute: null,
          areaSearchState: "idle",
          areaSearchDirty: hadResults || state.areaSearchDirty,
        };
      }

      return {
        ...state,
        serviceType: nextServiceType,
      };
    }

    case "SET_STARTING_POINT": {
      return {
        ...state,
        startingPoint: action.payload,
        calculationState: "idle",
        calculatedRoute: null,
      };
    }

    case "SET_AREA_CENTER": {
      const hadResults =
        state.areaSearchState === "searched" ||
        state.cartStops.length > 0 ||
        state.calculatedRoute !== null;
      return {
        ...state,
        areaCenter: action.payload,
        cartStops: [],
        calculationState: "idle",
        calculatedRoute: null,
        areaSearchState: "idle",
        areaSearchDirty: hadResults || state.areaSearchDirty,
      };
    }

    case "SET_AREA_RADIUS": {
      const nextRadius = Math.min(
        AREA_RADIUS_MAX_METERS,
        Math.max(AREA_RADIUS_MIN_METERS, Math.round(action.payload))
      );
      if (nextRadius === state.areaRadiusMeters) {
        return state;
      }

      const hadResults =
        state.areaSearchState === "searched" ||
        state.cartStops.length > 0 ||
        state.calculatedRoute !== null;

      return {
        ...state,
        areaRadiusMeters: nextRadius,
        cartStops: hadResults ? [] : state.cartStops,
        calculationState: hadResults ? "idle" : state.calculationState,
        calculatedRoute: hadResults ? null : state.calculatedRoute,
        areaSearchState: hadResults ? "idle" : state.areaSearchState,
        areaSearchDirty: hadResults || state.areaSearchDirty,
      };
    }

    case "SET_AREA_MAX_STOPS": {
      const nextMax = Math.min(
        AREA_STOPS_MAX,
        Math.max(AREA_STOPS_MIN, Math.round(action.payload))
      );
      if (nextMax === state.areaMaxStops) {
        return state;
      }

      const hadResults =
        state.areaSearchState === "searched" ||
        state.cartStops.length > 0 ||
        state.calculatedRoute !== null;

      return {
        ...state,
        areaMaxStops: nextMax,
        cartStops: hadResults ? [] : state.cartStops,
        calculationState: hadResults ? "idle" : state.calculationState,
        calculatedRoute: hadResults ? null : state.calculatedRoute,
        areaSearchState: hadResults ? "idle" : state.areaSearchState,
        areaSearchDirty: hadResults || state.areaSearchDirty,
      };
    }

    case "START_AREA_SEARCH": {
      return {
        ...state,
        areaSearchState: "searching",
      };
    }

    case "SET_AREA_STOPS": {
      const targetStatus = state.serviceType === "CUT" ? 3 : 1;
      const mappedStops: RouteCartStop[] = action.payload.map((candidate, index) => ({
        id: candidate.id,
        fixedCodeId: candidate.id,
        fixedCode: candidate.fixedCode,
        name: candidate.name,
        status: candidate.status,
        serviceType: state.serviceType ?? undefined,
        targetStatus,
        latitude: candidate.latitude,
        longitude: candidate.longitude,
        orderIndex: index + 1,
      }));

      return {
        ...state,
        cartStops: mappedStops,
        areaSearchState: "searched",
        areaSearchDirty: false,
        calculationState: "idle",
        calculatedRoute: null,
      };
    }

    case "FAIL_AREA_SEARCH": {
      return {
        ...state,
        areaSearchState: "idle",
      };
    }

    case "ADD_STOP": {
      const candidate = action.payload;
      if (state.cartStops.some((s) => s.fixedCodeId === candidate.id)) {
        return state;
      }

      const targetStatus = state.serviceType === "CUT" ? 3 : 1;

      const newStop: RouteCartStop = {
        id: candidate.id,
        fixedCodeId: candidate.id,
        fixedCode: candidate.fixedCode,
        name: candidate.name,
        status: candidate.status,
        serviceType: state.serviceType ?? undefined,
        targetStatus,
        latitude: candidate.latitude,
        longitude: candidate.longitude,
        orderIndex: state.cartStops.length + 1,
      };

      return {
        ...state,
        cartStops: [...state.cartStops, newStop],
        calculationState: "idle",
        calculatedRoute: null,
      };
    }

    case "REMOVE_STOP": {
      if (state.calculationState === "calculated") {
        return state;
      }
      const filtered = state.cartStops.filter((s) => s.id !== action.payload.id);
      return {
        ...state,
        cartStops: reindexStops(filtered),
        calculationState: "idle",
        calculatedRoute: null,
      };
    }

    case "REORDER_STOPS": {
      return {
        ...state,
        cartStops: reindexStops(action.payload),
        calculationState: "idle",
        calculatedRoute: null,
      };
    }

    case "START_CALCULATION": {
      return {
        ...state,
        calculationState: "calculating",
      };
    }

    case "SET_CALCULATED_ROUTE": {
      const route = action.payload;
      const orderMap = new Map<string, number>();
      const geomMap = new Map<string, Record<string, unknown> | string | null>();
      route.orderedStops.forEach((s, idx) => {
        orderMap.set(s.codigoFijoId, s.orderIndex ?? idx + 1);
        geomMap.set(s.codigoFijoId, s.legGeometry ?? null);
      });

      const reorderedStops = [...state.cartStops]
        .map((stop) => {
          const newOrder =
            orderMap.get(stop.fixedCodeId) ?? orderMap.get(stop.id);
          const newGeom =
            geomMap.get(stop.fixedCodeId) ?? geomMap.get(stop.id) ?? stop.routeGeometry;
          return {
            ...stop,
            orderIndex: newOrder ?? stop.orderIndex,
            routeGeometry: newGeom,
          };
        })
        .sort((a, b) => a.orderIndex - b.orderIndex)
        .map((stop, idx) => ({
          ...stop,
          orderIndex: idx + 1,
        }));

      return {
        ...state,
        calculationState: "calculated",
        calculatedRoute: route,
        cartStops: reorderedStops,
      };
    }

    case "FAIL_CALCULATION": {
      return {
        ...state,
        calculationState: "idle",
      };
    }

    case "FINISH_CALCULATION": {
      return {
        ...state,
        calculationState: "calculated",
      };
    }

    case "START_SAVING": {
      return {
        ...state,
        isSaving: true,
        saveError: null,
      };
    }

    case "FAIL_SAVING": {
      return {
        ...state,
        isSaving: false,
        saveError: action.payload,
      };
    }

    case "FINISH_SAVING": {
      return {
        ...state,
        isSaving: false,
        saveError: null,
      };
    }

    case "GO_TO_STEP": {
      return {
        ...state,
        currentStep: action.payload,
      };
    }

    case "RESET_WIZARD": {
      return initialWizardState;
    }

    default:
      return state;
  }
}
