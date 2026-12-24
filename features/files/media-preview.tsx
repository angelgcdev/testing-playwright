import { useEffect, useRef, useState } from "react";
import {
  Download,
  ExternalLink,
  Maximize2,
  Minimize2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";

export type MediaPreviewItem = {
  kind: "shot" | "video";
  src: string;
  title: string;
};

export function MediaPreviewModal({
  item,
  onClose,
}: {
  item?: MediaPreviewItem;
  onClose: () => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    if (item) setZoom(1);
  }, [item]);

  useEffect(() => {
    function onFullscreenChange() {
      setFullscreen(document.fullscreenElement === stageRef.current);
    }
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  async function toggleFullscreen() {
    const stage = stageRef.current;
    if (!stage) return;
    try {
      if (document.fullscreenElement === stage) {
        await document.exitFullscreen();
      } else {
        await stage.requestFullscreen();
      }
    } catch {
      // Fullscreen may be blocked by browser policy.
    }
  }

  function handleClose() {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    onClose();
  }

  return (
    <Dialog
      open={!!item}
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="w-[min(96vw,1120px)] max-w-none gap-0 overflow-hidden p-0 sm:max-w-none"
      >
        {item && (
          <div
            ref={stageRef}
            className={
              fullscreen
                ? "flex h-screen w-screen flex-col bg-neutral-950 text-white"
                : "flex max-h-[90dvh] flex-col bg-card text-card-foreground"
            }
          >
            <div
              className={
                fullscreen
                  ? "flex flex-wrap items-center justify-between gap-2 border-b border-white/15 px-4 py-2.5"
                  : "flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3"
              }
            >
              <DialogTitle className="min-w-0 truncate text-sm font-semibold">
                {item.title}
              </DialogTitle>
            <div className="flex flex-wrap items-center gap-1.5">
              {item.kind === "shot" && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label="Alejar imagen"
                    title="Alejar"
                    disabled={zoom <= 0.5}
                    onClick={() =>
                      setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))
                    }
                  >
                    <ZoomOut />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    title="Restablecer zoom"
                    onClick={() => setZoom(1)}
                    className="min-w-12 px-2 text-xs font-medium opacity-80 hover:opacity-100"
                  >
                    {Math.round(zoom * 100)}%
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label="Acercar imagen"
                    title="Acercar"
                    disabled={zoom >= 3}
                    onClick={() =>
                      setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))
                    }
                  >
                    <ZoomIn />
                  </Button>
                </>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={toggleFullscreen}
                title={
                  fullscreen
                    ? "Salir de pantalla completa"
                    : "Pantalla completa"
                }
                aria-label={
                  fullscreen
                    ? "Salir de pantalla completa"
                    : "Ver en pantalla completa"
                }
              >
                {fullscreen ? <Minimize2 /> : <Maximize2 />}
                <span className="hidden sm:inline">
                  {fullscreen ? "Salir" : "Pantalla completa"}
                </span>
              </Button>
              <a
                href={item.src}
                download
                title="Descargar"
                aria-label="Descargar evidencia"
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-secondary text-secondary-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
              >
                <Download className="size-4" />
              </a>
              <a
                href={item.src}
                target="_blank"
                rel="noreferrer"
                title="Abrir en pestaña nueva"
                aria-label="Abrir en pestaña nueva"
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-secondary text-secondary-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
              >
                <ExternalLink className="size-4" />
              </a>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Cerrar vista previa"
                title="Cerrar"
                onClick={handleClose}
              >
                <X />
              </Button>
            </div>
          </div>

          <div className="flex flex-1 items-center justify-center overflow-auto bg-neutral-950/95 p-4">
            {item.kind === "shot" ? (
              <img
                src={item.src}
                alt={item.title}
                style={{
                  transform: `scale(${zoom})`,
                  transformOrigin: "center center",
                }}
                className={
                  fullscreen
                    ? "max-h-[calc(100vh-88px)] max-w-full rounded-md object-contain transition-transform duration-150"
                    : "max-h-[72dvh] max-w-full rounded-md object-contain transition-transform duration-150"
                }
              />
            ) : (
              <video
                src={item.src}
                controls
                autoPlay
                className={
                  fullscreen
                    ? "max-h-[calc(100vh-88px)] w-full max-w-6xl rounded-md bg-black"
                    : "max-h-[72dvh] w-full max-w-4xl rounded-md bg-black"
                }
              />
            )}
          </div>
        </div>
      )}
      </DialogContent>
    </Dialog>
  );
}
