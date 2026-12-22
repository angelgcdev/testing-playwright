"use client";
import { Library, FileDialog, type FileEdit } from "@/components/files";
import { FolderOpen } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import {
  LayoutDashboard,
  FolderKanban,
  Globe2,
  CircleDot,
  FlaskConical,
  Workflow,
  Layers,
  History,
  ChartNoAxesCombined,
  Settings2,
  PanelLeft,
  Sun,
  Moon,
  ChevronDown,
  ChevronRight,
  Plus,
  Play,
  Pencil,
  Trash2,
  Copy,
  X,
  Check,
  Search,
  Square,
  RefreshCw,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Recorder, Progress } from "@/components/recorder";
import { Fields } from "@/components/editor";
import {
  Dashboard,
  History as Runs,
  Status,
  active,
  duration,
  type Row,
} from "@/components/dashboard";

const nav: Record<string, [string, typeof Sun, string?, string?]> = {
  home: [
    "Inicio",
    LayoutDashboard,
    "",
    "Resumen de tus pruebas y ejecuciones recientes.",
  ],
  projects: [
    "Proyectos",
    FolderKanban,
    "proyecto",
    "Abre un proyecto para trabajar con sus pruebas y ambientes.",
  ],
  envs: [
    "Ambientes",
    Globe2,
    "ambiente",
    "Elige el sitio y las credenciales que se usarán al grabar y ejecutar.",
  ],
  record: [
    "Grabador",
    CircleDot,
    "",
    "Graba un recorrido para crear un caso de prueba o un flujo reutilizable.",
  ],
  cases: [
    "Casos de prueba",
    FlaskConical,
    "caso",
    "Graba un recorrido y añade validaciones para comprobar el resultado.",
  ],
  flows: [
    "Flujos",
    Workflow,
    "flujo",
    "Reutiliza pasos frecuentes, como iniciar sesión, en distintas pruebas.",
  ],
  suites: [
    "Suites",
    Layers,
    "suite",
    "Agrupa varios casos para ejecutarlos juntos.",
  ],
  jobs: [
    "Ejecuciones",
    History,
    "",
    "Sigue el progreso y consulta las últimas 200 tareas.",
  ],
  reports: [
    "Reportes",
    ChartNoAxesCombined,
    "",
    "Consulta resultados, tiempos y evidencias.",
  ],
  files: [
    "Archivos de prueba",
    FolderOpen,
    "",
    "Reutiliza los archivos de este proyecto en casos y flujos.",
  ],
  settings: ["Configuración", Settings2],
};
const id = () => crypto.randomUUID();
const empty = {
  envs: [],
  cases: [],
  flows: [],

  suites: [],
  settings: {
    browser: "chromium",
    slow: 0,
    timeout: 10000,
    retries: 0,
    parallel: 1,
    width: 1280,
    height: 800,
    shot: true,
  },
};

