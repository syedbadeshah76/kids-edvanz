import { useMemo, useState, type ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  Download,
  EllipsisVertical,
  MonitorDown,
  Share,
  Smartphone,
  SquarePlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
} from "@/components/ui/dialog";
import { usePwaInstall } from "@/hooks/use-pwa-install";
import { getInstallPlatform, type InstallPlatform } from "@/lib/pwa-install";
import { cn } from "@/lib/utils";

interface InstallAppButtonProps {
  className?: string;
}

const iconCls = "inline w-4 h-4 -mt-0.5 text-[#2563EB]";

interface Guide {
  title: string;
  description: string;
  steps: ReactNode[];
}

function getGuide(platform: InstallPlatform): Guide {
  switch (platform) {
    case "ios":
      return {
        title: "Install Edvanz on your iPhone / iPad",
        description: "Add Edvanz to your home screen in 3 quick steps.",
        steps: [
          <>
            Tap the <strong>Share</strong> <Share className={iconCls} aria-hidden /> button in your
            browser's toolbar.
          </>,
          <>
            Scroll down and tap <strong>Add to Home Screen</strong>{" "}
            <SquarePlus className={iconCls} aria-hidden />.
          </>,
          <>
            Tap <strong>Add</strong>. Edvanz will appear on your home screen like an app.
          </>,
        ],
      };
    case "android":
      return {
        title: "Install Edvanz on your phone",
        description: "Add Edvanz to your home screen in 2 quick steps.",
        steps: [
          <>
            Tap the browser menu <EllipsisVertical className={iconCls} aria-hidden /> (top-right
            corner).
          </>,
          <>
            Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>, then confirm.
          </>,
        ],
      };
    case "chromium-desktop":
      return {
        title: "Install Edvanz on your computer",
        description: "Use Edvanz in its own window, right from your desktop or taskbar.",
        steps: [
          <>
            Click the install icon <MonitorDown className={iconCls} aria-hidden /> at the right end
            of the address bar.
          </>,
          <>
            Or open the browser menu <EllipsisVertical className={iconCls} aria-hidden /> and choose{" "}
            <strong>Cast, save and share → Install page as app</strong> (Chrome) or{" "}
            <strong>Apps → Install this site as an app</strong> (Edge).
          </>,
          <>
            Click <strong>Install</strong>. Edvanz opens as an app.
          </>,
        ],
      };
    case "safari-mac":
      return {
        title: "Install Edvanz on your Mac",
        description: "Add Edvanz to your Dock (Safari 17 or newer).",
        steps: [
          <>
            In the menu bar, click <strong>File</strong> (or the <strong>Share</strong>{" "}
            <Share className={iconCls} aria-hidden /> button).
          </>,
          <>
            Choose <strong>Add to Dock</strong>, then click <strong>Add</strong>.
          </>,
        ],
      };
    default:
      return {
        title: "Install the Edvanz app",
        description: "This browser can't install apps.",
        steps: [
          <>
            Open <strong>{typeof window !== "undefined" ? window.location.host : "this site"}</strong>{" "}
            in <strong>Chrome</strong>, <strong>Edge</strong> or <strong>Safari</strong>.
          </>,
          <>
            Tap <strong>Install Edvanz app</strong> on the login screen again.
          </>,
        ],
      };
  }
}

/**
 * "Install Edvanz app" button — shown on the login screen unless already running as the app.
 * - Native install prompt ready (Chrome / Edge / Android): opens the browser's install dialog.
 * - Otherwise: shows step-by-step manual install instructions for the user's browser.
 */
export function InstallAppButton({ className }: InstallAppButtonProps) {
  const { showInstall, canPrompt, install } = usePwaInstall();
  const [helpOpen, setHelpOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const guide = useMemo(() => getGuide(getInstallPlatform()), []);

  if (!showInstall) return null;

  const handleClick = async () => {
    if (canPrompt) {
      setBusy(true);
      const outcome = await install();
      setBusy(false);
      if (outcome === "accepted") {
        toast.success("Edvanz is being installed", {
          description: "You'll find it on your home screen / app list.",
        });
        return;
      }
      if (outcome === "dismissed") return;
      // "unavailable" → fall through to manual steps
    }
    setHelpOpen(true);
  };

  return (
    <>
      <div className={cn("mt-6 pt-5 border-t border-border/60", className)}>
        <Button
          type="button"
          variant="outline"
          onClick={handleClick}
          disabled={busy}
          className="w-full h-11 rounded-xl text-sm font-semibold border-[#2563EB]/30 text-[#2563EB] hover:bg-[#EEF2FF] hover:text-[#1D4ED8] dark:hover:bg-muted transition-all inline-flex items-center justify-center gap-2"
        >
          <Download className="w-4 h-4" />
          Install Edvanz app
        </Button>
        <p className="text-[11px] sm:text-xs text-muted-foreground text-center mt-2">
          Quick access from your home screen — no app store needed.
        </p>
      </div>

      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        {/* z-[200]+ so it sits above the login popup (AuthModal uses z-[100]) */}
        <DialogPortal>
          <DialogOverlay className="z-[200] bg-black/60" />
          <DialogPrimitive.Content className="fixed left-1/2 top-1/2 z-[201] grid w-[calc(100%-2rem)] max-w-[400px] -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border bg-background p-6 shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95">
            <DialogPrimitive.Close className="absolute right-4 top-4 rounded-sm opacity-70 transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring">
              <X className="h-4 w-4" />
              <span className="sr-only">Close</span>
            </DialogPrimitive.Close>

            <DialogHeader>
              <div className="mx-auto mb-2 w-12 h-12 rounded-xl bg-[#EEF2FF] text-[#2563EB] flex items-center justify-center">
                <Smartphone className="w-6 h-6" />
              </div>
              <DialogTitle className="text-center">{guide.title}</DialogTitle>
              <DialogDescription className="text-center">{guide.description}</DialogDescription>
            </DialogHeader>

            <ol className="flex flex-col gap-3 text-sm text-foreground mt-1">
              {guide.steps.map((step, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="shrink-0 w-6 h-6 rounded-full bg-[#2563EB] text-white text-xs font-bold flex items-center justify-center">
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>

            {import.meta.env.DEV && (
              <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2">
                Dev mode: installing is disabled in <code>npm run dev</code>. Test it with{" "}
                <code>npm run build</code> + <code>npm run preview</code>, or on the live site.
              </p>
            )}

            <Button
              type="button"
              onClick={() => setHelpOpen(false)}
              className="w-full h-11 rounded-xl text-sm font-semibold bg-[#2563EB] hover:bg-[#1D4ED8] text-white mt-2"
            >
              Got it
            </Button>
          </DialogPrimitive.Content>
        </DialogPortal>
      </Dialog>
    </>
  );
}

export default InstallAppButton;
