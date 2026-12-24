"use client";
import {
  Library,
  FileDialog,
  type FileEdit,
} from "@/features/files/files";
import { AppHeader, AppSidebar } from "@/components/layout/navigation";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { EnvironmentSwitcher } from "@/features/projects/switcher-menu";
import {
  MediaPreviewModal,
  type MediaPreviewItem,
} from "@/features/files/media-preview";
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
  X,
  Check,
  Search,
  RefreshCw,
  LoaderCircle,
  ArrowRight,
  Trash2,
  HelpCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Toaster } from "@/components/ui/sonner";
import { hasSeenTour, startCasesTour, startTour } from "@/lib/tour";
import { toast } from "sonner";
import { ExecutionToolbar } from "@/features/tests/execution-toolbar";
import { TestList } from "@/features/tests/test-list";

import {
  ProjectDetails,
  ProjectTitle,
} from "@/features/projects/project-details";
import { ProjectList } from "@/features/projects/project-list";
import {
  CredentialsPromptDialog,
  DeleteProjectDialog,
  type CredentialsPromptState,
} from "@/features/projects/project-dialogs";
import {
  EMPTY_PROJECT_DATA,
  useProjectData,
} from "@/features/projects/use-project-data";
import { Recorder } from "@/features/recorder/recorder";
import { Fields } from "@/features/editor/editor";
import { applyAutomaticRandom } from "@/features/editor/step-value";
import { History as Runs } from "@/features/dashboard/dashboard";
import { JobDetail } from "@/features/dashboard/job-detail";
import { apiRequest as request } from "@/shared/api";
import { active } from "@/shared/jobs";
import type { Row } from "@/shared/types/domain";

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
export default function Page() {
  const [fileEdit, setFileEdit] = useState<FileEdit>();
  const [mediaPreview, setMediaPreview] = useState<MediaPreviewItem>();
  const [focusCred, setFocusCred] = useState<"email" | "password">();
  const [credPrompt, setCredPrompt] = useState<CredentialsPromptState>();
  const [tab, T] = useState("cases"),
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
  const {
    data,
    projects,
    jobs,
    project: p,
    projectData: d,
    env,
    setEnvId: E,
    draft,
    recording,
    refresh,
    selectProject,
    trackBatch,
  } = useProjectData(Err);
  const reviews = useRef(new Map<string, Row>());
  function clearReview(id: number) {
    reviews.current.delete("cases" + id);
    reviews.current.delete("flows" + id);
  }
  const initial = useRef("");
  const tourChecked = useRef(false);
  const dirty =
    !!modal &&
    modal !== "detail" &&
    modal !== "credentialsPrompt" &&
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
  function dismiss() {
    if (busy && modal === "deleteProject") return;
    if (v.draftId) {
      reviews.current.set(modal + v.draftId, v);
      toast.info("Borrador conservado en esta pestaña");
      go(modal);
    } else if (dirty && !confirm("¿Cerrar sin guardar los cambios?")) return;
    M("");
    setFocusCred(undefined);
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
  const detail = jobs.find((j) => j.id === job);
  useEffect(() => {
    if (tourChecked.current || !data.loaded || !p || modal || editing) return;
    tourChecked.current = true;
    if (hasSeenTour()) return;
    const timer = setTimeout(() => startTour({ dark }), 600);
    return () => clearTimeout(timer);
  }, [data.loaded, p, modal, editing, dark]);
  const rows: Row[] = tab === "projects" ? projects : d[tab] || [];
  const visible = rows.filter((x) =>
    x.name.toLowerCase().includes(query.toLowerCase()),
  );
  const [title, , noun, subtitle] = nav[tab];
  useEffect(() => {
    Dark(localStorage.theme === "dark");
    const savedTab = localStorage.tab;
    if (savedTab && savedTab in nav && savedTab !== "settings") {
      T(savedTab);
    }
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
  useEffect(() => {
    if (editing) {
      window.scrollTo(0, 0);
    } else if (!modal) {
      V({});
    }
  }, [modal, editing]);
  function go(t: string) {
    toggle(false);
    setScope(undefined);
    if (t === "record") setOrigin(tab === "flows" ? "flows" : "cases");
    if (t !== "settings") localStorage.tab = t;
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
    selectProject(n);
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
    toast.success("Cambios guardados");
  }
  async function save(patch: Row, draftId?: number, name = p.name) {
    await persist(patch, draftId, name);
    M("");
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
            ...EMPTY_PROJECT_DATA,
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
        toast.success("Proyecto guardado");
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
        selectProject(next?.id ?? 0);
      }
      go("projects");
      await refresh();
      if (result.warning) Err(result.warning);
      else toast.success("Proyecto eliminado");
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
        await save({ [tab]: rows.filter((r) => !ids.has(r.id)) });
      }
    });
  }
  function open(j: Row) {
    J(j.id);
    M("detail");
  }
  function recommendCredentials(
    items: Row[],
    target: Row | undefined,
    proceed: () => void,
  ) {
    if (!target) return false;
    let needsEmailVar = false;
    let hasPasswordStep = false;
    let hasEmailStep = false;
    let hasPasswordVar = false;
    const visit = (steps: Row[] = [], depth = 0) => {
      if (depth > 5) return;
      for (const s of steps) {
        if (s.enabled === false) continue;
        if (s.action === "Flujo") {
          const flow = d.flows.find((f: Row) => f.id === s.target);
          if (flow) visit(flow.steps, depth + 1);
          continue;
        }
        const val = String(s.value || "");
        if (val.includes("{{SECRET_PASSWORD}}")) hasPasswordVar = true;
        if (val.includes("{{EMAIL}}")) needsEmailVar = true;
        if (s.action === "Escribir") {
          const field = `${s.inputType ?? ""} ${s.locator?.name ?? ""} ${s.locator?.value ?? ""}`;
          if (
            s.inputType === "password" ||
            /password|contrase[ñn]a/i.test(field)
          )
            hasPasswordStep = true;
          if (/e-?mail|correo/i.test(field)) hasEmailStep = true;
        }
      }
    };
    for (const item of items) {
      if (item?.steps) visit(item.steps);
    }
    const hasEmail = !!(
      target.email?.trim() || target.vars?.match(/^EMAIL=.+/m)
    );
    const hasPassword = !!target.hasPassword;
    // Let the backend's strict MISSING_PASSWORD block handle missing secret password directly.
    if (hasPasswordVar && !hasPassword) return false;
    const missing: string[] = [];
    if ((needsEmailVar || (hasPasswordStep && hasEmailStep)) && !hasEmail)
      missing.push("correo");
    if (hasPasswordStep && !hasPassword) missing.push("contraseña");
    if (!missing.length) return false;
    setCredPrompt({ target, missing, proceed });
    M("credentialsPrompt");
    return true;
  }
  function openEnvCredentials(target: Row, error?: string) {
    const hasEmail = !!(
      target.email?.trim() || target.vars?.match(/^EMAIL=.+/m)
    );
    setFocusCred(hasEmail ? "password" : "email");
    edit("envs", target);
    if (error) Err(error);
  }
  async function launch(k: string, x: Row, skipCheck = false) {
    const envId = (modal === "detail" && detail?.result.envId) || env.id;
    const target = d.envs.find((e: Row) => e.id === envId);
    const entry = d[k]?.find?.((item: Row) => item.id === x.id) || x;
    if (
      !skipCheck &&
      recommendCredentials([entry], target, () =>
        task(() => launch(k, x, true)),
      )
    )
      return;
    const r = await request({
      action: "run",
      kind: k,
      id: p.id,
      env: envId,
      item: x.id,
    }).catch((error) => {
      if (error.code === "MISSING_PASSWORD" && target)
        openEnvCredentials(target);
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
  function batch(ids: string[], envId = env.id, skipCheck = false) {
    task(async () => {
      const target = d.envs.find((e: Row) => e.id === envId);
      const selected = d.cases.filter((item: Row) => ids.includes(item.id));
      if (
        !skipCheck &&
        recommendCredentials(selected, target, () => batch(ids, envId, true))
      )
        return;
      const result = await request({
        action: "run",
        kind: "cases",
        id: p.id,
        env: envId,
        selection: ids,
        version: p.version,
      }).catch((error) => {
        if (error.code === "MISSING_PASSWORD" && target)
          openEnvCredentials(target);
        throw error;
      });
      trackBatch(result.batchId);
      await refresh();
    });
  }
  function theme() {
    localStorage.theme = dark ? "light" : "dark";
    Dark(!dark);
  }
  function tool(I: typeof Sun, name: string, action: () => void) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-8 text-muted-foreground hover:text-foreground"
        title={name}
        aria-label={name}
        onClick={action}
      >
        <I />
      </Button>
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
    <div className="relative flex items-center">
      <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
      <Input
        aria-label="Buscar"
        placeholder="Buscar por nombre…"
        className="pl-9"
        value={query}
        onChange={(e) => Q(e.target.value)}
      />
    </div>
  );
  const message = error && (
    <div
      className="m-3 whitespace-pre-wrap break-words rounded-lg bg-destructive/10 p-3.5 text-sm text-destructive"
      role="alert"
    >
      {error}
    </div>
  );
  const envSwitcher = (
    <EnvironmentSwitcher
      environments={d.envs}
      env={env}
      disabled={recording}
      onSelect={(id) => E(id)}
      onNew={() => edit("envs")}
      onEdit={(row) => edit("envs", row)}
      onManage={() => go("envs")}
    />
  );
  const form = modal && modal !== "detail" && (
    <form
      className="grid min-w-0 grid-cols-1 gap-4 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        commit();
      }}
    >
      {v.draftId && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Check className="size-4 text-emerald-500" />
          Grabación terminada. Puedes corregir cualquier paso.
        </div>
      )}
      <Fields
        showFiles={setFileEdit}
        kind={modal}
        v={v}
        set={V}
        d={d}
        projectId={p?.id}
        focusField={modal === "envs" ? focusCred : undefined}
      />
      {v.draftId && !draft?.result.resume && (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground">
            Opciones de grabación
          </summary>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => M(modal === "cases" ? "flows" : "cases")}
            >
              {modal === "cases"
                ? "Guardar como flujo"
                : "Guardar como prueba"}
            </Button>
          </div>
        </details>
      )}
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-2 border-t border-border bg-card py-3.5">
        {v.draftId && (
          <Button
            type="button"
            variant="destructive"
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
            <Trash2 />
            Descartar grabación
          </Button>
        )}
        <Button variant="outline" type="button" onClick={dismiss}>
          {v.draftId ? "Salir del editor" : "Cancelar"}
        </Button>
        <Button disabled={busy}>
          <Check />
          {busy ? "Guardando…" : "Guardar"}
        </Button>
      </div>
    </form>
  );
  const modalTitle =
    modal === "deleteProject"
      ? "¿Eliminar proyecto?"
      : modal === "credentialsPrompt"
        ? "Credenciales recomendadas"
        : modal === "detail"
          ? detail?.name
          : modal === "settings"
            ? "Configuración del proyecto"
            : (v.id ? "Editar " : "Crear ") + nav[modal]?.[2];
  const modalAriaLabel =
    modal === "settings"
      ? "Configuración del proyecto"
      : modal === "deleteProject"
        ? "Eliminar proyecto"
        : modal === "credentialsPrompt"
          ? "Credenciales recomendadas"
          : "Editor";
  const modalBody = (
    <>
      {!editing && message}
      {modal === "credentialsPrompt" && credPrompt ? (
        <CredentialsPromptDialog
          prompt={credPrompt}
          onRunAnyway={() => {
            const next = credPrompt.proceed;
            setCredPrompt(undefined);
            M("");
            next();
          }}
          onAddCredentials={() => {
            const target = credPrompt.target;
            setCredPrompt(undefined);
            openEnvCredentials(target);
          }}
        />
      ) : modal === "deleteProject" ? (
        <DeleteProjectDialog
          name={v.name}
          busy={busy}
          onCancel={dismiss}
          onConfirm={deleteProject}
        />
      ) : modal === "detail" && detail ? (
        <JobDetail
          detail={detail}
          data={d}
          kindLabel={(kind) => nav[kind][2] || ""}
          onStop={(jobId) =>
            task(async () => {
              await request({ action: "stop", id: jobId });
              await refresh();
            })
          }
          onEdit={edit}
          onRun={run}
          onPreview={setMediaPreview}
        />
      ) : (
        modal && modal !== "detail" && !editing && form
      )}
    </>
  );
  return (
    <div
      className={
        dark
          ? "dark min-h-dvh bg-background text-sm text-foreground"
          : "min-h-dvh bg-background text-sm text-foreground"
      }
    >
      {editing && (
        <main className="mx-auto max-w-[1010px] px-6 py-8 pb-44">
          <div className="mb-6 flex items-center justify-between gap-2 text-[13px] text-muted-foreground">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="pl-0 text-primary hover:bg-transparent hover:text-primary/80"
              disabled={busy}
              onClick={dismiss}
            >
              ← {nav[modal][0]}
            </Button>
            <span>
              {env.name} · {p.name}
            </span>
          </div>
          <h1 className="text-[28px] font-bold tracking-tight">
            {v.draftId ? "Revisar " + nav[modal][2] : "Editar " + nav[modal][2]}
          </h1>
          {message}
          {form}
        </main>
      )}
      <div hidden={editing}>
        <SidebarProvider>
          <AppSidebar
            nav={nav}
            tab={tab}
            project={p}
            running={jobs.some(active)}
            dark={dark}
            onToggleTheme={theme}
            onStartTour={() => startTour({ markSeen: false, dark })}
            onNavigate={(key) =>
              key === "settings" ? edit(key, d.settings) : go(key)
            }
          />
          <SidebarInset className="min-w-0">
            <AppHeader
              nav={nav}
              tab={tab}
              projects={projects}
              project={p}
              recording={recording}
              onSelectProject={choose}
              onNewProject={() => edit("projects")}
              onManageProjects={() => go("projects")}
              onNavigate={(key) =>
                key === "settings" ? edit(key, d.settings) : go(key)
              }
            />
            <main className="w-full max-w-[1100px] mx-auto px-6 py-10 pb-36">
          {p && data.loaded && (
            <>
              {tab === "record" && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="mb-3 pl-0 text-muted-foreground hover:bg-transparent hover:text-foreground"
                  onClick={() => go(origin)}
                >
                  ← {nav[origin][0]}
                </Button>
              )}
              {projectDetail && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="mb-3 pl-0 text-muted-foreground hover:bg-transparent hover:text-foreground"
                  onClick={() => go("projects")}
                >
                  ← Proyectos
                </Button>
              )}
              <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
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
                    <h1 className="text-3xl font-bold tracking-tight">
                      {tab === "record"
                        ? draft
                          ? draft.name
                          : origin === "flows"
                            ? "Nuevo flujo"
                            : "¿Qué quieres probar?"
                        : title}
                    </h1>
                    {config && !projectDetail && (
                      <p className="mt-1 text-sm text-muted-foreground">
                        {subtitle}
                      </p>
                    )}
                  </div>
                )}
                {library && (
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1">
                      {tab === "cases" && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 text-muted-foreground hover:text-foreground"
                          title="Guía de Mis pruebas"
                          aria-label="Guía de Mis pruebas"
                          onClick={() => startCasesTour({ dark })}
                        >
                          <HelpCircle />
                        </Button>
                      )}
                      {rows.length > 0 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 text-muted-foreground hover:text-foreground"
                          data-tour={tab === "cases" ? "cases-search" : undefined}
                          title="Buscar y filtrar"
                          aria-label="Buscar y filtrar"
                          aria-expanded={expanded}
                          onClick={() => toggle(!expanded)}
                        >
                          {expanded ? <X /> : <Search />}
                        </Button>
                      )}
                    </div>
                    <Button
                      data-tour={tab === "cases" ? "cases-create" : undefined}
                      onClick={() => go("record")}
                    >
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
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="mb-4"
                  onClick={() => go("record")}
                >
                  <CircleDot />
                  {recording
                    ? "Grabación en curso"
                    : "Revisar grabación"} · {draft.name}
                  <ArrowRight />
                </Button>
              )}
            </>
          )}
          {!modal && message}
          {!data.loaded ? (
            <p>Cargando datos…</p>
          ) : !p ? (
            <section className="grid max-w-xl gap-4 rounded-xl border border-border bg-card p-6 text-card-foreground">
              <h2 className="text-base font-semibold">
                Configura tu primer proyecto
              </h2>
              <p className="text-sm text-muted-foreground">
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
                      environment={envSwitcher}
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
                <ProjectList
                  projects={visible}
                  busy={busy}
                  recording={recording}
                  search={search}
                  onOpen={(projectId) =>
                    p.id === projectId ? go("envs") : choose(projectId, "envs")
                  }
                  onRename={(project) => edit("projects", project)}
                  onDelete={(project) => edit("deleteProject", project)}
                />
              )}
              {tab === "jobs" && (
                <section className="overflow-hidden rounded-xl border border-border bg-card text-card-foreground">
                  <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    {search}
                    <div className="flex flex-wrap items-center gap-2">
                      <Select
                        value={filter || "__all__"}
                        onValueChange={(value) =>
                          Filter(value === "__all__" ? "" : value)
                        }
                      >
                        <SelectTrigger aria-label="Estado" className="w-[180px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__all__">
                            Todos los estados
                          </SelectItem>
                          {[
                            "Exitosa",
                            "Fallida",
                            "Pendiente",
                            "En curso",
                            "Detenida",
                            "Interrumpida",
                          ].map((x) => (
                            <SelectItem key={x} value={x}>
                              {x}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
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
                  dark={dark}
                  onSelectEnv={(id) => E(id)}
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
          <Button
            type="button"
            variant="outline"
            className="fixed right-4 bottom-4 z-20 h-11 rounded-xl bg-card px-4 shadow-lg"
            onClick={() => {
              E(runningCases[0].result.envId);
              go("cases");
            }}
          >
            <LoaderCircle className="motion-safe:animate-spin text-primary" />
            {runningCases.length === 1
              ? "1 prueba activa"
              : runningCases.length + " pruebas activas"}
            <ArrowRight />
          </Button>
        )}
          </SidebarInset>
        </SidebarProvider>
      </div>
      <Sheet
        open={modal === "envs"}
        onOpenChange={(open) => {
          if (!open) dismiss();
        }}
      >
        <SheetContent
          side="right"
          aria-label={modalAriaLabel}
          aria-describedby={undefined}
          className="w-full gap-0 overflow-y-auto p-0 sm:max-w-[480px]"
        >
          <SheetHeader className="sticky top-0 z-10 border-b border-border bg-card px-5 py-4">
            <SheetTitle>{modalTitle}</SheetTitle>
          </SheetHeader>
          {modal === "envs" && modalBody}
        </SheetContent>
      </Sheet>
      <Dialog
        open={!!modal && !editing && modal !== "envs"}
        onOpenChange={(open) => {
          if (!open) dismiss();
        }}
      >
        <DialogContent
          aria-label={modalAriaLabel}
          aria-describedby={undefined}
          className={
            modal === "detail"
              ? "max-h-[90dvh] w-[min(96vw,1120px)] max-w-none gap-0 overflow-y-auto p-0 sm:max-w-[1120px]"
              : modal === "settings"
                ? "max-h-[90dvh] w-[min(94vw,660px)] max-w-none gap-0 overflow-y-auto p-0 sm:max-w-[660px]"
                : "max-h-[90dvh] w-[min(94vw,500px)] max-w-none gap-0 overflow-y-auto p-0 sm:max-w-[500px]"
          }
        >
          <DialogHeader className="sticky top-0 z-10 border-b border-border bg-card px-5 py-4">
            <DialogTitle>{modalTitle}</DialogTitle>
          </DialogHeader>
          {modal && !editing && modal !== "envs" && modalBody}
        </DialogContent>
      </Dialog>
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
      <MediaPreviewModal
        item={mediaPreview}
        onClose={() => setMediaPreview(undefined)}
      />
      <Toaster theme={dark ? "dark" : "light"} position="bottom-right" />
    </div>
  );
}
