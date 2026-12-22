"use client";
import { Library, FileDialog, type FileEdit } from "@/components/files";
import { FolderOpen } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import {
  FolderKanban,
  Globe2,
  CircleDot,
  FlaskConical,
  Workflow,
  Layers,
  History,
  Settings2,
  Sun,
  Moon,
  ChevronDown,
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
import { TestList } from "@/components/test-list";
import { Recorder } from "@/components/recorder";
import { Fields } from "@/components/editor";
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
    "Abre un proyecto para trabajar con sus pruebas y ambientes.",
  ],
  envs: [
    "Ambientes",
    Globe2,
    "ambiente",
    "Elige el sitio y las credenciales que se usarán al grabar y ejecutar.",
  ],
  record: [
    "Nueva prueba",
    CircleDot,
    "",
    "Graba un recorrido para crear un caso de prueba o un flujo reutilizable.",
  ],
  cases: ["Mis pruebas", FlaskConical, "prueba"],
  flows: ["Pasos reutilizables", Workflow, "flujo"],
  suites: ["Grupos", Layers, "grupo"],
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
  if (!res.ok) {
    const { error, code } = await res.json();
    throw Object.assign(Error(error), { code });
  }
  return res.json();
}
export default function Page() {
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
  function choose(n: number) {
    if (recording) {
      go("record");
      return;
    }
    current.current = n;
    localStorage.project = n;
    D((prev: Row) => ({ ...prev, loaded: false, jobs: [], draft: null }));
    P(n);
    E("");
    go("cases");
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
          ...(
            {
              suites: { items: [] },
              envs: { vars: "" },
            } as Row
          )[k],
        };
    initial.current = JSON.stringify(next);
    const cached = x?.draftId && reviews.current.get(k + x.draftId);
    V(
      cached && cached.id !== next.id
        ? { ...cached, id: next.id, name: next.name }
        : cached || next,
    );
  }
  async function save(patch: Row, draftId?: number, loginUser?: string) {
    await request({
      action: "save",
      id: p.id,
      version: p.version,
      name: p.name,
      data: { ...d, ...patch },
      draft: draftId,
      loginUser,
    });
    await refresh();
    M("");
    notify("Cambios guardados");
  }
  function partial(until: number, record: boolean) {
    if (dirty) return Err("Guarda los cambios antes de ejecutar estos pasos.");
    if (record && draft)
      return Err(
        "Guarda o descarta el borrador de grabación pendiente antes de continuar.",
      );
    if (
      !confirm(
        "Se ejecutarán los pasos activos del 1 al " +
          until +
          " en " +
          env.name +
          " (" +
          env.url +
          "). Esto puede repetir cambios reales." +
          (record
            ? " Los pasos nuevos se insertarán después del paso " +
              until +
              " y se conservará el resto."
            : "") +
          " ¿Continuar?",
      )
    )
      return;
    task(async () => {
      const result = await request({
        action: "run",
        id: p.id,
        version: p.version,
        kind: record ? "record" : modal,
        source: modal,
        item: v.id,
        env: env.id,
        until,
      });
      await refresh();
      if (record) {
        go("record");
        setOrigin(modal);
      } else open(result);
    });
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
      if (v.items && !v.items.length) throw Error("Elige al menos una prueba.");
      const { draftId, loginUser, ...entry } = v;
      if (loginUser) {
        if (!loginUsers.has(loginUser) || !hasLogin)
          throw Error(
            "Revisa el usuario y el paso de contraseña antes de guardar.",
          );
        if (
          loginEnv.hasPassword &&
          !confirm(
            "¿Reemplazar las credenciales de " +
              loginEnv.name +
              " para todas sus pruebas?",
          )
        )
          return;
        entry.steps = entry.steps.map((step: Row) =>
          ["Escribir", "Valor"].includes(step.action) &&
          step.value === loginUser
            ? { ...step, value: "{{EMAIL}}" }
            : step,
        );
      }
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
        loginUser,
      );
      if (draftId) {
        clearReview(draftId);
        go(modal);
      }
      if (play) await launch(modal, { id: savedId });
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
  async function launch(k: string, x: Row, only?: string[]) {
    const envId = (modal === "detail" && detail?.result.envId) || env.id;
    const r = await request({
      action: "run",
      kind: k,
      id: p.id,
      env: envId,
      item: x.id,
      only,
    }).catch((error) => {
      const target = d.envs.find((e: Row) => e.id === envId);
      if (error.code === "MISSING_PASSWORD" && target) edit("envs", target);
      throw error;
    });
    await refresh();
    open(r);
  }
  function run(k: string, x: Row, only?: string[]) {
    return task(() => launch(k, x, only));
  }
  function batch(ids: string[]) {
    task(async () => {
      let count = 0;
      try {
        for (const item of ids) {
          await request({
            action: "run",
            kind: "cases",
            id: p.id,
            env: env.id,
            item,
          });
          count++;
        }
      } catch {
        throw Error(
          "Se enviaron " +
            count +
            " de " +
            ids.length +
            " pruebas. Revisa el historial antes de reintentar.",
        );
      } finally {
        go("jobs");
        await refresh();
      }
      notify(count + " pruebas en la cola");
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
  const library = ["cases", "flows", "suites"].includes(tab);
  const config = ["projects", "envs", "files"].includes(tab);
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
  const loginEnv = d.envs.find((e: Row) => e.id === draft?.result.envId);
  const hasLogin =
    v.draftId &&
    loginEnv &&
    draft?.result.loginCaptured &&
    v.steps.some(
      (s: Row) => s.action === "Escribir" && s.value === "{{SECRET_PASSWORD}}",
    );
  const loginUsers = new Set<string>();
  if (hasLogin) {
    for (const s of v.steps) {
      if (s.action !== "Escribir") continue;
      const value =
        s.value === "{{EMAIL}}"
          ? loginEnv.email || loginEnv.vars.match(/^EMAIL=(.*)$/m)?.[1]
          : s.value;
      if (value && value.length <= 320 && !value.includes("{{"))
        loginUsers.add(value);
    }
  }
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
      {v.draftId && draft?.result.loginCaptured === false && (
        <p>
          No se detectó una única contraseña de inicio de sesión. Puedes
          guardarla en Configuración → Ambientes.
        </p>
      )}
      {hasLogin && (
        <div className="card">
          <label>
            Credenciales de prueba · {loginEnv.name}
            <select
              value={v.loginUser || ""}
              onChange={(e) => V({ ...v, loginUser: e.target.value })}
            >
              <option value="">No cambiar las credenciales del ambiente</option>
              {Array.from(loginUsers, (user) => (
                <option key={user} value={user}>
                  {user}
                </option>
              ))}
            </select>
          </label>
          <p>
            {loginUsers.size
              ? "Elige el correo o usuario para guardar la contraseña cifrada y reutilizar ambos en las pruebas de este ambiente."
              : "No se encontró un usuario. Configura las credenciales en Ambientes."}
          </p>
        </div>
      )}
      <Fields
        partial={partial}
        busy={busy}
        showFiles={setFileEdit}
        kind={modal}
        v={v}
        set={V}
        d={d}
      />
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
        <header>
          <button
            className="brand"
            aria-label="Mis pruebas"
            onClick={() => go("cases")}
          >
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
          </button>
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
            <button
              aria-label="Historial"
              title="Historial"
              onClick={() => go("jobs")}
            >
              <History />
              {jobs.some(active) && <i className="live" />}
            </button>
            {tool(Settings2, "Configuración", () => go("projects"))}
          </div>
        </header>
        <main>
          {p && data.loaded && (
            <>
              {config && (
                <div className="configTabs">
                  {tool(dark ? Sun : Moon, "Cambiar tema", theme)}
                  {["projects", "envs", "files", "settings"].map((k) => (
                    <button
                      key={k}
                      aria-pressed={tab === k}
                      onClick={() =>
                        k === "settings" ? edit(k, d.settings) : go(k)
                      }
                    >
                      {k === "settings" ? "Opciones avanzadas" : nav[k][0]}
                    </button>
                  ))}
                </div>
              )}
              {tab !== "cases" && (
                <button
                  className="back"
                  onClick={() => go(tab === "record" ? origin : "cases")}
                >
                  ← {nav[tab === "record" ? origin : "cases"][0]}
                </button>
              )}
              <div className="heading">
                <div>
                  <h1 className={library ? "switchTitle" : ""}>
                    {tab === "record"
                      ? draft
                        ? draft.name
                        : origin === "flows"
                          ? "Nuevo flujo"
                          : "¿Qué quieres probar?"
                      : title}
                    {library && (
                      <>
                        <ChevronDown />
                        <select
                          aria-label="Mostrar"
                          value={tab}
                          onChange={(e) => go(e.target.value)}
                        >
                          {["cases", "suites", "flows"].map((k) => (
                            <option key={k} value={k}>
                              {nav[k][0]}
                            </option>
                          ))}
                        </select>
                      </>
                    )}
                  </h1>
                  {config && <p>{subtitle}</p>}
                </div>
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
                    <Button
                      onClick={() =>
                        tab === "suites" && d.cases.length
                          ? edit(tab)
                          : go("record")
                      }
                    >
                      {draft && tab !== "suites" ? <CircleDot /> : <Plus />}
                      {tab === "suites" && d.cases.length
                        ? "Nuevo grupo"
                        : draft
                          ? recording
                            ? "Ver grabación"
                            : "Revisar borrador"
                          : tab === "flows"
                            ? "Nuevo flujo"
                            : "Crear prueba"}
                    </Button>
                  </div>
                )}
                {config && (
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
                Crearemos el ambiente Local para tu primera grabación.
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
                  expanded={expanded}
                  open={open}
                  history={(x) => {
                    go("jobs");
                    setScope({ ...x, kind: tab });
                  }}
                />
              )}
              {config && noun && (
                <section className="card flush">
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
                      <div className="grow">
                        <b>{x.name}</b>
                        <p>
                          {tab === "projects"
                            ? x.data.envs[0].url
                            : x.url +
                              (x.hasPassword ? " · Contraseña guardada" : "")}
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
                          ...steps,
                          ...original.steps.slice(resume.until),
                        ],
                      });
                    } else
                      edit(kind, {
                        draftId: draft.id,
                        name: draft.name === "Grabación" ? "" : draft.name,
                        steps,
                      });
                  }}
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
              : modal === "settings"
                ? "Configuración del proyecto"
                : (v.id ? "Editar " : "Crear ") + nav[modal]?.[2]}
          </h2>
          <div className="tools">{tool(X, "Cerrar", dismiss)}</div>
        </div>
        {!editing && message}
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
                  {!detail.result.until &&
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
