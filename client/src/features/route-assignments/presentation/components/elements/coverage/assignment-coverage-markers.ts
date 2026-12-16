import L from "leaflet";
import type { AssignmentCoverageItem } from "../../../../domain/entities/assignment-coverage.entity";
import type { AssignmentDetailStatus } from "../../../../domain/entities/assignment-detail.entity";

export interface CoverageStatusVisuals {
  readonly stroke: string;
  readonly fill: string;
  readonly dot: string;
  readonly label: string;
}

export function getCoverageStatusVisuals(
  status: AssignmentDetailStatus
): CoverageStatusVisuals {
  switch (status) {
    case "COMPLETED":
      return {
        stroke: "#059669",
        fill: "#10b981",
        dot: "#10b981",
        label: "Completada",
      };
    case "IN_PROGRESS":
      return {
        stroke: "#d97706",
        fill: "#f59e0b",
        dot: "#f59e0b",
        label: "En proceso",
      };
    case "CANCELLED":
      return {
        stroke: "#e11d48",
        fill: "#f43f5e",
        dot: "#f43f5e",
        label: "Cancelada",
      };
    case "ASSIGNED":
    default:
      return {
        stroke: "#0e4dcb",
        fill: "#2579f6",
        dot: "#2579f6",
        label: "Pendiente",
      };
  }
}

const CENTER_ICON_SIZE = 42;
const centerIconCache = new Map<string, L.DivIcon>();

/**
 * Crea el ícono central de cada circunferencia de cobertura usando únicamente
 * la ilustración correspondiente al tipo de servicio (Corte o Reconexión).
 */
export function getCoverageCenterBadgeIcon(
  item: AssignmentCoverageItem,
  isDimmed: boolean
): L.DivIcon {
  const isCut = item.assignmentType === "CUT";
  const cacheKey = `${isCut ? "CUT" : "RECONNECTION"}-${isDimmed ? "dim" : "full"}`;
  const cached = centerIconCache.get(cacheKey);
  if (cached) return cached;

  const imgSrc = isCut
    ? "/assignments-view/corte.webp"
    : "/assignments-view/reconexion.webp";
  const altText = isCut ? "Servicio de Corte" : "Servicio de Reconexión";
  const opacity = isDimmed ? "0.42" : "1";
  const scale = isDimmed ? "scale(0.9)" : "scale(1)";

  const icon = L.divIcon({
    className: "coverage-center-service-icon !bg-transparent !border-0",
    iconSize: [CENTER_ICON_SIZE, CENTER_ICON_SIZE],
    iconAnchor: [CENTER_ICON_SIZE / 2, CENTER_ICON_SIZE / 2],
    html: `
      <div
        style="
          width: ${CENTER_ICON_SIZE}px;
          height: ${CENTER_ICON_SIZE}px;
          display: flex;
          align-items: center;
          justify-content: center;
          opacity: ${opacity};
          transform: ${scale};
          filter: drop-shadow(0 3px 8px rgba(15, 23, 42, 0.22));
          transition: opacity 0.2s ease, transform 0.2s ease;
          cursor: pointer;
          user-select: none;
        "
      >
        <img
          src="${imgSrc}"
          alt="${altText}"
          style="
            width: 100%;
            height: 100%;
            object-fit: contain;
            display: block;
            pointer-events: none;
          "
        />
      </div>
    `,
  });

  centerIconCache.set(cacheKey, icon);
  return icon;
}
