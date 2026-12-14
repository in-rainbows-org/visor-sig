"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  Circle,
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  useMap,
  useMapEvent,
} from "react-leaflet";
import type { FixedCodeCandidate } from "@/features/route-assignments/domain/entities/fixed-code-candidate.entity";
import {
  notifyGeolocationError,
  requestCurrentBrowserPosition,
} from "@/features/route-assignments/presentation/utils/browser-geolocation";
import { RouteCreationZoomControls } from "./route-creation-zoom-controls";
import { getRouteMapTileConfig } from "../map-tiles.config";
import { useRouteCreationWizard } from "@/features/route-assignments/presentation/state/route-creation-wizard-store";
import {
  RouteWizardStep,
  type RouteAreaCenter,
  type RouteCartStop,
} from "@/features/route-assignments/domain/entities/route-wizard.entity";

// Coordenadas por defecto en Santa Cruz de la Sierra, Bolivia
export const SANTA_CRUZ_DEFAULT_CENTER: [number, number] = [-17.7833, -63.1821];
export const SANTA_CRUZ_DEFAULT_ZOOM = 13;

export type RouteCreationMapProps = {
  selectedCandidate?: FixedCodeCandidate | null;
  addedCandidates?: FixedCodeCandidate[];
  onSelectCandidate?: (candidate: FixedCodeCandidate) => void;
  onAddCandidate?: (candidate: FixedCodeCandidate) => void;
  className?: string;
};

/**
 * Calcula un bounding box aproximado alrededor de una circunferencia geográfica (en metros)
 * para encuadrar suavemente el área en Leaflet.
 */
function buildCircleBounds(
  center: RouteAreaCenter,
  radiusMeters: number
): L.LatLngBounds {
  const latDelta = radiusMeters / 111_320;
  const cosLat = Math.max(Math.cos((center.latitude * Math.PI) / 180), 1e-6);
  const lonDelta = radiusMeters / (111_320 * cosLat);
  return L.latLngBounds(
    [center.latitude - latDelta, center.longitude - lonDelta],
    [center.latitude + latDelta, center.longitude + lonDelta]
  );
}

