import { appToast } from "@/features/shared/presentation/components/notifications/toast";

export type BrowserCoordinates = {
  latitude: number;
  longitude: number;
  heading: number | null;
  speed: number | null;
};

export type BrowserGeolocationFailureReason =
  | "unsupported"
  | "denied"
  | "timeout"
  | "unavailable";

export type BrowserGeolocationResult =
  | { ok: true; coords: BrowserCoordinates }
  | { ok: false; reason: BrowserGeolocationFailureReason };

/**
 * Solicita la posición GPS actual del navegador manejando permisos y tiempos de espera.
 */
export function requestCurrentBrowserPosition(
  options: PositionOptions = {
    enableHighAccuracy: true,
    timeout: 10000,
    maximumAge: 0,
  }
): Promise<BrowserGeolocationResult> {
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
    return Promise.resolve({ ok: false, reason: "unsupported" });
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          ok: true,
          coords: {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            heading: position.coords.heading ?? null,
            speed: position.coords.speed ?? null,
          },
        });
      },
      (error) => {
        let reason: BrowserGeolocationFailureReason = "unavailable";
        if (error.code === error.PERMISSION_DENIED) {
          reason = "denied";
        } else if (error.code === error.TIMEOUT) {
          reason = "timeout";
        }
        resolve({ ok: false, reason });
      },
      options
    );
  });
}

/**
 * Muestra una notificación clara en español cuando no se pudo obtener la geolocalización.
 */
export function notifyGeolocationError(
  reason: BrowserGeolocationFailureReason,
  fallbackHint: string
): void {
  if (reason === "unsupported") {
    appToast.error(
      "Geolocalización no disponible",
      "Tu navegador no admite obtener la ubicación actual."
    );
    return;
  }

  if (reason === "denied") {
    appToast.warning(
      "Permiso de ubicación denegado",
      `Activa el acceso a tu ubicación ${fallbackHint}`
    );
    return;
  }

  if (reason === "timeout") {
    appToast.warning(
      "Tiempo de espera agotado",
      `No pudimos obtener tu ubicación a tiempo. ${fallbackHint}`
    );
    return;
  }

  appToast.error(
    "Ubicación no disponible",
    `No se pudo determinar tu ubicación actual. ${fallbackHint}`
  );
}
