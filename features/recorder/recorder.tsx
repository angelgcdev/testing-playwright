import { useState, useEffect, useRef } from "react";
import {
  CircleDot,
  HelpCircle,
  Pause,
  Play,
  Trash2,
  MousePointerClick,
  X,
} from "lucide-react";
import { startRecordingTour } from "@/lib/tour";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
  const [name, setName] = useState(""),
    [flow, F] = useState(""),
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
          onSubmit={(e) => {
            e.preventDefault();
            if (urlError) return;
            if (!localStorage.getItem("testora.recordingNotice")) {
              if (
                !confirm(
                  `Vas a grabar en ${env.name} (${new URL(env.url).origin}). Las acciones tienen efecto en el sitio real. Usa solo datos de prueba. ¿Continuar?`,
                )
              )
                return;
              localStorage.setItem("testora.recordingNotice", "seen");
            }
            send({
              action: "run",
              kind: "record",
              env: env.id,
              name: name.trim(),
              path: path.trim(),
              flow,
            });
          }}
        >
          <Label className="grid gap-2">
            {flowMode ? "Nombre del flujo" : "Nombre de la prueba"}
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
                URL de inicio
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
              placeholder={`Ej. ${new URL("/login", env.url).href}`}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span id="start-url-help" className="text-xs text-muted-foreground">
                {urlMatchesEnv ? (
                  <span className="font-medium text-success">
                    Coincide con {env.name}.
                  </span>
                ) : (
                  <>
                    Pega la URL completa de la página.
                    {flow &&
                      " Déjala vacía para continuar donde termine el flujo."}
                  </>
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
          {!!d.flows.length && (
            <details>
              <summary>Opciones avanzadas</summary>
              <div className="mt-2 grid gap-2">
                <Label>Empezar con pasos guardados</Label>
                <Select
                  value={flow || "__none__"}
                  onValueChange={(value) =>
                    F(value === "__none__" ? "" : value)
                  }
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
              </div>
            </details>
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
                onClick={() => {
                  if (confirm("¿Cancelar y descartar esta grabación?"))
                    control("discard");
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
                onClick={() => {
                  if (confirm("¿Descartar esta grabación?")) control("discard");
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
          className={ready ? "" : "max-h-[48vh] overflow-auto"}
          data-tour="rec-steps"
        >
          {steps.map((s, i) => (
            <div
              key={i}
              className="flex flex-wrap items-center gap-4 border-t border-border px-4 py-4 hover:bg-muted/40 md:px-6"
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent text-xs font-medium text-primary">
                {i + 1}
              </span>
              <div className="min-w-[120px] flex-1 break-words text-sm">
                <b className="font-semibold">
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
                <p className="text-xs text-muted-foreground">
                  {s.action === "Clic" &&
                  steps[i - 1]?.action === "Clic" &&
                  steps[i - 1]?.locator?.value === s.locator?.value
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
                        : ""}
                </p>
              </div>
              {!ready &&
                result.ready &&
                (status === "En curso" || paused) &&
                i >= (resume?.until ?? 0) && (
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 hover:text-destructive"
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
                      <Trash2 />
                    </Button>
                  </div>
                )}
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}
