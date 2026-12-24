import { useState } from "react";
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
  Eraser,
  GitBranch,
  Plus,
  Puzzle,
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
import { isFlowSequence } from "@/features/flows/flow-builder";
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
  history,
  savedFlowIds,
  onClearSessions,
  onOpenBuilder,
  onNewBlock,
  onEditSequence,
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
  history: (x: Row) => void;
  savedFlowIds?: string[];
  onClearSessions?: () => void;
  onOpenBuilder?: () => void;
  onNewBlock?: () => void;
  onEditSequence?: (flow: Row) => void;
  open: (j: Row) => void;
}) {
  const selecting = kind === "cases";
  const [query, setQuery] = useState(""),
    [checked, check] = useState<string[]>([]);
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
  const visible = rows.filter((x) =>
    x.name.toLowerCase().includes(query.trim().toLowerCase()),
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
      {rows.length > 0 && (
        <div
          className="mb-4"
          data-tour={kind === "cases" ? "cases-search" : undefined}
        >
          <label className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
            <Input
              type="search"
              aria-label="Buscar por nombre"
              placeholder={
                kind === "flows"
                  ? "Buscar bloque o flujo…"
                  : "Buscar prueba…"
              }
              className="pl-9"
              value={query}
              onChange={(e) => {
                check([]);
                setQuery(e.target.value);
              }}
            />
          </label>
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
                : "Crea tu primer bloque"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {rows.length
              ? "Cambia la búsqueda o el filtro."
              : kind === "cases"
                ? "Pulsa Crear prueba y realiza el recorrido en el navegador."
                : "Graba pasos reutilizables y luego únelos en Armar flujo."}
          </p>
          {!rows.length && kind === "flows" && onNewBlock && (
            <Button type="button" onClick={onNewBlock}>
              <Plus />
              Nuevo bloque
            </Button>
          )}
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
          {(() => {
            const renderCard = (x: Row, idx: number) => {
              const job = last.get(x.id),
                n = x.steps.length;
              const sequence = kind === "flows" && isFlowSequence(x);
              const handleEdit = () =>
                sequence && onEditSequence ? onEditSequence(x) : edit(kind, x);
              const Mark = !job
                ? CircleDashed
                : job.status === "Exitosa"
                  ? CircleCheck
                  : job.status === "Fallida"
                    ? CircleX
                    : job.status === "En curso"
                      ? LoaderCircle
                      : Clock;
              const inProgress = job && active(job);
              const failure =
                job?.status === "Fallida" &&
                job.result.steps.findLast((s: Row) => s.status === "Fallida");

              if (kind === "flows" && !sequence) {
                const hasSession = Boolean(savedFlowIds?.includes(x.id));
                return (
                  <div
                    key={x.id}
                    className="group relative flex size-36 flex-col items-center justify-between rounded-2xl bg-card p-3 text-center text-card-foreground shadow-[0_2px_14px_rgba(13,27,42,0.08)] transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(13,27,42,0.12)] dark:bg-popover dark:shadow-[0_4px_16px_rgba(0,0,0,0.4)] dark:hover:shadow-[0_8px_24px_rgba(0,0,0,0.55)]"
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -left-2 top-1/2 size-4 -translate-y-1/2 rounded-full bg-card dark:bg-popover"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-2 top-1/2 size-4 -translate-y-1/2 rounded-full bg-card dark:bg-popover"
                    />
                    {hasSession && (
                      <span
                        className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-success/15 px-1.5 py-0.5 text-[10px] font-medium text-success"
                        title="Sesión guardada (válida por 30 min)"
                      >
                        Sesión
                      </span>
                    )}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-2 top-2 size-6 rounded-full text-muted-foreground opacity-80 hover:opacity-100"
                          aria-label={"Opciones de " + x.name}
                        >
                          <Ellipsis className="size-3.5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        <DropdownMenuItem onSelect={handleEdit}>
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

                    <div className="flex flex-1 flex-col items-center justify-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={handleEdit}
                        className="grid size-11 place-items-center rounded-xl bg-muted text-foreground transition-colors hover:bg-primary/15 hover:text-primary"
                        title={"Editar " + x.name}
                        aria-label={"Editar " + x.name}
                      >
                        <Puzzle className="size-5" />
                      </button>
                      <div className="w-full px-1">
                        <Button
                          type="button"
                          variant="link"
                          className="h-auto max-w-full p-0 text-xs font-semibold leading-tight text-foreground hover:text-primary"
                          onClick={handleEdit}
                        >
                          <span className="line-clamp-2 break-words">
                            {x.name}
                          </span>
                        </Button>
                        <div className="mt-0.5 text-[11px] text-muted-foreground">
                          {`${n} ${n === 1 ? "paso" : "pasos"}`}
                        </div>
                      </div>
                    </div>

                    <div className="flex w-full items-center justify-between">
                      {job ? (
                        <button
                          type="button"
                          onClick={() => open(job)}
                          className={
                            "rounded-full p-0.5 " +
                            (job.status === "Exitosa"
                              ? "text-success"
                              : job.status === "Fallida"
                                ? "text-error"
                                : "text-primary")
                          }
                          title={`Ver resultado (${job.status})`}
                        >
                          <Mark
                            className={
                              job.status === "En curso"
                                ? "size-3.5 motion-safe:animate-spin"
                                : "size-3.5"
                            }
                          />
                        </button>
                      ) : (
                        <span />
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-7 rounded-full bg-primary/10 text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
                        title={
                          inProgress
                            ? "Detener"
                            : job && active(job)
                              ? "Ver ejecución"
                              : "Ejecutar"
                        }
                        aria-label={
                          (inProgress ? "Detener " : "Ejecutar ") + x.name
                        }
                        disabled={busy}
                        onClick={() =>
                          inProgress
                            ? stop([job.id])
                            : run(kind, x)
                        }
                      >
                        {inProgress ? (
                          <Square className="size-3 fill-current" />
                        ) : (
                          <Play className="size-3 fill-current" />
                        )}
                      </Button>
                    </div>
                  </div>
                );
              }

              return (
                <Card
                  className={`relative flex-row items-center gap-4 px-5 py-4 transition-[background-color,box-shadow] md:gap-4 md:py-5 ${
                    checked.includes(x.id)
                      ? "bg-accent shadow-[0_2px_12px_rgba(13,27,42,0.06)] dark:shadow-[0_2px_12px_rgba(0,0,0,0.35)]"
                      : sequence
                        ? "bg-card shadow-[0_6px_24px_rgba(13,27,42,0.10)] hover:shadow-[0_10px_30px_rgba(13,27,42,0.14)] dark:shadow-[0_6px_24px_rgba(0,0,0,0.45)] dark:hover:shadow-[0_10px_30px_rgba(0,0,0,0.55)]"
                        : "shadow-[0_2px_12px_rgba(13,27,42,0.06)] hover:bg-muted/30 hover:shadow-[0_6px_20px_rgba(13,27,42,0.09)] dark:shadow-[0_2px_12px_rgba(0,0,0,0.35)] dark:hover:shadow-[0_6px_20px_rgba(0,0,0,0.45)]"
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
                    {kind === "flows" && (
                      <span
                        className={`grid size-7 shrink-0 place-items-center rounded-lg ${
                          sequence
                            ? "bg-primary/15 text-primary"
                            : "bg-warning/15 text-warning"
                        }`}
                        title={sequence ? "Secuencia visual" : "Bloque grabable"}
                      >
                        {sequence ? (
                          <GitBranch className="size-4" />
                        ) : (
                          <Puzzle className="size-4" />
                        )}
                      </span>
                    )}
                    <Button
                      type="button"
                      variant="link"
                      className="h-auto p-0 text-left text-[15px] font-semibold text-foreground hover:text-primary"
                      onClick={handleEdit}
                    >
                      {x.name}
                    </Button>
                    {kind === "flows" && !sequence && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-medium text-warning">
                        Bloque
                      </span>
                    )}
                    {kind === "flows" && !sequence && savedFlowIds?.includes(x.id) && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-medium text-success">
                        Sesión guardada
                      </span>
                    )}
                  </div>
                  {inProgress && job.status === "En curso" ? (
                    <StepProgress job={job} />
                  ) : sequence ? (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      {x.steps.map((s: Row, sIdx: number) => {
                        const targetName =
                          rows.find((f) => f.id === s.target)?.name || "Flujo";
                        return (
                          <span
                            key={`${x.id}-${sIdx}`}
                            className="inline-flex items-center gap-1.5"
                          >
                            <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground">
                              <Puzzle className="size-3 text-warning" />
                              {targetName}
                            </span>
                            {sIdx < x.steps.length - 1 && (
                              <span aria-hidden="true">→</span>
                            )}
                          </span>
                        );
                      })}
                      {job && (
                        <span>
                          · {job.status} ·{" "}
                          {job.elapsed > 0 && duration(job.elapsed) + " · "}
                          {new Date(job.created).toLocaleString("es", {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      )}
                    </div>
                  ) : (
                    <small className="mt-1 block text-xs text-muted-foreground">
                      {`${n} ${n === 1 ? "paso" : "pasos"}`}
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
                  {job?.status === "Fallida" && (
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
                  {job?.status === "Exitosa" && (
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
                  {sequence && !inProgress && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={handleEdit}
                    >
                      <Pencil />
                      <span className="hidden sm:inline">Editar</span>
                    </Button>
                  )}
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
                      <DropdownMenuItem onSelect={handleEdit}>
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
            };

            if (kind === "flows") {
              const sequences = visible.filter(isFlowSequence);
              const blocks = visible.filter((item) => !isFlowSequence(item));
              return (
                <>
                  <div className="flex flex-col gap-4 rounded-2xl bg-muted p-4 md:p-5 dark:bg-sidebar">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Bloques ({blocks.length})
                        </h3>
                        <p className="mt-0.5 text-xs text-muted-foreground/80">
                          Piezas grabadas reutilizables. Pulsa un bloque para editar sus pasos.
                        </p>
                      </div>
                      {onClearSessions && Boolean(savedFlowIds?.length) && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                          disabled={busy}
                          onClick={onClearSessions}
                          title="Borrar cookies y datos de sesión guardados por los bloques (válidos por 30 min)"
                        >
                          <Eraser />
                          Limpiar sesiones ({savedFlowIds?.length})
                        </Button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-6">
                      {blocks.map((item, idx) => renderCard(item, idx))}
                      {onNewBlock && (
                        <button
                          type="button"
                          onClick={onNewBlock}
                          disabled={busy}
                          className="flex size-36 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border/80 bg-transparent p-3 text-center text-muted-foreground transition-colors hover:border-primary/60 hover:bg-muted/40 hover:text-primary disabled:opacity-50"
                        >
                          <Plus className="size-5" />
                          <span className="text-xs font-medium">
                            Nuevo bloque
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col gap-3 rounded-2xl bg-accent p-4 md:p-5 dark:bg-primary/10">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Flujos armados ({sequences.length})
                      </h3>
                      <p className="mt-0.5 text-xs text-muted-foreground/80">
                        Combina bloques en orden y ejecútalos seguidos en la misma sesión.
                      </p>
                    </div>
                    {sequences.length > 0 ? (
                      sequences.map((item, idx) => renderCard(item, idx))
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-card px-5 py-4 text-xs text-muted-foreground shadow-[0_2px_12px_rgba(13,27,42,0.06)] dark:shadow-[0_2px_12px_rgba(0,0,0,0.35)]">
                        <span>
                          Aún no has armado ningún flujo. Une tus bloques en el
                          orden que quieras en el lienzo visual.
                        </span>
                        {onOpenBuilder && blocks.length > 0 && (
                          <Button
                            type="button"
                            size="sm"
                            disabled={busy}
                            onClick={onOpenBuilder}
                          >
                            <GitBranch />
                            Armar flujo
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                </>
              );
            }

            return visible.map((item, idx) => renderCard(item, idx));
          })()}
        </section>
      )}
    </>
  );
}
