import {
  hasEditableValue,
  ReuseValue,
  StepValue,
  StepSummary,
  RandomSwitch,
} from "./step-value";
import { canReuse, protectedValue } from "@/lib/value-sources.cjs";
import type { ShowFiles } from "./files";
import { useState, useRef } from "react";
import {
  GripVertical,
  Plus,
  Globe,
  Workflow,
  MousePointerClick,
  Pencil,
  Paperclip,
  CircleCheck,
  LockKeyhole,
  Eraser,
  ListFilter,
  SquareCheck,
  Square,
  MousePointer,
  Keyboard,
  ArrowDownToLine,
  Camera,
  type LucideIcon,
} from "lucide-react";
import { Button } from "./ui/button";
import type { Row } from "./dashboard";
// Local to the editor. JSON serialization drops this marker when saving.
const newManualStep = Symbol("newManualStep");
export const actions = [
  "Navegar",
  "Flujo",
  "Clic",
  "Doble clic",
  "Escribir",
  "Limpiar",
  "Seleccionar",
  "Marcar",
  "Desmarcar",
  "Pasar cursor",
  "Tecla",
  "Archivo",
  "Desplazar",
  "Captura",
  "Visible",
  "Oculto",
  "Texto exacto",
  "Contiene",
  "Valor",
  "Habilitado",
  "Deshabilitado",
  "Marcado",
  "Sin marcar",
  "Obligatorio",
  "URL",
  "Título",
  "Cantidad",
];
const stepIcons: Record<string, LucideIcon> = {
  Navegar: Globe,
  Flujo: Workflow,
  Clic: MousePointerClick,
  "Doble clic": MousePointerClick,
  Escribir: Pencil,
  Limpiar: Eraser,
  Seleccionar: ListFilter,
  Marcar: SquareCheck,
  Desmarcar: Square,
  "Pasar cursor": MousePointer,
  Tecla: Keyboard,
  Archivo: Paperclip,
  Desplazar: ArrowDownToLine,
  Captura: Camera,
};
export function Fields({
  showFiles,
  kind,
  v,
  set,
  d,
}: {
  showFiles: ShowFiles;
  kind: string;
  v: Row;
  set: (v: Row) => void;
  d: Row;
}) {
  const [drag, setDrag] = useState(-1);
  const change = (k: string, value: any) => set({ ...v, [k]: value });
  const field = (k: string, label: string, type = "text", ph = "") => (
    <label key={k}>
      {label}
      <input
        required
        type={type}
        placeholder={ph}
        value={v[k] ?? ""}
        onChange={(e) =>
          change(k, type === "number" ? +e.target.value : e.target.value)
        }
      />
    </label>
  );
  const select = (k: string, label: string, values: string[]) => (
    <label>
      {label}
      <select value={v[k]} onChange={(e) => change(k, e.target.value)}>
        {values.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  );
  const check = (k: string, label: string) => (
    <label key={k} className="inline">
      <input
        type="checkbox"
        checked={!!v[k]}
        onChange={(e) => change(k, e.target.checked)}
      />
      {label}
    </label>
  );
  const steps: Row[] = v.steps || [];
  const list = useRef<HTMLDivElement>(null);
  function append(action: string) {
    const index = steps.length;
    change("steps", [
      ...steps,
      {
        [newManualStep]: true,
        enabled: true,
        action,
        value: action === "Navegar" ? "/" : "",
      },
    ]);
    requestAnimationFrame(() => {
      const panel = list.current?.children[index] as HTMLDetailsElement | null;
      if (!panel) return;
      panel.open = true;
      panel.querySelector<HTMLSelectElement>(".stepSettings select")?.focus();
      panel.scrollIntoView({ block: "center" });
    });
  }
  const move = (i: number, j: number) => {
    if (i < 0 || j < 0 || j >= steps.length) return;
    const a = [...steps];
    a.splice(j, 0, ...a.splice(i, 1));
    change("steps", a);
  };
  if (kind === "settings")
    return (
      <>
        {select("browser", "Navegador", ["chromium", "firefox", "webkit"])}
        <div className="pair">
          {field("timeout", "Espera por acción (ms)", "number")}
          {field("slow", "Pausa por acción (ms)", "number")}
          {field("parallel", "Pruebas en paralelo (1–4)", "number")}
          {field("retries", "Reintentos (0–3)", "number")}
          {field("width", "Ancho (px)", "number")}
          {field("height", "Alto (px)", "number")}
        </div>
        <label>
          Conservar evidencias (días, 0 para siempre)
          <input
            type="number"
            min="0"
            value={v.retention || 0}
            onChange={(e) => change("retention", +e.target.value)}
          />
        </label>
        {check("visible", "Mostrar el navegador")}
        {check("shot", "Capturar al terminar cada prueba")}
        {check("video", "Grabar video")}
        {check("trace", "Guardar traza")}
        <p>
          Las evidencias pueden incluir datos privados. Firefox y WebKit
          requieren instalar sus navegadores con Playwright.
        </p>
      </>
    );
  return (
    <>
      {field("name", "Nombre")}
      {(kind === "envs" || (kind === "projects" && !v.id)) &&
        field("url", "URL base", "url", "https://ejemplo.com")}
      {(kind === "envs" || (kind === "projects" && !v.id)) && (
        <details className="accountFields" open={kind === "envs"}>
          <summary>
            Credenciales de prueba <small>Opcional</small>
          </summary>
          <label>
            Correo o usuario
            <input
              autoComplete="off"
              maxLength={320}
              value={v.email ?? v.vars?.match(/^EMAIL=(.*)$/m)?.[1] ?? ""}
              onChange={(e) =>
                set({
                  ...v,
                  email: e.target.value,
                  vars: (v.vars || "")
                    .split("\n")
                    .filter((line: string) => !line.startsWith("EMAIL="))
                    .join("\n"),
                })
              }
            />
          </label>
          <label>
            Contraseña
            <input
              type="password"
              autoComplete="new-password"
              disabled={!!v.removePassword}
              maxLength={1024}
              placeholder={
                v.id && v.hasPassword
                  ? "Guardada · escribe para reemplazarla"
                  : "Contraseña de prueba"
              }
              value={v.password || ""}
              onChange={(e) => change("password", e.target.value)}
            />
          </label>
          {v.id &&
            v.hasPassword &&
            check("removePassword", "Eliminar la contraseña guardada")}
          <small>
            Testora guarda la contraseña cifrada. Si cambias el sitio o el
            puerto, vuelve a ingresarla.
          </small>
        </details>
      )}
      {kind === "envs" && (
        <details>
          <summary>Otras variables públicas</summary>
          <label>
            Una por línea
            <textarea
              rows={3}
              value={v.vars
                .split("\n")
                .filter((line: string) => !line.startsWith("EMAIL="))
                .join("\n")}
              onChange={(e) =>
                set({
                  ...v,
                  email: v.email ?? v.vars.match(/^EMAIL=(.*)$/m)?.[1] ?? "",
                  vars: e.target.value,
                })
              }
              placeholder="CIUDAD=Lima"
            />
          </label>
        </details>
      )}
      {kind === "suites" && (
        <>
          <h3>Pruebas incluidas</h3>
          {!d.cases.length && <p>Primero crea una prueba.</p>}
          {d.cases.map((c: Row) => (
            <label className="inline" key={c.id}>
              <input
                type="checkbox"
                checked={v.items.includes(c.id)}
                onChange={(e) =>
                  change(
                    "items",
                    e.target.checked
                      ? [...v.items, c.id]
                      : v.items.filter((id: string) => id !== c.id),
                  )
                }
              />
              {c.name}
            </label>
          ))}
        </>
      )}
      {["cases", "flows"].includes(kind) && (
        <>
          {kind === "cases" && (
            <details>
              <summary>Más opciones</summary>
              <div className="pair">
                {select("priority", "Prioridad", ["Media", "Alta", "Baja"])}
                <label>
                  Descripción
                  <input
                    value={v.description || ""}
                    onChange={(e) => change("description", e.target.value)}
                  />
                </label>
              </div>
            </details>
          )}
          <div className="editorTitle">
            <div className="stepHeading">
              <h3>Pasos ({steps.length})</h3>
              <RandomSwitch
                steps={steps}
                apply={(next) => change("steps", next)}
              />
            </div>
            <small>
              Arrastra el número de un paso o usa Alt + ↑ / ↓ para moverlo.
            </small>
          </div>
          <div className="stepList" ref={list}>
            {steps.map((s, i) => {
              const update = (patch: Row) =>
                change(
                  "steps",
                  steps.map((x, j) => {
                    if (i !== j) return x;
                    const next = { ...x, ...patch };
                    if (
                      !("preset" in patch) &&
                      ("value" in patch ||
                        "generate" in patch ||
                        "reuse" in patch)
                    )
                      delete next.preset;
                    return next;
                  }),
                );
              const target = !["Navegar", "Captura", "URL", "Título"].includes(
                s.action,
              );
              const val = [
                "Navegar",
                "Escribir",
                "Seleccionar",
                "Tecla",
                "Archivo",
                "Texto exacto",
                "Contiene",
                "Valor",
                "URL",
                "Título",
                "Cantidad",
              ].includes(s.action);
              const writing = s.action === "Escribir";
              const Icon =
                writing && protectedValue(s)
                  ? LockKeyhole
                  : (stepIcons[s.action] ?? CircleCheck);
              const hasValue =
                (val && (!canReuse(s.action) || hasEditableValue(s))) ||
                s.action === "Flujo";
              const opts = d.flows.filter((x: Row) => x.id !== v.id);
              return (
                <details
                  key={i}
                  className="stepPanel"
                  open={writing && hasEditableValue(s) && s.enabled !== false}
                  onInvalidCapture={(e) => {
                    e.currentTarget.open = true;
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => move(drag, i)}
                >
                  <summary
                    onKeyDown={(e) => {
                      if (
                        e.target !== e.currentTarget ||
                        !e.altKey ||
                        !["ArrowUp", "ArrowDown"].includes(e.key)
                      )
                        return;
                      e.preventDefault();
                      const next = i + (e.key === "ArrowUp" ? -1 : 1);
                      move(i, next);
                      list.current?.children[next]
                        ?.querySelector("summary")
                        ?.focus();
                    }}
                    onClick={(e) => {
                      if (e.defaultPrevented) return;
                      const panel = e.currentTarget.closest("details");
                      if (
                        !hasValue &&
                        !s.reuse &&
                        !(newManualStep in s) &&
                        !panel?.open
                      )
                        e.preventDefault();
                    }}
                  >
                    <span
                      draggable
                      onDragStart={() => setDrag(i)}
                      onDragEnd={() => setDrag(-1)}
                    >
                      <GripVertical />
                      {i + 1}
                    </span>
                    <Icon
                      aria-hidden="true"
                      className={
                        Icon === CircleCheck
                          ? "stepIcon validationIcon"
                          : "stepIcon"
                      }
                      size={17}
                      strokeWidth={1.7}
                    />
                    {s.enabled === false && (
                      <button
                        type="button"
                        title="Reactivar paso omitido"
                        onClick={(e) => {
                          e.preventDefault();
                          update({ enabled: true });
                        }}
                      >
                        Reactivar
                      </button>
                    )}
                    <StepSummary
                      update={update}
                      step={s}
                      steps={steps}
                      index={i}
                    >
                      {stepText(s, d)}
                    </StepSummary>
                  </summary>
                  <div
                    hidden={!hasValue}
                    className={s.enabled === false ? "step skipped" : "step"}
                  >
                    {s.action === "Flujo" && (
                      <select
                        required={s.enabled !== false}
                        aria-label="Destino"
                        value={s.target}
                        onChange={(e) => update({ target: e.target.value })}
                      >
                        <option value="">
                          {s.action === "Flujo"
                            ? "Elegir flujo"
                            : "Elegir elemento"}
                        </option>
                        {opts.map((x: Row) => (
                          <option key={x.id} value={x.id}>
                            {x.name} {x.path}
                          </option>
                        ))}
                      </select>
                    )}
                    {s.action === "Archivo" ? (
                      <div className="grid min-w-0 gap-1">
                        <select
                          aria-label="Archivo de prueba"
                          required={s.enabled !== false}
                          value={s.fileId || ""}
                          onChange={(e) =>
                            e.target.value === "upload"
                              ? showFiles({ step: i })
                              : update({ fileId: e.target.value, value: "" })
                          }
                        >
                          <option value="">Elegir archivo</option>
                          {(d.files || []).map((f: Row) => (
                            <option key={f.id} value={f.id}>
                              {f.name} · {f.originalName}
                            </option>
                          ))}
                          <option value="upload">+ Subir nuevo archivo</option>
                        </select>
                      </div>
                    ) : canReuse(s.action) ? (
                      <StepValue step={s} update={update} />
                    ) : val ? (
                      <input
                        aria-label="Valor"
                        placeholder={
                          s.action === "Navegar"
                            ? "/login"
                            : "Valor o {{VARIABLE}}"
                        }
                        value={s.value}
                        onChange={(e) => update({ value: e.target.value })}
                      />
                    ) : null}
                  </div>
                  <div className="stepSettings">
                    {newManualStep in s && (
                      <>
                        <label>
                          Acción
                          <select
                            aria-label={"Acción " + (i + 1)}
                            value={s.action}
                            onChange={(e) =>
                              update({
                                action: e.target.value,
                                generate: undefined,
                                reuse: undefined,
                                digits: undefined,
                                value: "",
                                target: "",
                                fileId: undefined,
                              })
                            }
                          >
                            <optgroup label="Acciones">
                              {actions.slice(0, 14).map((a) => (
                                <option key={a}>{a}</option>
                              ))}
                            </optgroup>
                            <optgroup label="Validaciones">
                              {actions.slice(14).map((a) => (
                                <option key={a}>{a}</option>
                              ))}
                            </optgroup>
                          </select>
                        </label>
                        {target && s.action !== "Flujo" && (
                          <label>
                            Selector CSS
                            <input
                              aria-label="Localizador CSS"
                              required={s.enabled !== false}
                              placeholder="Selector CSS"
                              value={s.locator?.value || ""}
                              onChange={(e) =>
                                update({
                                  locator: {
                                    name: s.locator?.name || "Elemento",
                                    value: e.target.value,
                                  },
                                })
                              }
                            />
                          </label>
                        )}
                      </>
                    )}
                    {canReuse(s.action) && !s.generate && (
                      <ReuseValue
                        step={s}
                        steps={steps}
                        index={i}
                        update={update}
                      />
                    )}
                  </div>
                </details>
              );
            })}
          </div>
          <div className="actions">
            <Button
              type="button"
              variant="outline"
              onClick={() => append("Navegar")}
            >
              <Plus />
              Agregar acción
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => append("URL")}
            >
              <Plus />
              Agregar validación
            </Button>
          </div>
          <small>
            Usa variables para datos sensibles. Los valores escritos
            directamente se guardan en el proyecto.
          </small>
        </>
      )}
    </>
  );
}

function stepText(s: Row, d: Row) {
  const field = s.locator?.name || "el elemento";
  const words: Record<string, string> = {
    Navegar: "Abrir " + (s.value || "/"),
    Flujo:
      "Usar " + (d.flows.find((f: Row) => f.id === s.target)?.name || "flujo"),
    Clic: "Hacer clic en " + field,
    Escribir: s.locator?.name || "Campo de texto",
    Archivo: "Subir archivo" + (s.locator?.name ? " · " + s.locator.name : ""),
    Visible: "Comprobar que se ve " + field,
    URL: "Comprobar la URL " + s.value,
    Captura: "Tomar una captura",
  };
  return (
    words[s.action] ||
    [s.action, s.locator?.name, s.value].filter(Boolean).join(" · ")
  );
}
