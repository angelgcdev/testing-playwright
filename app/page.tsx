"use client";
import { Library, FileDialog, type FileEdit } from "@/components/files";
import { Navigation } from "@/components/navigation";
import { FolderOpen } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import {
  FolderKanban,
  Globe2,
  CircleDot,
  FlaskConical,
  Workflow,
  History,
  Settings2,
  Sun,
  Plus,
  Play,
  X,
  Check,
  Search,
  Square,
  RefreshCw,
  LoaderCircle,
  Pencil,
  ArrowRight,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ExecutionToolbar } from "@/components/execution-toolbar";
import { TestList } from "@/components/test-list";

import {
  ProjectDetails,
  ProjectTitle,
  RowMenu,
} from "@/components/project-details";
import { Recorder } from "@/components/recorder";
import { Fields } from "@/components/editor";
import { applyAutomaticRandom } from "@/components/step-value";
import {
  History as Runs,
  Status,
  active,
  duration,
  type Row,
} from "@/components/dashboard";

const nav: Record<string, [string, typeof Sun, string?, string?]> = {
  projects: [
    "Proyectos",
    FolderKanban,
    "proyecto",
    "Abre un proyecto para trabajar con sus pruebas y entornos.",
  ],
  envs: [
    "Entornos",
    Globe2,
    "entorno",
    "Elige el sitio y las credenciales que se usarán al grabar y ejecutar.",
  ],
  record: [
    "Nueva prueba",
    CircleDot,
    "",
    "Graba un recorrido para crear un caso de prueba o un flujo reutilizable.",
  ],
  cases: ["Mis pruebas", FlaskConical, "prueba"],
  flows: ["Flujos", Workflow, "flujo"],
  jobs: [
    "Historial",
    History,
    "",
    "Sigue el progreso y consulta las últimas 200 tareas.",
  ],
  files: [
    "Archivos",
    FolderOpen,
    "",
    "Gestiona archivos adjuntos para tus pruebas y pasos reutilizables.",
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

async function request(body?: Row, pid = 0, runs: string[] = []) {
  const res = await fetch(
    "/api?project=" +
      pid +
      runs
        .filter((key) => key.includes("-"))
        .map((key) => "&batch=" + encodeURIComponent(key))
        .join(""),
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  if (!res.ok) {
    const { error, code } = await res.json();
    throw Object.assign(Error(error), { code });
  }
  return res.json();
}
export default function Page() {
  const batches = useRef<string[]>([]);
  const sequence = useRef(0);
  const [fileEdit, setFileEdit] = useState<FileEdit>();
  const [tab, T] = useState("cases"),
    [data, D] = useState<Row>({ projects: [], jobs: [] }),
    [pid, P] = useState(0),
    [eid, E] = useState(""),
    [modal, M] = useState(""),
    [v, V] = useState<Row>({}),
    [error, Err] = useState(""),
    [dark, Dark] = useState(false),
    [scope, setScope] = useState<Row>(),
    [origin, setOrigin] = useState("cases"),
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
    !!modal && modal !== "detail" && JSON.stringify(v) !== initial.current;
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
    if (busy && modal === "deleteProject") return;
    if (v.draftId) {
      reviews.current.set(modal + v.draftId, v);
      notify("Borrador conservado en esta pestaña");
      go(modal);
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
  const [expanded, toggle] = useState(false);
  const editing = modal === "cases" || modal === "flows";
  const dialog = useRef<HTMLDialogElement>(null);
  const current = useRef(0);
  const projects: Row[] = data.projects,
    jobs: Row[] = data.jobs,
    p = projects.find((x) => x.id === pid) || projects[0],
    d: Row = p?.data || empty,
    env = d.envs.find((x: Row) => x.id === eid) || d.envs[0];
  const detail = jobs.find((j) => j.id === job),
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
    const token = ++sequence.current;
    const r = await request(undefined, n, batches.current);
    if (n !== current.current || token !== sequence.current) return;
    batches.current = [
      ...new Set<string>(
        r.jobs
          .filter((j: Row) => active(j) && j.result.batchId)
          .map((j: Row) => j.result.batchId),
      ),
    ];
    D({ ...r, loaded: true });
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
      let polling = false;
      const t = setInterval(async () => {
        if (polling) return;
        polling = true;
        await refresh().catch(() => {});
        polling = false;
      }, 900);
      return () => clearInterval(t);
    }
  }, [jobs, recording]);
  useEffect(() => {
    if (editing) {
      dialog.current?.close();
      window.scrollTo(0, 0);
    } else if (modal) {
      dialog.current?.showModal();
      dialog.current?.scrollTo(0, 0);
    } else {
      dialog.current?.close();
      V({});
    }
  }, [modal]);
  function go(t: string) {
    toggle(false);
    setScope(undefined);
    if (t === "record") setOrigin(tab === "flows" ? "flows" : "cases");
    T(t);
    M("");
    Q("");
    Filter("");
    Err("");
  }
  function choose(n: number, destination = "cases") {
    if (recording) {
      go("record");
      return;
    }
    current.current = n;
    batches.current = [];
    localStorage.project = n;
    D((prev: Row) => ({ ...prev, loaded: false, jobs: [], draft: null }));
    P(n);
    E("");
    go(destination);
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

    M(k);
    const next = x
      ? structuredClone(x)
      : {
          name: "",
          ...(k === "envs" ? { vars: "" } : {}),
        };
    initial.current = JSON.stringify(next);
    const cached = x?.draftId && reviews.current.get(k + x.draftId);
    V(
      cached && cached.id !== next.id
        ? { ...cached, id: next.id, name: next.name }
        : cached || next,
    );
  }
  async function persist(patch: Row, draftId?: number, name = p.name) {
    await request({
      action: "save",
      id: p.id,
      version: p.version,
      name,
      data: { ...d, ...patch },
      draft: draftId,
    });
    await refresh();
    notify("Cambios guardados");
  }
  async function save(patch: Row, draftId?: number, name = p.name) {
    await persist(patch, draftId, name);
    M("");
  }
  function commit(play = false) {
    task(async () => {
      if (modal === "projects") {
        const r = await request({
          action: "save",
          id: v.id,
          version: v.version,
          name: v.name,
          data: v.data || {
            ...empty,
            envs: [
              {
                id: id(),
                url: v.url,
                name: "Local",
                vars: "",
                email: v.email?.trim(),
                password: v.password,
              },
            ],
          },
        });
        await refresh();
        if (v.id) M("");
        else choose(r.id, "envs");
        notify("Proyecto guardado");
        return;
      }
      if (modal === "settings") {
        if (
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
      const { draftId, ...entry } = v;
      const savedId = v.id || id();
      const resume = draftId && draft?.result.resume;
      if (
        resume &&
        v.id &&
        JSON.stringify(d[modal].find((x: Row) => x.id === v.id)) !==
          JSON.stringify(resume.original)
      )
        throw Error(
          "La prueba original cambió. Guarda el borrador como copia.",
        );
      await save(
        {
          [modal]: v.id
            ? d[modal].map((x: Row) => (x.id === v.id ? entry : x))
            : [...d[modal], { ...entry, id: savedId }],
        },
        draftId,
      );
      if (draftId) {
        clearReview(draftId);
        go(modal);
      }
      if (play) await launch(modal, { id: savedId });
    });
  }
  function deleteProject() {
    task(async () => {
      const result = await request({
        action: "deleteProject",
        id: v.id,
        version: v.version,
      });
      if (p.id === v.id) {
        const next = projects.find((project) => project.id !== v.id);
        current.current = next?.id ?? 0;
        batches.current = [];
        P(current.current);
        E("");
        if (next) localStorage.project = next.id;
        else localStorage.removeItem("project");
      }
      go("projects");
      await refresh();
      if (result.warning) Err(result.warning);
      else notify("Proyecto eliminado");
    });
  }
  function remove(entries: Row[]) {
    const ids = new Set(entries.map((r) => r.id));
    task(async () => {
      if (tab === "envs" && rows.length === 1)
        throw Error("Debes conservar un entorno.");
      if (
        [...d.flows, ...d.cases].some((c) =>
          c.steps.some((s: Row) => ids.has(s.target)),
        )
      )
        throw Error("El registro está en uso. Quita primero sus referencias.");
      if (
        confirm(
          entries.length > 1
            ? "¿Eliminar las " +
                ids.size +
                " pruebas seleccionadas? Esta acción no se puede deshacer."
            : "¿Eliminar " + entries[0].name + "?",
        )
      ) {
        const patch: Row = { [tab]: rows.filter((r) => !ids.has(r.id)) };
        if (tab === "cases") {
          // Keep archived groups, removing only links to deleted tests.
          patch.suites = d.suites.map((suite: Row) => ({
            ...suite,
            items: suite.items.filter((id: string) => !ids.has(id)),
          }));
        }
        await save(patch);
      }
    });
  }
  function open(j: Row) {
    J(j.id);
    M("detail");
  }
  async function launch(k: string, x: Row) {
    const envId = (modal === "detail" && detail?.result.envId) || env.id;
    const r = await request({
      action: "run",
      kind: k,
      id: p.id,
      env: envId,
      item: x.id,
    }).catch((error) => {
      const target = d.envs.find((e: Row) => e.id === envId);
      if (error.code === "MISSING_PASSWORD" && target) edit("envs", target);
      throw error;
    });
    if (k === "cases") {
      M("");
      if (tab !== "cases") go("cases");
      E(envId);
    }
    await refresh();
    if (k !== "cases") open(r);
  }
  function run(k: string, x: Row) {
    return task(() => launch(k, x));
  }
  function batch(ids: string[], envId = env.id) {
    task(async () => {
      const result = await request({
        action: "run",
        kind: "cases",
        id: p.id,
        env: envId,
        selection: ids,
        version: p.version,
      }).catch((error) => {
        if (error.code === "MISSING_PASSWORD")
          edit(
            "envs",
            d.envs.find((e: Row) => e.id === envId),
          );
        throw error;
      });
      batches.current.push(result.batchId);
      await refresh();
    });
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
  const library = ["cases", "flows"].includes(tab);
  const projectDetail = tab === "envs";
  const config = ["projects", "envs", "files"].includes(tab);
  const runningCases = jobs.filter((j) => j.kind === "cases" && active(j));
  const history = jobs.filter(
    (j) =>
      (!scope || (j.kind === scope.kind && j.result.itemId === scope.id)) &&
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
  const envSelect = (label = "Entorno") => (
    <select
      aria-label={label}
      disabled={recording}
      value={env?.id || ""}
      onChange={(e) =>
        e.target.value === "__manage" ? go("envs") : E(e.target.value)
      }
    >
      {d.envs.map((x: Row) => (
        <option key={x.id} value={x.id}>
          {x.name}
        </option>
      ))}
      <optgroup label="Proyecto">
        <option value="__manage">Gestionar entornos</option>
      </optgroup>
    </select>
  );
  const form = modal && modal !== "detail" && (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        commit(
          (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ===
            "play",
        );
      }}
    >
      {v.draftId && (
        <div className="reviewNote">
          <Check />
          Grabación terminada. Puedes corregir cualquier paso.
        </div>
      )}
      <Fields showFiles={setFileEdit} kind={modal} v={v} set={V} d={d} />
      {v.draftId && (
        <details className="draftOptions">
          <summary>Opciones de grabación</summary>
          <div className="actions">
            {!draft?.result.resume && (
              <Button
                type="button"
                variant="outline"
                onClick={() => M(modal === "cases" ? "flows" : "cases")}
              >
                {modal === "cases"
                  ? "Guardar como flujo"
                  : "Guardar como prueba"}
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                if (confirm("¿Descartar esta grabación y sus cambios?"))
                  task(async () => {
                    await request({
                      action: "control",
                      command: "discard",
                      id: v.draftId,
                    });
                    clearReview(v.draftId);
                    await refresh();
                    go(modal);
                  });
              }}
            >
              Descartar grabación
            </Button>
          </div>
        </details>
      )}
      <div className="actions end">
        <Button variant="outline" type="button" onClick={dismiss}>
          {v.draftId ? "Salir del editor" : "Cancelar"}
        </Button>
        <Button
          disabled={busy}
          variant={modal === "cases" ? "outline" : "default"}
        >
          <Check />
          {busy ? "Guardando…" : "Guardar"}
        </Button>
        {modal === "cases" && (
          <Button value="play" disabled={busy}>
            <Play />
            Guardar y ejecutar
          </Button>
        )}
      </div>
    </form>
  );
  return (
    <div className={dark ? "shell dark" : "shell"}>
      {editing && (
        <main className="workspace">
          <div className="workspaceTop">
            <button className="back" disabled={busy} onClick={dismiss}>
              ← {nav[modal][0]}
            </button>
            <span>
              {env.name} · {p.name}
            </span>
          </div>
          <h1>
            {v.draftId ? "Revisar " + nav[modal][2] : "Editar " + nav[modal][2]}
          </h1>
          {message}
          {form}
        </main>
      )}
      <div className="body" hidden={editing}>
        <Navigation
          nav={nav}
          tab={tab}
          projects={projects}
          project={p}
          environment={envSelect("Entorno activo")}
          recording={recording}
          running={jobs.some(active)}
          dark={dark}
          theme={theme}
          choose={choose}
          navigate={(key) =>
            key === "settings" ? edit(key, d.settings) : go(key)
          }
        />
        <main>
          {p && data.loaded && (
            <>
              {tab === "record" && (
                <button className="back" onClick={() => go(origin)}>
                  ← {nav[origin][0]}
                </button>
              )}
              {projectDetail && (
                <button className="back" onClick={() => go("projects")}>
                  ← Proyectos
                </button>
              )}
              <div className="heading">
                {projectDetail ? (
                  <>
                    <ProjectTitle
                      key={p.id}
                      name={p.name}
                      busy={busy}
                      rename={(name, done) =>
                        task(async () => {
                          await save({}, undefined, name);
                          done();
                        })
                      }
                    />
                    <Button onClick={() => go("cases")}>
                      Ver pruebas <ArrowRight />
                    </Button>
                  </>
                ) : (
                  <div>
                    <h1>
                      {tab === "record"
                        ? draft
                          ? draft.name
                          : origin === "flows"
                            ? "Nuevo flujo"
                            : "¿Qué quieres probar?"
                        : title}
                    </h1>
                    {config && !projectDetail && <p>{subtitle}</p>}
                  </div>
                )}
                {library && (
                  <div className="actions">
                    <div className="tools">
                      {rows.length > 0 && (
                        <button
                          title="Buscar y filtrar"
                          aria-label="Buscar y filtrar"
                          aria-expanded={expanded}
                          onClick={() => toggle(!expanded)}
                        >
                          {expanded ? <X /> : <Search />}
                        </button>
                      )}
                    </div>
                    <Button onClick={() => go("record")}>
                      {draft ? <CircleDot /> : <Plus />}
                      {draft
                        ? recording
                          ? "Ver grabación"
                          : "Revisar borrador"
                        : tab === "flows"
                          ? "Nuevo flujo"
                          : "Crear prueba"}
                    </Button>
                  </div>
                )}
                {config && !projectDetail && (
                  <Button
                    onClick={() =>
                      tab === "files" ? setFileEdit({}) : edit(tab)
                    }
                  >
                    <Plus />
                    {tab === "files" ? "Subir archivo" : "Nuevo " + noun}
                  </Button>
                )}
                {scope && (
                  <Button variant="outline" onClick={() => go("jobs")}>
                    {scope.name}
                    <X />
                  </Button>
                )}
              </div>
              {draft && !library && tab !== "record" && (
                <button className="draftLink" onClick={() => go("record")}>
                  <CircleDot />
                  {recording
                    ? "Grabación en curso"
                    : "Revisar grabación"} · {draft.name}
                  <ArrowRight />
                </button>
              )}
            </>
          )}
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
                Crearemos el entorno Local para tu primera grabación.
              </p>
              <Button onClick={() => edit("projects")}>Crear proyecto</Button>
            </section>
          ) : (
            <>
              {tab === "files" && (
                <Library key={p.id} p={p} show={setFileEdit} />
              )}
              {library && (
                <TestList
                  key={p.id + tab + env.id}
                  rows={rows}
                  kind={tab}
                  jobs={jobs}
                  env={env}
                  busy={busy}
                  edit={edit}
                  remove={remove}
                  run={run}
                  batch={batch}
                  toolbar={(selectedCount) => (
                    <ExecutionToolbar
                      settings={d.settings}
                      recommended={p.recommended}
                      selectedCount={selectedCount}
                      showMode={tab !== "flows"}
                      busy={busy}
                      open={() => edit("settings", d.settings)}
                      update={(patch) =>
                        task(() =>
                          persist({ settings: { ...d.settings, ...patch } }),
                        )
                      }
                    />
                  )}
                  expanded={expanded}
                  open={open}
                  stop={(ids) =>
                    task(async () => {
                      await request({ action: "stopSelection", id: p.id, ids });
                      await refresh();
                    })
                  }
                  history={(x) => {
                    go("jobs");
                    setScope({ ...x, kind: tab });
                  }}
                />
              )}
              {projectDetail && (
                <ProjectDetails
                  project={p}
                  env={env}
                  recording={recording}
                  useEnv={E}
                  edit={edit}
                  remove={(row) => remove([row])}
                />
              )}
              {tab === "projects" && (
                <section className="card flush projectList">
                  <div className="sectionline">
                    {search}
                    <small>{visible.length} registros</small>
                  </div>
                  {!visible.length && (
                    <p className="empty">Sin coincidencias. </p>
                  )}
                  {visible.map((x) => (
                    <div className="entry" key={x.id}>
                      <span className="tile">
                        <Icon />
                      </span>
                      <button
                        className="grow projectName"
                        disabled={recording}
                        onClick={() =>
                          p.id === x.id ? go("envs") : choose(x.id, "envs")
                        }
                      >
                        <b>{x.name}</b>
                        <p>
                          {x.data.envs.length}{" "}
                          {x.data.envs.length === 1 ? "entorno" : "entornos"} ·{" "}
                          {x.data.envs[0].url}
                        </p>
                      </button>
                      <div className="tools">
                        <button
                          disabled={recording}
                          title="Abrir proyecto"
                          aria-label={"Abrir " + x.name}
                          onClick={() =>
                            p.id === x.id ? go("envs") : choose(x.id, "envs")
                          }
                        >
                          <ArrowRight />
                        </button>
                      </div>
                      <RowMenu name={x.name} disabled={busy || recording}>
                        <button onClick={() => edit("projects", x)}>
                          <Pencil />
                          Renombrar
                        </button>
                        <button
                          onClick={() =>
                            edit("deleteProject", {
                              id: x.id,
                              name: x.name,
                              version: x.version,
                            })
                          }
                        >
                          <Trash2 />
                          Eliminar proyecto
                        </button>
                      </RowMenu>
                    </div>
                  ))}
                </section>
              )}
              {tab === "jobs" && (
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
                  <Runs jobs={history} open={open} />
                </section>
              )}

              {tab === "record" && (
                <Recorder
                  key={p.id}
                  d={d}
                  env={env}
                  flowMode={origin === "flows"}
                  draft={draft}
                  busy={busy}
                  send={(body) =>
                    task(async () => {
                      await request({ id: p.id, ...body });
                      if (body.command === "discard") clearReview(body.id);
                      await refresh();
                    })
                  }
                  review={(kind, steps) => {
                    const resume = draft.result.resume;
                    if (resume) {
                      const original = resume.original;
                      const changed =
                        JSON.stringify(
                          d[kind].find((x: Row) => x.id === original.id),
                        ) !== JSON.stringify(original);
                      edit(kind, {
                        ...original,
                        ...(changed
                          ? { id: undefined, name: original.name + " (copia)" }
                          : {}),
                        draftId: draft.id,
                        steps: [
                          ...applyAutomaticRandom(steps, resume.until),
                          ...original.steps.slice(resume.until),
                        ],
                      });
                    } else
                      edit(kind, {
                        draftId: draft.id,
                        name: draft.name === "Grabación" ? "" : draft.name,
                        steps: applyAutomaticRandom(steps),
                      });
                  }}
                />
              )}
            </>
          )}
        </main>
        {tab !== "cases" && runningCases.length > 0 && (
          <button
            className="runMini"
            onClick={() => {
              E(runningCases[0].result.envId);
              go("cases");
            }}
          >
            <LoaderCircle className="motion-safe:animate-spin" />
            {runningCases.length === 1
              ? "1 prueba activa"
              : runningCases.length + " pruebas activas"}
            <ArrowRight />
          </button>
        )}
      </div>
      <dialog
        ref={dialog}
        className={
          modal === "envs"
            ? "envDrawer"
            : ["cases", "flows", "detail"].includes(modal)
              ? "wide"
              : ""
        }
        onCancel={(e) => {
          e.preventDefault();
          dismiss();
        }}
        aria-label={
          modal === "settings"
            ? "Configuración del proyecto"
            : modal === "deleteProject"
              ? "Eliminar proyecto"
              : "Editor"
        }
      >
        <div className="sectionline">
          <h2>
            {modal === "deleteProject"
              ? "¿Eliminar proyecto?"
              : modal === "detail"
                ? detail?.name
                : modal === "settings"
                  ? "Configuración del proyecto"
                  : (v.id ? "Editar " : "Crear ") + nav[modal]?.[2]}
          </h2>
          <div className="tools">{tool(X, "Cerrar", dismiss)}</div>
        </div>
        {!editing && message}
        {modal === "deleteProject" ? (
          <div className="form">
            <p>
              Se eliminarán <strong className="projectName">{v.name}</strong> y
              todos sus entornos, credenciales, pruebas, flujos, archivos e
              historial de ejecuciones.
            </p>
            <strong>Esta acción no se puede deshacer.</strong>
            <div className="actions end">
              <Button variant="outline" disabled={busy} onClick={dismiss}>
                Cancelar
              </Button>
              <Button
                variant="destructive"
                disabled={busy}
                onClick={deleteProject}
              >
                <Trash2 />
                {busy ? "Eliminando…" : "Eliminar proyecto"}
              </Button>
            </div>
          </div>
        ) : modal === "detail" && detail ? (
          <div className="form">
            <div className="actions">
              <Status value={detail.status} />
              <span>
                #{detail.id} · {detail.result.env} · {detail.result.browser} ·{" "}
                {duration(detail.elapsed)}
                {detail.result.parallel &&
                  " · Límite del lote ×" + detail.result.parallel}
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
                  {!detail.result.until &&
                    ["cases", "flows"].includes(detail.kind) &&
                    d[detail.kind]?.some?.((x: Row) =>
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
                          )
                        }
                      >
                        <RefreshCw />
                        Repetir
                      </Button>
                    )}
                </>
              )}
            </div>
            {active(detail) && (
              <div role="status" className="hint">
                <RefreshCw />
                <span>
                  {detail.status === "Pendiente"
                    ? "En la cola de ejecución"
                    : detail.result.steps.filter(
                        (s: Row) => s.status === "Exitosa",
                      ).length + " pasos completados"}
                </span>
              </div>
            )}
            {detail.result.resources && (
              <p className="resourceSummary">
                Servidor durante la ejecución
                {detail.result.resources.peakCpu != null && (
                  <> · Pico de CPU {detail.result.resources.peakCpu} %</>
                )}
                {" · RAM disponible mínima "}
                {detail.result.resources.minAvailableMiB} MiB
              </p>
            )}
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
                    {s.alternative && <small>Localizador alternativo</small>}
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
                  {s.captureWarning && (
                    <p className="captureWarning">{s.captureWarning}</p>
                  )}
                  {s.error && (
                    <div className="error">
                      <b>
                        Paso {i + 1} · {s.action} {s.target}
                      </b>
                      <div>
                        {s.diagnostic ??
                          (/timeout|tiempo de espera/i.test(s.error)
                            ? "Se agotó el tiempo de espera. Comprueba que el elemento esté disponible y que el sitio haya terminado de cargar."
                            : "Revisa los datos y el resultado esperado de este paso antes de repetir la prueba.")}
                      </div>
                      {s.shot && !detail.result.expired && (
                        <a href={"/api?file=" + s.shot} target="_blank">
                          <img
                            className="failureShot"
                            src={"/api?file=" + s.shot}
                            alt={"Captura del paso " + (i + 1)}
                          />
                        </a>
                      )}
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
        ) : (
          modal && modal !== "detail" && !editing && form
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
