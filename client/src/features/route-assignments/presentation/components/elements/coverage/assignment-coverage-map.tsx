"use client";

import React, { useCallback, useEffect, useMemo, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Maximize2 } from "lucide-react";
import {
  Circle,
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvent,
} from "react-leaflet";
import type { AssignmentCoverageItem } from "@/features/route-assignments/domain/entities/assignment-coverage.entity";
import type { AssignmentStopDetail } from "@/features/route-assignments/domain/entities/assignment-detail.entity";
import { cn } from "@/lib/utils";
import { RouteCreationZoomControls } from "../create/route-creation-zoom-controls";
import { getDetailStopPinIcon } from "../detail/assignment-detail-markers";
import { getRouteMapTileConfig } from "../map-tiles.config";
import {
  getCoverageCenterBadgeIcon,
  getCoverageStatusVisuals,
} from "./assignment-coverage-markers";

const SANTA_CRUZ_DEFAULT_CENTER: [number, number] = [-17.7833, -63.1821];
const SANTA_CRUZ_DEFAULT_ZOOM = 13;

export type AssignmentCoverageMapProps = {
  items: readonly AssignmentCoverageItem[];
  selectedAssignment: AssignmentCoverageItem | null;
  selectedStop: AssignmentStopDetail | null;
  hideZoomControls?: boolean;
  onSelectAssignment: (assignmentId: string) => void;
  onDeselectAssignment: () => void;
  onSelectStop: (stop: AssignmentStopDetail) => void;
  className?: string;
};

/**
 * Calcula un bounding box geográfico alrededor de una circunferencia (en metros).
 */
function buildCircleBounds(
  latitude: number,
  longitude: number,
  radiusMeters: number
): L.LatLngBounds {
  const latDelta = radiusMeters / 111_320;
  const cosLat = Math.max(Math.cos((latitude * Math.PI) / 180), 1e-6);
  const lonDelta = radiusMeters / (111_320 * cosLat);
  return L.latLngBounds(
    [latitude - latDelta, longitude - lonDelta],
    [latitude + latDelta, longitude + lonDelta]
  );
}

function buildAllCirclesBounds(
  items: readonly AssignmentCoverageItem[]
): L.LatLngBounds | null {
  if (items.length === 0) return null;

  let combined: L.LatLngBounds | null = null;
  for (const item of items) {
    const circleBounds = buildCircleBounds(
      item.coverageCenterLat,
      item.coverageCenterLng,
      item.coverageRadiusMeters
    );
    if (!combined) {
      combined = circleBounds;
    } else {
      combined.extend(circleBounds);
    }
  }
  return combined;
}

function getOffsetCenter(
  map: L.Map,
  latitude: number,
  longitude: number,
  targetZoom: number,
  pixelOffsetX: number,
  pixelOffsetY: number = 0
): [number, number] {
  if (pixelOffsetX === 0 && pixelOffsetY === 0) return [latitude, longitude];
  const projected = map.project([latitude, longitude], targetZoom);
  const shifted = L.point(projected.x - pixelOffsetX, projected.y + pixelOffsetY);
  const unprojected = map.unproject(shifted, targetZoom);
  return [unprojected.lat, unprojected.lng];
}

type CoverageMapControllerProps = {
  items: readonly AssignmentCoverageItem[];
  selectedAssignment: AssignmentCoverageItem | null;
  selectedStop: AssignmentStopDetail | null;
  onRegisterZoom: (zoomIn: () => void, zoomOut: () => void) => void;
  onRegisterFitAll: (fitAll: () => void) => void;
};

