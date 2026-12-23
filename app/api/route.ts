import { capacity, concurrency } from "@/lib/concurrency.cjs";
import { manage, preview, assets } from "@/lib/file-store";
import { protectPassword, readPassword } from "@/lib/credentials.cjs";
import { db } from "@/lib/db";
import { readFile, readdir, rm } from "node:fs/promises";
import { z } from "zod";
export const dynamic = "force-dynamic";
function local(r: Request) {
  const host = r.headers.get("host") || "";
  return (
    /^(localhost|127\.0\.0\.1):3000$/.test(host) &&
    (!r.headers.get("origin") ||
      r.headers.get("origin") === "http://" + host) &&
    ["same-origin", "none", null].includes(r.headers.get("sec-fetch-site"))
  );
}
const err = (error: string) => Response.json({ error }, { status: 400 });
export async function GET(r: Request) {
  if (!local(r)) return err("Solo acceso local");
  const q = new URL(r.url).searchParams;
  if (q.has("capacity")) {
    const recommended = capacity({
      visible: q.get("visible") === "1",
      video: q.get("video") === "1",
    });
    return Response.json(
      { recommended },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  if (q.has("asset")) return preview(q);
  const file = q.get("file");
  if (file) {
    if (!/^\d+-[\da-f-]+\.(png|zip|webm)$/.test(file))
      return err("Archivo inválido");
    return new Response(await readFile("storage/" + file), {
      headers: {
        "Content-Type": file.endsWith(".png")
          ? "image/png"
          : file.endsWith(".zip")
            ? "application/zip"
            : "video/webm",
        "Cache-Control": "no-store",
      },
    });
  }
  const projects = await db.project.findMany({ orderBy: { id: "asc" } });
  const projectId =
    projects.find((p) => p.id === Number(q.get("project")))?.id ||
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
  const batchIds = q
    .getAll("batch")
    .filter((key) => z.uuid().safeParse(key).success);
  const jobs = projectId
    ? await db.job.findMany({
        where: { projectId, kind: { not: "record" } },
        orderBy: { id: "desc" },
        take: 200,
        select: {
          id: true,
          name: true,
          kind: true,
          status: true,
          elapsed: true,
          result: true,
          created: true,
        },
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
      select: {
        id: true,
        name: true,
        kind: true,
        status: true,
        elapsed: true,
        result: true,
        created: true,
      },
    });
    jobs.push(...older);
  }
  return Response.json(
    {
      projects: projects.map((p) => {
        const data = config.parse(p.data);
        return {
          ...p,
          data: {
            ...data,
            files: assets(p.data),
            envs: data.envs.map((e) => ({
              ...e,
              hasPassword: !!storedPassword(p.data, e),
            })),
          },
          recommended: capacity(data.settings),
        };
      }),
      jobs,
      draft,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
function storedPassword(data: unknown, env: { id: string; url: string }) {
  const previous = (
    data as { envs: { id: string; url: string; protectedPassword?: string }[] }
  ).envs.find((x) => x.id === env.id);
  return previous && new URL(previous.url).origin === new URL(env.url).origin
    ? previous.protectedPassword
    : undefined;
}
const config = z.object({
  envs: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        url: z
          .string()
          .url()
          .regex(/^https?:\/\//),
        vars: z.string(),
        email: z.string().max(320).optional(),
      }),
    )
    .min(1),

  cases: z.array(z.any()),
  flows: z.array(z.any()),
  suites: z.array(z.any()),
  settings: z.object({
    browser: z.enum(["chromium", "webkit", "firefox"]),
    parallel: z.union([z.literal("auto"), z.number().int().min(1).max(32)]),
    timeout: z.number().int().min(500).max(60000),
    navigationTimeout: z.number().int().min(500).max(120000).optional(),
    captureTimeout: z.number().int().min(500).max(60000).optional(),
    retries: z.number().int().min(0).max(3),
    slow: z.number().min(0).max(2000),
    width: z.number().min(320).max(2560),
    height: z.number().min(400).max(1600),
    retention: z.number().int().min(0).optional(),
    shot: z.boolean(),
    visible: z.boolean().optional(),
    windowLayout: z.enum(["tile", "cascade", "center"]).optional(),
    video: z.boolean().optional(),
    trace: z.boolean().optional(),
  }),
});
export async function POST(r: Request) {
  if (
    local(r) &&
    r.headers.get("x-testora") === "files" &&
    r.headers.get("content-type")?.startsWith("multipart/form-data")
  ) {
    try {
      return await manage(r);
    } catch {
      return err(
        "No se pudo guardar el cambio. Comprueba el archivo y el almacenamiento.",
      );
    }
  }

  if (
    !local(r) ||
    !r.headers.get("content-type")?.startsWith("application/json")
  )
    return err("Petición no autorizada");
  try {
    const b = await r.json();
    const id = Number(b.id);
    if (b.action === "deleteProject") {
      const target = z
        .object({
          id: z.number().int().positive(),
          version: z.number().int().positive(),
        })
        .parse(b);
      const result = await db.$transaction(
        async (tx) => {
          const project = await tx.project.findFirst({
            where: target,
            select: { id: true },
          });
          if (!project)
            return {
              error: "El proyecto cambió o ya no existe. Recarga la página.",
            };
          const jobs = await tx.job.findMany({
            where: { projectId: id },
            select: { id: true, status: true },
          });
          const active = ["Pendiente", "En curso", "Pausada", "Finalizando"];
          if (jobs.some((job) => active.includes(job.status)))
            return {
              error:
                "Espera a que terminen las grabaciones y ejecuciones del proyecto.",
            };
          await tx.job.deleteMany({ where: { projectId: id } });
          await tx.project.delete({ where: target });
          return { jobs };
        },
        { isolationLevel: "Serializable" },
      );
      if (result.error) return err(result.error);
      try {
        await rm("storage/uploads/" + target.id, {
          recursive: true,
          force: true,
        });
        const ids = new Set(result.jobs!.map((job) => job.id));
        if (ids.size) {
          for (const file of await readdir("storage")) {
            const match = /^(\d+)-[\da-f-]+\.(png|zip|webm)$/.exec(file);
            if (match && ids.has(Number(match[1])))
              await rm("storage/" + file, { force: true });
          }
        }
      } catch {
        return Response.json({
          warning:
            "Proyecto eliminado. No se pudieron limpiar todos los archivos del disco.",
        });
      }
      return Response.json({ ok: true });
    } else if (b.action === "save") {
      const data = {
        name: z.string().trim().min(1).max(160).parse(b.name),
        data: config.parse(b.data),
      };
      const linked = [...data.data.cases, ...data.data.flows].flatMap((c) =>
        c.steps
          .filter(
            (s: { action: string; fileId?: string }) =>
              s.action === "Archivo" && s.fileId,
          )
          .map((s: { fileId: string }) => s.fileId),
      );
      if (!id && linked.length)
        return err("El archivo debe pertenecer al proyecto.");
      const previous = id
        ? await db.project.findUniqueOrThrow({ where: { id } })
        : null;
      const files = previous ? assets(previous.data) : [];
      if (linked.some((k) => !files.some((f) => f.id === k)))
        return err("El archivo seleccionado ya no está disponible.");
      const envs = await Promise.all(
        data.data.envs.map(async (env) => {
          const input = b.data.envs.find(
            (x: { id: string }) => x.id === env.id,
          );
          const password = z
            .string()
            .max(1024)
            .optional()
            .parse(input.password);
          const protectedPassword = input.removePassword
            ? undefined
            : password
              ? await protectPassword(password)
              : previous
                ? storedPassword(previous.data, env)
                : undefined;
          return protectedPassword ? { ...env, protectedPassword } : env;
        }),
      );
      data.data.envs = envs;
      if (!id)
        return Response.json(
          await db.project.create({ data, select: { id: true } }),
        );
      const changed = await db.project.updateMany({
        where: { id, version: Number(b.version) },
        data: {
          ...data,
          data: { ...data.data, files },
          version: { increment: 1 },
        },
      });
      if (!changed.count)
        return err(
          "El proyecto cambió en otra pestaña. Recarga para ver la última versión.",
        );
      if (b.draft)
        await db.job.deleteMany({
          where: {
            id: Number(b.draft),
            kind: "record",
            projectId: id,
            status: "Lista",
          },
        });
    } else if (b.action === "control") {
      if (b.command === "discard")
        await db.job.deleteMany({
          where: {
            id,
            kind: "record",
            status: {
              in: [
                "Pendiente",
                "En curso",
                "Pausada",
                "Finalizando",
                "Lista",
                "Fallida",
                "Interrumpida",
              ],
            },
          },
        });
      else if (b.command === "removeStep") {
        const index = z.number().int().min(0).parse(b.index);
        await db.$transaction(
          async (tx) => {
            const job = await tx.job.findFirst({
              where: {
                id,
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
            if (index < minIndex || index >= result.captured.length) return;
            const captured = result.captured.filter((_, i) => i !== index);
            const rev =
              (typeof result.rev === "number" ? result.rev : 0) + 1;
            await tx.job.update({
              where: { id },
              data: { result: { ...result, captured, rev } },
            });
          },
          { isolationLevel: "Serializable" },
        );
      } else {
        const cmd = z.enum(["pause", "resume", "finish"]).parse(b.command);
        const next = {
          pause: "Pausada",
          resume: "En curso",
          finish: "Finalizando",
        }[cmd];
        await db.job.updateMany({
          where: {
            id,
            kind: "record",
            status: {
              in:
                cmd === "finish"
                  ? ["En curso", "Pausada"]
                  : cmd === "pause"
                    ? ["En curso"]
                    : ["Pausada"],
            },
          },
          data: { status: next },
        });
      }
    } else if (b.action === "revealPassword") {
      const target = z
        .object({
          id: z.number().int().positive(),
          envId: z.string().min(1),
        })
        .parse(b);
      const project = await db.project.findUnique({
        where: { id: target.id },
        select: { data: true },
      });
      const env = (
        project?.data as
          | { envs?: { id: string; url: string; protectedPassword?: string }[] }
          | undefined
      )?.envs?.find((x) => x.id === target.envId);
      if (!env?.protectedPassword)
        return err("No hay contraseña guardada para este entorno.");
      const password = await readPassword(env.protectedPassword);
      return Response.json(
        { password },
        { headers: { "Cache-Control": "no-store" } },
      );
    } else if (b.action === "stopSelection") {
      const ids = z.array(z.number().int().positive()).min(1).parse(b.ids);
      await db.job.updateMany({
        where: {
          projectId: id,
          kind: "cases",
          id: { in: ids },
          status: { in: ["Pendiente", "En curso"] },
        },
        data: { status: "Detenida" },
      });
    } else if (b.action === "stop") {
      await db.job.updateMany({
        where: { id, status: { in: ["Pendiente", "En curso"] } },
        data: { status: "Detenida" },
      });
    } else if (b.action === "run") {
      const p = await db.project.findUniqueOrThrow({ where: { id } });
      const d = config.parse(p.data);
      const env = d.envs.find((e) => e.id === b.env);
      const kind = z.enum(["cases", "flows", "suites", "record"]).parse(b.kind);
      let item;
      let selection: string[] | undefined;
      let resume:
        | { source: string; original: (typeof d.cases)[number]; until: number }
        | undefined;
      if (b.until !== undefined) {
        if (p.version !== b.version)
          return err("El proyecto cambió. Actualiza antes de continuar.");
        const source = z.enum(["cases", "flows"]).parse(b.source);
        const original = d[source].find((x) => x.id === b.item);
        const until = z.number().int().positive().parse(b.until);
        if (
          !original ||
          until > original.steps.length ||
          ![source, "record"].includes(kind)
        )
          return err("Revisa el paso seleccionado.");
        const steps = original.steps.slice(0, until);
        if (!steps.some((s: { enabled?: boolean }) => s.enabled !== false))
          return err("No hay pasos activos hasta aquí.");
        item = {
          ...original,
          steps,
          name: original.name.slice(0, 180) + " · hasta " + until,
        };
        if (kind === "record") resume = { source, original, until };
      }
      if (kind === "record" && env) {
        if (
          await db.job.count({
            where: {
              kind: "record",
              OR: [
                { projectId: id },
                {
                  status: {
                    in: ["Pendiente", "En curso", "Pausada", "Finalizando"],
                  },
                },
              ],
            },
          })
        )
          return err("Ya hay una grabación. Revísala antes de empezar otra.");
        if (!resume) {
          const steps = [];
          if (b.flow) {
            if (!d.flows.some((f) => f.id === b.flow))
              return err("Elige un flujo existente.");
            steps.push({ action: "Flujo", target: b.flow });
          }
          if (b.path || !b.flow) {
            const u = new URL(b.path || "/", env.url);
            if (
              u.origin !== new URL(env.url).origin ||
              u.username ||
              u.password
            )
              return err("Utiliza una ruta del entorno seleccionado.");
            steps.push({
              action: "Navegar",
              value: u.pathname + u.search + u.hash,
            });
          }
          item = {
            name:
              z.string().trim().max(100).optional().parse(b.name) ||
              "Grabación",
            steps,
          };
        }
      } else if (kind === "cases" && b.selection !== undefined && !item) {
        if (p.version !== b.version)
          return err(
            "Actualiza el proyecto y vuelve a seleccionar las pruebas.",
          );
        selection = [...new Set(z.array(z.string()).min(1).parse(b.selection))];
        item = d.cases.find((x) => x.id === selection?.[0]);
      } else if (kind !== "record" && !item)
        item = d[kind].find((x) => x.id === b.item);
      if (!env || !item) return err("Revisa el entorno y el caso");
      const cases = new Map(d.cases.map((x) => [x.id, x]));
      const items = selection ? selection.map((key) => cases.get(key)) : [item];
      if (items.some((x) => !x))
        return err("Revisa las pruebas seleccionadas.");
      if (
        items.some((x) =>
          x.steps?.some(
            (step: { action: string; enabled?: boolean; value?: string }) =>
              step.enabled !== false &&
              step.action === "Escribir" &&
              step.value?.includes("{{SECRET_PASSWORD}}"),
          ),
        ) &&
        !storedPassword(p.data, env) &&
        !process.env.TESTORA_SECRET_PASSWORD
      ) {
        const missingEmail = !(
          env.email?.trim() || env.vars.match(/^EMAIL=.+/m)
        );
        return Response.json(
          {
            code: "MISSING_PASSWORD",
            error: missingEmail
              ? `Faltan el correo o usuario y la contraseña de prueba de ${env.name}. Complétalos en Credenciales de prueba, guarda el entorno y vuelve a ejecutar.`
              : `Falta la contraseña de prueba de ${env.name}. Escríbela en Credenciales de prueba, guarda el entorno y vuelve a ejecutar.`,
          },
          { status: 400 },
        );
      }
      const batchId = selection ? crypto.randomUUID() : undefined;
      const files = assets(p.data);
      const automatic = d.settings.parallel === "auto";
      const parallel = concurrency(
        d.settings,
        selection ? items.length : kind === "suites" ? item.items.length : 1,
      );
      // Count executable actions from the same snapshot the worker receives.
      const flowSizes = new Map<string, number>();
      function countSteps(
        steps: { enabled?: boolean; action: string; target?: string }[],
        depth = 0,
      ): number {
        return steps.reduce((total, step) => {
          if (step.enabled === false) return total;
          if (step.action !== "Flujo" || depth >= 5) return total + 1;
          const flow = d.flows.find((f) => f.id === step.target);
          if (!flow) return total + 1;
          const key = depth + ":" + flow.id;
          if (!flowSizes.has(key))
            flowSizes.set(key, countSteps(flow.steps, depth + 1));
          return total + flowSizes.get(key)!;
        }, 0);
      }
      const jobs = items.map((entry) => ({
        projectId: id,
        kind,
        name: entry.name,
        status: "Pendiente",
        payload: {
          ...d,
          settings: { ...d.settings, parallel },
          ...(batchId ? { batchId, automatic } : {}),
          files,
          env,
          item: entry,
          only: b.only || [],
        },
        result: {
          ...(batchId ? { batchId } : {}),
          ...(kind === "cases" ? { totalSteps: countSteps(entry.steps) } : {}),
          ...(resume ? { resume } : {}),
          ...(b.until ? { until: b.until } : {}),
          itemId: selection ? entry.id : b.item || "",
          envId: env.id,
          env: env.name,
          browser: d.settings.browser,
          steps: [],
          captured: [],
        },
      }));
      if (selection) {
        const { count } = await db.job.createMany({ data: jobs });
        return Response.json({ count, batchId });
      }
      return Response.json(
        await db.job.create({ data: jobs[0], select: { id: true } }),
      );
    } else return err("Acción inválida");
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e instanceof Error ? e.name : "Error");
    return err("Revisa los campos, la URL y la conexión a MySQL.");
  }
}