// Controlador interno de mapa para enfocar y proveer zoom
function MapController({
  selectedCandidate,
  areaCenter,
  areaRadiusMeters,
  showSearchArea,
  calculatedCoordinates,
  onRegisterZoom,
  onRegisterFlyTo,
}: {
  selectedCandidate: FixedCodeCandidate | null | undefined;
  areaCenter: RouteAreaCenter | null;
  areaRadiusMeters: number;
  showSearchArea: boolean;
  calculatedCoordinates?: [number, number][];
  onRegisterZoom: (zoomIn: () => void, zoomOut: () => void) => void;
  onRegisterFlyTo: (flyToPoint: (lat: number, lng: number) => void) => void;
}) {
  const map = useMap();

  // Invalida el tamaño en el montaje para erradicar fondos grises en Next.js
  useEffect(() => {
    map.invalidateSize();
    const t1 = setTimeout(() => map.invalidateSize(), 100);
    const t2 = setTimeout(() => map.invalidateSize(), 400);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [map]);

  useEffect(() => {
    onRegisterZoom(
      () => map.zoomIn(),
      () => map.zoomOut()
    );
    onRegisterFlyTo((latitude: number, longitude: number) => {
      const targetZoom = 17;
      const size = map.getSize();
      const isDesktop =
        typeof window !== "undefined" && window.innerWidth >= 1024;

      if (isDesktop && size && size.x > 0) {
        // Compensar la tarjeta flotante izquierda para centrar el punto en el mapa visible
        const cardRightEdge =
          window.innerWidth >= 1536 ? 564 : window.innerWidth >= 1280 ? 524 : 478;
        const offsetX = Math.min(cardRightEdge, Math.round(size.x * 0.5)) / 2;
        const projected = map.project([latitude, longitude], targetZoom);
        const shiftedCenter = map.unproject(
          L.point(projected.x - offsetX, projected.y),
          targetZoom
        );
        map.flyTo(shiftedCenter, targetZoom, {
          animate: true,
          duration: 0.7,
        });
      } else {
        map.flyTo([latitude, longitude], targetZoom, {
          animate: true,
          duration: 0.7,
        });
      }
    });
  }, [map, onRegisterZoom, onRegisterFlyTo]);

  // Enfocar suavemente a una vivienda seleccionada si aplica
  useEffect(() => {
    if (!selectedCandidate) return;
    const { latitude, longitude } = selectedCandidate;
    if (isNaN(latitude) || isNaN(longitude)) return;

    map.flyTo([latitude, longitude], 17, {
      animate: true,
      duration: 0.8,
    });
  }, [selectedCandidate, map]);

  // Encuadrar el área circular cuando se posiciona el centro o cambia el radio
  useEffect(() => {
    if (!showSearchArea || !areaCenter) return;

    const timer = window.setTimeout(() => {
      const size = map.getSize();
      if (!size || size.x <= 0 || size.y <= 0) return;

      const bounds = buildCircleBounds(areaCenter, areaRadiusMeters);
      const isDesktop = typeof window !== "undefined" && window.innerWidth >= 1024;

      const leftPad = isDesktop
        ? Math.min(520, Math.max(48, Math.round(size.x * 0.45)))
        : 28;
      const rightPad = isDesktop ? 56 : 28;
      const topPad = isDesktop ? 72 : 44;
      const bottomPad = isDesktop ? 56 : 84;

      map.fitBounds(bounds, {
        paddingTopLeft: [leftPad, topPad],
        paddingBottomRight: [rightPad, bottomPad],
        animate: true,
        maxZoom: 17,
      });
    }, 40);

    return () => {
      window.clearTimeout(timer);
    };
  }, [showSearchArea, areaCenter, areaRadiusMeters, map]);

  // Encuadrar la polilínea completa de la ruta calculada
  useEffect(() => {
    if (!calculatedCoordinates || calculatedCoordinates.length < 2) return;
    const isDesktop = typeof window !== "undefined" && window.innerWidth >= 1024;
    map.fitBounds(L.latLngBounds(calculatedCoordinates), {
      paddingTopLeft: isDesktop ? [480, 64] : [48, 64],
      paddingBottomRight: [48, 64],
      animate: true,
      maxZoom: 17,
    });
  }, [calculatedCoordinates, map]);

  return null;
}

// Escucha de clics en el mapa para fijar el Punto de Partida (Paso 4) o Centro de Área (Paso 5)
function MapClickPicker({
  isStartingPointActive,
  isAreaSelectionActive,
  onPickStartingPoint,
  onPickAreaCenter,
}: {
  isStartingPointActive: boolean;
  isAreaSelectionActive: boolean;
  onPickStartingPoint: (coords: { latitude: number; longitude: number }) => void;
  onPickAreaCenter: (coords: { latitude: number; longitude: number }) => void;
}) {
  const latestRef = useRef({
    isStartingPointActive,
    isAreaSelectionActive,
    onPickStartingPoint,
    onPickAreaCenter,
  });

  useEffect(() => {
    latestRef.current = {
      isStartingPointActive,
      isAreaSelectionActive,
      onPickStartingPoint,
      onPickAreaCenter,
    };
  }, [
    isStartingPointActive,
    isAreaSelectionActive,
    onPickStartingPoint,
    onPickAreaCenter,
  ]);

  const handleMapClick = useCallback((e: L.LeafletMouseEvent) => {
    const {
      isStartingPointActive: startingActive,
      isAreaSelectionActive: areaActive,
      onPickStartingPoint: pickStart,
      onPickAreaCenter: pickArea,
    } = latestRef.current;

    if (startingActive) {
      pickStart({
        latitude: e.latlng.lat,
        longitude: e.latlng.lng,
      });
    } else if (areaActive) {
      pickArea({
        latitude: e.latlng.lat,
        longitude: e.latlng.lng,
      });
    }
  }, []);

  useMapEvent("click", handleMapClick);
  return null;
}

// Configuración y cache del ícono del Punto de Partida (start-point.webp)
const START_POINT_SIZE: [number, number] = [42, 50];
const START_POINT_ANCHOR: [number, number] = [13.5, 46.5];

let cachedStartingIcon: L.Icon | null = null;

function getStartingPinIcon(): L.Icon {
  if (cachedStartingIcon) return cachedStartingIcon;
  cachedStartingIcon = L.icon({
    iconUrl: "/navigation-map/start-point.webp",
    iconSize: START_POINT_SIZE,
    iconAnchor: START_POINT_ANCHOR,
    popupAnchor: [0, -46.5],
    className: "route-start-point-pin",
  });
  return cachedStartingIcon;
}

// Configuración y cache del ícono central del Área de Cobertura (center-area.png)
// Pin 3D azul apoyado sobre el centro del disco blanco concéntrico (x = 50%, y ≈ 60%)
const AREA_CENTER_SIZE: [number, number] = [56, 56];
const AREA_CENTER_ANCHOR: [number, number] = [28, 34];

let cachedAreaCenterIcon: L.DivIcon | null = null;

function getAreaCenterPinIcon(): L.DivIcon {
  if (cachedAreaCenterIcon) return cachedAreaCenterIcon;
  cachedAreaCenterIcon = L.divIcon({
    className: "route-area-center-pin !bg-transparent !border-0",
    iconSize: AREA_CENTER_SIZE,
    iconAnchor: AREA_CENTER_ANCHOR,
    html: `
      <div style="width: 56px; height: 56px; pointer-events: none; user-select: none;">
        <img
          src="/assignment-route/center-area.png"
          alt="Centro del área de cobertura"
          style="width: 56px; height: 56px; object-fit: contain; display: block; pointer-events: none;"
        />
      </div>
    `,
  });
  return cachedAreaCenterIcon;
}

// Configuración y cache de íconos numerados de paradas (stop-point.webp)
const STOP_POINT_SIZE: [number, number] = [42, 51.5];
const STOP_POINT_ANCHOR: [number, number] = [21, 51.5];

const stopIconCache = new Map<number, L.DivIcon>();

/**
 * Calcula retrasos progresivos suaves (en ms) ordenados desde el centro del área
 * hacia la periferia para que las paradas aparezcan gradualmente en el mapa.
 */
function computeRadialRevealDelays(
  stops: readonly RouteCartStop[],
  center: RouteAreaCenter
): Map<string, number> {
  const delays = new Map<string, number>();
  if (stops.length === 0) return delays;

  const baseDelayMs = 140;
  if (stops.length === 1) {
    delays.set(stops[0].id, baseDelayMs);
    return delays;
  }

  const cosLat = Math.max(Math.cos((center.latitude * Math.PI) / 180), 1e-6);
  const measured = stops
    .map((stop) => {
      const dLat = (stop.latitude - center.latitude) * 111_320;
      const dLng = (stop.longitude - center.longitude) * 111_320 * cosLat;
      return {
        id: stop.id,
        distanceMeters: Math.hypot(dLat, dLng),
      };
    })
    .sort((a, b) => a.distanceMeters - b.distanceMeters);

  const minDist = measured[0].distanceMeters;
  const maxDist = measured[measured.length - 1].distanceMeters;
  const distSpan = Math.max(maxDist - minDist, 1);
  const count = measured.length;
  const totalWaveMs = Math.min(1650, Math.max(450, (count - 1) * 230));

  measured.forEach((item, rankIndex) => {
    const distRatio = (item.distanceMeters - minDist) / distSpan;
    const rankRatio = rankIndex / (count - 1);
    const waveProgress = 0.65 * distRatio + 0.35 * rankRatio;
    const delayMs = baseDelayMs + Math.round(waveProgress * totalWaveMs);
    delays.set(item.id, delayMs);
  });

  return delays;
}

function getStopCartPinIcon(orderIndex: number): L.DivIcon {
  const existing = stopIconCache.get(orderIndex);
  if (existing) return existing;

  const fontSize = orderIndex >= 100 ? "10px" : orderIndex >= 10 ? "12px" : "13.5px";

  const icon = L.divIcon({
    className: "route-stop-cart-div-icon !bg-transparent !border-0",
    iconSize: STOP_POINT_SIZE,
    iconAnchor: STOP_POINT_ANCHOR,
    popupAnchor: [0, -51.5],
    html: `
      <div class="route-stop-pin-inner" style="position: relative; width: 42px; height: 51.5px; transform-origin: 21px 51.5px; user-select: none;">
        <img
          src="/navigation-map/stop-point.webp"
          alt="Parada ${orderIndex}"
          style="width: 42px; height: 51.5px; display: block; pointer-events: none;"
        />
        <span
          style="
            position: absolute;
            top: 44.5%;
            left: 49%;
            transform: translate(-50%, -50%);
            font-family: var(--font-montserrat, Montserrat, sans-serif);
            font-weight: 800;
            color: #0e4dcb;
            font-size: ${fontSize};
            line-height: 1;
            text-align: center;
            pointer-events: none;
            letter-spacing: -0.5px;
          "
        >
          ${orderIndex}
        </span>
      </div>
    `,
  });

  stopIconCache.set(orderIndex, icon);
  return icon;
}

// Marcador de parada que reproduce una entrada suave y progresiva vía Web Animations API
function RadialStopMarker({
  position,
  icon,
  revealDelayMs,
}: {
  position: [number, number];
  icon: L.DivIcon;
  revealDelayMs: number | null;
}) {
  const markerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    if (revealDelayMs === null) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const inner = markerRef.current
      ?.getElement()
      ?.querySelector<HTMLElement>(".route-stop-pin-inner");
    if (!inner || typeof inner.animate !== "function") return;

    const anim = inner.animate(
      [
        { opacity: 0, transform: "translateY(14px) scale(0.4)" },
        { opacity: 1, transform: "translateY(-2px) scale(1.04)", offset: 0.72 },
        { opacity: 1, transform: "translateY(0) scale(1)" },
      ],
      {
        duration: 520,
        delay: revealDelayMs,
        easing: "cubic-bezier(0.16, 1, 0.3, 1)",
        fill: "backwards",
      }
    );

    return () => {
      anim.cancel();
    };
  }, [revealDelayMs]);

  return <Marker ref={markerRef} position={position} icon={icon} />;
}