function CoverageMapController({
  items,
  selectedAssignment,
  selectedStop,
  onRegisterZoom,
  onRegisterFitAll,
}: CoverageMapControllerProps) {
  const map = useMap();
  const hasInitialFittedRef = useRef<boolean>(false);

  // Invalida tamaño al montar para evitar áreas grises en transiciones de Next.js
  useEffect(() => {
    map.invalidateSize();
    const t1 = window.setTimeout(() => map.invalidateSize(), 100);
    const t2 = window.setTimeout(() => map.invalidateSize(), 400);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [map]);

  const fitAllCoverage = useCallback(() => {
    const bounds = buildAllCirclesBounds(items);
    if (!bounds) return;

    const size = map.getSize();
    if (!size || size.x <= 0 || size.y <= 0) return;

    const isDesktop = typeof window !== "undefined" && window.innerWidth >= 1024;
    const leftPad = selectedAssignment
      ? isDesktop
        ? Math.min(540, Math.max(48, Math.round(size.x * 0.45)))
        : 28
      : isDesktop
        ? 104
        : 28;
    const rightPad = isDesktop ? 56 : 28;
    const topPad = isDesktop ? 104 : 112;
    const bottomPad = isDesktop ? 56 : selectedAssignment ? 96 : 56;

    map.fitBounds(bounds, {
      paddingTopLeft: [leftPad, topPad],
      paddingBottomRight: [rightPad, bottomPad],
      animate: true,
      maxZoom: 16,
    });
  }, [items, map, selectedAssignment]);

  useEffect(() => {
    onRegisterZoom(
      () => map.zoomIn(),
      () => map.zoomOut()
    );
    onRegisterFitAll(fitAllCoverage);
  }, [map, fitAllCoverage, onRegisterZoom, onRegisterFitAll]);

  // Encuadre inicial de todas las áreas de cobertura cuando llegan los datos
  useEffect(() => {
    if (items.length === 0 || hasInitialFittedRef.current) return;

    const timer = window.setTimeout(() => {
      const bounds = buildAllCirclesBounds(items);
      if (!bounds) return;
      const size = map.getSize();
      if (!size || size.x <= 0 || size.y <= 0) return;

      const isDesktop = typeof window !== "undefined" && window.innerWidth >= 1024;
      map.fitBounds(bounds, {
        paddingTopLeft: [isDesktop ? 104 : 28, isDesktop ? 104 : 112],
        paddingBottomRight: [isDesktop ? 56 : 28, 56],
        animate: true,
        maxZoom: 16,
      });
      hasInitialFittedRef.current = true;
    }, 60);

    return () => {
      window.clearTimeout(timer);
    };
  }, [items, map]);

  // Encuadre suave hacia la circunferencia seleccionada compensando la tarjeta izquierda en escritorio
  const selectedId = selectedAssignment?.id ?? null;
  const selectedCenterLat = selectedAssignment?.coverageCenterLat ?? null;
  const selectedCenterLng = selectedAssignment?.coverageCenterLng ?? null;
  const selectedRadius = selectedAssignment?.coverageRadiusMeters ?? null;

  useEffect(() => {
    if (
      !selectedId ||
      selectedCenterLat === null ||
      selectedCenterLng === null ||
      selectedRadius === null
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      const size = map.getSize();
      if (!size || size.x <= 0 || size.y <= 0) return;

      const bounds = buildCircleBounds(
        selectedCenterLat,
        selectedCenterLng,
        selectedRadius
      );
      const isDesktop = typeof window !== "undefined" && window.innerWidth >= 1024;

      const leftPad = isDesktop
        ? Math.min(540, Math.max(48, Math.round(size.x * 0.45)))
        : 28;
      const rightPad = isDesktop ? 56 : 28;
      const topPad = isDesktop ? 104 : 112;
      const bottomPad = isDesktop ? 56 : 96;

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
  }, [selectedId, selectedCenterLat, selectedCenterLng, selectedRadius, map]);

  // Vuelo suave hacia una parada seleccionada dentro del área activa
  const selectedStopId = selectedStop?.id ?? null;
  const selectedStopLat = selectedStop?.latitude ?? null;
  const selectedStopLng = selectedStop?.longitude ?? null;

  useEffect(() => {
    if (!selectedStopId || selectedStopLat === null || selectedStopLng === null) {
      return;
    }

    const targetZoom = 17;
    const size = map.getSize();
    const isDesktop = typeof window !== "undefined" && window.innerWidth >= 1024;

    if (isDesktop && size && size.x > 0) {
      const cardRightEdge =
        window.innerWidth >= 1536 ? 564 : window.innerWidth >= 1280 ? 524 : 478;
      const offsetX = Math.min(cardRightEdge, Math.round(size.x * 0.5)) / 2;
      try {
        const center = getOffsetCenter(
          map,
          selectedStopLat,
          selectedStopLng,
          targetZoom,
          offsetX,
          0
        );
        map.flyTo(center, targetZoom, { animate: true, duration: 0.7 });
      } catch {
        map.flyTo([selectedStopLat, selectedStopLng], targetZoom, {
          animate: true,
          duration: 0.7,
        });
      }
    } else {
      map.flyTo([selectedStopLat, selectedStopLng], targetZoom, {
        animate: true,
        duration: 0.7,
      });
    }
  }, [selectedStopId, selectedStopLat, selectedStopLng, map]);

  return null;
}

function MapBackgroundClickHandler({
  hasSelection,
  lastInteractiveClickRef,
  onDeselect,
}: {
  hasSelection: boolean;
  lastInteractiveClickRef: React.MutableRefObject<number>;
  onDeselect: () => void;
}) {
  const latestRef = useRef({ hasSelection, onDeselect });

  useEffect(() => {
    latestRef.current = { hasSelection, onDeselect };
  }, [hasSelection, onDeselect]);

  const handleMapClick = useCallback(() => {
    if (Date.now() - lastInteractiveClickRef.current < 80) {
      return;
    }
    if (latestRef.current.hasSelection) {
      latestRef.current.onDeselect();
    }
  }, [lastInteractiveClickRef]);

  useMapEvent("click", handleMapClick);
  return null;
}

type CoverageCircleLayerProps = {
  item: AssignmentCoverageItem;
  isSelected: boolean;
  hasAnySelection: boolean;
  renderer: L.SVG;
  onClick: (assignmentId: string, event: L.LeafletMouseEvent) => void;
};

function CoverageCircleLayer({
  item,
  isSelected,
  hasAnySelection,
  renderer,
  onClick,
}: CoverageCircleLayerProps) {
  const circleRef = useRef<L.Circle | null>(null);
  const visuals = getCoverageStatusVisuals(item.status);

  useEffect(() => {
    if (isSelected) {
      circleRef.current?.bringToFront();
    }
  }, [isSelected]);

  const pathOptions = useMemo<L.PathOptions>(() => {
    if (isSelected) {
      return {
        color: visuals.stroke,
        weight: 3,
        opacity: 0.95,
        fillColor: visuals.fill,
        fillOpacity: 0.16,
      };
    }

    if (hasAnySelection) {
      return {
        color: visuals.stroke,
        weight: 1.5,
        opacity: 0.35,
        fillColor: visuals.fill,
        fillOpacity: 0.06,
      };
    }

    return {
      color: visuals.stroke,
      weight: 2.2,
      opacity: 0.88,
      fillColor: visuals.fill,
      fillOpacity: 0.14,
    };
  }, [isSelected, hasAnySelection, visuals.stroke, visuals.fill]);

  return (
    <Circle
      ref={circleRef}
      center={[item.coverageCenterLat, item.coverageCenterLng]}
      radius={item.coverageRadiusMeters}
      renderer={renderer}
      pathOptions={pathOptions}
      eventHandlers={{
        click: (event) => onClick(item.id, event),
      }}
    />
  );
}

export function AssignmentCoverageMap({
  items,
  selectedAssignment,
  selectedStop,
  hideZoomControls = false,
  onSelectAssignment,
  onDeselectAssignment,
  onSelectStop,
  className = "",
}: AssignmentCoverageMapProps) {
  const zoomInRef = useRef<() => void>(() => {});
  const zoomOutRef = useRef<() => void>(() => {});
  const fitAllRef = useRef<() => void>(() => {});
  const lastInteractiveClickRef = useRef<number>(0);

  const handleRegisterZoom = useCallback((zIn: () => void, zOut: () => void) => {
    zoomInRef.current = zIn;
    zoomOutRef.current = zOut;
  }, []);

  const handleRegisterFitAll = useCallback((fitAll: () => void) => {
    fitAllRef.current = fitAll;
  }, []);

  const handleInteractiveAssignmentClick = useCallback(
    (assignmentId: string, event: L.LeafletMouseEvent) => {
      L.DomEvent.stopPropagation(event);
      lastInteractiveClickRef.current = Date.now();
      onSelectAssignment(assignmentId);
    },
    [onSelectAssignment]
  );

  const handleInteractiveStopClick = useCallback(
    (stop: AssignmentStopDetail, event: L.LeafletMouseEvent) => {
      L.DomEvent.stopPropagation(event);
      lastInteractiveClickRef.current = Date.now();
      onSelectStop(stop);
    },
    [onSelectStop]
  );

  const tileConfig = useMemo(() => getRouteMapTileConfig("stadia_osm_bright"), []);
  const circleSvgRenderer = useMemo(() => L.svg({ padding: 0.5 }), []);

  const hasAnySelection = Boolean(selectedAssignment);

  const centerBadges = useMemo(() => {
    return items
      .filter((item) => item.id !== selectedAssignment?.id)
      .map((item) => ({
        id: item.id,
        position: [item.coverageCenterLat, item.coverageCenterLng] as [number, number],
        icon: getCoverageCenterBadgeIcon(item, hasAnySelection),
      }));
  }, [items, selectedAssignment?.id, hasAnySelection]);

  return (
    <div className={cn("relative w-full h-full overflow-hidden", className)}>
      <MapContainer
        center={SANTA_CRUZ_DEFAULT_CENTER}
        zoom={SANTA_CRUZ_DEFAULT_ZOOM}
        zoomControl={false}
        attributionControl={false}
        preferCanvas={true}
        zoomSnap={0.25}
        zoomDelta={0.25}
        className="w-full h-full z-0"
      >
        {/* Capa base: Stadia Maps OSM Bright */}
        <TileLayer
          url={tileConfig.url}
          maxZoom={tileConfig.maxZoom}
          {...(tileConfig.subdomains ? { subdomains: tileConfig.subdomains } : {})}
          attribution={tileConfig.attribution}
        />

        <CoverageMapController
          items={items}
          selectedAssignment={selectedAssignment}
          selectedStop={selectedStop}
          onRegisterZoom={handleRegisterZoom}
          onRegisterFitAll={handleRegisterFitAll}
        />

        <MapBackgroundClickHandler
          hasSelection={hasAnySelection}
          lastInteractiveClickRef={lastInteractiveClickRef}
          onDeselect={onDeselectAssignment}
        />

        {/* Circunferencias semanales de cobertura */}
        {items.map((item) => (
          <CoverageCircleLayer
            key={item.id}
            item={item}
            isSelected={selectedAssignment?.id === item.id}
            hasAnySelection={hasAnySelection}
            renderer={circleSvgRenderer}
            onClick={handleInteractiveAssignmentClick}
          />
        ))}

        {/* Badges centrales sutiles (se oculta el de la circunferencia seleccionada para no tapar paradas) */}
        {centerBadges.map((badge) => (
          <Marker
            key={`coverage-badge-${badge.id}-${hasAnySelection ? "dim" : "full"}`}
            position={badge.position}
            icon={badge.icon}
            zIndexOffset={hasAnySelection ? 100 : 300}
            eventHandlers={{
              click: (event) => handleInteractiveAssignmentClick(badge.id, event),
            }}
          />
        ))}

        {/* Paradas de la asignación seleccionada (NO se renderizan inicialmente) */}
        {selectedAssignment?.stops.map((stop) => {
          if (!Number.isFinite(stop.latitude) || !Number.isFinite(stop.longitude)) {
            return null;
          }
          const isStopSelected = selectedStop?.id === stop.id;
          return (
            <Marker
              key={`coverage-stop-${stop.id}`}
              position={[stop.latitude, stop.longitude]}
              icon={getDetailStopPinIcon(stop.orderIndex, stop.status, isStopSelected)}
              zIndexOffset={isStopSelected ? 1200 : 800}
              eventHandlers={{
                click: (event) => handleInteractiveStopClick(stop, event),
              }}
            />
          );
        })}
      </MapContainer>

      {/* Controles flotantes de zoom y re-encuadre en esquina inferior derecha */}
      {!hideZoomControls && (
        <div
          className={cn(
            "absolute right-4 lg:right-6 z-[1000] pointer-events-auto transition-all duration-200",
            selectedAssignment ? "bottom-20 sm:bottom-20 lg:bottom-6" : "bottom-6"
          )}
        >
          <RouteCreationZoomControls
            onZoomIn={() => zoomInRef.current()}
            onZoomOut={() => zoomOutRef.current()}
            showLocateButton={items.length > 0}
            locateIcon={<Maximize2 className="w-4 h-4" />}
            locateLabel="Ver todas las áreas de cobertura"
            onLocateCurrentUser={() => fitAllRef.current()}
          />
        </div>
      )}
    </div>
  );
}

export default AssignmentCoverageMap;
