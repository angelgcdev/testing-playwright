import { useState, useEffect } from "react";
import {
  Play,
  Ellipsis,
  Search,
  Pencil,
  Copy,
  History,
  Trash2,
  CircleCheck,
  CircleX,
  CircleDashed,
  Clock,
  LoaderCircle,
  Square,
  RotateCcw,
  FlaskConical,
  Workflow,
  Info,
  Eraser,
  GitBranch,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { active, duration } from "@/shared/jobs";
import type { Row } from "@/shared/types/domain";

function StepProgress({ job }: { job: Row }) {
  const { steps, totalSteps: total } = job.result;
  const attempt = steps.at(-1)?.attempt ?? 1;
  const actions = steps.filter(
    (s: Row) => (s.attempt ?? 1) === attempt && s.action !== "Flujo",
  );
  const done = actions.filter((s: Row) => s.status === "Exitosa").length;
  const current = actions.findLast((s: Row) => s.status === "En curso");
  const failed = actions.at(-1)?.status === "Fallida";
  const percent = total
    ? Math.floor((100 * Math.min(done, total)) / total)
    : null;
  return (
    <span className="mt-1 block max-w-[520px] text-xs text-primary">
      <span className="flex items-baseline justify-between gap-2.5" role="status">
        <span>
          {attempt > 1 && "Intento " + attempt + " · "}
          {current ? (
            <>
              {total ? "Paso " + (done + 1) + " de " + total + " · " : ""}
              {current.action} {current.target}
            </>
          ) : failed ? (
            "Procesando resultado…"
          ) : done === total ? (
            "Finalizando…"
          ) : (
            "Preparando prueba…"
          )}
        </span>
        {percent !== null && (
          <span className="whitespace-nowrap font-semibold tabular-nums">
            {percent}%
          </span>
        )}
      </span>
      <progress
        className="mt-1.5 block h-1.5 w-full overflow-hidden rounded-full bg-border accent-primary"
        aria-label={"Progreso de " + job.name}
        value={total ? done : undefined}
        max={total || 1}
      />
    </span>
  );
}

export function TestList({
  rows,
  jobs,
  kind,
  env,
  busy,
  edit,
  duplicate,
  remove,
  run,
  batch,
  stop,
  toolbar,
  expanded,
  history,
  savedFlowIds,
  onClearSessions,
  onOpenBuilder,
  open,
}: {
  rows: Row[];
  jobs: Row[];
  kind: string;
  env: Row;
  busy: boolean;
  edit: (k: string, x: Row) => void;
  duplicate: (k: string, x: Row) => void;
  remove: (entries: Row[]) => void;
  run: (k: string, x: Row) => void;
  toolbar: (selectedCount: number) => React.ReactNode;
  batch: (ids: string[]) => void;
  stop: (ids: number[]) => void;
  expanded: boolean;
  history: (x: Row) => void;
  savedFlowIds?: string[];
  onClearSessions?: () => void;
  onOpenBuilder?: () => void;
  open: (j: Row) => void;
}) {
  const selecting = kind === "cases";
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState(""),
    [checked, check] = useState<string[]>([]);
  useEffect(() => {
    if (!expanded) {
      setQuery("");
      setFilter("");
    }
  }, [expanded]);
  const last = new Map<string, Row>();
  for (const j of jobs)
    if (
      !j.result.until &&
      j.kind === kind &&
      (j.result.envId
        ? j.result.envId === env.id
        : j.result.env === env.name) &&
      !last.has(j.result.itemId)
    )
      last.set(j.result.itemId, j);
  const status = (x: Row) => last.get(x.id)?.status || "Sin probar";
  const visible = rows.filter(
    (x) =>
      x.name.toLowerCase().includes(query.trim().toLowerCase()) &&
      (!filter ||
        status(x) === filter ||
        (selecting && active({ status: status(x) }))),
  );
  const selectedRows = visible.filter((x) => checked.includes(x.id));
  const selected = selectedRows.map((x) => x.id);
  const selectedJobs = selected.flatMap((id) => last.get(id) ?? []);
  const running = selectedJobs.filter(active);
  const failed = selectedJobs.filter((j) => j.status === "Fallida");
  const all = selected.length === visible.length;
  const Icon = kind === "cases" ? FlaskConical : Workflow;
  return (
    <>
      {toolbar(selected.length)}
      {kind === "flows" && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-card px-4 py-3 text-xs text-muted-foreground shadow-[0_2px_12px_rgba(13,27,42,0.06)] dark:shadow-[0_2px_12px_rgba(0,0,0,0.35)]">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <Info className="size-4 shrink-0 text-primary" />
            <span>
              Al ejecutar un flujo correctamente se guarda su sesión (cookies y
              datos del navegador) por 30 min para que las pruebas que lo usen
              no repitan el inicio de sesión.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onOpenBuilder && rows.length > 0 && (
              <Button
                type="button"
                size="sm"
                disabled={busy}
                onClick={onOpenBuilder}
              >
                <GitBranch />
                Armar flujo visual
              </Button>
            )}
            {onClearSessions && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={onClearSessions}
              >
                <Eraser />
                Limpiar sesiones
              </Button>
            )}
          </div>
        </div>
      )}
      {expanded && (
        <div className="mb-3.5 flex flex-wrap items-center gap-2">
          <label className="relative flex min-w-[160px] flex-1 items-center">
            <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
            <Input
              type="search"
              aria-label="Buscar por nombre"
              autoFocus
              placeholder="Buscar…"
              className="pl-9"
              value={query}
              onChange={(e) => {
                check([]);
                setQuery(e.target.value);
              }}
            />
          </label>
          <Select
            value={filter || "__all__"}
            onValueChange={(value) => {
              check([]);
              setFilter(value === "__all__" ? "" : value);
            }}
          >
            <SelectTrigger aria-label="Filtrar por resultado" className="w-[190px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Todos los resultados</SelectItem>
              {Array.from(new Set<string>(rows.map(status))).map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {!visible.length ? (
        <Card className="items-center px-6 py-12 text-center">
          <Icon className="size-8 text-muted-foreground" />
          <h2 className="text-base font-semibold">
            {rows.length
              ? "No hay coincidencias"
              : kind === "cases"
                ? "Crea tu primera prueba"
                : "Reutiliza un recorrido"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {rows.length
              ? "Cambia la búsqueda o el filtro."
              : kind === "cases"
                ? "Pulsa Crear prueba y realiza el recorrido en el navegador."
                : "Graba los pasos una vez y elígelos al iniciar otra prueba."}
          </p>
        </Card>
      ) : (
        <section className="flex flex-col gap-3">
          {selecting && (
            <div
              className={`flex min-h-[52px] flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-medium text-muted-foreground shadow-[0_2px_12px_rgba(13,27,42,0.06)] transition-colors dark:shadow-[0_2px_12px_rgba(0,0,0,0.35)] ${
                selected.length ? "bg-accent" : "bg-card"
              }`}
              data-active={!!selected.length}
              data-tour="cases-selection"
            >
              <label className="flex min-h-9 cursor-pointer items-center gap-3">
                <Checkbox
                  aria-label="Seleccionar todas las pruebas visibles"
                  checked={all ? true : selected.length > 0 ? "indeterminate" : false}
                  onCheckedChange={() =>
                    check(all ? [] : visible.map((x) => x.id))
                  }
                />
                <span aria-live="polite">
                  {!selected.length
                    ? "Seleccionar todas"
                    : selected.length === 1
                      ? "1 seleccionada"
                      : selected.length + " seleccionadas"}
                </span>
              </label>
              {selected.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {running.length ? (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => stop(running.map((j) => j.id))}
                    >
                      <Square /> Detener seleccionadas
                    </Button>
                  ) : (
                    <>
                      {failed.length > 0 && selected.length > 1 && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            batch(failed.map((j) => j.result.itemId))
                          }
                        >
                          <RotateCcw /> Reintentar fallidas
                        </Button>
                      )}
                      <Button
                        size="sm"
                        disabled={busy}
                        onClick={() => batch(selected)}
                      >
                        <Play /> Ejecutar seleccionadas
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        className="text-destructive hover:bg-card hover:text-destructive"
                        onClick={() => {
                          remove(selectedRows);
                        }}
                      >
                        <Trash2 /> Eliminar seleccionadas
                      </Button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
          {visible.map((x, idx) => {
            const job = last.get(x.id),
              n = x.steps.length;
            const Mark = !job
              ? CircleDashed
              : job.status === "Exitosa"
                ? CircleCheck
                : job.status === "Fallida"
                  ? CircleX
                  : job.status === "En curso"
                    ? LoaderCircle
                    : Clock;
            const inProgress = selecting && job && active(job);
            const failure =
              job?.status === "Fallida" &&
              job.result.steps.findLast((s: Row) => s.status === "Fallida");
            return (
              <Card
                className={`flex-row items-center gap-4 px-5 py-4 shadow-[0_2px_12px_rgba(13,27,42,0.06)] transition-[background-color,box-shadow] hover:shadow-[0_6px_20px_rgba(13,27,42,0.09)] md:gap-4 md:py-5 dark:shadow-[0_2px_12px_rgba(0,0,0,0.35)] dark:hover:shadow-[0_6px_20px_rgba(0,0,0,0.45)] ${
                  checked.includes(x.id) ? "bg-accent" : "hover:bg-muted/30"
                }`}
                key={x.id}
                data-selected={checked.includes(x.id)}
              >
                {selecting && (
                  <Checkbox
                    aria-label={"Seleccionar " + x.name}
                    checked={checked.includes(x.id)}
                    onCheckedChange={(value) =>
                      check(
                        value === true
                          ? [...checked, x.id]
                          : checked.filter((k) => k !== x.id),
                      )
                    }
                  />
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={
                    "size-8 shrink-0 " +
                    (job?.status === "Exitosa"
                      ? "text-success hover:text-success"
                      : job?.status === "Fallida"
                        ? "text-error hover:text-error"
                        : "text-muted-foreground")
                  }
                  aria-label={status(x) + " · " + x.name}
                  title={
                    job
                      ? active(job)
                        ? "Ver ejecución"
                        : "Ver resultado"
                      : "Sin ejecuciones recientes"
                  }
                  disabled={!job || busy}
                  onClick={() => job && open(job)}
                >
                  <Mark
                    className={
                      job?.status === "En curso"
                        ? "size-5 motion-safe:animate-spin text-primary"
                        : "size-5"
                    }
                  />
                </Button>
                <div className="min-w-0 flex-1 break-words">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="link"
                      className="h-auto p-0 text-left text-[15px] font-semibold text-foreground hover:text-primary"
                      onClick={() => edit(kind, x)}
                    >
                      {x.name}
                    </Button>
                    {kind === "flows" && savedFlowIds?.includes(x.id) && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-medium text-success">
                        Sesión guardada
                      </span>
                    )}
                  </div>
                  {inProgress && job.status === "En curso" ? (
                    <StepProgress job={job} />
                  ) : (
                    <small className="mt-1 block text-xs text-muted-foreground">
                      {n} {n === 1 ? "paso" : "pasos"}
                      {job && active(job) ? (
                        <span className="text-[var(--purple)]">
                          {" "}
                          ·{" "}
                          {job.status === "Pendiente" ? "En cola" : "En curso"}
                        </span>
                      ) : (
                        job && (
                          <>
                            {" "}
                            · {job.status} ·{" "}
                            {job.elapsed > 0 && duration(job.elapsed) + " · "}
                            {new Date(job.created).toLocaleString("es", {
                              day: "numeric",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </>
                        )
                      )}
                    </small>
                  )}
                  {selecting && job?.status === "Fallida" && (
                    <Button
                      type="button"
                      variant="link"
                      size="sm"
                      className="mt-1 block h-auto p-0 text-left text-xs"
                      onClick={() => open(job)}
                    >
                      {failure && (
                        <span className="text-destructive">
                          Falló {failure.action} {failure.target} ·{" "}
                        </span>
                      )}
                      Ver reporte
                    </Button>
                  )}
                  {selecting && job?.status === "Exitosa" && (
                    <Button
                      type="button"
                      variant="link"
                      size="sm"
                      className="mt-1 block h-auto p-0 text-left text-xs"
                      onClick={() => open(job)}
                    >
                      Ver detalles
                    </Button>
                  )}
                </div>
                <div
                  className="flex shrink-0 items-center gap-2"
                  data-tour={
                    selecting && idx === 0 ? "cases-row-actions" : undefined
                  }
                >
                  <Button
                    variant="outline"
                    size="sm"
                    title={
                      inProgress
                        ? "Detener"
                        : job && active(job)
                          ? "Ver ejecución"
                          : "Ejecutar"
                    }
                    disabled={busy}
                    onClick={() =>
                      inProgress
                        ? stop([job.id])
                        : job && active(job)
                          ? open(job)
                          : run(kind, x)
                    }
                  >
                    {inProgress ? (
                      <>
                        <Square />
                        <span className="hidden sm:inline">Detener</span>
                      </>
                    ) : job && active(job) ? (
                      "Ver ejecución"
                    ) : (
                      <>
                        <Play />
                        <span className="hidden sm:inline">Ejecutar</span>
                      </>
                    )}
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        aria-label={"Opciones de " + x.name}
                      >
                        <Ellipsis />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-44">
                      <DropdownMenuItem onSelect={() => edit(kind, x)}>
                        <Pencil />
                        Editar
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => duplicate(kind, x)}>
                        <Copy />
                        Duplicar
                      </DropdownMenuItem>
                      {job && (
                        <DropdownMenuItem onSelect={() => open(job)}>
                          <Clock />
                          Ver resultado
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem onSelect={() => history(x)}>
                        <History />
                        Ver historial
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant="destructive"
                        onSelect={() => remove([x])}
                      >
                        <Trash2 />
                        Eliminar
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </Card>
            );
          })}
        </section>
      )}
    </>
  );
}
