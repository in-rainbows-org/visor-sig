"use client";

const LIVE_EVENT_SOUND_SRC = "/sounds/mixkit-doorbell-tone-2864.wav";
const NOTIFICATION_VOLUME = 0.35;

let audioContext: AudioContext | null = null;
let decodedBuffer: AudioBuffer | null = null;
let rawArrayBufferPromise: Promise<ArrayBuffer | null> | null = null;
let decodePromise: Promise<AudioBuffer | null> | null = null;
let activeBufferSource: AudioBufferSourceNode | null = null;
let activeFallbackAudio: HTMLAudioElement | null = null;
let unlockListenersAttached = false;

export type LiveEventSoundState = "ready" | "locked";

const soundStateListeners = new Set<() => void>();

function notifySoundStateListeners(): void {
  soundStateListeners.forEach((listener) => listener());
}

/**
 * Suscripción para `useSyncExternalStore`: informa si el navegador bloquea el audio
 * (política de autoplay: requiere al menos un clic/tecla en la pestaña).
 */
export function subscribeLiveEventSoundState(listener: () => void): () => void {
  soundStateListeners.add(listener);
  return () => {
    soundStateListeners.delete(listener);
  };
}

export function getLiveEventSoundState(): LiveEventSoundState {
  if (!audioContext) return "ready";
  return audioContext.state === "running" ? "ready" : "locked";
}

export function getServerLiveEventSoundState(): LiveEventSoundState {
  return "ready";
}

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  const win = window as Window & { webkitAudioContext?: typeof AudioContext };
  return window.AudioContext ?? win.webkitAudioContext ?? null;
}

function ensureAudioContext(): AudioContext | null {
  if (audioContext) return audioContext;
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return null;
  try {
    const ctx = new Ctor();
    audioContext = ctx;
    ctx.addEventListener("statechange", notifySoundStateListeners);
    notifySoundStateListeners();
    return ctx;
  } catch {
    return null;
  }
}