async function request(body?: Row, pid = 0) {
  const res = await fetch(
    "/api?project=" + pid,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  if (!res.ok) throw Error((await res.json()).error);
  return res.json();
}
export default function Page() {
  const [fileEdit, setFileEdit] = useState<FileEdit>();
  const [tab, T] = useState("home"),
    [data, D] = useState<Row>({ projects: [], jobs: [] }),
    [pid, P] = useState(0),
    [eid, E] = useState(""),
    [modal, M] = useState(""),
    [v, V] = useState<Row>({}),
    [error, Err] = useState(""),
    [dark, Dark] = useState(false),
    [menu, Menu] = useState(false),
    [query, Q] = useState(""),
    [job, J] = useState(0),
    [busy, B] = useState(false),
    [filter, Filter] = useState("");
  const reviews = useRef(new Map<string, Row>());
  function clearReview(id: number) {
    reviews.current.delete("cases" + id);
    reviews.current.delete("flows" + id);
  }
  const initial = useRef("");
  const [notice, notify] = useState("");
  const dirty =
    !!modal &&
    !["run", "detail"].includes(modal) &&
    JSON.stringify(v) !== initial.current;
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(""), 3000);
    return () => clearTimeout(timer);
  }, [notice]);
  function dismiss() {
    if (v.draftId) {
      reviews.current.set(modal + v.draftId, v);
      notify("Borrador conservado en esta pestaña");
    } else if (dirty && !confirm("¿Cerrar sin guardar los cambios?")) return;
    M("");
    Err("");
  }
  useEffect(() => {
    if (error)
      document
        .querySelector('[role="alert"]')
        ?.scrollIntoView({ block: "center" });
  }, [error, modal]);
  const dialog = useRef<HTMLDialogElement>(null);
  const current = useRef(0);
  const projects: Row[] = data.projects,
    jobs: Row[] = data.jobs,
    p = projects.find((x) => x.id === pid) || projects[0],
    d: Row = p?.data || empty,
    env = d.envs.find((x: Row) => x.id === eid) || d.envs[0];
  const runs = jobs,
    detail = jobs.find((j) => j.id === job),
    draft = data.draft;
  const recording =
    !!draft &&
    ["Pendiente", "En curso", "Pausada", "Finalizando"].includes(draft.status);
  const rows: Row[] = tab === "projects" ? projects : d[tab] || [];
  const visible = rows.filter((x) =>
    x.name.toLowerCase().includes(query.toLowerCase()),
  );
  const [title, Icon, noun, subtitle] = nav[tab];
  async function refresh(n = current.current) {
    const r = await request(undefined, n);
    if (n === current.current) D({ ...r, loaded: true });
  }
  useEffect(() => {
    Dark(localStorage.theme === "dark");
    current.current = Number(localStorage.project) || 0;
    P(current.current);
    refresh().catch(() =>
      Err("No se pudo conectar. Comprueba MySQL en Laragon."),
    );
  }, []);
  useEffect(() => {
    if (recording || jobs.some(active)) {
      const t = setInterval(() => refresh().catch(() => {}), 900);
      return () => clearInterval(t);
    }
  }, [jobs, recording]);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else {
      dialog.current?.close();
      V({});
    }
  }, [modal]);
  function go(t: string) {
    T(t);
    M("");
    Q("");
    Filter("");
    Err("");
    Menu(false);
  }
  function choose(n: number) {
    if (recording) {
      go("record");
      return;
    }
    current.current = n;
    localStorage.project = n;
    P(n);
    E("");
    go("home");
    refresh(n).catch(() => Err("No se pudo abrir el proyecto"));
  }
  async function task(fn: () => Promise<void>) {
    B(true);
    Err("");
    try {
      await fn();
    } catch (e) {
      Err((e as Error).message);
    } finally {
      B(false);
    }
  }
  function edit(k: string, x?: Row) {
    Err("");
    Menu(false);
    M(k);
    const next = x
      ? structuredClone(x)
      : {
          name: "",
          ...(
            {
              suites: { items: [] },
              envs: { vars: "" },
            } as Row
          )[k],
        };
    initial.current = JSON.stringify(next);
    V(x?.draftId ? (reviews.current.get(k + x.draftId) ?? next) : next);
  }
  async function save(patch: Row, draftId?: number) {
    await request({
      action: "save",
      id: p.id,
      version: p.version,
      name: p.name,
      data: { ...d, ...patch },
      draft: draftId,
    });
    await refresh();
    M("");
    notify("Cambios guardados");
  }
  function commit() {
    task(async () => {
      if (modal === "projects") {
        const r = await request({
          action: "save",
          id: v.id,
          version: v.version,
          name: v.name,
          data: v.data || {
            ...empty,
            envs: [{ id: id(), url: v.url, name: "Local", vars: "" }],
          },
        });
        await refresh();
        choose(v.id || r.id);
        notify("Proyecto guardado");
        return;
      }
      if (modal === "settings") {
        if (
          v.parallel < 1 ||
          v.parallel > 4 ||
          v.retries < 0 ||
          v.retries > 3 ||
          v.timeout < 500 ||
          v.timeout > 60000
        )
          throw Error(
            "Revisa los límites. Espera permitida de 500 a 60000 ms.",
          );
        return save({ settings: v });
      }
      if (v.steps && !v.steps.some((s: Row) => s.enabled !== false))
        throw Error("Agrega un paso habilitado.");
      if (v.items && !v.items.length) throw Error("Elige al menos un caso.");
      const { draftId, ...entry } = v;
      await save(
        {
          [modal]: v.id
            ? d[modal].map((x: Row) => (x.id === v.id ? v : x))
            : [...d[modal], { ...entry, id: id() }],
        },
        draftId,
      );
      if (draftId) {
        clearReview(draftId);
        go(modal);
      }
    });
  }
  function remove(x: Row) {
    task(async () => {
      if (tab === "envs" && rows.length === 1)
        throw Error("Debes conservar un ambiente.");
      if (
        [...d.flows, ...d.cases].some((c) =>
          c.steps.some((s: Row) => s.target === x.id),
        ) ||
        d.suites.some((s: Row) => s.items.includes(x.id))
      )
        throw Error("El registro está en uso. Quita primero sus referencias.");
      if (confirm("¿Eliminar " + x.name + "?"))
        await save({ [tab]: rows.filter((r) => r.id !== x.id) });
    });
  }
  function open(j: Row) {
    J(j.id);
    M("detail");
  }
  function run(k: string, x?: Row, only?: string[]) {
    task(async () => {
      const r = await request({
        action: "run",
        kind: k,
        id: p.id,
        env: (modal === "detail" && detail?.result.envId) || env.id,
        item: x?.id,
        only,
      });
      await refresh();
      open(r);
    });
  }
  function enqueue() {
    const kind = d.cases.length ? "cases" : "flows";
    V({ kind, id: d[kind][0]?.id });
    M("run");
  }
  function theme() {
    localStorage.theme = dark ? "light" : "dark";
    Dark(!dark);
  }
  function tool(I: typeof Sun, name: string, action: () => void) {
    return (
      <button title={name} aria-label={name} onClick={action}>
        <I />
      </button>
    );
  }
  const history = (
    tab === "reports" ? runs.filter((j) => !active(j)) : jobs
  ).filter(
    (j) =>
      j.name.toLowerCase().includes(query.toLowerCase()) &&
      (!filter || j.status === filter),
  );
  const search = (
    <div className="search">
      <Search />
      <input
        aria-label="Buscar"
        placeholder="Buscar por nombre…"
        value={query}
        onChange={(e) => Q(e.target.value)}
      />
    </div>
  );
  const message = error && (
    <div className="error" role="alert">
      {error}
    </div>
  );
  const envSelect = (label = "Ambiente") => (
    <select
      aria-label={label}
      disabled={recording}
      value={env?.id || ""}
      onChange={(e) => E(e.target.value)}
    >
      {d.envs.map((x: Row) => (
        <option key={x.id} value={x.id}>
          {x.name}
        </option>
      ))}
    </select>
  );
  return (
    <div className={"shell " + (dark ? "dark " : "") + (menu ? "toggle" : "")}>
      <aside>
        <div className="brand">
          <svg viewBox="0 0 36 36" fill="none">
            <rect width="36" height="36" rx="11" fill="#4f46e5" />
            <path
              d="m8 18 7 7 13-15M9 10h8"
              stroke="white"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          Testora
        </div>
        <nav>
          {Object.entries(nav).map(([key, [label, I]]) => (
            <div key={key}>
              {["projects", "record", "jobs", "files"].includes(key) && (
                <h4>
                  {
                    {
                      projects: "Organización",
                      files: "Recursos",
                      record: "Automatización",
                      jobs: "Resultados",
                    }[key]
                  }
                </h4>
              )}
              <button
                aria-current={key === tab ? "page" : undefined}
                disabled={key === "settings" && !p}
                className={key === tab ? "selected" : ""}
                onClick={() =>
                  key === "settings" ? edit(key, d.settings) : go(key)
                }
              >
                <I />
                {label}
                {((key === "jobs" && jobs.some(active)) ||
                  (key === "record" && recording)) && <i className="live" />}
              </button>
            </div>
          ))}
        </nav>
        <div className="profile">
          <span>U</span>
          <div>
            <b>Usuario local</b>
            <small>Espacio personal</small>
          </div>
        </div>
      </aside>
      {menu && (
        <button
          className="veil"
          aria-label="Cerrar menú"
          onClick={() => Menu(false)}
        />
      )}
      <div className="body">
        <header>
          <div className="tools">
            {tool(PanelLeft, "Alternar menú", () => Menu(!menu))}
          </div>
          <div className="crumb">
            Testora <ChevronRight />
            <b>{title}</b>
          </div>
          <div className="push" />
          {p && (
            <>
              <label className="picker">
                <FolderKanban />
                <select
                  aria-label="Proyecto"
                  disabled={recording}
                  value={p?.id || ""}
                  onChange={(e) => choose(+e.target.value)}
                >
                  {projects.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
                <ChevronDown />
              </label>
              <label className="picker environment">
                <Globe2 />
                {envSelect("Ambiente activo")}
                <ChevronDown />
              </label>
            </>
          )}
          <div className="tools">
            {tool(dark ? Sun : Moon, "Cambiar tema", theme)}
          </div>
        </header>
        <main>
          <div className={tab === "home" ? "heading hero" : "heading"}>
            <div>
              <h1>{tab === "home" ? "Panel general" : title}</h1>
              {tab === "home" && p ? (
                <div className="inventory">
                  {(["cases", "flows", "suites"] as const).map((k) => {
                    const count = d[k].length,
                      I = nav[k][1];
                    return (
                      <button key={k} onClick={() => go(k)}>
                        <I />
                        {count} {count === 1 ? nav[k][2] : nav[k][2] + "s"}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p>{subtitle}</p>
              )}
            </div>
            <div className="actions">
              {tab === "files" && p && (
                <Button onClick={() => setFileEdit({})}>
                  <Plus />
                  Subir archivo
                </Button>
              )}
              {["cases", "flows", "home"].includes(tab) && p && (
                <Button onClick={() => go("record")}>
                  <CircleDot />
                  {draft ? "Ver grabación" : "Grabar prueba"}
                </Button>
              )}
              {noun && p && !["cases", "flows"].includes(tab) && (
                <Button
                  onClick={() =>
                    tab === "suites" && !d.cases.length
                      ? go("record")
                      : edit(tab)
                  }
                >
                  <Plus />
                  {tab === "suites"
                    ? d.cases.length
                      ? "Nueva suite"
                      : "Grabar primer caso"
                    : "Nuevo " + noun}
                </Button>
              )}
              {["home", "jobs"].includes(tab) &&
                d.cases.length + d.flows.length > 0 && (
                  <>
                    <Button
                      variant={tab === "home" ? "outline" : "default"}
                      disabled={!p}
                      onClick={enqueue}
                    >
                      <Play fill="currentColor" />
                      Ejecutar prueba
                    </Button>
                  </>
                )}
            </div>
          </div>
          {!modal && message}
          {!modal && notice && (
            <div className="toast" role="status">
              <Check />
              {notice}
            </div>
          )}
          {!data.loaded ? (
            <p>Cargando datos…</p>
          ) : !p ? (
            <section className="card form">
              <h2>Configura tu primer proyecto</h2>
              <p>
                Solo necesitas un nombre y la URL del sitio que quieres probar.
                Crearemos el ambiente Local para tu primera grabación.
              </p>
              <Button onClick={() => edit("projects")}>Crear proyecto</Button>
            </section>
          ) : (
            <>
              {tab === "files" && (
                <Library key={p.id} p={p} show={setFileEdit} />
              )}
              {tab === "home" && <Dashboard jobs={runs} open={open} go={go} />}
              {noun && (
                <section className="card flush">
                  <div className="sectionline">
                    {search}
                    <small>{visible.length} registros</small>
                  </div>
                  {!visible.length && (
                    <p className="empty">
                      {query
                        ? "Sin coincidencias."
                        : ["cases", "flows"].includes(tab)
                          ? "Graba una prueba y elige cómo guardarla al terminar."
                          : "Agrupa casos de prueba para ejecutarlos en una sola sesión."}
                    </p>
                  )}
                  {visible.map((x) => (
                    <div className="entry" key={x.id}>
                      <span className="tile">
                        <Icon />
                      </span>
                      <div className="grow">
                        <b>{x.name}</b>
                        <p>
                          {tab === "projects"
                            ? x.data.envs[0].url
                            : tab === "envs"
                              ? x.url +
                                (x.hasPassword ? " · Contraseña guardada" : "")
                              : x.items
                                ? x.items.length + " casos"
                                : x.steps.length +
                                  " pasos" +
                                  (x.priority
                                    ? " · Prioridad " + x.priority
                                    : "")}
                        </p>
                      </div>
                      <div className="tools">
                        {tab === "projects" &&
                          tool(ArrowRight, "Abrir proyecto", () =>
                            choose(x.id),
                          )}
                        {tab === "envs" &&
                          (env.id === x.id ? (
                            <Status value="Activo" />
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => E(x.id)}
                            >
                              Usar
                            </Button>
                          ))}
                        {(x.steps || x.items) &&
                          tool(Play, "Ejecutar", () => run(tab, x))}
                        {tool(Pencil, "Editar", () => edit(tab, x))}
                        {tab !== "projects" && (
                          <>
                            {tool(Copy, "Duplicar", () =>
                              edit(tab, {
                                ...x,
                                id: undefined,
                                name: x.name + " (copia)",
                              }),
                            )}
                            {tool(Trash2, "Eliminar", () => remove(x))}
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </section>
              )}
              {["jobs", "reports"].includes(tab) && (
                <section className="card flush">
                  <div className="sectionline">
                    {search}
                    <div className="actions">
                      <select
                        aria-label="Estado"
                        value={filter}
                        onChange={(e) => Filter(e.target.value)}
                      >
                        <option value="">Todos los estados</option>
                        {[
                          "Exitosa",
                          "Fallida",
                          "Pendiente",
                          "En curso",
                          "Detenida",
                          "Interrumpida",
                        ]
                          .filter(
                            (x) => tab === "jobs" || !active({ status: x }),
                          )
                          .map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                      </select>
                      {tool(RefreshCw, "Actualizar", () =>
                        task(() => refresh()),
                      )}
                    </div>
                  </div>
                  {tab === "reports" && (
                    <div className="entry reportTotals">
                      <b>{history.length} resultados</b>
                      {["Exitosa", "Fallida"].map((status) => (
                        <button
                          key={status}
                          onClick={() =>
                            Filter(filter === status ? "" : status)
                          }
                          aria-pressed={filter === status}
                        >
                          {status === "Exitosa" ? "Exitosas" : "Fallidas"} ·{" "}
                          {
                            jobs.filter(
                              (j) =>
                                j.status === status &&
                                j.name
                                  .toLowerCase()
                                  .includes(query.toLowerCase()),
                            ).length
                          }
                        </button>
                      ))}
                    </div>
                  )}
                  <Runs jobs={history} open={open} />
                </section>
              )}

              {tab === "record" && (
                <Recorder
                  key={p.id}
                  d={d}
                  env={env}
                  envSelect={envSelect()}
                  draft={draft}
                  busy={busy}
                  send={(body) =>
                    task(async () => {
                      await request({ id: p.id, ...body });
                      if (body.command === "discard") clearReview(body.id);
                      await refresh();
                    })
                  }
                  review={(kind, steps) =>
                    edit(kind, { draftId: draft.id, name: "", steps })
                  }
                />
              )}
            </>
          )}
        </main>
      </div>
      <dialog
        ref={dialog}
        className={["cases", "flows", "detail"].includes(modal) ? "wide" : ""}
        onCancel={(e) => {
          e.preventDefault();
          dismiss();
        }}
        aria-label="Editor"
      >
        <div className="sectionline">
          <h2>
            {modal === "detail"
              ? detail?.name
              : modal === "run"
                ? "Ejecutar prueba"
                : modal === "settings"
                  ? "Configuración del proyecto"
                  : (v.id ? "Editar " : "Crear ") + nav[modal]?.[2]}
          </h2>
          <div className="tools">{tool(X, "Cerrar", dismiss)}</div>
        </div>
        {message}
        {modal === "detail" && detail ? (
          <div className="form">
            <div className="actions">
              <Status value={detail.status} />
              <span>
                #{detail.id} · {detail.result.env} · {detail.result.browser} ·{" "}
                {duration(detail.elapsed)}
              </span>
              {active(detail) ? (
                <Button
                  variant="destructive"
                  onClick={() =>
                    task(async () => {
                      await request({ action: "stop", id: detail.id });
                      await refresh();
                    })
                  }
                >
                  <Square />
                  Detener
                </Button>
              ) : (
                <>
                  <Button variant="outline" onClick={() => window.print()}>
                    Imprimir / PDF
                  </Button>
                  {detail.status === "Fallida" &&
                    ["cases", "flows"].includes(detail.kind) &&
                    d[detail.kind].some(
                      (x: Row) => x.id === detail.result.itemId,
                    ) && (
                      <Button
                        variant="outline"
                        onClick={() =>
                          edit(
                            detail.kind,
                            d[detail.kind].find(
                              (x: Row) => x.id === detail.result.itemId,
                            ),
                          )
                        }
                      >
                        <Pencil />
                        Editar {nav[detail.kind][2]}
                      </Button>
                    )}
                  {d[detail.kind]?.some?.((x: Row) =>
                    detail.result.itemId
                      ? x.id === detail.result.itemId
                      : x.name === detail.name,
                  ) && (
                    <Button
                      onClick={() =>
                        run(
                          detail.kind,
                          d[detail.kind].find((x: Row) =>
                            detail.result.itemId
                              ? x.id === detail.result.itemId
                              : x.name === detail.name,
                          ),
                          detail.kind === "suites" &&
                            detail.status === "Fallida"
                            ? detail.result.steps
                                .filter((s: Row) => s.status === "Fallida")
                                .map((s: Row) => s.caseId)
                            : [],
                        )
                      }
                    >
                      <RefreshCw />
                      Repetir{" "}
                      {detail.kind === "suites" && detail.status === "Fallida"
                        ? "fallidos"
                        : ""}
                    </Button>
                  )}
                </>
              )}
            </div>
            {detail.result.expired && (
              <p>Evidencias eliminadas por la política de conservación.</p>
            )}
            {detail.result.error && (
              <div className="error">{detail.result.error}</div>
            )}
            <div>
              {detail.result.steps.map((s: Row, i: number) => (
                <div key={i}>
                  <div className="entry">
                    <span>{i + 1}</span>
                    <div className="grow">
                      <b>
                        {s.action} {s.target}
                      </b>
                      <p>
                        {s.name} · Intento {s.attempt}
                      </p>
                    </div>
                    <small>{duration(s.ms)}</small>
                    <Status value={s.status} />
                    {["shot", "video", "trace"].map(
                      (k, i) =>
                        s[k] && (
                          <a key={k} target="_blank" href={"/api?file=" + s[k]}>
                            {["Captura", "Video", "Traza"][i]}
                          </a>
                        ),
                    )}
                  </div>
                  {s.error && (
                    <div className="error">
                      <b>
                        Paso {i + 1} · {s.action} {s.target}
                      </b>
                      <div>
                        {/timeout|tiempo de espera/i.test(s.error)
                          ? "Se agotó el tiempo de espera. Comprueba que el elemento esté disponible y que el sitio haya terminado de cargar."
                          : "Revisa los datos y el resultado esperado de este paso antes de repetir la prueba."}
                      </div>
                      <details>
                        <summary>Detalles técnicos</summary>
                        {s.error}
                      </details>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : modal === "run" ? (
          <div className="form">
            <label>Ambiente{envSelect()}</label>
            <label>
              Tipo
              <select
                value={v.kind}
                onChange={(e) =>
                  V({ kind: e.target.value, id: d[e.target.value][0]?.id })
                }
              >
                {["cases", "flows", "suites"].map((k) => (
                  <option key={k} value={k}>
                    {nav[k][0]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Prueba
              <select
                value={v.id || ""}
                onChange={(e) => V({ ...v, id: e.target.value })}
              >
                {!d[v.kind].length && (
                  <option value="">Sin pruebas disponibles</option>
                )}
                {d[v.kind].map((x: Row) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
            <Button disabled={busy || !v.id} onClick={() => run(v.kind, v)}>
              <Play />
              Ejecutar
            </Button>
          </div>
        ) : (
          modal &&
          modal !== "detail" && (
            <form
              className="form"
              onSubmit={(e) => {
                e.preventDefault();
                commit();
              }}
            >
              {v.draftId && (
                <>
                  <Progress stage={3} />
                  <small>
                    Al volver al borrador, tus cambios se conservarán hasta que
                    recargues o cierres esta pestaña. La grabación original
                    seguirá guardada.
                  </small>
                </>
              )}
              <Fields
                showFiles={setFileEdit}
                kind={modal}
                v={v}
                set={V}
                d={d}
              />
              <div className="actions end">
                <Button variant="outline" type="button" onClick={dismiss}>
                  {v.draftId ? "Volver al borrador" : "Cancelar"}
                </Button>
                <Button disabled={busy}>
                  <Check />
                  {busy ? "Guardando…" : "Guardar"}
                </Button>
              </div>
            </form>
          )
        )}
      </dialog>
      {fileEdit && p && (
        <FileDialog
          p={p}
          action={fileEdit}
          close={() => setFileEdit(undefined)}
          done={async (file) => {
            await refresh();
            if (file && fileEdit.step !== undefined)
              V({
                ...v,
                steps: v.steps.map((s: Row, i: number) =>
                  i === fileEdit.step
                    ? { ...s, fileId: file.id, value: "" }
                    : s,
                ),
              });
            setFileEdit(undefined);
          }}
        />
      )}
    </div>
  );
}
