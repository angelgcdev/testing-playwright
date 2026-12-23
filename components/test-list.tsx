import { useState, useEffect } from "react";
import {
  Play,
  Ellipsis,
  Search,
  Pencil,
  Copy,
  History,
  Trash2,
  FolderPlus,
  CircleCheck,
  CircleX,
  CircleDashed,
  Clock,
  FlaskConical,
  Layers,
  Workflow,
} from "lucide-react";
import { Button } from "./ui/button";
import { active, type Row } from "./dashboard";

export function TestList({
  rows,
  jobs,
  kind,
  env,
  busy,
  edit,
  remove,
  run,
  batch,
  expanded,
  history,

  open,
}: {
  rows: Row[];
  jobs: Row[];
  kind: string;
  env: Row;
  busy: boolean;
  edit: (k: string, x: Row) => void;
  remove: (entries: Row[]) => void;
  run: (k: string, x: Row) => void;
  batch: (ids: string[]) => void;
  expanded: boolean;
  history: (x: Row) => void;

  open: (j: Row) => void;
}) {
  const selecting = kind === "cases";
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState(""),
    [checked, check] = useState<string[]>([]),
    [menu, setMenu] = useState("");
  useEffect(() => {
    if (!menu) return;
    function close(e: Event) {
      if (
        e instanceof KeyboardEvent
          ? e.key === "Escape"
          : !(e.target as Element).closest(".more")
      )
        setMenu("");
    }
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", close);
    };
  }, [menu]);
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
      (!filter || status(x) === filter),
  );
  const selectedRows = visible.filter((x) => checked.includes(x.id));
  const selected = selectedRows.map((x) => x.id);
  const all = selected.length === visible.length;
  const Icon =
    kind === "cases" ? FlaskConical : kind === "flows" ? Workflow : Layers;
  return (
    <>
      {expanded && (
        <div className="listBar">
          <label className="search">
            <Search />
            <input
              type="search"
              aria-label="Buscar por nombre"
              autoFocus
              placeholder="Buscar…"
              value={query}
              onChange={(e) => {
                check([]);
                setQuery(e.target.value);
              }}
            />
          </label>
          <select
            aria-label="Filtrar por resultado"
            value={filter}
            onChange={(e) => {
              check([]);
              setFilter(e.target.value);
            }}
          >
            <option value="">Todos los resultados</option>
            {Array.from(new Set<string>(rows.map(status))).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
      )}
      {!visible.length ? (
        <section className="blank">
          <Icon />
          <h2>
            {rows.length
              ? "No hay coincidencias"
              : kind === "cases"
                ? "Crea tu primera prueba"
                : kind === "flows"
                  ? "Reutiliza un recorrido"
                  : "Ejecuta varias pruebas juntas"}
          </h2>
          <p>
            {rows.length
              ? "Cambia la búsqueda o el filtro."
              : kind === "cases"
                ? "Pulsa Crear prueba y realiza el recorrido en el navegador."
                : kind === "flows"
                  ? "Graba los pasos una vez y elígelos al iniciar otra prueba."
                  : "Crea un grupo con las pruebas que quieras ejecutar juntas."}
          </p>
        </section>
      ) : (
        <section className="testList">
          {selecting && (
            <div className="selectionBar" data-active={!!selected.length}>
              <label>
                <input
                  aria-label="Seleccionar todas las pruebas visibles"
                  type="checkbox"
                  ref={(el) => {
                    if (el) el.indeterminate = selected.length > 0 && !all;
                  }}
                  checked={all}
                  onChange={() => check(all ? [] : visible.map((x) => x.id))}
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
                <div className="actions">
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() => batch(selected)}
                  >
                    <Play /> Ejecutar seleccionadas
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      edit("suites", { name: "", items: selected })
                    }
                  >
                    <FolderPlus /> Guardar como grupo
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    className="removeSelected"
                    onClick={() => {
                      remove(selectedRows);
                    }}
                  >
                    <Trash2 /> Eliminar seleccionadas
                  </Button>
                </div>
              )}
            </div>
          )}
          {visible.map((x) => {
            const job = last.get(x.id),
              n = x.steps?.length ?? x.items?.length;
            const Mark = !job
              ? CircleDashed
              : job.status === "Exitosa"
                ? CircleCheck
                : job.status === "Fallida"
                  ? CircleX
                  : Clock;
            return (
              <div
                className="testRow"
                key={x.id}
                data-selected={checked.includes(x.id)}
              >
                {selecting && (
                  <input
                    type="checkbox"
                    aria-label={"Seleccionar " + x.name}
                    checked={checked.includes(x.id)}
                    onChange={(e) =>
                      check(
                        e.target.checked
                          ? [...checked, x.id]
                          : checked.filter((k) => k !== x.id),
                      )
                    }
                  />
                )}
                <button
                  className={
                    "mark " +
                    (job?.status === "Exitosa"
                      ? "passed"
                      : job?.status === "Fallida"
                        ? "failed"
                        : "")
                  }
                  aria-label={status(x) + " · " + x.name}
                  title={job ? "Ver resultado" : "Sin ejecuciones recientes"}
                  disabled={!job}
                  onClick={() => job && open(job)}
                >
                  <Mark />
                </button>
                <button className="grow testName" onClick={() => edit(kind, x)}>
                  {x.name}
                  <small>
                    {n}{" "}
                    {kind === "suites"
                      ? n === 1
                        ? "prueba"
                        : "pruebas"
                      : n === 1
                        ? "paso"
                        : "pasos"}
                    {job && (
                      <>
                        {" "}
                        · {job.status} ·{" "}
                        {new Date(job.created).toLocaleString("es", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </>
                    )}
                  </small>
                </button>
                <div className="ops tools">
                  <Button
                    variant="outline"
                    size="sm"
                    title="Ejecutar"
                    disabled={busy || (!!job && active(job))}
                    onClick={() => run(kind, x)}
                  >
                    <Play />
                    {job && active(job) ? "En curso" : "Ejecutar"}
                  </Button>
                  <div className="more">
                    <button
                      aria-label={"Opciones de " + x.name}
                      aria-expanded={menu === x.id}
                      onClick={() => setMenu(menu === x.id ? "" : x.id)}
                    >
                      <Ellipsis />
                    </button>
                    {menu === x.id && (
                      <div className="popup" onClick={() => setMenu("")}>
                        <button onClick={() => edit(kind, x)}>
                          <Pencil />
                          Editar
                        </button>
                        <button
                          onClick={() =>
                            edit(kind, {
                              ...x,
                              id: undefined,
                              name: x.name + " (copia)",
                            })
                          }
                        >
                          <Copy />
                          Duplicar
                        </button>
                        {job && (
                          <button onClick={() => open(job)}>
                            <Clock />
                            Ver resultado
                          </button>
                        )}
                        <button onClick={() => history(x)}>
                          <History />
                          Ver historial
                        </button>
                        <button onClick={() => remove([x])}>
                          <Trash2 />
                          Eliminar
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}
    </>
  );
}
