import { useState, useEffect, useRef } from "react";
import {
  CircleDot,
  Eye,
  Globe2,
  HelpCircle,
  Keyboard,
  Link2,
  MousePointerClick,
  Pause,
  Play,
  Trash2,
  Workflow,
  X,
} from "lucide-react";
import { startRecordingTour } from "@/lib/tour";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Row } from "@/shared/types/domain";

const STEP_META: Record<
  string,
  { label: string; icon: typeof Globe2; badge: string }
> = {
  Navegar: {
    label: "Abrir",
    icon: Globe2,
    badge: "bg-info/15 text-info",
  },
  Clic: {
    label: "Clic",
    icon: MousePointerClick,
    badge: "bg-primary/15 text-primary",
  },
  Escribir: {
    label: "Escribir",
    icon: Keyboard,
    badge: "bg-warning/15 text-warning",
  },
  Visible: {
    label: "Comprobar",
    icon: Eye,
    badge: "bg-success/15 text-success",
  },
  URL: {
    label: "URL",
    icon: Link2,
    badge: "bg-info/15 text-info",
  },
  Flujo: {
    label: "Flujo",
    icon: Workflow,
    badge: "bg-accent text-accent-foreground",
  },
};

function safeOrigin(value: string) {
  try {
    return new URL(value).origin;
  } catch {
    return "";
  }
}

