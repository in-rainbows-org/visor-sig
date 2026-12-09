export type RouteMapTileStyle = "osm" | "stadia_osm_bright";

export interface RouteMapTileConfig {
  readonly url: string;
  readonly maxZoom: number;
  readonly attribution: string;
  readonly subdomains?: string[];
}

export function getRouteMapTileConfig(style: RouteMapTileStyle): RouteMapTileConfig {
  if (style === "stadia_osm_bright") {
    const apiKey = process.env.NEXT_PUBLIC_STADIA_MAPS_API_KEY?.trim();
    const baseUrl = "https://tiles.stadiamaps.com/tiles/osm_bright/{z}/{x}/{y}{r}.png";
    return {
      url: apiKey ? `${baseUrl}?api_key=${encodeURIComponent(apiKey)}` : baseUrl,
      maxZoom: 20,
      attribution:
        '&copy; <a href="https://stadiamaps.com/">Stadia Maps</a>, &copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    };
  }

  return {
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    maxZoom: 19,
    subdomains: ["a", "b", "c"],
    attribution: "&copy; OpenStreetMap contributors",
  };
}
