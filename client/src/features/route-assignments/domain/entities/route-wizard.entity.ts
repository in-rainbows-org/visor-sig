/**
 * Entidades y tipos de dominio para el asistente guiado de creación de rutas (Wizard).
 */

export enum RouteWizardStep {
  WELCOME = 0,        // Pantalla de bienvenida / inicio ("Comencemos")
  TECHNICIAN = 1,     // Selección de Técnico responsable
  SCHEDULE_DATE = 2,  // Fecha de asignación
  SERVICE_TYPE = 3,   // Selección de Tipo de Servicio (Cortes vs Reconexiones)
  STARTING_POINT = 4, // Selección interactiva de Punto de Partida en el mapa
  AREA_SELECTION = 5, // Selección de área circular (centro, radio y cantidad de paradas)
  STOPS_CART = 6,     // Listado de paradas encontradas y cálculo de rutas
  SUMMARY = 7,        // Resumen final y confirmación deslizable
}

export const AREA_RADIUS_MIN_METERS = 100;
export const AREA_RADIUS_MAX_METERS = 1500;
export const AREA_RADIUS_STEP_METERS = 50;
export const AREA_RADIUS_DEFAULT_METERS = 250;

export const AREA_STOPS_MIN = 1;
export const AREA_STOPS_MAX = 10;
export const AREA_STOPS_DEFAULT = 5;

export type RouteServiceType = "CUT" | "RECONNECTION";

export type RouteCalculationState = "idle" | "calculating" | "calculated";

export type AreaSearchState = "idle" | "searching" | "searched";

export type RouteAreaCenter = {
  latitude: number;
  longitude: number;
};

export type RouteTechnician = {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role?: string;
};

export type RouteStartingPoint = {
  latitude: number;
  longitude: number;
  label?: string;
};

export type RouteCartStop = {
  id: string;             // Identificador único dentro del carrito
  orderIndex: number;     // Posición o secuencia del recorrido (1..N)
  fixedCodeId: string;    // ID del código fijo en el sistema
  fixedCode: number | null; // Número visible de código fijo (ej. 1024 o null)
  name: string | null;    // Nombre del titular o propietario (o null)
  status: number;         // Estado actual del inmueble (1: Normal, etc.)
  serviceType?: RouteServiceType; // Tipo de servicio asignado
  targetStatus?: number;  // Estado resultante proyectado
  latitude: number;       // Coordenada latitud
  longitude: number;      // Coordenada longitud
  routeGeometry?: Record<string, unknown> | string | null; // Geometría opcional de tramo (GeoJSON LineString)
};

export type OptimizedStop = {
  codigoFijoId: string;
  orderIndex: number;
  latitude: number;
  longitude: number;
  legDistanceKm: number;
  legDurationSeconds: number;
  legGeometry?: Record<string, unknown> | string | null;
};

export type CalculatedRoute = {
  totalDistanceKm: number;
  totalDurationSeconds: number;
  encodedPolyline: string | null;
  coordinates: [number, number][]; // Coordenadas decodificadas [lat, lng] para Leaflet
  orderedStops: OptimizedStop[];
};

export type RouteCreationWizardState = {
  isStarted: boolean;
  currentStep: RouteWizardStep;
  selectedTechnician: RouteTechnician | null;
  scheduledDate: string | null;
  serviceType: RouteServiceType | null;
  startingPoint: RouteStartingPoint | null;
  areaCenter: RouteAreaCenter | null;
  areaRadiusMeters: number;
  areaMaxStops: number;
  areaSearchState: AreaSearchState;
  areaSearchDirty: boolean;
  cartStops: RouteCartStop[];
  calculationState: RouteCalculationState;
  calculatedRoute: CalculatedRoute | null;
  isSaving: boolean;
  saveError: string | null;
};
