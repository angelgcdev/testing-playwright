import { readFile } from "node:fs/promises";
import type { Prisma } from "@prisma/client";
import { concurrency } from "@/server/engine/concurrency.cjs";
import { db } from "@/server/db";
import { AppError } from "@/server/http";
import { assets } from "@/server/services/files";
import { storedPassword } from "@/server/services/projects";
import { projectConfigSchema } from "@/shared/schemas/project";
import type {
  ControlRecordingInput,
  EnvConfig,
  ProjectConfig,
  RunJobInput,
  TestItem,
  TestStep,
} from "@/shared/types/domain";

const EVIDENCE_FILE_PATTERN = /^\d+-[\da-f-]+\.(png|zip|webm)$/;

const RECORD_DISCARD_STATUSES = [
  "Pendiente",
  "En curso",
  "Pausada",
  "Finalizando",
  "Lista",
  "Fallida",
  "Interrumpida",
];

export async function readEvidenceFile(file: string) {
  if (!EVIDENCE_FILE_PATTERN.test(file)) {
    throw new AppError("Archivo inválido");
  }
  const contentType = file.endsWith(".png")
    ? "image/png"
    : file.endsWith(".zip")
      ? "application/zip"
      : "video/webm";
  return new Response(await readFile("storage/" + file), {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "no-store",
    },
  });
}

export async function controlRecording(input: ControlRecordingInput) {
  if (input.command === "discard") {
    await db.job.deleteMany({
      where: {
        id: input.id,
        kind: "record",
        status: { in: RECORD_DISCARD_STATUSES },
      },
    });
    return { ok: true };
  }

  if (input.command === "removeStep") {
    await db.$transaction(
      async (tx) => {
        const job = await tx.job.findFirst({
          where: {
            id: input.id,
            kind: "record",
            status: { in: ["En curso", "Pausada"] },
          },
          select: { result: true },
        });
        if (!job?.result || typeof job.result !== "object") return;
        const result = job.result as Record<string, unknown>;
        if (!result.ready || !Array.isArray(result.captured)) return;
        const minIndex =
          (result.resume as { until?: number } | undefined)?.until ?? 0;
        if (input.index < minIndex || input.index >= result.captured.length) {
          return;
        }
        const captured = result.captured.filter((_, idx) => idx !== input.index);
        const rev = (typeof result.rev === "number" ? result.rev : 0) + 1;
        await tx.job.update({
          where: { id: input.id },
          data: { result: { ...result, captured, rev } },
        });
      },
      { isolationLevel: "Serializable" },
    );
    return { ok: true };
  }

  const nextStatus = {
    pause: "Pausada",
    resume: "En curso",
    finish: "Finalizando",
  }[input.command];
  const allowedStatuses =
    input.command === "finish"
      ? ["En curso", "Pausada"]
      : input.command === "pause"
        ? ["En curso"]
        : ["Pausada"];

  await db.job.updateMany({
    where: {
      id: input.id,
      kind: "record",
      status: { in: allowedStatuses },
    },
    data: { status: nextStatus },
  });
  return { ok: true };
}

export async function stopJob(id: number) {
  await db.job.updateMany({
    where: { id, status: { in: ["Pendiente", "En curso"] } },
    data: { status: "Detenida" },
  });
  return { ok: true };
}

export async function stopSelectedJobs(projectId: number, ids: number[]) {
  await db.job.updateMany({
    where: {
      projectId,
      kind: { in: ["cases", "flows"] },
      id: { in: ids },
      status: { in: ["Pendiente", "En curso"] },
    },
    data: { status: "Detenida" },
  });
  return { ok: true };
}

function buildRecordingStartItem(
  input: RunJobInput,
  config: ProjectConfig,
  env: EnvConfig,
) {
  const steps: TestStep[] = [];
  if (input.flow) {
    if (!config.flows.some((flow) => flow.id === input.flow)) {
      throw new AppError("Elige un flujo existente.");
    }
    steps.push({ action: "Flujo", target: input.flow });
  }
  if (input.path || !input.flow) {
    const startUrl = new URL(input.path || "/", env.url);
    if (
      startUrl.origin !== new URL(env.url).origin ||
      startUrl.username ||
      startUrl.password
    ) {
      throw new AppError("Utiliza una ruta del entorno seleccionado.");
    }
    steps.push({
      action: "Navegar",
      value: startUrl.pathname + startUrl.search + startUrl.hash,
    });
  }
  return {
    name: input.name || "Grabación",
    steps,
  };
}

function ensureSecretPasswordAvailable(
  items: { steps: TestStep[] }[],
  rawProjectData: unknown,
  env: EnvConfig,
) {
  const usesSecretPassword = items.some((entry) =>
    entry.steps.some(
      (step) =>
        step.enabled !== false &&
        step.action === "Escribir" &&
        step.value?.includes("{{SECRET_PASSWORD}}"),
    ),
  );
  if (!usesSecretPassword || storedPassword(rawProjectData, env)) return;

  const missingEmail = !(
    env.email?.trim() || env.vars.match(/^EMAIL=.+/m)
  );
  throw new AppError(
    missingEmail
      ? `Faltan el correo o usuario y la contraseña de prueba de ${env.name}. Complétalos en Credenciales de prueba, guarda el entorno y vuelve a ejecutar.`
      : `Falta la contraseña de prueba de ${env.name}. Escríbela en Credenciales de prueba, guarda el entorno y vuelve a ejecutar.`,
    400,
    "MISSING_PASSWORD",
  );
}

