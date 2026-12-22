import { useState } from "react";
import {
  CircleDot,
  Pause,
  Play,
  Square,
  Trash2,
  Workflow,
  FlaskConical,
  MousePointerClick,
  MonitorPlay,
} from "lucide-react";
import { Button } from "./ui/button";
import type { Row } from "./dashboard";
type Props = {
  env: Row;
  envSelect: React.ReactNode;
  d: Row;
  draft?: Row;
  busy: boolean;
  send: (body: Row) => void;
  review: (kind: string, steps: Row[]) => void;
};
export function Progress({ stage }: { stage: number }) {
  return (
    <ol className="progress" aria-label="Etapas de grabación">
      {["Configurar", "Grabar", "Revisar", "Guardar"].map((name, i) => (
        <li
          key={name}
          aria-current={i === stage ? "step" : undefined}
          className={i <= stage ? "reached" : ""}
        >
          <span>{i < stage ? "✓" : i + 1}</span>
          {name}
        </li>
      ))}
    </ol>
  );
}
export function Recorder({
  env,
  envSelect,
  d,
  draft,
  busy,
  send,
  review,
}: Props) {
  const [flow, F] = useState(""),
    [path, P] = useState("");
  const result = draft?.result;
  const steps: Row[] = result?.captured || [];
  const status = draft?.status;
  const seconds = draft
    ? Math.max(0, Math.floor((Date.now() - Date.parse(draft.created)) / 1000))
    : 0;
  const paused = status === "Pausada",
    ready = status === "Lista";
  const control = (command: string) =>
    send({ action: "control", id: draft?.id, command });
  if (!draft)
    return (
      <>
        <Progress stage={0} />
        <div className="setup">
          <section className="card form">
            <div className="actions">
              <span className="tile">
                <MonitorPlay />
              </span>
              <div>
                <h2>Nueva grabación</h2>
                <p>
                  Se abrirá una ventana de {d.settings.browser} para registrar
                  tus acciones.
                </p>
              </div>
            </div>
            <div className="pair">
              <label>Ambiente{envSelect}</label>
              <label>
                Flujo previo
                <select value={flow} onChange={(e) => F(e.target.value)}>
                  <option value="">Ninguno</option>
                  {d.flows.map((f: Row) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Ruta inicial
              <input
                value={path}
                onChange={(e) => P(e.target.value)}
                placeholder={flow ? "Continuar donde termina el flujo" : "/"}
              />
              <small>{env.url}</small>
            </label>
            <p>
              Las acciones se realizan en el sitio real. Usa datos de prueba.
              Los textos comunes se guardan y los campos de contraseña usan la
              clave del ambiente.
            </p>
            <div className="actions">
              <Button
                disabled={busy}
                onClick={() =>
                  send({
                    action: "run",
                    kind: "record",
                    env: env.id,
                    path: path.trim(),
                    flow,
                  })
                }
              >
                <CircleDot />
                {busy ? "Abriendo navegador…" : "Iniciar grabación"}
              </Button>
            </div>
          </section>
          <section className="card guide">
            <h2>Tu primera grabación</h2>
            <h3>
              <MousePointerClick /> Realiza el recorrido
            </h3>
            <p>
              Abre la ruta inicial, por ejemplo /login, y usa la ventana de
              prueba como lo harías normalmente.
            </p>
            <h3>
              <CircleDot /> Comprueba el resultado
            </h3>
            <p>
              Pulsa Validar en la barra flotante y selecciona el elemento que
              debería aparecer.
            </p>
            <h3>
              <Square /> Detén y revisa
            </h3>
            <p>
              Guarda un caso para probar un resultado o un flujo para reutilizar
              los pasos.
            </p>
          </section>
        </div>
      </>
    );
  return (
    <>
      <Progress stage={ready ? 2 : 1} />
      <section className="card flush">
        <div className="sectionline">
          <div>
            <h2
              aria-live="polite"
              className={status === "En curso" && result.ready ? "onair" : ""}
            >
              {ready
                ? "Revisa tu grabación"
                : status === "En curso"
                  ? result.ready
                    ? "Grabando"
                    : "Preparando navegador…"
                  : status}
            </h2>
            <p>
              {result.env} · {result.browser} · {steps.length} pasos
              {(paused || status === "En curso") &&
                " · Sesión " +
                  Math.floor(seconds / 60) +
                  ":" +
                  String(seconds % 60).padStart(2, "0")}
            </p>
          </div>
          <div className="actions">
            {(status === "En curso" || paused) && (
              <>
                <Button
                  disabled={busy || !result.ready}
                  variant="outline"
                  onClick={() => control(paused ? "resume" : "pause")}
                >
                  {paused ? <Play /> : <Pause />}
                  {paused ? "Reanudar" : "Pausar"}
                </Button>
                <Button
                  disabled={busy || !result.ready}
                  variant="destructive"
                  onClick={() => control("finish")}
                >
                  <Square />
                  Detener
                </Button>
              </>
            )}
            {["Lista", "Fallida", "Interrumpida"].includes(status) && (
              <Button
                disabled={busy}
                variant="outline"
                onClick={() => {
                  if (confirm("¿Descartar esta grabación?")) control("discard");
                }}
              >
                <Trash2 />
                Descartar
              </Button>
            )}
            {ready && (
              <>
                <Button
                  variant="outline"
                  onClick={() => review("flows", steps)}
                >
                  <Workflow />
                  Guardar como flujo
                </Button>
                <Button onClick={() => review("cases", steps)}>
                  <FlaskConical />
                  Guardar como caso
                </Button>
              </>
            )}
          </div>
        </div>
        {result.error && <div className="error">{result.error}</div>}
        {result.ready && !ready && (
          <div className="entry">
            <MousePointerClick />
            <p>
              Interactúa con la ventana de prueba. Pulsa Validar y elige un
              elemento para comprobar que está visible. La grabación termina a
              los 30 minutos.
            </p>
          </div>
        )}
        {ready && !steps.some((s) => ["URL", "Visible"].includes(s.action)) && (
          <div className="entry">
            <p>
              Al guardar podrás añadir una validación para comprobar el
              resultado.
            </p>
          </div>
        )}
        {ready && (
          <div className="entry">
            <p>
              Borrador guardado. Elige caso o flujo para editar, reordenar o
              quitar pasos antes de guardar.
            </p>
          </div>
        )}
        {steps.map((s, i) => (
          <div key={i} className="entry">
            <span className="tile">{i + 1}</span>
            <div className="grow">
              <b>
                {(
                  {
                    Navegar: "Abrir",
                    Visible: "Comprobar que se ve",
                    Clic: "Hacer clic en",
                    Escribir: "Escribir en",
                    Flujo: "Ejecutar flujo",
                    URL: "Comprobar la URL",
                  } as Row
                )[s.action] || s.action}{" "}
                {s.locator?.name ||
                  d.flows.find((f: Row) => f.id === s.target)?.name ||
                  (s.action === "Escribir" ? "el campo" : s.value)}
              </b>
              <p>
                {s.fileName
                  ? s.fileId
                    ? s.fileName
                    : "Selecciona un archivo al guardar · " + s.fileName
                  : s.action === "Escribir"
                    ? s.value === "{{SECRET_PASSWORD}}"
                      ? "Contraseña del ambiente"
                      : s.value === "{{EMAIL}}"
                        ? "Correo del ambiente"
                        : "Texto registrado"
                    : ""}
              </p>
            </div>
          </div>
        ))}
      </section>
    </>
  );
}
