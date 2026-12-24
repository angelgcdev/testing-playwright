"use client";

import { toast } from "sonner";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { apiRequest as request } from "@/shared/api";
import { EMPTY_PROJECT_DATA } from "@/features/projects/use-project-data";
import {
  findMissingCredentials,
  hasEnvEmail,
} from "@/features/tests/credentials-check";
import type { CredentialsPromptState } from "@/features/projects/project-dialogs";
import type { Row } from "@/shared/types/domain";

const newId = () => crypto.randomUUID();

type UseProjectActionsParams = {
  project: Row;
  projects: Row[];
  projectData: Row;
  env: Row;
  rows: Row[];
  tab: string;
  modal: string;
  value: Row;
  detail?: Row;
  draft?: Row;
  refresh: (projectId?: number) => Promise<unknown>;
  selectProject: (projectId: number) => void;
  setEnvId: (envId: string) => void;
  setModal: (modal: string) => void;
  setError: (error: string) => void;
  setFocusCred: (field: "email" | "password" | undefined) => void;
  setCredPrompt: (prompt: CredentialsPromptState | undefined) => void;
  trackBatch: (batchId: string) => void;
  task: (fn: () => Promise<void>) => Promise<void>;
  go: (tab: string) => void;
  choose: (projectId: number, destination?: string) => void;
  edit: (kind: string, item?: Row) => void;
  open: (job: Row) => void;
  clearReview: (draftId: number) => void;
};