// Count executable actions from the same snapshot the worker receives.
function createStepCounter(flows: TestItem[]) {
  const flowSizes = new Map<string, number>();
  return function countSteps(steps: TestStep[], depth = 0): number {
    return steps.reduce((total, step) => {
      if (step.enabled === false) return total;
      if (step.action !== "Flujo" || depth >= 5) return total + 1;
      const flow = flows.find((candidate) => candidate.id === step.target);
      if (!flow) return total + 1;
      const key = depth + ":" + flow.id;
      if (!flowSizes.has(key)) {
        flowSizes.set(key, countSteps(flow.steps, depth + 1));
      }
      return total + flowSizes.get(key)!;
    }, 0);
  };
}

export async function runJob(input: RunJobInput) {
  const project = await db.project.findUniqueOrThrow({
    where: { id: input.id },
  });
  const config = projectConfigSchema.parse(project.data);
  const env = config.envs.find((candidate) => candidate.id === input.env);

  let item: (Partial<TestItem> & { name: string; steps: TestStep[] }) | undefined;
  let selection: string[] | undefined;
  let resume:
    | { source: "cases" | "flows"; original: TestItem; until: number }
    | undefined;

  if (input.until !== undefined) {
    if (project.version !== input.version) {
      throw new AppError(
        "El proyecto cambió. Actualiza antes de continuar.",
        409,
      );
    }
    if (!input.source) {
      throw new AppError("Revisa el paso seleccionado.");
    }
    const original = config[input.source].find(
      (candidate) => candidate.id === input.item,
    );
    if (
      !original ||
      input.until > original.steps.length ||
      ![input.source, "record"].includes(input.kind)
    ) {
      throw new AppError("Revisa el paso seleccionado.");
    }
    const steps = original.steps.slice(0, input.until);
    if (!steps.some((step) => step.enabled !== false)) {
      throw new AppError("No hay pasos activos hasta aquí.");
    }
    item = {
      ...original,
      steps,
      name: original.name.slice(0, 180) + " · hasta " + input.until,
    };
    if (input.kind === "record") {
      resume = { source: input.source, original, until: input.until };
    }
  }

  if (input.kind === "record" && env) {
    const existingRecordings = await db.job.count({
      where: {
        kind: "record",
        OR: [
          { projectId: input.id },
          { status: { in: ["Pendiente", "En curso", "Pausada", "Finalizando"] } },
        ],
      },
    });
    if (existingRecordings) {
      throw new AppError(
        "Ya hay una grabación. Revísala antes de empezar otra.",
        409,
      );
    }
    if (!resume) {
      item = buildRecordingStartItem(input, config, env);
    }
  } else if (
    input.kind === "cases" &&
    input.selection !== undefined &&
    !item
  ) {
    if (project.version !== input.version) {
      throw new AppError(
        "Actualiza el proyecto y vuelve a seleccionar las pruebas.",
        409,
      );
    }
    selection = [...new Set(input.selection)];
    item = config.cases.find((candidate) => candidate.id === selection?.[0]);
  } else if (input.kind !== "record" && !item) {
    item = config[input.kind].find((candidate) => candidate.id === input.item);
  }

  if (!env || !item) {
    throw new AppError("Revisa el entorno y el caso");
  }

  const casesById = new Map(config.cases.map((entry) => [entry.id, entry]));
  const items = selection
    ? selection.map((caseId) => casesById.get(caseId))
    : [item];
  if (items.some((entry) => !entry)) {
    throw new AppError("Revisa las pruebas seleccionadas.");
  }

  const resolvedItems = items as (Partial<TestItem> & {
    name: string;
    steps: TestStep[];
  })[];
  ensureSecretPasswordAvailable(resolvedItems, project.data, env);

  const batchId = selection ? crypto.randomUUID() : undefined;
  const files = assets(project.data);
  const automatic = config.settings.parallel === "auto";
  const parallel = concurrency(config.settings, selection ? items.length : 1);
  const countSteps = createStepCounter(config.flows);

  const jobs = resolvedItems.map((entry) => ({
    projectId: input.id,
    kind: input.kind,
    name: entry.name,
    status: "Pendiente",
    payload: {
      ...config,
      settings: { ...config.settings, parallel },
      ...(batchId ? { batchId, automatic } : {}),
      files,
      env,
      item: entry,
    } as Prisma.InputJsonValue,
    result: {
      ...(batchId ? { batchId } : {}),
      ...(input.kind !== "record" ? { totalSteps: countSteps(entry.steps) } : {}),
      ...(resume ? { resume } : {}),
      ...(input.kind === "record" && input.flow && input.omitStartFlow
        ? { omitStartFlow: true }
        : {}),
      ...(input.until ? { until: input.until } : {}),
      itemId: selection ? entry.id || "" : input.item || "",
      envId: env.id,
      env: env.name,
      browser: config.settings.browser,
      steps: [],
      captured: [],
    } as Prisma.InputJsonValue,
  }));

  if (selection) {
    const { count } = await db.job.createMany({ data: jobs });
    return { count, batchId };
  }
  return db.job.create({ data: jobs[0], select: { id: true } });
}
