import { Pencil, RefreshCw, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Status } from "@/features/dashboard/dashboard";
import { active, duration } from "@/shared/jobs";
import type { Row } from "@/shared/types/domain";

export function JobDetail({
  detail,
  data,
  kindLabel,
  onStop,
  onEdit,
  onRun,
  onPreview,
}: {
  detail: Row;
  data: Row;
  kindLabel: (kind: string) => string;
  onStop: (jobId: number) => void;
  onEdit: (kind: string, item: Row) => void;
  onRun: (kind: string, item: Row) => void;
  onPreview: (item: { kind: "shot" | "video"; src: string; title: string }) => void;
}) {
  const isActive = active(detail);
  const canEditFailure =
    detail.status === "Fallida" &&
    ["cases", "flows"].includes(detail.kind) &&
    data[detail.kind].some((item: Row) => item.id === detail.result.itemId);
  const repeatableItem =
    !detail.result.until && ["cases", "flows"].includes(detail.kind)
      ? data[detail.kind]?.find?.((item: Row) =>
          detail.result.itemId
            ? item.id === detail.result.itemId
            : item.name === detail.name,
        )
      : undefined;

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 p-5">
      <div className="flex flex-wrap items-center gap-2.5">
        <Status value={detail.status} />
        <span className="text-sm text-muted-foreground">
          #{detail.id} · {detail.result.env} · {detail.result.browser} ·{" "}
          {duration(detail.elapsed)}
          {detail.result.parallel &&
            " · Límite del lote ×" + detail.result.parallel}
        </span>
        {isActive ? (
          <Button variant="destructive" onClick={() => onStop(detail.id)}>
            <Square />
            Detener
          </Button>
        ) : (
          <>
            <Button variant="outline" onClick={() => window.print()}>
              Imprimir / PDF
            </Button>
            {canEditFailure && (
              <Button
                variant="outline"
                onClick={() =>
                  onEdit(
                    detail.kind,
                    data[detail.kind].find(
                      (item: Row) => item.id === detail.result.itemId,
                    ),
                  )
                }
              >
                <Pencil />
                Editar {kindLabel(detail.kind)}
              </Button>
            )}
            {repeatableItem && (
              <Button onClick={() => onRun(detail.kind, repeatableItem)}>
                <RefreshCw />
                Repetir
              </Button>
            )}
          </>
        )}
      </div>

      {isActive && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-lg bg-accent px-3.5 py-3 text-sm text-foreground"
        >
          <RefreshCw className="size-4 shrink-0 text-primary" />
          <span>
            {detail.status === "Pendiente"
              ? "En la cola de ejecución"
              : detail.result.steps.filter(
                  (step: Row) => step.status === "Exitosa",
                ).length + " pasos completados"}
          </span>
        </div>
      )}

      {detail.result.resources && (
        <p className="rounded-lg bg-muted px-3 py-2.5 text-[13px] text-foreground">
          Servidor durante la ejecución
          {detail.result.resources.peakCpu != null && (
            <> · Pico de CPU {detail.result.resources.peakCpu} %</>
          )}
          {" · RAM disponible mínima "}
          {detail.result.resources.minAvailableMiB} MiB
        </p>
      )}

      {detail.result.expired && (
        <p className="text-sm text-muted-foreground">
          Evidencias eliminadas por la política de conservación.
        </p>
      )}
      {detail.result.error && (
        <div className="whitespace-pre-wrap break-words rounded-lg bg-destructive/10 p-3.5 text-sm text-destructive">
          {detail.result.error}
        </div>
      )}

      <div className="divide-y divide-border rounded-lg border border-border">
        {detail.result.steps.map((step: Row, index: number) => (
          <div key={index}>
            <div className="flex flex-wrap items-center gap-3.5 px-4 py-3.5 text-sm hover:bg-muted/40">
              <span className="tabular-nums text-xs text-muted-foreground">
                {index + 1}
              </span>
              <div className="min-w-[120px] flex-1 break-words">
                <b className="font-semibold">
                  {step.action} {step.target}
                </b>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {step.name} · Intento {step.attempt}
                </p>
              </div>
              {step.alternative && (
                <small className="text-xs text-muted-foreground">
                  Localizador alternativo
                </small>
              )}
              <small className="tabular-nums text-xs text-muted-foreground">
                {duration(step.ms)}
              </small>
              <Status value={step.status} />
              {(["shot", "video", "trace"] as const).map((key, idx) => {
                if (!step[key]) return null;
                const label = ["Captura", "Video", "Traza"][idx];
                const src = "/api?file=" + step[key];
                if (key === "trace") {
                  return (
                    <a
                      key={key}
                      target="_blank"
                      href={src}
                      className="text-sm font-medium text-primary hover:underline"
                    >
                      {label}
                    </a>
                  );
                }
                return (
                  <Button
                    key={key}
                    type="button"
                    variant="link"
                    size="sm"
                    className="h-auto p-0"
                    onClick={() =>
                      onPreview({
                        kind: key,
                        src,
                        title: `${label} · Paso ${index + 1} (${step.action} ${step.target || ""})`.trim(),
                      })
                    }
                  >
                    {label}
                  </Button>
                );
              })}
            </div>
            {step.captureWarning && (
              <p className="mx-4 mb-3 rounded-lg border-l-[3px] border-amber-500 bg-amber-500/10 px-3.5 py-2.5 text-[13px] text-foreground">
                {step.captureWarning}
              </p>
            )}
            {step.error && (
              <div className="m-3 whitespace-pre-wrap break-words rounded-lg bg-destructive/10 p-3.5 text-sm text-destructive">
                <b>
                  Paso {index + 1} · {step.action} {step.target}
                </b>
                <div>
                  {step.diagnostic ??
                    (/timeout|tiempo de espera/i.test(step.error)
                      ? "Se agotó el tiempo de espera. Comprueba que el elemento esté disponible y que el sitio haya terminado de cargar."
                      : "Revisa los datos y el resultado esperado de este paso antes de repetir la prueba.")}
                </div>
                {step.shot && !detail.result.expired && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="block h-auto w-full p-0 text-left hover:bg-transparent"
                    onClick={() =>
                      onPreview({
                        kind: "shot",
                        src: "/api?file=" + step.shot,
                        title: `Captura · Paso ${index + 1} (${step.action} ${step.target || ""})`.trim(),
                      })
                    }
                  >
                    <img
                      className="mt-3 block max-w-[min(100%,480px)] cursor-zoom-in rounded-lg"
                      src={"/api?file=" + step.shot}
                      alt={"Captura del paso " + (index + 1)}
                    />
                  </Button>
                )}
                <details className="mt-2">
                  <summary className="cursor-pointer font-semibold">
                    Detalles técnicos
                  </summary>
                  {step.error}
                </details>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