// Subcomponente de polilínea animada que dibuja el avance progresivo de la ruta vial
function AnimatedRoutePolyline({
  coordinates,
}: {
  coordinates: [number, number][];
}) {
  const [animatedCoords, setAnimatedCoords] = useState<[number, number][]>([]);
  const animFrameRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);

  useEffect(() => {
    if (!coordinates || coordinates.length < 2) {
      animFrameRef.current = requestAnimationFrame(() => {
        setAnimatedCoords(coordinates || []);
      });
      return () => {
        if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      };
    }

    startTimeRef.current = null;
    const totalPoints = coordinates.length;
    const durationMs = Math.min(2500, Math.max(1650, totalPoints * 17));

    const animate = (timestamp: number) => {
      if (!startTimeRef.current) {
        startTimeRef.current = timestamp;
        setAnimatedCoords([coordinates[0], coordinates[0]]);
        animFrameRef.current = requestAnimationFrame(animate);
        return;
      }
      const elapsed = timestamp - startTimeRef.current;
      const progress = Math.min(1, elapsed / durationMs);

      const ease =
        progress < 0.5
          ? 2 * progress * progress
          : 1 - Math.pow(-2 * progress + 2, 2) / 2;
      const floatIndex = ease * (totalPoints - 1);
      const baseIndex = Math.floor(floatIndex);
      const fraction = floatIndex - baseIndex;

      if (baseIndex >= totalPoints - 1) {
        setAnimatedCoords(coordinates);
        return;
      }

      const p1 = coordinates[baseIndex];
      const p2 = coordinates[baseIndex + 1];

      const currentHead: [number, number] = [
        p1[0] + (p2[0] - p1[0]) * fraction,
        p1[1] + (p2[1] - p1[1]) * fraction,
      ];

      const currentSegment = [...coordinates.slice(0, baseIndex + 1), currentHead];
      setAnimatedCoords(currentSegment);

      if (progress < 1) {
        animFrameRef.current = requestAnimationFrame(animate);
      }
    };

    animFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [coordinates]);

  if (!coordinates || coordinates.length < 2) return null;

  return (
    <>
      {/* 1. Silueta tenue de fondo para mostrar el corredor vial completo */}
      <Polyline
        positions={coordinates}
        pathOptions={{
          color: "#0e4dcb",
          weight: 4,
          opacity: 0.18,
          lineCap: "round",
          lineJoin: "round",
        }}
      />
      {/* 2. Trazado vial activo en avance progresivo con azul vibrante */}
      {animatedCoords.length >= 2 && (
        <Polyline
          positions={animatedCoords}
          pathOptions={{
            color: "#0e4dcb",
            weight: 5,
            opacity: 0.9,
            lineCap: "round",
            lineJoin: "round",
          }}
        />
      )}
    </>
  );
}

