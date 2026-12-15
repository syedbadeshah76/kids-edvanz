/**
 * PWA install-prompt store.
 *
 * Browsers (Chrome / Edge / Samsung Internet / Android) fire `beforeinstallprompt`
 * once, usually very early — often before the Login page has mounted. We capture it
 * here at app start-up (see `initPwaInstallCapture`, called from main.tsx) and keep
 * it so the "Install app" button can trigger it later from a user click.
 *
 * iOS/iPadOS has no install API at all; for those devices the UI shows
 * "Share → Add to Home Screen" instructions instead.
 *
 * This file has no side effects on import and is safe in tests/SSR.
 */

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt(): Promise<void>;
}

export type InstallOutcome = "accepted" | "dismissed" | "unavailable";

export interface PwaInstallState {
  /** A native install prompt is available (Chromium browsers). */
  canPrompt: boolean;
  /** Running as the installed app (standalone window / home-screen app). */
  isInstalled: boolean;
  /** iPhone / iPad — install only via Share → Add to Home Screen. */
  isIOS: boolean;
}

const isBrowser = typeof window !== "undefined" && typeof navigator !== "undefined";

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installedThisSession = false;
let initialized = false;
const listeners = new Set<() => void>();

function detectStandalone(): boolean {
  if (!isBrowser) return false;
  const mql = typeof window.matchMedia === "function" ? window.matchMedia : null;
  const displayStandalone =
    !!mql &&
    (mql("(display-mode: standalone)").matches ||
      mql("(display-mode: fullscreen)").matches ||
      mql("(display-mode: minimal-ui)").matches ||
      mql("(display-mode: window-controls-overlay)").matches);
  // iOS Safari home-screen apps
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return displayStandalone || iosStandalone;
}

function detectIOS(): boolean {
  if (!isBrowser) return false;
  const ua = navigator.userAgent || "";
  if (/iPad|iPhone|iPod/i.test(ua)) return true;
  // iPadOS 13+ reports itself as a Mac; distinguish by touch support.
  return /Macintosh/i.test(ua) && (navigator.maxTouchPoints ?? 0) > 1;
}

export type InstallPlatform =
  | "ios"
  | "android"
  | "chromium-desktop"
  | "safari-mac"
  | "firefox"
  | "other";

/** Which manual-install instructions to show when no native prompt is available. */
export function getInstallPlatform(): InstallPlatform {
  if (!isBrowser) return "other";
  const ua = navigator.userAgent || "";
  if (detectIOS()) return "ios";
  if (/Android/i.test(ua)) return "android";
  if (/Firefox|FxiOS/i.test(ua)) return "firefox";
  if (/Edg\/|Chrome\/|Chromium\/|OPR\//i.test(ua)) return "chromium-desktop";
  if (/Macintosh/i.test(ua) && /Safari\//i.test(ua)) return "safari-mac";
  return "other";
}

let snapshot: PwaInstallState = {
  canPrompt: false,
  isInstalled: false,
  isIOS: false,
};

function computeSnapshot(): PwaInstallState {
  return {
    canPrompt: !!deferredPrompt,
    isInstalled: installedThisSession || detectStandalone(),
    isIOS: detectIOS(),
  };
}

/** Replace the cached snapshot only when a value actually changed (stable identity for React). */
function refreshSnapshot(): PwaInstallState {
  const next = computeSnapshot();
  if (
    next.canPrompt !== snapshot.canPrompt ||
    next.isInstalled !== snapshot.isInstalled ||
    next.isIOS !== snapshot.isIOS
  ) {
    snapshot = next;
  }
  return snapshot;
}

function emit() {
  refreshSnapshot();
  listeners.forEach((l) => l());
}

/** Call once, as early as possible (main.tsx). Idempotent. */
export function initPwaInstallCapture(): void {
  if (!isBrowser || initialized) return;
  initialized = true;

  window.addEventListener("beforeinstallprompt", (e: Event) => {
    // Stop the browser's own mini-infobar; we show our own button instead.
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    emit();
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    installedThisSession = true;
    emit();
  });

  if (typeof window.matchMedia === "function") {
    const mq = window.matchMedia("(display-mode: standalone)");
    const onChange = () => emit();
    if (typeof mq.addEventListener === "function") mq.addEventListener("change", onChange);
    else if (typeof (mq as MediaQueryList).addListener === "function") mq.addListener(onChange);
  }

  refreshSnapshot();
}

export function subscribePwaInstall(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getPwaInstallState(): PwaInstallState {
  if (isBrowser && !initialized) {
    // Not initialised (e.g. in tests) — still report accurate static info.
    return refreshSnapshot();
  }
  return snapshot;
}

const SERVER_SNAPSHOT: PwaInstallState = { canPrompt: false, isInstalled: false, isIOS: false };
export function getPwaInstallServerState(): PwaInstallState {
  return SERVER_SNAPSHOT;
}

/** Shows the native install dialog. Must be called from a user gesture (click). */
export async function promptPwaInstall(): Promise<InstallOutcome> {
  const evt = deferredPrompt;
  if (!evt) return "unavailable";
  // The event can only be used once.
  deferredPrompt = null;
  emit();
  try {
    await evt.prompt();
    const { outcome } = await evt.userChoice;
    if (outcome === "accepted") installedThisSession = true;
    emit();
    return outcome;
  } catch {
    emit();
    return "unavailable";
  }
}
