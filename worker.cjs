const { trackResources } = require("./server/engine/resource-sampler.cjs");
const { concurrency } = require("./server/engine/concurrency.cjs");
const { createValueResolver } = require("./server/engine/generated-values.cjs");
const { readPassword } = require("./server/engine/credentials.cjs");
const { PrismaClient } = require("@prisma/client");
const { chromium, firefox, webkit, expect } = require("@playwright/test");
const { record } = require("./server/engine/recorder.cjs");
const { resolveLocator, trackReadiness } = require("./server/engine/step-locator.cjs");
const fs = require("node:fs/promises");
const { randomUUID } = require("node:crypto");
const { execFile } = require("node:child_process");
const {
  openLiveView,
  openGridViewer,
  moveLiveCursor,
} = require("./server/engine/live-view.cjs");
const db = new PrismaClient();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const bound = (v, min, max) => Math.max(min, Math.min(max, Number(v) || 0));
async function arrangeRecordingWindows(page, { index = 0, count = 1, dockHost = true } = {}) {
  if (process.platform !== "win32") return [];
  const marker = randomUUID();
  const originalTitle = await page.title().catch(() => "");
  const safeIndex = Math.max(0, Number(index) || 0);
  const safeCount = Math.max(1, Number(count) || 1);
  const dockFlag = dockHost ? "$true" : "$false";
  await page.evaluate((title) => (document.title = title), marker).catch(() => {});
  const script = `
Add-Type -AssemblyName System.Windows.Forms
Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public class TestoraWin {
  [StructLayout(LayoutKind.Sequential)]
  public struct RECT { public int Left, Top, Right, Bottom; }
  public delegate bool Callback(IntPtr hWnd, IntPtr data);
  [DllImport("user32.dll")] public static extern bool EnumWindows(Callback cb, IntPtr data);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int size);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
  [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr hWnd, int attr, out RECT value, int size);
  public static void PlaceExact(IntPtr hWnd, IntPtr after, int x, int y, int width, int height) {
    ShowWindow(hWnd, 9);
    SetWindowPos(hWnd, after, x, y, width, height, 0x0040);
    RECT wr, er;
    if (!GetWindowRect(hWnd, out wr) || DwmGetWindowAttribute(hWnd, 9, out er, Marshal.SizeOf(typeof(RECT))) != 0) return;
    int padL = er.Left - wr.Left;
    int padT = er.Top - wr.Top;
    int padR = wr.Right - er.Right;
    int padB = wr.Bottom - er.Bottom;
    SetWindowPos(hWnd, after, x - padL, y - padT, width + padL + padR, height + padT + padB, 0x0040);
  }
  public static IntPtr Find(string marker) {
    IntPtr result = IntPtr.Zero;
    var text = new StringBuilder(256);
    EnumWindows((hWnd, data) => {
      if (GetWindowText(hWnd, text, text.Capacity) == 0 || !text.ToString().Contains(marker)) return true;
      result = hWnd;
      return false;
    }, IntPtr.Zero);
    return result;
  }
}
"@
$area = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
$leftAreaW = [int][Math]::Floor($area.Width * 0.70)
$rightX = $area.X + $leftAreaW
$rightW = $area.Width - $leftAreaW
$count = ${safeCount}
$index = ${safeIndex}
$cols = [int][Math]::Ceiling([Math]::Sqrt($count))
$rows = [int][Math]::Ceiling($count / $cols)
$col = $index % $cols
$row = [int][Math]::Floor($index / $cols)
$cellW = [int][Math]::Floor($leftAreaW / $cols)
$cellH = [int][Math]::Floor($area.Height / $rows)
$winX = $area.X + $col * $cellW
$winY = $area.Y + $row * $cellH
$winW = if ($col -eq ($cols - 1)) { $leftAreaW - ($cols - 1) * $cellW } else { $cellW }
$winH = if ($row -eq ($rows - 1)) { $area.Height - ($rows - 1) * $cellH } else { $cellH }
$saved = @()
for ($i = 0; $i -lt 10; $i++) {
  $h = [TestoraWin]::Find('${marker}')
  if ($h -ne [IntPtr]::Zero) {
    if (${dockFlag}) {
      $hostWins = Get-Process | Where-Object { $_.MainWindowHandle -ne 0 -and $_.Path -notlike '*ms-playwright*' -and $_.MainWindowTitle -like '*Testing Playwright*' }
      foreach ($hw in $hostWins) {
        $hh = $hw.MainWindowHandle
        $rect = New-Object TestoraWin+RECT
        $zoomed = [TestoraWin]::IsZoomed($hh)
        if ([TestoraWin]::GetWindowRect($hh, [ref]$rect)) {
          $saved += [pscustomobject]@{
            hwnd = $hh.ToInt64()
            maximized = [bool]$zoomed
            left = $rect.Left
            top = $rect.Top
            width = $rect.Right - $rect.Left
            height = $rect.Bottom - $rect.Top
          }
        }
        [TestoraWin]::PlaceExact($hh, [IntPtr]::Zero, $rightX, $area.Y, $rightW, $area.Height)
      }
    }
    [TestoraWin]::PlaceExact($h, [IntPtr](-1), $winX, $winY, $winW, $winH)
    [TestoraWin]::SetWindowPos($h, [IntPtr](-2), 0, 0, 0, 0, 0x0003) | Out-Null
    [TestoraWin]::SetForegroundWindow($h) | Out-Null
    break
  }
  Start-Sleep -Milliseconds 50
}
if ($saved.Count -gt 0) {
  ConvertTo-Json -InputObject @($saved) -Compress
}`;
  const encoded = Buffer.from(script, "utf16le").toString("base64");
  try {
    return await new Promise((resolve) => {
      execFile(
        "powershell.exe",
        [
          "-NoProfile",
          "-NonInteractive",
          "-WindowStyle",
          "Hidden",
          "-EncodedCommand",
          encoded,
        ],
        { windowsHide: true, timeout: 5000 },
        (error, stdout) => {
          if (error || !stdout?.trim()) return resolve([]);
          try {
            const parsed = JSON.parse(stdout.trim());
            resolve(Array.isArray(parsed) ? parsed : []);
          } catch {
            resolve([]);
          }
        },
      );
    });
  } finally {
    await page
      .evaluate((title) => (document.title = title), originalTitle)
      .catch(() => {});
  }
}
async function restoreHostWindows(saved) {
  if (process.platform !== "win32" || !saved.length) return;
  const entries = saved
    .filter((w) =>
      [w.hwnd, w.left, w.top, w.width, w.height].every(Number.isSafeInteger),
    )
    .map(
      (w) =>
        `@{ hwnd = [IntPtr]::new(${w.hwnd}); maximized = $${Boolean(w.maximized)}; left = ${w.left}; top = ${w.top}; width = ${w.width}; height = ${w.height} }`,
    );
  if (!entries.length) return;
  const script = `
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class TestoraRestore {
  [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);
}
"@
foreach ($w in @(${entries.join(", ")})) {
  if (-not [TestoraRestore]::IsWindow($w.hwnd)) { continue }
  if ($w.maximized) {
    [TestoraRestore]::ShowWindow($w.hwnd, 3) | Out-Null
  } else {
    [TestoraRestore]::ShowWindow($w.hwnd, 9) | Out-Null
    [TestoraRestore]::SetWindowPos($w.hwnd, [IntPtr]::Zero, $w.left, $w.top, $w.width, $w.height, 0x0040) | Out-Null
  }
  [TestoraRestore]::SetForegroundWindow($w.hwnd) | Out-Null
}`;
  const encoded = Buffer.from(script, "utf16le").toString("base64");
  await new Promise((resolve) => {
    execFile(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-WindowStyle",
        "Hidden",
        "-EncodedCommand",
        encoded,
      ],
      { windowsHide: true, timeout: 5000 },
      () => resolve(),
    );
  });
}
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
    const ctx = await browser.newContext({
      viewport: recording
        ? null
        : {
            width: bound(s.width, 320, 2560),
            height: bound(s.height, 400, 1600),
          },
      serviceWorkers: "block",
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
          const check = expect.configure({ timeout: remaining() });
          const l = () => locator;
          switch (a) {
            case "Flujo": {
              const f = d.flows.find((x) => x.id === step.target);
              if (!f) throw Error("Flujo inexistente");
              row.target = f.name;
              row.status = "Incluido";
              await steps(f.steps, depth + 1);
              continue;
            }
            case "Navegar":
              await page.goto(url(v), {
                waitUntil: "domcontentloaded",
                timeout: step.timeout ? stepTimeout : navigationTimeout,
              });
              break;
            case "Clic":
              await l().click();
              break;
            case "Doble clic":
              await l().dblclick();
              break;
            case "Escribir":
              if (String(step.value).includes("{{SECRET_PASSWORD}}")) {
                const input = l().and(page.locator('input[type="password"]'));
                await input.fill(v);
              } else if (step.generate || step.reuse) {
                const input = l();
                if (
                  await input.evaluate((el) =>
                    el.matches(
                      'input[type=password], [autocomplete*="password"], [autocomplete="one-time-code"]',
                    ),
                  )
                )
                  throw Error(
                    "No se permite generar datos en un campo de contraseña.",
                  );
                await input.fill(v);
              } else await l().fill(v);
              break;
            case "Limpiar":
              await l().clear();
              break;
            case "Seleccionar":
              await l().selectOption(v);
              break;
            case "Marcar":
              await l().check();
              break;
            case "Desmarcar":
              await l().uncheck();
              break;
            case "Pasar cursor":
              await l().hover();
              break;
            case "Tecla":
              await l().press(v);
              break;
            case "Desplazar":
              await l().scrollIntoViewIfNeeded();
              break;
            case "Archivo":
              if (step.fileId) {
                const file = d.files?.find((f) => f.id === step.fileId);
                if (!file || !/^[a-f0-9-]{36}$/.test(file.key))
                  throw Error("Archivo de prueba no disponible");
                row.target += " · " + file.name;
                const buffer = await fs.readFile(
                  "storage/uploads/" + job.projectId + "/" + file.key,
                );
                await l().setInputFiles({
                  name: file.originalName,
                  mimeType: file.mimeType,
                  buffer,
                });
                break;
              }
              throw Error("Selecciona un archivo de prueba");
            case "Visible":
              await check(l()).toBeVisible();
              break;
            case "Oculto":
              await check(l()).toBeHidden();
              break;
            case "Texto exacto":
              await check(l()).toHaveText(v);
              break;
            case "Contiene":
              await check(l()).toContainText(v);
              break;
            case "Valor":
              await check(l()).toHaveValue(v);
              break;
            case "Habilitado":
              await check(l()).toBeEnabled();
              break;
            case "Deshabilitado":
              await check(l()).toBeDisabled();
              break;
            case "Obligatorio":
              await check(l()).toHaveJSProperty("required", true);
              break;
            case "Sin marcar":
              await check(l()).not.toBeChecked();
              break;
            case "Marcado":
              await check(l()).toBeChecked();
              break;
            case "Cantidad":
              await check(l()).toHaveCount(Number(v));
              break;
            case "URL":
              await check(page).toHaveURL(url(v));
              break;
            case "Título":
              await check(page).toHaveTitle(v);
              break;
            case "Captura": {
              const shot = file("png");
              await page.screenshot({
                path: "storage/" + shot,
                timeout: step.timeout ? stepTimeout : captureTimeout,
              });
              row.shot = shot;
              break;
            }
            default:
              throw Error("Acción desconocida");
          }
          previousClick = clicking
            ? row.target || "el control anterior"
            : undefined;
          row.ms = Date.now() - t;
          row.status = "Exitosa";
        }
      }
      await steps(item.steps);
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
async function expire() {
  for (const p of await db.project.findMany()) {
    const days = p.data.settings.retention;
    if (!days || days < 1) continue;
    const old = await db.job.findMany({
      where: {
        projectId: p.id,
        kind: { not: "record" },
        created: { lt: new Date(Date.now() - days * 86400000) },
        status: { notIn: ["Pendiente", "En curso"] },
      },
      select: { id: true, result: true },
    });
    for (const { id, result } of old) {
      if (result.expired) continue;
      for (const row of result.steps)
        for (const key of ["shot", "trace", "video"]) {
          const file = row[key];
          if (
            file &&
            /^\d+-[\da-f-]+\.(png|zip|webm)$/.test(file) &&
            file.startsWith(id + "-")
          ) {
            await fs.rm("storage/" + file, { force: true });
            delete row[key];
          }
        }
      result.expired = true;
      await db.job.update({ where: { id }, data: { result } });
    }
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
      await expire().catch((e) => console.error(e.message));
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