export function RouteCreationMap({
  selectedCandidate,
  className = "",
}: RouteCreationMapProps) {
  const {
    currentStep,
    startingPoint,
    setStartingPoint,
    areaCenter,
    areaRadiusMeters,
    areaSearchState,
    setAreaCenter,
    cartStops,
    calculationState,
    calculatedRoute,
  } = useRouteCreationWizard();

  const zoomInRef = useRef<() => void>(() => {});
  const zoomOutRef = useRef<() => void>(() => {});
  const flyToRef = useRef<(lat: number, lng: number) => void>(() => {});
  const [isLocating, setIsLocating] = useState(false);

  const handleRegisterZoom = useCallback((zIn: () => void, zOut: () => void) => {
    zoomInRef.current = zIn;
    zoomOutRef.current = zOut;
  }, []);

  const handleRegisterFlyTo = useCallback(
    (flyToPoint: (lat: number, lng: number) => void) => {
      flyToRef.current = flyToPoint;
    },
    []
  );

  const isStartingPointStep = currentStep === RouteWizardStep.STARTING_POINT;
  const isAreaSelectionStep = currentStep === RouteWizardStep.AREA_SELECTION;

  const isStartingPointStepRef = useRef(isStartingPointStep);
  useEffect(() => {
    isStartingPointStepRef.current = isStartingPointStep;
  }, [isStartingPointStep]);

  const handleLocateCurrentUser = useCallback(async () => {
    if (isLocating || !isStartingPointStepRef.current) return;

    setIsLocating(true);
    const result = await requestCurrentBrowserPosition({
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 0,
    });
    setIsLocating(false);

    if (!isStartingPointStepRef.current) return;

    if (!result.ok) {
      notifyGeolocationError(
        result.reason,
        "o haz clic directamente sobre el mapa."
      );
      return;
    }

    const { latitude, longitude } = result.coords;
    setStartingPoint({ latitude, longitude });
    flyToRef.current(latitude, longitude);
  }, [isLocating, setStartingPoint]);

  // Mostrar el área circular y su indicador central mientras NO se hayan iniciado/calculado las rutas
  // ni se esté en el resumen final.
  const showSearchArea =
    Boolean(areaCenter) &&
    calculationState === "idle" &&
    (currentStep === RouteWizardStep.AREA_SELECTION ||
      currentStep === RouteWizardStep.STOPS_CART);

  const tileConfig = useMemo(() => getRouteMapTileConfig("stadia_osm_bright"), []);

  // Renderer SVG dedicado para el círculo de búsqueda (evita recortes o frames en blanco con L.Canvas + fitBounds)
  const areaSvgRenderer = useMemo(() => L.svg({ padding: 0.5 }), []);

  const areaCenterLatLng = useMemo<[number, number] | null>(
    () => (areaCenter ? [areaCenter.latitude, areaCenter.longitude] : null),
    [areaCenter]
  );

  const areaCirclePathOptions = useMemo(
    () => ({
      color: "#0e4dcb",
      weight: 2.5,
      opacity: 0.9,
      fillColor: "#2579f6",
      fillOpacity: 0.16,
    }),
    []
  );

  const renderedCartStops = useMemo(() => {
    const shouldAnimateRadial =
      areaSearchState === "searched" &&
      calculationState === "idle" &&
      Boolean(areaCenter);

    const delays =
      shouldAnimateRadial && areaCenter
        ? computeRadialRevealDelays(cartStops, areaCenter)
        : null;

    return cartStops.map((stop: RouteCartStop) => ({
      key: `stop-${stop.id}-${stop.orderIndex}`,
      position: [stop.latitude, stop.longitude] as [number, number],
      icon: getStopCartPinIcon(stop.orderIndex),
      revealDelayMs: delays?.get(stop.id) ?? null,
    }));
  }, [cartStops, areaCenter, areaSearchState, calculationState]);

  return (
    <div
      className={`relative w-full h-full overflow-hidden ${
        isStartingPointStep || isAreaSelectionStep ? "cursor-crosshair" : ""
      } ${className}`}
    >
      <MapContainer
        center={
          selectedCandidate
            ? [selectedCandidate.latitude, selectedCandidate.longitude]
            : SANTA_CRUZ_DEFAULT_CENTER
        }
        zoom={selectedCandidate ? 17 : SANTA_CRUZ_DEFAULT_ZOOM}
        zoomControl={false}
        attributionControl={false}
        preferCanvas={true}
        className="w-full h-full z-0"
      >
        {/* Capa Base: Stadia Maps OSM Bright */}
        <TileLayer
          url={tileConfig.url}
          maxZoom={tileConfig.maxZoom}
          {...(tileConfig.subdomains ? { subdomains: tileConfig.subdomains } : {})}
          attribution={tileConfig.attribution}
        />

        <MapController
          selectedCandidate={selectedCandidate}
          areaCenter={areaCenter}
          areaRadiusMeters={areaRadiusMeters}
          showSearchArea={showSearchArea}
          calculatedCoordinates={calculatedRoute?.coordinates}
          onRegisterZoom={handleRegisterZoom}
          onRegisterFlyTo={handleRegisterFlyTo}
        />

        {/* Captura de clics para Punto de Partida (Paso 4) o Centro del Área (Paso 5) */}
        <MapClickPicker
          isStartingPointActive={isStartingPointStep}
          isAreaSelectionActive={isAreaSelectionStep}
          onPickStartingPoint={setStartingPoint}
          onPickAreaCenter={setAreaCenter}
        />

        {/* Circunferencia y marcador central del Área de Cobertura (desaparece al calcular rutas) */}
        {showSearchArea && areaCenterLatLng && (
          <>
            <Circle
              key="search-area-circle"
              center={areaCenterLatLng}
              radius={areaRadiusMeters}
              renderer={areaSvgRenderer}
              interactive={false}
              pathOptions={areaCirclePathOptions}
            />
            <Marker
              key="area-center-marker"
              position={areaCenterLatLng}
              icon={getAreaCenterPinIcon()}
              zIndexOffset={600}
              interactive={false}
            />
          </>
        )}

        {/* Trazado Vial Animado con Avance Progresivo */}
        {calculatedRoute?.coordinates && calculatedRoute.coordinates.length > 0 && (
          <AnimatedRoutePolyline coordinates={calculatedRoute.coordinates} />
        )}

        {/* Marcador del Punto de Partida (sin popover) */}
        {startingPoint && (
          <Marker
            position={[startingPoint.latitude, startingPoint.longitude]}
            icon={getStartingPinIcon()}
          />
        )}

        {/* Marcadores numerados del Carrito de Paradas (aparición radial en Paso 5, sin popover) */}
        {renderedCartStops.map((stop) => (
          <RadialStopMarker
            key={stop.key}
            position={stop.position}
            icon={stop.icon}
            revealDelayMs={stop.revealDelayMs}
          />
        ))}
      </MapContainer>

      {/* Controles Flotantes de Zoom (+ y -) y Ubicación Actual (solo Paso 4) */}
      <div className="absolute bottom-20 sm:bottom-24 lg:bottom-6 lg:right-6 right-4 z-[1000] pointer-events-auto">
        <RouteCreationZoomControls
          onZoomIn={() => zoomInRef.current()}
          onZoomOut={() => zoomOutRef.current()}
          showLocateButton={isStartingPointStep}
          isLocating={isLocating}
          locateLabel="Usar mi ubicación actual como punto de partida"
          onLocateCurrentUser={() => void handleLocateCurrentUser()}
        />
      </div>
    </div>
  );
}

export default RouteCreationMap;
