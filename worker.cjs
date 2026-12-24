const fs = require("node:fs/promises");
const { randomUUID } = require("node:crypto");
const { PrismaClient } = require("@prisma/client");
const { chromium, firefox, webkit } = require("@playwright/test");
const { trackResources } = require("./server/engine/resource-sampler.cjs");
const { concurrency } = require("./server/engine/concurrency.cjs");
const { createValueResolver } = require("./server/engine/generated-values.cjs");
const { readPassword } = require("./server/engine/credentials.cjs");
const { record } = require("./server/engine/recorder.cjs");
const { resolveLocator, trackReadiness } = require("./server/engine/step-locator.cjs");
const { executeStep } = require("./server/engine/step-runner.cjs");
const { expireEvidence } = require("./server/engine/retention.cjs");
const {
  getSessionKey,
  loadSession,
  saveSession,
  clearSession,
} = require("./server/engine/session-cache.cjs");
const {
  arrangeRecordingWindows,
  restoreHostWindows,
} = require("./server/engine/window-manager.cjs");
const {
  openLiveView,
  openGridViewer,
  moveLiveCursor,
} = require("./server/engine/live-view.cjs");

const db = new PrismaClient();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const bound = (v, min, max) => Math.max(min, Math.min(max, Number(v) || 0));