function startUrlError(value: string, env: Row) {
  if (!/^https?:\/\/[^/\\\s]/i.test(value) || !URL.canParse(value))
    return "Pega la URL completa, incluido http:// o https://.";
  const url = new URL(value);
  if (url.username || url.password)
    return "Quita el usuario y la contraseña de la URL.";
  const origin = new URL(env.url).origin;
  return url.origin === origin
    ? ""
    : `Esta URL no corresponde a ${env.name}. Usa ${origin} o cambia de entorno.`;
}
type Props = {
  env: Row;
  flowMode: boolean;
  d: Row;
  draft?: Row;
  busy: boolean;
  send: (body: Row) => void;
  review: (kind: string, steps: Row[]) => void;
  onSelectEnv?: (id: string) => void;
  dark?: boolean;
};
export function Recorder({
  env,
  flowMode,
  d,
  draft,
  busy,
  send,
  review,
  onSelectEnv,
  dark,
}: Props) {
  const confirm = useConfirm();
  const [name, setName] = useState(""),
    [flow, F] = useState(""),
    [omitStartFlow, setOmitStartFlow] = useState(flowMode),
    [customUrl, setCustomUrl] = useState<{ envId: string; value: string }>();
  const touched = !!customUrl && customUrl.envId === env.id;
  const path = touched ? customUrl.value : "";
  const baseUrl = safeOrigin(env.url) || env.url;
  const trimmedPath = path.trim();
  const pathOrigin = safeOrigin(trimmedPath);
  const urlError = trimmedPath
    ? startUrlError(trimmedPath, env)
    : flow
      ? ""
      : "Introduce la URL de inicio.";
  const visibleError = touched ? urlError : "";
  const originMismatch = !!pathOrigin && pathOrigin !== baseUrl;
  const matchedEnv = originMismatch
    ? (d.envs || []).find(
        (item: Row) => item.id !== env.id && safeOrigin(item.url) === pathOrigin,
      )
    : undefined;
  const urlMatchesEnv = !!trimmedPath && !urlError;
  const result = draft?.result;
  const steps: Row[] = result?.captured || [];
  const status = draft?.status;
  const stream = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = stream.current;
    if (box && status === "En curso") box.scrollTop = box.scrollHeight;
  }, [steps.length, status]);
  const resume = result?.resume;
  const seconds = draft
    ? Math.max(0, Math.floor((Date.now() - Date.parse(draft.created)) / 1000))
    : 0;
  const paused = status === "Pausada",
    ready = status === "Lista";
  const control = (command: string) =>
    send({ action: "control", id: draft?.id, command });
  const opened = useRef<number>(0);
  useEffect(() => {
    if (ready && draft && opened.current !== draft.id) {
      opened.current = draft.id;
      review(resume?.source || (flowMode ? "flows" : "cases"), steps);
    }
  }, [draft, ready, review, resume, flowMode, steps]);
  if (!draft)
    return (
      <>
        <Card className="mx-auto max-w-2xl p-10 md:p-12">
        <form
          className="grid gap-6 md:gap-8"
          onSubmit={async (e) => {
            e.preventDefault();
            if (urlError) return;
            if (!localStorage.getItem("testora.recordingNotice")) {
              const confirmed = await confirm({
                title: `¿Grabar en ${env.name}?`,
                description: `Vas a grabar en ${new URL(env.url).origin}. Las acciones tienen efecto en el sitio real. Usa solo datos de prueba.`,
                confirmLabel: "Continuar",
              });
              if (!confirmed) return;
              localStorage.setItem("testora.recordingNotice", "seen");
            }
            send({
              action: "run",
              kind: "record",
              env: env.id,
              name: name.trim(),
              path: path.trim(),
              flow,
              omitStartFlow: Boolean(flow && omitStartFlow),
            });
          }}
        >
          <Label className="grid gap-2">
            {flowMode ? "Nombre del bloque" : "Nombre de la prueba"}
            <Input
              autoFocus
              required
              maxLength={100}
              className="h-11 px-4"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                flowMode ? "Ej. Iniciar sesión" : "Ej. Agregar un producto"
              }
            />
          </Label>
          <div className="grid min-w-0 gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="start-url" className="m-0">
                {flow ? "URL de inicio (opcional)" : "URL de inicio"}
              </Label>
              <span className="text-xs text-muted-foreground">
                Entorno: <strong className="text-foreground">{env.name}</strong>
              </span>
            </div>
            <Input
              id="start-url"
              type="url"
              className="h-11 px-4 font-mono"
              required={!flow}
              spellCheck={false}
              aria-invalid={!!visibleError}
              aria-describedby="start-url-help start-url-error"
              value={path}
              onChange={(e) =>
                setCustomUrl({ envId: env.id, value: e.target.value })
              }
              onBlur={() => {
                if (!touched) setCustomUrl({ envId: env.id, value: "" });
              }}
              placeholder={
                flow
                  ? `Ej. ${new URL("/dashboard", env.url).href}`
                  : `Ej. ${new URL("/login", env.url).href}`
              }
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span id="start-url-help" className="text-xs text-muted-foreground">
                {urlMatchesEnv ? (
                  <span className="font-medium text-success">
                    Coincide con {env.name}.
                  </span>
                ) : flow ? (
                  "Déjala vacía para continuar donde termina el flujo, o pega una ruta interna."
                ) : (
                  "Pega la URL completa de la página."
                )}
              </span>
              {(!trimmedPath || originMismatch) && (
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  onClick={() =>
                    setCustomUrl({ envId: env.id, value: baseUrl })
                  }
                  className="h-auto p-0 font-mono text-xs"
                >
                  Usar {baseUrl}
                </Button>
              )}
            </div>
            {visibleError && (
              <div className="flex flex-wrap items-center gap-2">
                <span
                  id="start-url-error"
                  role="alert"
                  className="text-xs font-medium text-error"
                >
                  {visibleError}
                </span>
                {matchedEnv && onSelectEnv && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      onSelectEnv(matchedEnv.id);
                      setCustomUrl({ envId: matchedEnv.id, value: trimmedPath });
                    }}
                    className="h-7 px-2 text-xs"
                  >
                    Cambiar a {matchedEnv.name}
                  </Button>
                )}
              </div>
            )}
          </div>
          {flowMode && !!d.flows.length && (
            <div className="grid gap-2">
              <Label>Empezar con un bloque guardado</Label>
              <Select
                value={flow || "__none__"}
                onValueChange={(value) => F(value === "__none__" ? "" : value)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">
                    Empezar sin pasos previos
                  </SelectItem>
                  {d.flows.map((f: Row) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {flow && (
                <label className="mt-1 flex cursor-pointer items-center gap-2.5 text-xs text-muted-foreground">
                  <Checkbox
                    checked={omitStartFlow}
                    onCheckedChange={(checked) =>
                      setOmitStartFlow(checked === true)
                    }
                  />
                  <span>
                    Usar solo para iniciar la grabación (no guardarlo en este
                    bloque)
                  </span>
                </label>
              )}
            </div>
          )}
          <Button
            size="lg"
            className="h-11 w-full sm:w-auto sm:justify-self-center sm:px-8"
            disabled={busy || !name.trim() || !!urlError}
          >
            <CircleDot />
            {busy ? "Abriendo navegador…" : "Iniciar grabación"}
          </Button>
        </form>
        </Card>
      </>
    );
  return (
    <>
      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-4 md:px-6">
          <div data-tour="rec-status">
            <h2
              aria-live="polite"
              className="flex items-center gap-2 text-base font-semibold tracking-tight"
            >
              {status === "En curso" && result.ready && (
                <span
                  aria-hidden="true"
                  className="inline-block size-2.5 rounded-full bg-destructive"
                />
              )}
              {ready
                ? "Revisa tu grabación"
                : status === "En curso"
                  ? result.ready
                    ? "Grabando"
                    : "Preparando navegador…"
                  : status}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {result.env} · {result.browser} · {steps.length} pasos
              {(paused || status === "En curso") &&
                " · Sesión " +
                  Math.floor(seconds / 60) +
                  ":" +
                  String(seconds % 60).padStart(2, "0")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2" data-tour="rec-controls">
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8"
                title="Guía de grabación"
                aria-label="Guía de grabación"
                onClick={() => startRecordingTour({ dark })}
              >
                <HelpCircle />
              </Button>
            </div>
            {(status === "En curso" || paused) && (
              <Button
                disabled={busy || !result.ready}
                variant="outline"
                onClick={() => control(paused ? "resume" : "pause")}
              >
                {paused ? <Play /> : <Pause />}
                {paused ? "Reanudar" : "Pausar"}
              </Button>
            )}
            {["Pendiente", "En curso", "Pausada", "Finalizando"].includes(
              status,
            ) && (
              <Button
                disabled={busy}
                variant="outline"
                onClick={async () => {
                  const confirmed = await confirm({
                    title: "¿Cancelar y descartar esta grabación?",
                    description: "Se perderán los pasos capturados hasta ahora.",
                    confirmLabel: "Descartar",
                    variant: "destructive",
                  });
                  if (confirmed) control("discard");
                }}
              >
                <X />
                Cancelar
              </Button>
            )}
            {["Lista", "Fallida", "Interrumpida"].includes(status) && (
              <Button
                disabled={busy}
                variant="outline"
                onClick={async () => {
                  const confirmed = await confirm({
                    title: "¿Descartar esta grabación?",
                    description: "Los pasos grabados se perderán de forma permanente.",
                    confirmLabel: "Descartar",
                    variant: "destructive",
                  });
                  if (confirmed) control("discard");
                }}
              >
                <Trash2 />
                Descartar
              </Button>
            )}
          </div>
        </div>
        {result.error && (
          <div className="m-4 whitespace-pre-wrap break-words rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
            {result.error}
          </div>
        )}
        {result.ready && !ready && (
          <div
            className="flex flex-wrap items-center gap-4 border-t border-border px-4 py-4 text-sm md:px-6"
            data-tour="rec-hint"
          >
            <MousePointerClick className="size-4 shrink-0 text-muted-foreground" />
            <p className="text-xs text-muted-foreground">
              Usa la ventana del navegador. Pulsa <b>Comprobar</b> allí para
              revisar un resultado. La sesión dura hasta 30 minutos.{" "}
            </p>
          </div>
        )}
        {resume && (
          <div className="flex flex-wrap items-center gap-4 border-t border-border px-4 py-4 text-sm text-muted-foreground md:px-6">
            Los pasos nuevos se insertarán después del paso {resume.until}. Los
            siguientes se conservarán al revisar.
          </div>
        )}
        <div
          ref={stream}
          className={
            ready
              ? "border-t border-border p-4 md:p-6"
              : "max-h-[58vh] overflow-auto border-t border-border p-4 md:p-6"
          }
          data-tour="rec-steps"
        >
          {steps.map((s, i) => {
            const meta = STEP_META[s.action] || {
              label: s.action,
              icon: CircleDot,
              badge: "bg-muted text-muted-foreground",
            };
            const Icon = meta.icon;
            const target =
              s.locator?.name ||
              d.flows.find((f: Row) => f.id === s.target)?.name ||
              (s.action === "Escribir" ? "el campo" : s.value);
            const isRepeatedClick =
              s.action === "Clic" &&
              steps[i - 1]?.action === "Clic" &&
              steps[i - 1]?.locator?.value === s.locator?.value;
            const detail = isRepeatedClick
              ? "Posible clic repetido. Revisa este paso."
              : s.fileName
                ? s.fileId
                  ? s.fileName
                  : "Selecciona un archivo al guardar · " + s.fileName
                : s.action === "Escribir"
                  ? s.value === "{{SECRET_PASSWORD}}"
                    ? "Contraseña del entorno"
                    : s.value === "{{EMAIL}}"
                      ? "Correo del entorno"
                      : "Texto registrado"
                  : "";
            const isLatest =
              status === "En curso" && i === steps.length - 1;
            const isUrl = s.action === "Navegar" || s.action === "URL";
            return (
              <div key={i} className="relative flex gap-3 pb-3 last:pb-0">
                <div className="flex flex-col items-center">
                  <span
                    className={`grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold tabular-nums ${
                      isLatest
                        ? "bg-primary text-primary-foreground"
                        : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    {i + 1}
                  </span>
                  {i < steps.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="mt-1 w-px flex-1 bg-border"
                    />
                  )}
                </div>
                <div
                  className={`flex min-w-0 flex-1 items-start justify-between gap-2 rounded-2xl px-3 py-2.5 shadow-card transition-colors ${
                    isLatest
                      ? "bg-primary/10"
                      : "bg-field hover:bg-muted/50"
                  }`}
                >
                  <div className="grid min-w-0 flex-1 gap-1">
                    <span
                      className={`inline-flex w-fit items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium ${meta.badge}`}
                    >
                      <Icon className="size-3 shrink-0" />
                      {meta.label}
                    </span>
                    <p
                      className={`truncate text-sm font-medium text-foreground ${
                        isUrl ? "font-mono text-xs" : ""
                      }`}
                      title={target}
                    >
                      {target}
                    </p>
                    {detail && (
                      <p
                        className={`text-xs ${
                          isRepeatedClick
                            ? "font-medium text-warning"
                            : "text-muted-foreground"
                        }`}
                      >
                        {detail}
                      </p>
                    )}
                  </div>
                  {!ready &&
                    result.ready &&
                    (status === "En curso" || paused) &&
                    i >= (resume?.until ?? 0) && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-7 shrink-0 opacity-60 hover:text-destructive hover:opacity-100"
                        disabled={busy}
                        title="Eliminar"
                        aria-label={`Eliminar paso ${i + 1}`}
                        onClick={() =>
                          send({
                            action: "control",
                            id: draft.id,
                            command: "removeStep",
                            index: i,
                          })
                        }
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </>
  );
}