export function useProjectActions({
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
}: UseProjectActionsParams) {
  const confirm = useConfirm();

  async function persist(patch: Row, draftId?: number, name = project.name) {
    await request({
      action: "save",
      id: project.id,
      version: project.version,
      name,
      data: { ...projectData, ...patch },
      draft: draftId,
    });
    await refresh();
    toast.success("Cambios guardados");
  }

  async function save(patch: Row, draftId?: number, name = project.name) {
    await persist(patch, draftId, name);
    setModal("");
  }

  function commit() {
    task(async () => {
      if (modal === "projects") {
        const result = await request({
          action: "save",
          id: value.id,
          version: value.version,
          name: value.name,
          data: value.data || {
            ...EMPTY_PROJECT_DATA,
            envs: [
              {
                id: newId(),
                url: value.url,
                name: "Local",
                vars: "",
                email: value.email?.trim(),
                password: value.password,
              },
            ],
          },
        });
        await refresh();
        if (value.id) setModal("");
        else choose(result.id, "envs");
        toast.success("Proyecto guardado");
        return;
      }

      if (modal === "settings") {
        if (
          value.retries < 0 ||
          value.retries > 3 ||
          value.timeout < 500 ||
          value.timeout > 60000
        ) {
          throw Error(
            "Revisa los límites. Espera permitida de 500 a 60000 ms.",
          );
        }
        return save({ settings: value });
      }

      if (value.steps && !value.steps.some((step: Row) => step.enabled !== false)) {
        throw Error("Agrega un paso habilitado.");
      }

      const { draftId, ...entry } = value;
      const savedId = value.id || newId();
      const resume = draftId && draft?.result.resume;
      if (
        resume &&
        value.id &&
        JSON.stringify(projectData[modal].find((x: Row) => x.id === value.id)) !==
          JSON.stringify(resume.original)
      ) {
        throw Error(
          "La prueba original cambió. Guarda el borrador como copia.",
        );
      }

      await save(
        {
          [modal]: value.id
            ? projectData[modal].map((x: Row) => (x.id === value.id ? entry : x))
            : [...projectData[modal], { ...entry, id: savedId }],
        },
        draftId,
      );
      if (draftId) {
        clearReview(draftId);
        go(modal);
      }
    });
  }

  function duplicate(kind: string, item: Row) {
    task(async () => {
      const copy = {
        ...structuredClone(item),
        id: newId(),
        name: item.name + " (copia)",
      };
      await persist({
        [kind]: [...projectData[kind], copy],
      });
    });
  }

  function deleteProject() {
    task(async () => {
      const result = await request({
        action: "deleteProject",
        id: value.id,
        version: value.version,
      });
      if (project.id === value.id) {
        const next = projects.find((item) => item.id !== value.id);
        selectProject(next?.id ?? 0);
      }
      go("projects");
      await refresh();
      if (result.warning) setError(result.warning);
      else toast.success("Proyecto eliminado");
    });
  }

  function remove(entries: Row[]) {
    const ids = new Set(entries.map((row) => row.id));
    if (tab === "envs" && rows.length === 1) {
      setError("Debes conservar un entorno.");
      return;
    }
    if (
      [...projectData.flows, ...projectData.cases].some((item) =>
        item.steps.some((step: Row) => ids.has(step.target)),
      )
    ) {
      setError("El registro está en uso. Quita primero sus referencias.");
      return;
    }
    setError("");
    const isBatch = entries.length > 1;
    void confirm({
      title: isBatch
        ? `¿Eliminar ${ids.size} pruebas seleccionadas?`
        : `¿Eliminar ${entries[0].name}?`,
      description: "Esta acción no se puede deshacer.",
      confirmLabel: "Eliminar",
      variant: "destructive",
    }).then((confirmed) => {
      if (!confirmed) return;
      task(() => save({ [tab]: rows.filter((row) => !ids.has(row.id)) }));
    });
  }

  function recommendCredentials(
    items: Row[],
    target: Row | undefined,
    proceed: () => void,
  ) {
    const missing = findMissingCredentials(items, projectData.flows, target);
    if (!target || !missing.length) return false;
    setCredPrompt({ target, missing, proceed });
    setModal("credentialsPrompt");
    return true;
  }

  function openEnvCredentials(target: Row, error?: string) {
    setFocusCred(hasEnvEmail(target) ? "password" : "email");
    edit("envs", target);
    if (error) setError(error);
  }

  async function launch(kind: string, item: Row, skipCheck = false) {
    const envId = (modal === "detail" && detail?.result.envId) || env.id;
    const target = projectData.envs.find((e: Row) => e.id === envId);
    const entry =
      projectData[kind]?.find?.((x: Row) => x.id === item.id) || item;
    if (
      !skipCheck &&
      recommendCredentials([entry], target, () =>
        task(() => launch(kind, item, true)),
      )
    ) {
      return;
    }

    const result = await request({
      action: "run",
      kind,
      id: project.id,
      env: envId,
      item: item.id,
    }).catch((error) => {
      if (error.code === "MISSING_PASSWORD" && target) {
        openEnvCredentials(target);
      }
      throw error;
    });

    if (kind === "cases") {
      setModal("");
      if (tab !== "cases") go("cases");
      setEnvId(envId);
    }
    await refresh();
    if (kind !== "cases") open(result);
  }

  function run(kind: string, item: Row) {
    return task(() => launch(kind, item));
  }

  function batch(ids: string[], envId = env.id, skipCheck = false) {
    task(async () => {
      const target = projectData.envs.find((e: Row) => e.id === envId);
      const selected = projectData.cases.filter((item: Row) =>
        ids.includes(item.id),
      );
      if (
        !skipCheck &&
        recommendCredentials(selected, target, () => batch(ids, envId, true))
      ) {
        return;
      }

      const result = await request({
        action: "run",
        kind: "cases",
        id: project.id,
        env: envId,
        selection: ids,
        version: project.version,
      }).catch((error) => {
        if (error.code === "MISSING_PASSWORD" && target) {
          openEnvCredentials(target);
        }
        throw error;
      });
      trackBatch(result.batchId);
      await refresh();
    });
  }

  return {
    persist,
    save,
    commit,
    duplicate,
    deleteProject,
    remove,
    openEnvCredentials,
    run,
    batch,
  };
}
