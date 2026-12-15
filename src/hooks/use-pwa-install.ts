import { useCallback, useSyncExternalStore } from "react";
import {
  getPwaInstallServerState,
  getPwaInstallState,
  promptPwaInstall,
  subscribePwaInstall,
  type InstallOutcome,
} from "@/lib/pwa-install";

export function usePwaInstall() {
  const state = useSyncExternalStore(
    subscribePwaInstall,
    getPwaInstallState,
    getPwaInstallServerState,
  );

  const install = useCallback((): Promise<InstallOutcome> => promptPwaInstall(), []);

  return {
    ...state,
    /**
     * Show the install button whenever we're not already running as the installed app.
     * If the native prompt isn't ready (Chrome waits for some user engagement; Safari/Firefox
     * never fire it), the button shows manual install steps instead.
     */
    showInstall: !state.isInstalled,
    install,
  };
}