async function execute(job, store = db, batch) {
  const { id, kind, payload: d, result } = job;
  const start = Date.now(),
    s = d.settings,
    base = new URL(d.env.url),
    timeout = bound(s.timeout, 500, 60000);
  const navigationTimeout = bound(
    s.navigationTimeout ?? Math.max(timeout, 30000),
    500,
    120000,
  );
  const captureTimeout = bound(s.captureTimeout ?? 10000, 500, 60000);
  const recording = kind === "record";
  const shared = kind === "cases" && !s.visible && batch?.headless;
  let activeContext;
  if (result.until) s.retries = 0;
  if (recording) {
    s.video = false;
    s.trace = false;
    s.shot = false;
    s.retries = 0;
  }
  const vars = Object.fromEntries(
    d.env.vars
      .split("\n")
      .filter((l) => l.includes("="))
      .map((l) => [
        l.slice(0, l.indexOf("=")).trim(),
        l.slice(l.indexOf("=") + 1).trim(),
      ]),
  );
  vars.BASE_URL = d.env.url;
  if (d.env.email) vars.EMAIL = d.env.email;
  let password;
  const secrets = [];
  function resolve(value) {
    return String(value || "").replace(/{{([\w]+)}}/g, (_, key) => {
      const v =
        key === "SECRET_PASSWORD"
          ? password
          : key.startsWith("SECRET_")
            ? process.env["TESTORA_" + key]
            : vars[key];
      if (typeof v !== "string") throw Error("Variable sin definir: " + key);
      if (key.startsWith("SECRET_")) secrets.push(v);
      return v;
    });
  }
  function url(path) {
    const u = new URL(resolve(path), base);
    if (u.origin !== base.origin || u.username || u.password)
      throw Error("Utiliza una ruta del entorno seleccionado");
    return u.href;
  }
  const file = (ext) => id + "-" + randomUUID() + "." + ext;
  const message = (e) =>
    secrets.reduce(
      (m, v) => m.replaceAll(v, "***"),
      e.message
        .split("Call log:")[0]
        .replace(/\x1b\[[0-9;]*m/g, "")
        .slice(0, 500),
    );
  let browser,
    viewer,
    savedHostWindows = [],
    stopped = false,
    failed = false;
  const update = async (status = "En curso") =>
    store.job.updateMany({
      where: {
        id,
        status:
          recording && status !== "En curso"
            ? { in: ["En curso", "Pausada", "Finalizando"] }
            : "En curso",
      },
      data: {
        status,
        result: structuredClone(result),
        elapsed: Date.now() - start,
      },
    });
  const sample = trackResources(result);
  sample();
  const timer = setInterval(async () => {
    sample();
    try {
      const current = await store.job.findUnique({
        where: { id },
        select: { status: true },
      });
      if (current?.status === "Detenida" || (recording && !current)) {
        stopped = true;
        if (shared) await activeContext?.close();
        else await browser?.close();
      }
    } catch {}
  }, 500);
  async function run(item, attempt, placement) {
    if (shared) browser = await shared();
    if (stopped) return false;
    const leadingFlowStep = item.steps.find((x) => x.enabled !== false);
    const leadingFlow =
      leadingFlowStep?.action === "Flujo"
        ? d.flows.find((x) => x.id === leadingFlowStep.target)
        : undefined;
    const leadingFlowKey = leadingFlow
      ? getSessionKey({
          projectId: job.projectId,
          envId: d.env.id,
          envOrigin: base.origin,
          flow: leadingFlow,
        })
      : null;
    let cachedSession = null;
    if (leadingFlowKey) {
      if (attempt === 1) {
        cachedSession = await loadSession(leadingFlowKey, base.origin);
      } else {
        await clearSession(leadingFlowKey);
      }
    }
    const ctx = await browser.newContext({
      viewport: recording
        ? null
        : {
            width: bound(s.width, 320, 2560),
            height: bound(s.height, 400, 1600),
          },
      serviceWorkers: "block",
      storageState: cachedSession?.storageState,
      recordVideo: s.video ? { dir: "storage" } : undefined,
    });
    let page,
      liveView,
      row,
      previousClick,
      ok = true;
    try {
      if (shared) activeContext = ctx;
      if (stopped) return false;
      await ctx.route("**/*", (r) => {
        const req = r.request();
        if (
          req.isNavigationRequest() &&
          new URL(req.url()).origin !== base.origin
        )
          return r.abort();
        if (
          new URL(req.url()).port === "3000" &&
          new URL(req.url()).pathname.startsWith("/api") &&
          ["localhost", "127.0.0.1"].includes(new URL(req.url()).hostname)
        )
          return r.abort();
        return r.continue();
      });
      if (s.trace)
        await ctx.tracing.start({ screenshots: true, snapshots: true });
      page = await ctx.newPage();
      const ready = trackReadiness(page);
      if (recording) {
        if (s.browser === "chromium") {
          try {
            const cdp = await ctx.newCDPSession(page);
            const { windowId } = await cdp.send("Browser.getWindowForTarget");
            await cdp.send("Browser.setWindowBounds", {
              windowId,
              bounds: { windowState: "normal" },
            });
          } catch {}
        }
        await page.bringToFront().catch(() => {});
        savedHostWindows = await arrangeRecordingWindows(page);
      } else if (batch?.gridViewer) {
        liveView = await batch.gridViewer
          .attach(page, item.name, placement?.index ?? 0)
          .catch((error) => {
            console.warn("No se pudo conectar al visor en grilla:", error.message);
            return undefined;
          });
      } else if (viewer) {
        liveView = await openLiveView(viewer, page, item.name, placement).catch(
          (error) => {
            console.warn("No se pudo abrir el visor:", error.message);
            return undefined;
          },
        );
        if (liveView) {
          const shouldDockHost = batch ? batch.claimHostDock() : true;
          const saved = await arrangeRecordingWindows(liveView, {
            index: placement?.index ?? 0,
            count: placement?.count ?? 1,
            dockHost: shouldDockHost,
          });
          if (saved.length) {
            if (batch) batch.saveHost(saved);
            else savedHostWindows = saved;
          }
        }
      }
      page.setDefaultTimeout(timeout);

      async function steps(list, depth = 0) {
        if (depth > 5) throw Error("Revisa las referencias entre flujos");
        const resolveValue = createValueResolver(resolve);
        for (const step of list) {
          if (stopped) throw Error("Detenida");
          if (step.enabled === false) continue;
          const stepTimeout = step.timeout
            ? bound(step.timeout, 500, 60000)
            : timeout;
          page.setDefaultTimeout(stepTimeout);

          const a = step.action,
            e = step.locator;
          const t = Date.now();
          row = {
            caseId: item.id || "",
            name: item.name,
            attempt,
            action: a,
            target: e?.name || "",
            status: "En curso",
          };
          result.steps.push(row);
          await update();
          if (
            String(step.value).includes("{{SECRET_PASSWORD}}") &&
            (a !== "Escribir" || new URL(page.url()).origin !== base.origin)
          )
            throw Error(
              "La contraseña se usa al escribir en el sitio del entorno.",
            );
          const v = await resolveValue(step);
          const remaining = () => Math.max(1, stepTimeout - (Date.now() - t));
          const clicking = a === "Clic" || a === "Doble clic";
          if (clicking) await ready(remaining());
          let locator;
          if (e?.value) {
            const found = await resolveLocator(page, step, remaining());
            locator = found.locator;
            if (found.alternative) row.alternative = true;
            if (clicking) {
              // Re-evaluate the busy state on each Playwright actionability check.
              locator = locator.and(
                page.locator(':not([aria-busy="true"], [aria-busy="true"] *)'),
              );
            }
          }
          if (liveView && locator) {
            await moveLiveCursor(liveView, page, locator, a);
          }
          page.setDefaultTimeout(remaining());
          if (a === "Flujo") {
            const f = d.flows.find((x) => x.id === step.target);
            if (!f) throw Error("Flujo inexistente");
            const isLeadingFlow = depth === 0 && step === leadingFlowStep;
            if (isLeadingFlow && cachedSession) {
              await page.goto(cachedSession.finalUrl, {
                waitUntil: "domcontentloaded",
                timeout: navigationTimeout,
              });
              const landed = new URL(page.url());
              const expected = new URL(cachedSession.finalUrl);
              if (
                landed.origin === expected.origin &&
                landed.pathname === expected.pathname
              ) {
                row.target = f.name + " (sesión reutilizada)";
                row.status = "Incluido";
                row.ms = Date.now() - t;
                continue;
              }
              await clearSession(leadingFlowKey);
              cachedSession = null;
            }
            row.target = f.name;
            row.status = "Incluido";
            await steps(f.steps, depth + 1);
            if (
              isLeadingFlow &&
              leadingFlowKey &&
              new URL(page.url()).origin === base.origin
            ) {
              await saveSession(leadingFlowKey, ctx, page.url());
            }
            continue;
          }
          await executeStep({
            page,
            step,
            value: v,
            locator,
            row,
            projectId: job.projectId,
            files: d.files,
            remaining,
            stepTimeout,
            navigationTimeout,
            captureTimeout,
            resolveUrl: url,
            makeFile: file,
          });
          previousClick = clicking
            ? row.target || "el control anterior"
            : undefined;
          row.ms = Date.now() - t;
          row.status = "Exitosa";
        }
      }
      await steps(item.steps);
      if (
        kind === "flows" &&
        item.id &&
        new URL(page.url()).origin === base.origin
      ) {
        const selfFlowKey = getSessionKey({
          projectId: job.projectId,
          envId: d.env.id,
          envOrigin: base.origin,
          flow: item,
        });
        await saveSession(selfFlowKey, ctx, page.url());
      }
      if (recording) {
        result.captured = structuredClone(item.steps);
        result.ready = true;
        await update();
        let localRev = result.rev || 0;
        let syncedLength = result.captured.length;
        await record(page, {
          origin: base.origin,
          env: d.env,
          files: d.files,
          steps: result.captured,
          control: async (changed) => {
            const jobState = await store.job.findUnique({
              where: { id },
              select: { status: true, result: true },
            });
            if (
              !jobState ||
              (jobState.status !== "En curso" && jobState.status !== "Pausada")
            )
              return "stop";
            const remoteRev = jobState.result?.rev || 0;
            if (remoteRev !== localRev) {
              const remoteCaptured = Array.isArray(jobState.result?.captured)
                ? jobState.result.captured
                : [];
              const unsynced = result.captured.slice(syncedLength);
              result.captured.splice(
                0,
                result.captured.length,
                ...remoteCaptured,
                ...unsynced,
              );
              syncedLength = remoteCaptured.length;
              localRev = remoteRev;
              result.rev = localRev;
              changed = unsynced.length > 0;
            }
            if (changed) {
              await update();
              syncedLength = result.captured.length;
            }
            return jobState.status === "Pausada" ? "pause" : "play";
          },
        });
      }
    } catch (e) {
      ok = false;
      if (recording) result.error = message(e);
      if (row) {
        row.status = "Fallida";
        row.error = message(e);
        if (/varios elementos posibles|strict mode violation/.test(row.error)) {
          row.diagnostic =
            "Hay varias coincidencias. Revisa el elemento y el contenedor de este paso.";
        } else if (previousClick && /timeout/i.test(row.error)) {
          row.diagnostic =
            "Tras el clic en «" +
            previousClick +
            "», el siguiente paso no se completó a tiempo. Comprueba en la captura si apareció el contenido esperado.";
        }
      } else throw e;
    } finally {
      try {
        if (row && page && !page.isClosed() && !stopped) {
          if (s.shot && row.action !== "Captura" && !row.shot) {
            const shot = file("png");
            try {
              await page.screenshot({
                path: "storage/" + shot,
                timeout: captureTimeout,
              });
              row.shot = shot;
            } catch (error) {
              row.captureWarning =
                error.name === "TimeoutError"
                  ? "La captura final superó el límite de " +
                    captureTimeout +
                    " ms."
                  : "No se pudo guardar la captura final.";
            }
          }
          if (s.trace) {
            const trace = file("zip");
            await ctx.tracing.stop({ path: "storage/" + trace });
            row.trace = trace;
          }
        }
      } finally {
        await ctx.close().catch(() => {});
        if (shared) activeContext = undefined;
      }
      if (row && s.video && !stopped && page?.video()) {
        const video = file("webm");
        await fs.rename(await page.video().path(), "storage/" + video);
        row.video = video;
      }
      if (liveView?.setStatus) liveView.setStatus(ok ? "passed" : "failed");
    }
    return ok;
  }
  try {
    if (
      JSON.stringify([d.item, d.flows, d.cases]).includes("{{SECRET_PASSWORD}}")
    ) {
      const p = await store.project.findUniqueOrThrow({
        where: { id: job.projectId },
      });
      const current = p.data.envs.find((e) => e.id === d.env.id);
      if (!current || new URL(current.url).origin !== base.origin)
        throw Error("El entorno ha cambiado. Vuelve a ejecutar la prueba.");
      if (current.protectedPassword)
        password = await readPassword(current.protectedPassword);
      s.trace = false;
    }
    if (!shared)
      browser = await { chromium, firefox, webkit }[s.browser].launch({
        headless: !recording,
        slowMo: bound(s.slow, 0, 2000),
        args: [],
      });
    if (!recording && s.visible) {
      viewer = batch
        ? await batch.viewer()
        : await chromium.launch({ headless: false });
    }
    const queue = [d.item];
    const slots = concurrency(s, queue.length);
    await Promise.all(
      Array.from({ length: slots }, async (_, index) => {
        const placement = {
          index: batch?.index ?? index,
          count: batch?.count ?? slots,
          layout: s.windowLayout,
        };
        while (queue.length && !stopped) {
          const item = queue.shift();
          if (!item?.steps.some((x) => x.enabled !== false))
            throw Error("Caso vacío o eliminado");
          for (let n = 0; n <= bound(s.retries, 0, 3) && !stopped; n++) {
            if (await run(item, n + 1, placement)) break;
            if (n + 1 > bound(s.retries, 0, 3)) failed = true;
          }
        }
      }),
    );
  } catch (e) {
    failed = true;
    result.error = message(e);
  } finally {
    clearInterval(timer);
    if (!batch) await viewer?.close().catch(() => {});
    if (!shared) await browser?.close().catch(() => {});
    if (savedHostWindows.length) await restoreHostWindows(savedHostWindows);
    sample();
    await update(failed ? "Fallida" : recording ? "Lista" : "Exitosa");
  }
}

async function runPending(job, batch, store = db) {
  const { count } = await store.job.updateMany({
    where: { id: job.id, status: "Pendiente" },
    data: { status: "En curso" },
  });
  if (count) await execute(job, store, batch);
}

async function runSelection(first, store = db) {
  const { batchId, settings } = first.payload;

  const jobs = await store.job.findMany({
    where: {
      projectId: first.projectId,
      kind: "cases",
      status: "Pendiente",
      payload: { path: "$.batchId", equals: batchId },
    },
    orderBy: { id: "asc" },
    select: { id: true },
  });
  const limit = concurrency(
    first.payload.automatic ? { ...settings, parallel: "auto" } : settings,
    jobs.length,
  );
  let sharedViewer;
  let gridViewer;
  const viewer = () => (sharedViewer ??= chromium.launch({ headless: false }));
  const hostState = { docked: false, saved: [] };
  const claimHostDock = () => {
    if (hostState.docked) return false;
    hostState.docked = true;
    return true;
  };
  const saveHost = (saved) => {
    if (!hostState.saved.length) hostState.saved = saved;
  };
  if (settings.visible && limit > 1) {
    try {
      gridViewer = await openGridViewer(await viewer(), limit);
      hostState.docked = true;
      const saved = await arrangeRecordingWindows(gridViewer.page, {
        index: 0,
        count: 1,
        dockHost: true,
      });
      if (saved.length) hostState.saved = saved;
    } catch (error) {
      console.warn("No se pudo abrir el visor en grilla:", error.message);
      gridViewer = undefined;
      hostState.docked = false;
    }
  }
  // A selection has one browser configuration. Share the launch promise,
  // but always create a fresh context for each case and retry.
  let sharedBrowser;
  function headless() {
    if (!sharedBrowser) {
      const engine = { chromium, firefox, webkit }[settings.browser];
      sharedBrowser = engine
        .launch({
          headless: true,
          slowMo: bound(settings.slow, 0, 2000),
        })
        .then(
          (browser) => {
            browser.once("disconnected", () => {
              sharedBrowser = undefined;
            });
            return browser;
          },
          (error) => {
            sharedBrowser = undefined;
            throw error;
          },
        );
    }
    return sharedBrowser;
  }
  try {
    await Promise.all(
      Array.from({ length: limit }, async (_, index) => {
        while (jobs.length) {
          const { id } = jobs.shift();
          try {
            const job = await store.job.findUnique({ where: { id } });
            if (job) {
              job.result.parallel = limit;
              await runPending(
                job,
                {
                  index,
                  count: limit,
                  viewer,
                  headless,
                  gridViewer,
                  claimHostDock,
                  saveHost,
                },
                store,
              );
            }
          } catch (error) {
            console.error(error.message);
            await store.job
              .updateMany({
                where: { id, status: "En curso" },
                data: { status: "Interrumpida" },
              })
              .catch((e) => console.error(e.message));
          }
        }
      }),
    );
  } finally {
    await gridViewer?.close().catch(() => {});
    await sharedBrowser?.then((browser) => browser.close()).catch(() => {});
    await sharedViewer?.then((browser) => browser.close()).catch(() => {});
    if (hostState.saved.length) await restoreHostWindows(hostState.saved);
  }
}

async function main() {
  await fs.mkdir("storage", { recursive: true });
  await db.job.updateMany({
    where: { status: { in: ["En curso", "Pausada", "Finalizando"] } },
    data: { status: "Interrumpida" },
  });
  let nextCleanup = 0;
  for (;;) {
    if (Date.now() > nextCleanup) {
      nextCleanup = Date.now() + 3600000;
      await expireEvidence(db).catch((e) => console.error(e.message));
    }
    try {
      const job = await db.job.findFirst({
        where: { status: "Pendiente" },
        orderBy: { id: "asc" },
      });
      if (!job) await sleep(600);
      else if (
        job.kind === "cases" &&
        job.payload.batchId &&
        (!job.payload.settings.visible ||
          job.payload.automatic ||
          job.payload.settings.parallel > 1)
      )
        await runSelection(job);
      else await runPending(job);
    } catch (e) {
      console.error(e.message);
      await sleep(2500);
    }
  }
}

if (require.main === module) main();
module.exports = { execute, runSelection };
