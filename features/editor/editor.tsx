import { ExecutionSettings } from "./execution-settings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  hasEditableValue,
  StepValue,
  StepSummary,
  RandomSwitch,
} from "./step-value";
import { canReuse, protectedValue } from "@/shared/value-sources.cjs";
import type { ShowFiles } from "@/features/files/files";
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
import type { Row } from "@/shared/types/domain";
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
    <div key={k} className="grid gap-1.5">
      <Label htmlFor={`field-${k}`}>{label}</Label>
      <Input
        id={`field-${k}`}
        required
        type={type}
        placeholder={ph}
        value={v[k] ?? ""}
        onChange={(e) =>
          change(k, type === "number" ? +e.target.value : e.target.value)
        }
      />
    </div>
  );
  const select = (k: string, label: string, values: string[]) => (
    <div className="grid gap-1.5">
      <Label>{label}</Label>
      <Select
        value={v[k] || values[0]}
        onValueChange={(value) => change(k, value)}
      >
        <SelectTrigger className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {values.map((x) => (
            <SelectItem key={x} value={x}>
              {x}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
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
        <details className="border-t border-border pt-4" open={kind === "envs"}>
          <summary className="cursor-pointer text-sm font-medium">
            Credenciales de prueba{" "}
            <small className="ml-1.5 font-normal text-muted-foreground">
              Opcional
            </small>
          </summary>
          <div className="grid gap-4 pt-2">
            <div className="grid gap-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="env-email" className="m-0">
                  Correo o usuario
                </Label>
                {emailChanged ? (
                  <Badge variant="outline" className="border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-400">
                    Pendiente de guardar
                  </Badge>
                ) : currentEmail.trim() ? (
                  <Badge variant="outline" className="border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                    Guardado
                  </Badge>
                ) : (
                  <Badge variant="secondary">Sin guardar</Badge>
                )}
              </div>
              <Input
                ref={emailRef}
                id="env-email"
                autoComplete="off"
                maxLength={320}
                className={
                  focusField && !currentEmail.trim()
                    ? "border-amber-500 ring-2 ring-amber-500/25"
                    : undefined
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
                <Label htmlFor="env-password" className="m-0">
                  Contraseña
                </Label>
                {v.password ? (
                  <Badge variant="outline" className="border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-400">
                    Pendiente de guardar
                  </Badge>
                ) : savedPassword && v.removePassword ? (
                  <Badge variant="destructive">Se eliminará al guardar</Badge>
                ) : savedPassword ? (
                  <Badge variant="outline" className="border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                    <LockKeyhole className="size-3" />
                    Guardada
                  </Badge>
                ) : (
                  <Badge variant="secondary">Sin guardar</Badge>
                )}
              </div>
              <div className="relative flex items-center">
                <Input
                  ref={passwordRef}
                  id="env-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  maxLength={1024}
                  className={
                    "w-full pr-12" +
                    (focusField && !savedPassword && !v.password
                      ? " border-amber-500 ring-2 ring-amber-500/25"
                      : "") +
                    (savedPassword && !showPassword && !v.removePassword
                      ? " placeholder:tracking-widest placeholder:text-foreground"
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
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={revealingPassword}
                  title={showPassword ? "Ocultar contraseña" : "Ver contraseña"}
                  aria-label={
                    showPassword ? "Ocultar contraseña" : "Ver contraseña"
                  }
                  aria-pressed={showPassword}
                  className="absolute right-1 size-7 text-muted-foreground hover:text-foreground"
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
                </Button>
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
          <div className="mt-2 grid gap-1.5">
            <Label htmlFor="env-vars">Una por línea</Label>
            <Textarea
              id="env-vars"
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
          </div>
        </details>
      )}
      {["cases", "flows"].includes(kind) && (
        <>
          {kind === "cases" && (
            <details>
              <summary className="cursor-pointer text-[13px] text-muted-foreground">
                Más opciones
              </summary>
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {select("priority", "Prioridad", ["Media", "Alta", "Baja"])}
                <div className="grid gap-1.5">
                  <Label htmlFor="case-description">Descripción</Label>
                  <Input
                    id="case-description"
                    value={v.description || ""}
                    onChange={(e) => change("description", e.target.value)}
                  />
                </div>
              </div>
            </details>
          )}
          <div>
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Pasos ({steps.length})</h3>
              <RandomSwitch
                steps={steps}
                apply={(next) => change("steps", next)}
              />
            </div>
            <small className="text-xs text-muted-foreground">
              Arrastra el número de un paso o usa Alt + ↑ / ↓ para moverlo.
            </small>
          </div>
          <div className="grid min-w-0 grid-cols-1 border-t border-border" ref={list}>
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
                  className="group scroll-mb-28 border-b border-border/75 transition-colors hover:bg-muted/40"
                  open={writing && hasEditableValue(s) && s.enabled !== false}
                  onInvalidCapture={(e) => {
                    e.currentTarget.open = true;
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => move(drag, i)}
                >
                  <summary
                    className="flex min-h-[62px] cursor-pointer list-none flex-wrap items-center gap-2.5 px-1.5 py-2.5 text-sm text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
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
                      className="flex w-10 shrink-0 cursor-grab items-center gap-1 text-xs tabular-nums text-muted-foreground"
                      onDragStart={() => setDrag(i)}
                      onDragEnd={() => setDrag(-1)}
                    >
                      <GripVertical className="size-4 opacity-80" />
                      {i + 1}
                    </span>
                    <Icon
                      aria-hidden="true"
                      className={
                        Icon === CircleCheck
                          ? "shrink-0 text-emerald-600 dark:text-emerald-400"
                          : "shrink-0 text-muted-foreground group-open:text-primary"
                      }
                      size={17}
                      strokeWidth={1.7}
                    />
                    {s.enabled === false && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        title="Reactivar paso omitido"
                        onClick={(e) => {
                          e.preventDefault();
                          update({ enabled: true });
                        }}
                      >
                        Reactivar
                      </Button>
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
                    className={`px-1.5 pb-4 sm:pl-[83px] ${
                      s.enabled === false ? "text-muted-foreground opacity-75" : ""
                    }`}
                  >
                    {s.action === "Flujo" && (
                      <Select
                        required={s.enabled !== false}
                        value={s.target || undefined}
                        onValueChange={(target) => update({ target })}
                      >
                        <SelectTrigger aria-label="Destino" className="w-full">
                          <SelectValue placeholder="Elegir flujo" />
                        </SelectTrigger>
                        <SelectContent>
                          {opts.map((x: Row) => (
                            <SelectItem key={x.id} value={x.id}>
                              {x.name} {x.path}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    {s.action === "Archivo" ? (
                      <div className="grid min-w-0 gap-1">
                        <Select
                          required={s.enabled !== false}
                          value={s.fileId || undefined}
                          onValueChange={(val) =>
                            val === "upload"
                              ? showFiles({ step: i })
                              : update({ fileId: val, value: "" })
                          }
                        >
                          <SelectTrigger
                            aria-label="Archivo de prueba"
                            className="w-full"
                          >
                            <SelectValue placeholder="Elegir archivo" />
                          </SelectTrigger>
                          <SelectContent>
                            {(d.files || []).map((f: Row) => (
                              <SelectItem key={f.id} value={f.id}>
                                {f.name} · {f.originalName}
                              </SelectItem>
                            ))}
                            <SelectItem value="upload">
                              + Subir nuevo archivo
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    ) : canReuse(s.action) ? (
                      <StepValue step={s} update={update} />
                    ) : val ? (
                      <Input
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
