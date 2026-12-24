"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CircleDot,
  FlaskConical,
  FolderKanban,
  FolderOpen,
  Globe2,
  History,
  LoaderCircle,
  Search,
  Settings2,
  Sun,
  Workflow,
} from "lucide-react";
import { toast } from "sonner";
import { AppHeader, AppSidebar } from "@/components/layout/navigation";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { HistoryView } from "@/features/dashboard/history-view";
import {
  FileDialog,
  Library,
  type FileEdit,
} from "@/features/files/files";
import {
  MediaPreviewModal,
  type MediaPreviewItem,
} from "@/features/files/media-preview";
import {
  EditorForm,
  EditorModal,
  FullPageEditor,
  getModalMeta,
} from "@/features/projects/editor-modal";
import { PageHeader } from "@/features/projects/page-header";
import { ProjectDetails } from "@/features/projects/project-details";
import type { CredentialsPromptState } from "@/features/projects/project-dialogs";
import { ProjectList } from "@/features/projects/project-list";
import { EnvironmentSwitcher } from "@/features/projects/switcher-menu";
import { useProjectActions } from "@/features/projects/use-project-actions";
import { useProjectData } from "@/features/projects/use-project-data";
import { buildReviewItem } from "@/features/recorder/build-review";
import { Recorder } from "@/features/recorder/recorder";
import { ExecutionToolbar } from "@/features/tests/execution-toolbar";
import { TestList } from "@/features/tests/test-list";
import { FlowBuilder } from "@/features/flows/flow-builder";
import { hasSeenTour, startTour } from "@/lib/tour";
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

