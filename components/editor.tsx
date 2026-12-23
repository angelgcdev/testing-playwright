import { ExecutionSettings } from "./execution-settings";
import {
  hasEditableValue,
  StepValue,
  StepSummary,
  RandomSwitch,
} from "./step-value";
import { canReuse, protectedValue } from "@/lib/value-sources.cjs";
import type { ShowFiles } from "./files";
import { useState, useRef, useEffect } from "react";
import {
  GripVertical,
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
  Eye,
  EyeOff,
  type LucideIcon,
} from "lucide-react";
import type { Row } from "./dashboard";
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
  projectId,
  focusField,
}: {
  showFiles: ShowFiles;
  kind: string;
  v: Row;
  set: (v: Row) => void;
  d: Row;
  projectId?: number;
  focusField?: "email" | "password";
}) {
  const [drag, setDrag] = useState(-1);
  const [showPassword, setShowPassword] = useState(false);
  const [revealedPassword, setRevealedPassword] = useState<string>();
  const [revealingPassword, setRevealingPassword] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const savedPassword = !!(v.id && v.hasPassword);
  const currentEmail = v.email ?? v.vars?.match(/^EMAIL=(.*)$/m)?.[1] ?? "";
  const initialEmail = useRef(currentEmail.trim());
  const emailChanged = currentEmail.trim() !== initialEmail.current;
  useEffect(() => {
    if (kind !== "envs" || !focusField) return;
    const el = focusField === "email" ? emailRef.current : passwordRef.current;
    if (!el) return;
    const timer = setTimeout(() => {
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      el.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, [kind, focusField, v.id]);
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
  const move = (i: number, j: number) => {
    if (i < 0 || j < 0 || j >= steps.length) return;
    const a = [...steps];
    a.splice(j, 0, ...a.splice(i, 1));
    change("steps", a);
  };
  if (kind === "settings") return <ExecutionSettings v={v} set={set} />;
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
          <div className="grid gap-4 pt-2">
            <div className="grid gap-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="env-email" className="m-0">
                  Correo o usuario
                </label>
                {emailChanged ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-1 text-xs font-medium leading-none text-amber-700 dark:text-amber-400">
                    Pendiente de guardar
                  </span>
                ) : currentEmail.trim() ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-1 text-xs font-medium leading-none text-emerald-700 dark:text-emerald-400">
                    Guardado
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-500/15 px-2 py-1 text-xs font-medium leading-none text-[var(--muted)]">
                    Sin guardar
                  </span>
                )}
              </div>
              <input
                ref={emailRef}
                id="env-email"
                autoComplete="off"
                maxLength={320}
                className={
                  focusField && !currentEmail.trim()
                    ? "border-amber-500 ring-2 ring-amber-500/25 focus:border-[var(--purple)] focus:ring-[var(--purple)]/25"
                    : "focus:border-[var(--purple)] focus:ring-2 focus:ring-[var(--purple)]/25"
                }
                value={currentEmail}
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
            </div>
            <div className="grid gap-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="env-password" className="m-0">
                  Contraseña
                </label>
                {v.password ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-1 text-xs font-medium leading-none text-amber-700 dark:text-amber-400">
                    Pendiente de guardar
                  </span>
                ) : savedPassword && v.removePassword ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2 py-1 text-xs font-medium leading-none text-red-700 dark:text-red-400">
                    Se eliminará al guardar
                  </span>
                ) : savedPassword ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-1 text-xs font-medium leading-none text-emerald-700 dark:text-emerald-400">
                    <LockKeyhole className="size-3" />
                    Guardada
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-500/15 px-2 py-1 text-xs font-medium leading-none text-[var(--muted)]">
                    Sin guardar
                  </span>
                )}
              </div>
              <div className="relative flex items-center">
                <input
                  ref={passwordRef}
                  id="env-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  maxLength={1024}
                  className={
                    "w-full pr-12" +
                    (focusField && !savedPassword && !v.password
                      ? " border-amber-500 ring-2 ring-amber-500/25 focus:border-[var(--purple)] focus:ring-[var(--purple)]/25"
                      : " focus:border-[var(--purple)] focus:ring-2 focus:ring-[var(--purple)]/25") +
                    (savedPassword && !showPassword && !v.removePassword
                      ? " placeholder:tracking-widest placeholder:text-[var(--ink)]"
                      : "")
                  }
                  placeholder={
                    savedPassword && !showPassword && !v.removePassword
                      ? "••••••••"
                      : "Contraseña de prueba"
                  }
                  value={
                    v.password
                      ? v.password
                      : showPassword && !v.removePassword
                        ? revealedPassword || ""
                        : ""
                  }
                  onChange={(e) => {
                    const next = e.target.value;
                    if (!next && savedPassword && showPassword && revealedPassword !== undefined) {
                      setRevealedPassword("");
                      set({ ...v, password: "", removePassword: true });
                    } else {
                      setRevealedPassword(undefined);
                      set({ ...v, password: next, removePassword: false });
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={revealingPassword}
                  title={showPassword ? "Ocultar contraseña" : "Ver contraseña"}
                  aria-label={
                    showPassword ? "Ocultar contraseña" : "Ver contraseña"
                  }
                  aria-pressed={showPassword}
                  className="absolute right-2 grid size-8 place-items-center rounded-md text-[var(--muted)] hover:bg-[var(--track)] hover:text-[var(--ink)] disabled:opacity-50"
                  onClick={async () => {
                    if (showPassword) {
                      setShowPassword(false);
                      return;
                    }
                    if (
                      !v.password &&
                      savedPassword &&
                      revealedPassword === undefined &&
                      projectId
                    ) {
                      setRevealingPassword(true);
                      try {
                        const res = await fetch("/api", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            action: "revealPassword",
                            id: projectId,
                            envId: v.id,
                          }),
                        });
                        if (!res.ok) return;
                        const data = await res.json();
                        setRevealedPassword(data.password);
                      } finally {
                        setRevealingPassword(false);
                      }
                    }
                    setShowPassword(true);
                  }}
                >
                  {showPassword ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              </div>
            </div>
            <small className="leading-relaxed">
              Testora guarda la contraseña cifrada. Si cambias el sitio o el
              puerto, vuelve a ingresarla.
            </small>
          </div>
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
                      if (!hasValue && !panel?.open) e.preventDefault();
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
                </details>
              );
            })}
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
