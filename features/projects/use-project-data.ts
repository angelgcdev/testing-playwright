import { useEffect, useRef, useState } from "react";
import { apiRequest } from "@/shared/api";
import { active } from "@/shared/jobs";
import type { Row } from "@/shared/types/domain";

export const EMPTY_PROJECT_DATA = {
  envs: [],
  cases: [],
  flows: [],
  settings: {
    browser: "chromium",
    slow: 0,
    timeout: 5000,
    navigationTimeout: 30000,
    captureTimeout: 10000,
    retries: 0,
    retention: 0,
    parallel: 1,
    width: 1280,
    height: 800,
    windowLayout: "tile",
    shot: true,
  },
};

const envStorageKey = (projectId: number) => `env:${projectId}`;

function readSavedEnv(projectId: number) {
  if (!projectId || typeof window === "undefined") return "";
  return localStorage.getItem(envStorageKey(projectId)) || "";
}

export function useProjectData(onError: (message: string) => void) {
  const batches = useRef<string[]>([]);
  const sequence = useRef(0);
  const currentProjectId = useRef(0);
  const [data, setData] = useState<Row>({ projects: [], jobs: [] });
  const [pid, setPid] = useState(0);
  const [eid, setEid] = useState("");

  const projects: Row[] = data.projects;
  const jobs: Row[] = data.jobs;
  const project = projects.find((item) => item.id === pid) || projects[0];
  const projectData: Row = project?.data || EMPTY_PROJECT_DATA;
  const activeProjectId = project?.id || 0;
  const effectiveEnvId = eid || readSavedEnv(activeProjectId);
  const env =
    projectData.envs.find((item: Row) => item.id === effectiveEnvId) ||
    projectData.envs[0];
  const draft = data.draft;
  const recording =
    !!draft &&
    ["Pendiente", "En curso", "Pausada", "Finalizando"].includes(draft.status);

  async function refresh(targetProjectId = currentProjectId.current) {
    const token = ++sequence.current;
    const response = await apiRequest(
      undefined,
      targetProjectId,
      batches.current,
    );
    if (
      targetProjectId !== currentProjectId.current ||
      token !== sequence.current
    ) {
      return;
    }
    batches.current = [
      ...new Set<string>(
        response.jobs
          .filter((job: Row) => active(job) && job.result.batchId)
          .map((job: Row) => job.result.batchId),
      ),
    ];
    setData({ ...response, loaded: true });
  }

  function selectEnv(nextEnvId: string) {
    if (activeProjectId) {
      if (nextEnvId)
        localStorage.setItem(envStorageKey(activeProjectId), nextEnvId);
      else localStorage.removeItem(envStorageKey(activeProjectId));
    }
    setEid(nextEnvId);
  }

  function selectProject(nextProjectId: number) {
    currentProjectId.current = nextProjectId;
    batches.current = [];
    if (nextProjectId) localStorage.project = nextProjectId;
    else localStorage.removeItem("project");
    setData((prev: Row) => ({ ...prev, loaded: false, jobs: [], draft: null }));
    setPid(nextProjectId);
    setEid(readSavedEnv(nextProjectId));
  }

  useEffect(() => {
    currentProjectId.current = Number(localStorage.project) || 0;
    setPid(currentProjectId.current);
    setEid(readSavedEnv(currentProjectId.current));
    refresh().catch(() =>
      onError("No se pudo conectar. Comprueba MySQL en Laragon."),
    );
  }, []);

  useEffect(() => {
    if (!recording && !jobs.some(active)) return;
    let polling = false;
    const timer = setInterval(async () => {
      if (polling) return;
      polling = true;
      await refresh().catch(() => {});
      polling = false;
    }, 900);
    return () => clearInterval(timer);
  }, [jobs, recording]);

  return {
    data,
    projects,
    jobs,
    project,
    projectData,
    env,
    setEnvId: selectEnv,
    draft,
    recording,
    refresh,
    selectProject,
    trackBatch: (batchId: string) => batches.current.push(batchId),
  };
}
