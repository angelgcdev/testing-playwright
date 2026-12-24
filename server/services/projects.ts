import { readdir, rm } from "node:fs/promises";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { capacity } from "@/server/engine/concurrency.cjs";
import { protectPassword, readPassword } from "@/server/engine/credentials.cjs";
import { getSavedSessionsMap } from "@/server/engine/session-cache.cjs";
import { db } from "@/server/db";
import { AppError } from "@/server/http";
import { assets } from "@/server/services/files";
import { projectConfigSchema } from "@/shared/schemas/project";
import type {
  DeleteProjectInput,
  RevealPasswordInput,
  SaveProjectInput,
  StoredEnvConfig,
} from "@/shared/types/domain";

const JOB_LIST_SELECT = {
  id: true,
  name: true,
  kind: true,
  status: true,
  elapsed: true,
  result: true,
  created: true,
} as const;

const ACTIVE_PROJECT_STATUSES = [
  "Pendiente",
  "En curso",
  "Pausada",
  "Finalizando",
];

export function storedPassword(
  data: unknown,
  env: { id: string; url: string },
) {
  const previous = (data as { envs: StoredEnvConfig[] }).envs.find(
    (entry) => entry.id === env.id,
  );
  return previous && new URL(previous.url).origin === new URL(env.url).origin
    ? previous.protectedPassword
    : undefined;
}

export async function getDashboardData(
  projectParam: string | null,
  rawBatchIds: string[],
) {
  const projects = await db.project.findMany({ orderBy: { id: "asc" } });
  const projectId =
    projects.find((project) => project.id === Number(projectParam))?.id ||
    projects[0]?.id;

  const draft = projectId
    ? await db.job.findFirst({
        where: { projectId, kind: "record" },
        orderBy: { id: "desc" },
        select: {
          id: true,
          name: true,
          status: true,
          result: true,
          created: true,
        },
      })
    : null;

  const batchIds = rawBatchIds.filter((key) => z.uuid().safeParse(key).success);
  const jobs = projectId
    ? await db.job.findMany({
        where: { projectId, kind: { not: "record" } },
        orderBy: { id: "desc" },
        take: 200,
        select: JOB_LIST_SELECT,
      })
    : [];

  if (projectId && jobs.length === 200) {
    const older = await db.job.findMany({
      where: {
        projectId,
        kind: { not: "record" },
        id: { lt: jobs[199].id },
        OR: [
          { status: { in: ["Pendiente", "En curso"] } },
          ...batchIds.map((key) => ({
            result: { path: "$.batchId", equals: key },
          })),
        ],
      },
      orderBy: { id: "desc" },
      select: JOB_LIST_SELECT,
    });
    jobs.push(...older);
  }

  return {
    projects: await Promise.all(
      projects.map(async (project) => {
        const config = projectConfigSchema.parse(project.data);
        const savedSessions = await getSavedSessionsMap({
          projectId: project.id,
          envs: config.envs,
          flows: config.flows,
        });
        return {
          ...project,
          data: {
            ...config,
            files: assets(project.data),
            envs: config.envs.map((env) => ({
              ...env,
              hasPassword: !!storedPassword(project.data, env),
            })),
          },
          recommended: capacity(config.settings),
          savedSessions,
        };
      }),
    ),
    jobs,
    draft,
  };
}

export async function deleteProject(target: DeleteProjectInput) {
  const result = await db.$transaction(
    async (tx) => {
      const project = await tx.project.findFirst({
        where: target,
        select: { id: true },
      });
      if (!project) {
        return {
          error: "El proyecto cambió o ya no existe. Recarga la página.",
          status: 409,
        };
      }
      const jobs = await tx.job.findMany({
        where: { projectId: target.id },
        select: { id: true, status: true },
      });
      if (jobs.some((job) => ACTIVE_PROJECT_STATUSES.includes(job.status))) {
        return {
          error:
            "Espera a que terminen las grabaciones y ejecuciones del proyecto.",
          status: 409,
        };
      }
      await tx.job.deleteMany({ where: { projectId: target.id } });
      await tx.project.delete({ where: target });
      return { jobs };
    },
    { isolationLevel: "Serializable" },
  );

  if (result.error) {
    throw new AppError(result.error, result.status);
  }

  try {
    await rm("storage/uploads/" + target.id, {
      recursive: true,
      force: true,
    });
    const ids = new Set(result.jobs!.map((job) => job.id));
    if (ids.size) {
      for (const file of await readdir("storage")) {
        const match = /^(\d+)-[\da-f-]+\.(png|zip|webm)$/.exec(file);
        if (match && ids.has(Number(match[1]))) {
          await rm("storage/" + file, { force: true });
        }
      }
    }
  } catch {
    return {
      warning:
        "Proyecto eliminado. No se pudieron limpiar todos los archivos del disco.",
    };
  }

  return { ok: true };
}

export async function saveProject(input: SaveProjectInput) {
  const { id, version, draft, name, data } = input;
  const linkedFileIds = [...data.cases, ...data.flows].flatMap((item) =>
    item.steps
      .filter((step) => step.action === "Archivo" && step.fileId)
      .map((step) => step.fileId!),
  );
  if (!id && linkedFileIds.length) {
    throw new AppError("El archivo debe pertenecer al proyecto.");
  }

  const previous = id
    ? await db.project.findUniqueOrThrow({ where: { id } })
    : null;
  const files = previous ? assets(previous.data) : [];
  if (linkedFileIds.some((fileId) => !files.some((file) => file.id === fileId))) {
    throw new AppError("El archivo seleccionado ya no está disponible.");
  }

  const envs: StoredEnvConfig[] = await Promise.all(
    data.envs.map(async ({ password, removePassword, ...env }) => {
      const protectedPassword = removePassword
        ? undefined
        : password
          ? await protectPassword(password)
          : previous
            ? storedPassword(previous.data, env)
            : undefined;
      return protectedPassword ? { ...env, protectedPassword } : env;
    }),
  );

  const payloadData = {
    cases: data.cases,
    flows: data.flows,
    settings: data.settings,
    envs,
  };

  if (!id) {
    return db.project.create({
      data: { name, data: payloadData as Prisma.InputJsonValue },
      select: { id: true },
    });
  }

  const changed = await db.project.updateMany({
    where: { id, version },
    data: {
      name,
      data: { ...payloadData, files } as Prisma.InputJsonValue,
      version: { increment: 1 },
    },
  });
  if (!changed.count) {
    throw new AppError(
      "El proyecto cambió en otra pestaña. Recarga para ver la última versión.",
      409,
    );
  }
  if (draft) {
    await db.job.deleteMany({
      where: {
        id: draft,
        kind: "record",
        projectId: id,
        status: "Lista",
      },
    });
  }
  return { ok: true };
}

export async function revealEnvPassword(target: RevealPasswordInput) {
  const project = await db.project.findUnique({
    where: { id: target.id },
    select: { data: true },
  });
  const env = (
    project?.data as { envs?: StoredEnvConfig[] } | undefined
  )?.envs?.find((entry) => entry.id === target.envId);
  if (!env?.protectedPassword) {
    throw new AppError("No hay contraseña guardada para este entorno.", 404);
  }
  return { password: await readPassword(env.protectedPassword) };
}
