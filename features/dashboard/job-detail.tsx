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
    <div className="form">
      <div className="actions">
        <Status value={detail.status} />
        <span>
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
        <div role="status" className="hint">
          <RefreshCw />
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
        <p className="resourceSummary">
          Servidor durante la ejecución
          {detail.result.resources.peakCpu != null && (
            <> · Pico de CPU {detail.result.resources.peakCpu} %</>
          )}
          {" · RAM disponible mínima "}
          {detail.result.resources.minAvailableMiB} MiB
        </p>
      )}

      {detail.result.expired && (
        <p>Evidencias eliminadas por la política de conservación.</p>
      )}
      {detail.result.error && (
        <div className="error">{detail.result.error}</div>
      )}

      <div>
        {detail.result.steps.map((step: Row, index: number) => (
          <div key={index}>
            <div className="entry">
              <span>{index + 1}</span>
              <div className="grow">
                <b>
                  {step.action} {step.target}
                </b>
                <p>
                  {step.name} · Intento {step.attempt}
                </p>
              </div>
              {step.alternative && <small>Localizador alternativo</small>}
              <small>{duration(step.ms)}</small>
              <Status value={step.status} />
              {(["shot", "video", "trace"] as const).map((key, idx) => {
                if (!step[key]) return null;
                const label = ["Captura", "Video", "Traza"][idx];
                const src = "/api?file=" + step[key];
                if (key === "trace") {
                  return (
                    <a key={key} target="_blank" href={src}>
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
              <p className="captureWarning">{step.captureWarning}</p>
            )}
            {step.error && (
              <div className="error">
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
                      className="failureShot cursor-zoom-in"
                      src={"/api?file=" + step.shot}
                      alt={"Captura del paso " + (index + 1)}
                    />
                  </Button>
                )}
                <details>
                  <summary>Detalles técnicos</summary>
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