function fetchRawAudio(): Promise<ArrayBuffer | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (!rawArrayBufferPromise) {
    rawArrayBufferPromise = fetch(LIVE_EVENT_SOUND_SRC, { cache: "force-cache" })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} loading notification audio`);
        }
        return res.arrayBuffer();
      })
      .catch((err) => {
        console.warn("[LiveEventSound] No se pudo cargar el archivo de audio:", err);
        rawArrayBufferPromise = null;
        return null;
      });
  }
  return rawArrayBufferPromise;
}

async function ensureDecodedBuffer(ctx: AudioContext): Promise<AudioBuffer | null> {
  if (decodedBuffer) return decodedBuffer;
  if (!decodePromise) {
    decodePromise = (async () => {
      const raw = await fetchRawAudio();
      if (!raw) return null;
      try {
        // Clonar el ArrayBuffer para evitar detach si decodeAudioData se reintenta
        const copy = raw.slice(0);
        const buffer = await ctx.decodeAudioData(copy);
        decodedBuffer = buffer;
        return buffer;
      } catch (err) {
        console.warn("[LiveEventSound] No se pudo decodificar el audio WAV:", err);
        decodePromise = null;
        return null;
      }
    })().then((buffer) => {
      if (!buffer) decodePromise = null;
      return buffer;
    });
  }
  return decodePromise;
}

function detachUnlockListeners(): void {
  if (typeof window === "undefined" || !unlockListenersAttached) return;
  unlockListenersAttached = false;

  const events: (keyof WindowEventMap)[] = ["pointerdown", "keydown", "touchstart", "click"];
  for (const evt of events) {
    window.removeEventListener(evt, handleFirstUserInteraction);
  }
}

function handleFirstUserInteraction(): void {
  const ctx = ensureAudioContext();
  if (!ctx) return;

  if (ctx.state === "suspended") {
    ctx
      .resume()
      .then(() => {
        if (ctx.state === "running") {
          detachUnlockListeners();
        }
      })
      .catch(() => {});
  } else if (ctx.state === "running") {
    detachUnlockListeners();
  }

  void ensureDecodedBuffer(ctx);
}

function attachUnlockListeners(): void {
  if (typeof window === "undefined" || unlockListenersAttached) return;
  unlockListenersAttached = true;

  const events: (keyof WindowEventMap)[] = ["pointerdown", "keydown", "touchstart", "click"];
  for (const evt of events) {
    window.addEventListener(evt, handleFirstUserInteraction, { passive: true });
  }
}

/**
 * Precarga el archivo WAV y prepara el contexto de audio ante cualquier interacción del usuario.
 */
export function initLiveEventNotificationSound(): void {
  if (typeof window === "undefined") return;
  attachUnlockListeners();
  void fetchRawAudio();

  const ctx = ensureAudioContext();
  if (ctx) {
    void ensureDecodedBuffer(ctx);
  }
}

function playWithHtmlAudioFallback(): void {
  if (typeof window === "undefined") return;
  try {
    if (activeFallbackAudio) {
      activeFallbackAudio.pause();
      activeFallbackAudio.currentTime = 0;
    }
    const audio = new Audio(LIVE_EVENT_SOUND_SRC);
    audio.volume = NOTIFICATION_VOLUME;
    activeFallbackAudio = audio;
    const playPromise = audio.play();
    if (playPromise) {
      playPromise.catch((err) => {
        console.warn(
          "[LiveEventSound] El navegador bloqueó la reproducción automática (se requiere interacción previa en la pestaña):",
          err
        );
      });
    }
  } catch (err) {
    console.warn("[LiveEventSound] Error al reproducir fallback de audio:", err);
  }
}

/**
 * Desbloquea el audio desde un gesto explícito del usuario (clic) y reproduce el tono de confirmación.
 */
export async function unlockLiveEventNotificationSound(): Promise<void> {
  if (typeof window === "undefined") return;
  const ctx = ensureAudioContext();
  if (ctx && ctx.state === "suspended") {
    try {
      await ctx.resume();
    } catch {
      // Se reintentará en la reproducción
    }
  }
  notifySoundStateListeners();
  await playLiveEventNotificationSound();
}

/**
 * Reproduce el sonido de notificación cuando aparece la tarjeta de evento en vivo.
 * Si hay una reproducción previa en curso, la detiene limpiamente antes de iniciar la nueva.
 */
export async function playLiveEventNotificationSound(): Promise<void> {
  if (typeof window === "undefined") return;
  attachUnlockListeners();

  const ctx = ensureAudioContext();
  if (!ctx) {
    playWithHtmlAudioFallback();
    return;
  }

  try {
    if (ctx.state === "suspended") {
      // Evitar espera indefinida si el navegador aún no recibió interacción del usuario
      await Promise.race([
        ctx.resume().catch(() => {}),
        new Promise<void>((resolve) => setTimeout(resolve, 120)),
      ]);
    }

    if (ctx.state !== "running") {
      playWithHtmlAudioFallback();
      return;
    }

    const buffer = await ensureDecodedBuffer(ctx);
    if (!buffer) {
      playWithHtmlAudioFallback();
      return;
    }

    if (activeBufferSource) {
      try {
        activeBufferSource.stop();
        activeBufferSource.disconnect();
      } catch {
        // Ignorar si ya finalizó
      }
      activeBufferSource = null;
    }

    const source = ctx.createBufferSource();
    const gainNode = ctx.createGain();
    source.buffer = buffer;
    gainNode.gain.value = NOTIFICATION_VOLUME;

    source.connect(gainNode);
    gainNode.connect(ctx.destination);

    source.onended = () => {
      if (activeBufferSource === source) {
        activeBufferSource = null;
      }
    };

    activeBufferSource = source;
    source.start(0);
  } catch {
    playWithHtmlAudioFallback();
  }
}