export default function Page() {
  const confirm = useConfirm();
  const [fileEdit, setFileEdit] = useState<FileEdit>();
  const [mediaPreview, setMediaPreview] = useState<MediaPreviewItem>();
  const [focusCred, setFocusCred] = useState<"email" | "password">();
  const [credPrompt, setCredPrompt] = useState<CredentialsPromptState>();
  const [tab, setTab] = useState("cases");
  const [modal, setModal] = useState("");
  const [value, setValue] = useState<Row>({});
  const [error, setError] = useState("");
  const [dark, setDark] = useState(false);
  const [scope, setScope] = useState<Row>();
  const [origin, setOrigin] = useState("cases");
  const [query, setQuery] = useState("");
  const [jobId, setJobId] = useState(0);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState("");
  const [flowBuilderOpen, setFlowBuilderOpen] = useState(false);
  const [editingSequence, setEditingSequence] = useState<Row>();

  const {
    data,
    projects,
    jobs,
    project,
    projectData,
    env,
    setEnvId,
    draft,
    recording,
    refresh,
    selectProject,
    trackBatch,
  } = useProjectData(setError);

  const reviews = useRef(new Map<string, Row>());
  const initial = useRef("");
  const tourChecked = useRef(false);

  const editing = modal === "cases" || modal === "flows";
  const detail = jobs.find((item) => item.id === jobId);
  const rows: Row[] = tab === "projects" ? projects : projectData[tab] || [];
  const visible = rows.filter((item) =>
    item.name.toLowerCase().includes(query.toLowerCase()),
  );
  const library = ["cases", "flows"].includes(tab);
  const projectDetail = tab === "envs";
  const runningCases = jobs.filter((item) => item.kind === "cases" && active(item));
  const history = jobs.filter(
    (item) =>
      (!scope || (item.kind === scope.kind && item.result.itemId === scope.id)) &&
      item.name.toLowerCase().includes(query.toLowerCase()) &&
      (!filter || item.status === filter),
  );
  const dirty =
    !!modal &&
    modal !== "detail" &&
    modal !== "credentialsPrompt" &&
    JSON.stringify(value) !== initial.current;

  function clearReview(draftId: number) {
    reviews.current.delete("cases" + draftId);
    reviews.current.delete("flows" + draftId);
  }

  function go(nextTab: string) {
    setScope(undefined);
    if (nextTab === "record") setOrigin(tab === "flows" ? "flows" : "cases");
    if (nextTab !== "settings") localStorage.tab = nextTab;
    setTab(nextTab);
    setModal("");
    setQuery("");
    setFilter("");
    setError("");
  }

  function choose(nextProjectId: number, destination = "cases") {
    if (recording) {
      go("record");
      return;
    }
    selectProject(nextProjectId);
    go(destination);
    refresh(nextProjectId).catch(() => setError("No se pudo abrir el proyecto"));
  }

  async function task(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function edit(kind: string, item?: Row) {
    setError("");
    setModal(kind);
    const next = item
      ? structuredClone(item)
      : {
          name: "",
          ...(kind === "envs" ? { vars: "" } : {}),
        };
    initial.current = JSON.stringify(next);
    const cached = item?.draftId && reviews.current.get(kind + item.draftId);
    setValue(
      cached && cached.id !== next.id
        ? { ...cached, id: next.id, name: next.name }
        : cached || next,
    );
  }

  function open(job: Row) {
    setJobId(job.id);
    setModal("detail");
  }

  async function dismiss() {
    if (busy && modal === "deleteProject") return;
    if (value.draftId) {
      reviews.current.set(modal + value.draftId, value);
      toast.info("Borrador conservado en esta pestaña");
      go(modal);
    } else if (dirty) {
      const confirmed = await confirm({
        title: "¿Cerrar sin guardar los cambios?",
        description: "Perderás las modificaciones que no hayas guardado.",
        confirmLabel: "Cerrar sin guardar",
        variant: "destructive",
      });
      if (!confirmed) return;
    }
    setModal("");
    setFocusCred(undefined);
    setError("");
  }

  function toggleTheme() {
    localStorage.theme = dark ? "light" : "dark";
    setDark(!dark);
  }

  const actions = useProjectActions({
    project,
    projects,
    projectData,
    env,
    rows,
    tab,
    modal,
    value,
    detail,
    draft,
    refresh,
    selectProject,
    setEnvId,
    setModal,
    setError,
    setFocusCred,
    setCredPrompt,
    trackBatch,
    task,
    go,
    choose,
    edit,
    open,
    clearReview,
  });

  useEffect(() => {
    setDark(localStorage.theme === "dark");
    const savedTab = localStorage.tab;
    if (savedTab && savedTab in nav && savedTab !== "settings") {
      setTab(savedTab);
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  useEffect(() => {
    if (editing) window.scrollTo(0, 0);
    else if (!modal) setValue({});
  }, [modal, editing]);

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
    if (error) {
      document
        .querySelector('[role="alert"]')
        ?.scrollIntoView({ block: "center" });
    }
  }, [error, modal]);

  useEffect(() => {
    if (tourChecked.current || !data.loaded || !project || modal || editing) {
      return;
    }
    tourChecked.current = true;
    if (hasSeenTour()) return;
    const timer = setTimeout(() => startTour({ dark }), 600);
    return () => clearTimeout(timer);
  }, [data.loaded, project, modal, editing, dark]);

  const search = (
    <div className="relative flex items-center">
      <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
      <Input
        aria-label="Buscar"
        placeholder="Buscar por nombre…"
        className="pl-9"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
    </div>
  );

  const alert = error && (
    <div
      className="m-3 whitespace-pre-wrap break-words rounded-lg bg-destructive/10 p-3.5 text-sm text-destructive"
      role="alert"
    >
      {error}
    </div>
  );

  const envSwitcher = (
    <EnvironmentSwitcher
      environments={projectData.envs}
      env={env}
      disabled={recording}
      onSelect={setEnvId}
      onNew={() => edit("envs")}
      onEdit={(row) => edit("envs", row)}
      onManage={() => go("envs")}
    />
  );

  const form = modal && modal !== "detail" && (
    <EditorForm
      modal={modal}
      value={value}
      projectData={projectData}
      projectId={project?.id}
      draft={draft}
      busy={busy}
      focusCred={focusCred}
      onChange={setValue}
      onSwitchKind={(kind) => setModal(kind)}
      onShowFiles={setFileEdit}
      onDiscardDraft={(draftId) =>
        task(async () => {
          await request({
            action: "control",
            command: "discard",
            id: draftId,
          });
          clearReview(draftId);
          await refresh();
          go(modal);
        })
      }
      onDismiss={dismiss}
      onSubmit={actions.commit}
    />
  );

  const { title: modalTitle, ariaLabel: modalAriaLabel } = getModalMeta(
    modal,
    value,
    detail,
    nav,
  );

  return (
    <div
      className={
        dark
          ? "dark min-h-dvh bg-background text-sm text-foreground"
          : "min-h-dvh bg-background text-sm text-foreground"
      }
    >
      {flowBuilderOpen && project && (
        <FlowBuilder
          flows={projectData.flows}
          initialFlow={editingSequence}
          savedFlowIds={project.savedSessions?.[env.id]}
          busy={busy}
          onClose={() => {
            setFlowBuilderOpen(false);
            setEditingSequence(undefined);
          }}
          onSave={(name, steps, existingId) =>
            task(async () => {
              const flowId = existingId || crypto.randomUUID();
              const nextFlows = existingId
                ? projectData.flows.map((f: Row) =>
                    f.id === existingId ? { ...f, name, steps } : f,
                  )
                : [
                    ...projectData.flows,
                    {
                      id: flowId,
                      name,
                      steps,
                    },
                  ];
              await actions.persist({ flows: nextFlows });
              setFlowBuilderOpen(false);
              setEditingSequence(undefined);
            })
          }
          onSaveAndRun={(name, steps, existingId) =>
            task(async () => {
              const flowId = existingId || crypto.randomUUID();
              const savedItem = { id: flowId, name, steps };
              const nextFlows = existingId
                ? projectData.flows.map((f: Row) =>
                    f.id === existingId ? savedItem : f,
                  )
                : [...projectData.flows, savedItem];
              await actions.persist({ flows: nextFlows });
              setFlowBuilderOpen(false);
              setEditingSequence(undefined);
              await actions.run("flows", savedItem);
            })
          }
        />
      )}
      {editing && (
        <FullPageEditor
          backLabel={nav[modal][0]}
          noun={nav[modal][2] || ""}
          envName={env.name}
          projectName={project.name}
          isDraft={!!value.draftId}
          busy={busy}
          alert={alert}
          form={form}
          onDismiss={dismiss}
        />
      )}
      <div hidden={editing}>
        <SidebarProvider>
          <AppSidebar
            nav={nav}
            tab={tab}
            project={project}
            running={jobs.some(active)}
            dark={dark}
            onToggleTheme={toggleTheme}
            onStartTour={() => startTour({ markSeen: false, dark })}
            onNavigate={(key) =>
              key === "settings" ? edit(key, projectData.settings) : go(key)
            }
          />
          <SidebarInset className="min-w-0">
            <AppHeader
              nav={nav}
              tab={tab}
              projects={projects}
              project={project}
              recording={recording}
              onSelectProject={choose}
              onNewProject={() => edit("projects")}
              onManageProjects={() => go("projects")}
              onNavigate={(key) =>
                key === "settings" ? edit(key, projectData.settings) : go(key)
              }
            />
            <main className="mx-auto w-full max-w-[1060px] px-4 py-8 pb-32 md:px-10 md:py-12">
              {project && data.loaded && (
                <PageHeader
                  tab={tab}
                  origin={origin}
                  nav={nav}
                  project={project}
                  draft={draft}
                  recording={recording}
                  dark={dark}
                  busy={busy}
                  rowsCount={rows.length}
                  scope={scope}
                  onNavigate={go}
                  onNewFile={() => setFileEdit({})}
                  onEditNew={(kind) => edit(kind)}
                  onOpenBuilder={() => {
                    setEditingSequence(undefined);
                    setFlowBuilderOpen(true);
                  }}
                  onRenameProject={(name, done) =>
                    task(async () => {
                      await actions.save({}, undefined, name);
                      done();
                    })
                  }
                />
              )}
              {!modal && alert}
              {!data.loaded ? (
                <p>Cargando datos…</p>
              ) : !project ? (
                <section className="grid max-w-xl gap-4 rounded-2xl bg-card p-4 text-card-foreground shadow-card md:p-6">
                  <h2 className="text-base font-semibold">
                    Configura tu primer proyecto
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Solo necesitas un nombre y la URL del sitio que quieres
                    probar. Crearemos el entorno Local para tu primera
                    grabación.
                  </p>
                  <Button onClick={() => edit("projects")}>
                    Crear proyecto
                  </Button>
                </section>
              ) : (
                <>
                  {tab === "files" && (
                    <Library
                      key={project.id}
                      p={project}
                      show={setFileEdit}
                    />
                  )}
                  {library && (
                    <TestList
                      key={project.id + tab + env.id}
                      rows={rows}
                      kind={tab}
                      jobs={jobs}
                      env={env}
                      busy={busy}
                      edit={edit}
                      duplicate={actions.duplicate}
                      remove={actions.remove}
                      run={actions.run}
                      batch={actions.batch}
                      toolbar={(selectedCount) => (
                        <ExecutionToolbar
                          settings={projectData.settings}
                          recommended={project.recommended}
                          selectedCount={selectedCount}
                          showMode={tab !== "flows"}
                          busy={busy}
                          environment={envSwitcher}
                          open={() => edit("settings", projectData.settings)}
                          update={(patch) =>
                            task(() =>
                              actions.persist({
                                settings: {
                                  ...projectData.settings,
                                  ...patch,
                                },
                              }),
                            )
                          }
                        />
                      )}
                      open={open}
                      stop={(ids) =>
                        task(async () => {
                          await request({
                            action: "stopSelection",
                            id: project.id,
                            ids,
                          });
                          await refresh();
                        })
                      }
                      history={(item) => {
                        go("jobs");
                        setScope({ ...item, kind: tab });
                      }}
                      savedFlowIds={project.savedSessions?.[env.id]}
                      onOpenBuilder={() => {
                        setEditingSequence(undefined);
                        setFlowBuilderOpen(true);
                      }}
                      onNewBlock={() => go("record")}
                      onEditSequence={(flow) => {
                        setEditingSequence(flow);
                        setFlowBuilderOpen(true);
                      }}
                      onClearSessions={async () => {
                        const confirmed = await confirm({
                          title: "¿Limpiar las sesiones guardadas?",
                          description:
                            "Se borrarán las cookies y datos de sesión guardados por los flujos. La próxima prueba que use un flujo volverá a ejecutar todos sus pasos.",
                          confirmLabel: "Limpiar sesiones",
                          variant: "destructive",
                        });
                        if (!confirmed) return;
                        task(async () => {
                          const { cleared } = await request({
                            action: "clearSessions",
                          });
                          await refresh();
                          toast[cleared ? "success" : "info"](
                            cleared
                              ? cleared === 1
                                ? "1 sesión eliminada"
                                : `${cleared} sesiones eliminadas`
                              : "No había sesiones guardadas",
                          );
                        });
                      }}
                    />
                  )}
                  {projectDetail && (
                    <ProjectDetails
                      project={project}
                      env={env}
                      recording={recording}
                      useEnv={setEnvId}
                      edit={edit}
                      remove={(row) => actions.remove([row])}
                    />
                  )}
                  {tab === "projects" && (
                    <ProjectList
                      projects={visible}
                      busy={busy}
                      recording={recording}
                      search={search}
                      onOpen={(projectId) =>
                        project.id === projectId
                          ? go("envs")
                          : choose(projectId, "envs")
                      }
                      onRename={(item) => edit("projects", item)}
                      onDelete={(item) => edit("deleteProject", item)}
                    />
                  )}
                  {tab === "jobs" && (
                    <HistoryView
                      jobs={history}
                      filter={filter}
                      search={search}
                      onFilterChange={setFilter}
                      onRefresh={() => task(() => refresh())}
                      onOpen={open}
                    />
                  )}
                  {tab === "record" && (
                    <Recorder
                      key={project.id}
                      d={projectData}
                      env={env}
                      dark={dark}
                      onSelectEnv={setEnvId}
                      flowMode={origin === "flows"}
                      draft={draft}
                      busy={busy}
                      send={(body) =>
                        task(async () => {
                          await request({ id: project.id, ...body });
                          if (body.command === "discard") {
                            clearReview(body.id);
                          }
                          await refresh();
                        })
                      }
                      review={(kind, steps) =>
                        edit(
                          kind,
                          buildReviewItem(kind, steps, draft, projectData),
                        )
                      }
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
                  setEnvId(runningCases[0].result.envId);
                  go("cases");
                }}
              >
                <LoaderCircle className="text-primary motion-safe:animate-spin" />
                {runningCases.length === 1
                  ? "1 prueba activa"
                  : runningCases.length + " pruebas activas"}
                <ArrowRight />
              </Button>
            )}
          </SidebarInset>
        </SidebarProvider>
      </div>
      <EditorModal
        modal={modal}
        editing={editing}
        value={value}
        detail={detail}
        projectData={projectData}
        busy={busy}
        credPrompt={credPrompt}
        title={modalTitle}
        ariaLabel={modalAriaLabel}
        alert={alert}
        form={form}
        kindLabel={(kind) => nav[kind][2] || ""}
        onDismiss={dismiss}
        onRunAnyway={() => {
          if (!credPrompt) return;
          const next = credPrompt.proceed;
          setCredPrompt(undefined);
          setModal("");
          next();
        }}
        onAddCredentials={() => {
          if (!credPrompt) return;
          const target = credPrompt.target;
          setCredPrompt(undefined);
          actions.openEnvCredentials(target);
        }}
        onDeleteProject={actions.deleteProject}
        onStopJob={(id) =>
          task(async () => {
            await request({ action: "stop", id });
            await refresh();
          })
        }
        onEdit={edit}
        onRun={actions.run}
        onPreview={setMediaPreview}
      />
      {fileEdit && project && (
        <FileDialog
          p={project}
          action={fileEdit}
          close={() => setFileEdit(undefined)}
          done={async (file) => {
            await refresh();
            if (file && fileEdit.step !== undefined) {
              setValue({
                ...value,
                steps: value.steps.map((step: Row, i: number) =>
                  i === fileEdit.step
                    ? { ...step, fileId: file.id, value: "" }
                    : step,
                ),
              });
            }
            setFileEdit(undefined);
          }}
        />
      )}
      <MediaPreviewModal
        item={mediaPreview}
        onClose={() => setMediaPreview(undefined)}
      />
    </div>
  );
}
