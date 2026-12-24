const { test, expect } = require("@playwright/test");
const { PrismaClient } = require("@prisma/client");
const http = require("node:http");

for (const parallel of [1, 2]) {
  test(`Selección headless ×${parallel} reutiliza Chromium y aísla los casos`, async () => {
    const { runSelection } = require("../worker.cjs");
    const { chromium } = require("@playwright/test");
    const { mock } = require("node:test");
    const launch = mock.method(chromium, "launch");
    const jobs = [];
    let waiting,
      firstLoading = false,
      attempts = 0,
      cancelled = false;
    const server = http.createServer((req, res) => {
      if (parallel === 2 && req.url === "/1") {
        firstLoading = true;
        res.on("close", () => {
          cancelled = true;
          waiting?.();
        });
        return;
      }
      const respond = () => {
        const retry = req.url === "/3" && ++attempts === 1;
        res.setHeader("Content-Type", "text/html");
        res.end(`<script>
          if (${retry}) {
            document.cookie = 'user=old;path=/';
            localStorage.user = 'old';
          } else if (!document.cookie && !localStorage.user) {
            document.cookie = 'user=' + location.pathname + ';path=/';
            localStorage.user = location.pathname;
          }
          document.title = document.cookie + ':' + localStorage.user;
        </script>`);
      };
      if (parallel === 2 && req.url === "/2" && !cancelled) waiting = respond;
      else respond();
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    for (const id of [1, 2, 3])
      jobs.push({
        id,
        kind: "cases",
        projectId: 1,
        status: "Pendiente",
        result: { steps: [] },
        payload: {
          batchId: "headless",
          settings: {
            browser: "chromium",
            parallel,
            width: 800,
            height: 600,
            timeout: 2000,
            navigationTimeout: 5000,
            retries: id === 3 ? 1 : 0,
          },
          env: { vars: "", url: "http://127.0.0.1:" + server.address().port },
          item: {
            id,
            name: String(id),
            steps: [
              { action: "Navegar", value: "/" + id },
              { action: "Título", value: `user=/${id}:/${id}`, timeout: 750 },
            ],
          },
        },
      });
    const store = {
      job: {
        findMany: async () => jobs.map(({ id }) => ({ id })),
        findUnique: async ({ where, select }) => {
          const job = jobs[where.id - 1];
          if (select?.status && job.id === 1 && firstLoading && waiting)
            job.status = "Detenida";
          return job;
        },
        updateMany: async ({ where, data }) => {
          const job = jobs[where.id - 1];
          if (job.status !== where.status) return { count: 0 };
          job.status = data.status;
          return { count: 1 };
        },
      },
    };
    try {
      await runSelection(jobs[0], store);
      expect(jobs.map((job) => job.status)).toEqual([
        parallel === 2 ? "Detenida" : "Exitosa",
        "Exitosa",
        "Exitosa",
      ]);
      expect(cancelled).toBe(parallel === 2);
      expect(attempts).toBe(2);
      expect(launch.mock.callCount()).toBe(1);
      const browser = await launch.mock.calls[0].result;
      expect(browser.isConnected()).toBe(false);
    } finally {
      launch.mock.restore();
      server.closeAllConnections();
      server.close();
    }
  });
}

const { capacity, concurrency } = require("../server/engine/concurrency.cjs");
const { centerTestWindow } = require("../server/engine/test-window.cjs");
const { openLiveView, streamProfile } = require("../server/engine/live-view.cjs");

test("El visor ajusta los FPS y la calidad según el paralelismo", () => {
  for (const [count, fps, quality] of [
    [1, 30, 80],
    [2, 20, 80],
    [3, 15, 75],
    [4, 15, 75],
    [5, 10, 70],
    [8, 10, 70],
    [9, 5, 65],
    [32, 5, 65],
  ]) {
    expect(streamProfile(count)).toEqual({ fps, quality });
  }
});

test("Dos visores CDP en mosaico mantienen imágenes y clics independientes", async ({
  playwright,
}) => {
  test.skip(process.platform !== "win32", "Ventanas de escritorio de Windows");
  const source = await playwright.chromium.launch();
  const viewer = await playwright.chromium.launch({ headless: false });
  try {
    const pair = await Promise.all(
      [0, 1].map(async (index) => {
        const page = await source.newPage({
          viewport: { width: 1920, height: 1080 },
        });
        const original = page.screenshot.bind(page);
        let polls = 0;
        page.screenshot = (...args) => {
          polls++;
          return original(...args);
        };
        const view = await openLiveView(viewer, page, String(index), {
          index,
          count: 2,
        });
        await page.setContent(`<body style="background:${index ? "blue" : "red"}">
        <button style="position:fixed;right:0;bottom:0" onclick="document.body.style.background='lime'">Cambiar</button>`);
        const color = () =>
          view.evaluate(() => {
            const img = document.images[0];
            if (!img.naturalWidth) return -1;
            const ctx = document.createElement("canvas").getContext("2d");
            ctx.drawImage(img, 0, 0);
            const rgb = [...ctx.getImageData(5, 5, 1, 1).data].slice(0, 3);
            return rgb.findIndex((c) => c > 230);
          });
        await expect.poll(color).toBe(index ? 2 : 0);
        return { view, page, color, original, polls: () => polls };
      }),
    );
    const [a, b] = pair;
    const left = await a.view.evaluate(() => screenX + outerWidth);
    expect(left).toBeLessThanOrEqual(
      (await b.view.evaluate(() => screenX)) + 1,
    );
    await a.page.getByText("Cambiar").click({ timeout: 2000 });
    await expect.poll(a.color).toBe(1);
    expect(await b.color()).toBe(2);
    const png = await a.original();
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1920, 1080]);
    expect(a.polls() + b.polls()).toBe(0);
  } finally {
    await viewer.close();
    await source.close();
  }
});

for (const engine of ["chromium", "firefox", "webkit"]) {
  test(`El visor mantiene el botón de escritorio en ${engine}`, async ({
    playwright,
  }) => {
    test.skip(
      process.platform !== "win32",
      "Ventanas de escritorio de Windows",
    );
    const source = await playwright[engine].launch();
    let viewer;
    try {
      viewer = await playwright.chromium.launch({ headless: false });
      const page = await source.newPage({
        viewport: { width: 1920, height: 1080 },
      });
      const view = await openLiveView(viewer, page, "Clientes");
      await page.setContent(`<style>
        button { position:fixed; bottom:0; right:0 }
        @media (max-width:1500px) { button { display:none } }
      </style><button onclick="this.textContent='Listo'">Clientes</button>`);
      const session = await view.context().newCDPSession(view);
      const { windowId } = await session.send("Browser.getWindowForTarget");
      await session.send("Browser.setWindowBounds", {
        windowId,
        bounds: { width: 800, height: 600 },
      });
      await expect
        .poll(() => view.evaluate(() => innerWidth))
        .toBeLessThan(900);
      const img = view.locator("img");
      await expect(img).toHaveCSS("object-fit", "contain");
      if (engine === "chromium") {
        const checkSize = async () => {
          const scale = await view.evaluate(() =>
            Math.min(innerWidth / 1920, innerHeight / 1080, 1),
          );
          await expect
            .poll(() =>
              img.evaluate(
                (el, scale) =>
                  Math.max(
                    Math.abs(el.naturalWidth - 1920 * scale),
                    Math.abs(el.naturalHeight - 1080 * scale),
                  ),
                scale,
              ),
            )
            .toBeLessThanOrEqual(2);
        };
        await checkSize();
        await session.send("Browser.setWindowBounds", {
          windowId,
          bounds: { width: 1050, height: 530 },
        });
        await expect
          .poll(() => view.evaluate(() => innerWidth))
          .toBeGreaterThan(900);
        await checkSize();
      } else {
        await expect(img).toHaveJSProperty("naturalWidth", 1920);
        await expect(img).toHaveJSProperty("naturalHeight", 1080);
      }
      expect(await page.evaluate(() => [innerWidth, innerHeight])).toEqual([
        1920, 1080,
      ]);
      await page.getByText("Clientes").click({ timeout: 2000 });
      await view.close();
      await expect(page.getByText("Listo")).toBeVisible();
    } finally {
      await viewer?.close();
      await source.close();
    }
  });
}

test("Centrar una prueba visible respeta otras ventanas y permite redimensionar", async ({
  playwright,
}) => {
  test.skip(process.platform !== "win32", "Ventanas de escritorio de Windows");
  const browser = await playwright.chromium.launch({ headless: false });
  try {
    const host = await browser.newPage({ viewport: null });
    const page = await browser.newPage({ viewport: null });
    const geometry = () =>
      host.evaluate(() => [screenX, screenY, outerWidth, outerHeight]);
    const before = await geometry();
    await centerTestWindow(page, "chromium");
    await expect
      .poll(() =>
        page.evaluate(() => {
          const s = screen;
          return (
            Math.abs(outerWidth - s.availWidth * 0.85) <= 1 &&
            Math.abs(outerHeight - s.availHeight * 0.85) <= 1 &&
            Math.abs(screenX - s.availLeft - (s.availWidth - outerWidth) / 2) <=
              1 &&
            Math.abs(
              screenY - s.availTop - (s.availHeight - outerHeight) / 2,
            ) <= 1
          );
        }),
      )
      .toBe(true);
    const width = await page.evaluate(() => innerWidth);
    const session = await page.context().newCDPSession(page);
    const { windowId, bounds } = await session.send(
      "Browser.getWindowForTarget",
    );
    await session.send("Browser.setWindowBounds", {
      windowId,
      bounds: { width: bounds.width - 100 },
    });
    await expect.poll(() => page.evaluate(() => innerWidth)).toBe(width - 100);
    expect(await geometry()).toEqual(before);
  } finally {
    await browser.close();
  }
});

test("El límite se adapta a CPU, memoria, video y número de pruebas", () => {
  const gib = 2 ** 30;
  expect(capacity({}, 8, 8 * gib)).toBe(4);
  expect(capacity({}, 8, 2 * gib)).toBe(1);
  expect(capacity({}, 1, 0)).toBe(1);
  expect(capacity({ visible: true }, 8, 8 * gib)).toBe(2);
  expect(capacity({ video: true }, 8, 8 * gib)).toBe(2);
  expect(capacity({ video: true, visible: true }, 8, 8 * gib)).toBe(1);
  expect(concurrency({ parallel: 8 }, 10)).toBe(8);
  expect(concurrency({ parallel: 16 }, 3)).toBe(3);
  expect(concurrency({ parallel: "auto" }, 1)).toBe(1);
});

test("Ajustes del proyecto y ejecución de selecciones", async ({ page }) => {
  test.setTimeout(60000);
  const db = new PrismaClient();
  let active = 0,
    peak = 0;
  const server = http.createServer((req, res) => {
    if (req.url !== "/") return res.end();
    peak = Math.max(peak, ++active);
    setTimeout(() => {
      active--;
      res.end("OK");
    }, 1200);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const project = await db.project.create({
    data: {
      name: "QA opciones de ejecución",
      data: {
        envs: [
          {
            id: "local",
            name: "Local",
            url: "http://127.0.0.1:" + server.address().port,
            vars: "",
          },
        ],
        cases: ["A", "B", "C"].map((id) => ({
          id,
          name: id,
          steps: [{ action: "Navegar", value: "/" }],
        })),
        flows: [],
        settings: {
          browser: "chromium",
          width: 1280,
          height: 800,
          timeout: 8000,
          slow: 0,
          parallel: 1,
          retries: 0,
          shot: false,
        },
      },
    },
  });
  const where = { projectId: project.id };
  try {
    await page.addInitScript(
      (id) => (localStorage.project = String(id)),
      project.id,
    );
    await page.goto("http://127.0.0.1:3000");
    const summary = page.getByRole("button", {
      name: "Configurar ejecución del proyecto",
    });
    const mode = page.getByRole("combobox", { name: "Modo de ejecución" });
    const browser = page.getByRole("combobox", {
      name: "Navegador",
      exact: true,
    });
    const visible = page.getByRole("switch", { name: "Mostrar navegador" });
    await expect(mode).toContainText("Secuencial");
    for (const name of ["Firefox", "WebKit", "Chromium"]) {
      await browser.click();
      await page.getByRole("option", { name, exact: true }).click();
      await expect(browser).toContainText(name);
      await expect(browser).toBeEnabled();
    }
    const track = visible.locator(".runTrack");
    const thumb = track.locator("span");
    const offColor = await track.evaluate(
      (el) => getComputedStyle(el).backgroundColor,
    );
    await track.click();
    await expect(visible).toBeChecked();
    await expect(track).not.toHaveCSS("background-color", offColor);
    await expect(thumb).toHaveCSS("transform", "matrix(1, 0, 0, 1, 12, 0)");
    await expect(visible).toBeEnabled();
    await page.reload();
    await expect(visible).toBeChecked();
    await visible.click();
    await expect(visible).not.toBeChecked();
    await expect(track).toHaveCSS("background-color", offColor);
    await expect(thumb).toHaveCSS("transform", "none");
    for (const limit of [2, 1]) {
      peak = 0;
      await page.setViewportSize({
        width: limit === 2 ? 375 : 1280,
        height: 760,
      });
      await mode.click();
      await page
        .getByRole("option", {
          name: limit === 2 ? "Paralelo ×2" : "Secuencial",
        })
        .click();
      await expect(mode).toContainText(
        limit === 2 ? "Paralelo ×2" : "Secuencial",
      );
      await summary.click();
      const dialog = page.getByRole("dialog");
      await expect(
        dialog.getByRole("spinbutton", { name: "Ancho px" }),
      ).toBeHidden();
      await expect(dialog.getByRole("combobox")).toHaveCount(0);
      await dialog.getByText("Opciones avanzadas").click();
      await expect(
        dialog.getByRole("spinbutton", { name: "Ancho px" }),
      ).toBeVisible();
      await expect(
        dialog.getByRole("spinbutton", { name: "Navegación ms" }),
      ).toHaveValue("30000");
      await expect(
        dialog.getByRole("spinbutton", { name: "Captura ms" }),
      ).toHaveValue("10000");
      const layout = dialog.getByLabel("Ventanas en paralelo");
      await expect(layout).toHaveValue(limit === 2 ? "tile" : "cascade");
      if (limit === 2) await layout.selectOption("cascade");
      expect(
        await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth),
      ).toBe(true);
      await dialog
        .getByRole("button", { name: "Guardar", exact: true })
        .click();
      await expect(dialog).toBeHidden();
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.reload();
      await expect(mode).toContainText(
        limit === 2 ? "Paralelo ×2" : "Secuencial",
      );
      await page.getByLabel("Seleccionar todas las pruebas visibles").check();
      await page.getByText("Ejecutar seleccionadas").click();
      await expect
        .poll(() => db.job.count({ where: { ...where, status: "Exitosa" } }), {
          timeout: 18000,
        })
        .toBe(limit === 2 ? 3 : 6);
      expect(peak).toBe(limit);
      await page.reload();
    }
    await mode.click();
    await page.getByRole("option", { name: "Personalizado" }).click();
    await page.getByLabel(/Pruebas simultáneas/).fill("5");
    await page.getByRole("button", { name: "Aplicar" }).click();
    await expect(mode).toContainText("Paralelo ×5");
    await page.route("**/api?capacity*", (route) =>
      route.fulfill({ json: { recommended: 1 } }),
    );
    await page.getByLabel("Seleccionar todas las pruebas visibles").check();
    await expect(page.locator(".capacityWarning")).toContainText(
      "servidor recomienda 1",
    );
    await page.getByRole("button", { name: "Usar automático" }).click();
    await expect(mode).toContainText("Automático ×1");
    await expect(page.locator(".capacityWarning")).toHaveCount(0);
    await page.unroute("**/api?capacity*");
    await mode.click();
    const auto = page.getByRole("option", { name: /Automático ×[1-9]/ });
    await expect(auto).toContainText("Recomendado");
    await auto.click();
    await expect(mode).toContainText(/Automático ×[1-9]/);
    await page.reload();
    await expect(mode).toContainText(/Automático ×[1-9]/);
    await page.getByLabel("Seleccionar A", { exact: true }).check();
    await expect(mode).toContainText("Automático ×1");
    await page.getByLabel("Seleccionar todas las pruebas visibles").check();
    await page.getByText("Ejecutar seleccionadas").click();
    await expect
      .poll(() => db.job.count({ where: { ...where, status: "Exitosa" } }), {
        timeout: 18000,
      })
      .toBe(9);
    const latest = await db.job.findFirst({ where, orderBy: { id: "desc" } });
    expect(latest.payload.automatic).toBe(true);
    expect(latest.payload.settings.parallel).toBeGreaterThanOrEqual(1);
    expect(latest.payload.settings.parallel).toBeLessThanOrEqual(3);
    await page.reload();
    await expect(page.locator(".navItem[aria-label='Grupos']")).toHaveCount(0);
    await page.setViewportSize({ width: 375, height: 780 });
    await page.getByLabel("Seleccionar A", { exact: true }).check();
    await page.getByLabel("Seleccionar B", { exact: true }).check();
    await expect(
      page.getByLabel("Seleccionar todas las pruebas visibles"),
    ).toHaveJSProperty("indeterminate", true);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await expect(
      page.getByText(
        /^(Guardar como grupo|Grupos guardados|Todas las pruebas)/i,
        { exact: true },
      ),
    ).toHaveCount(0);
    await page.getByText("Eliminar seleccionadas").click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Cancelar" })
      .click();
    await expect(page.locator(".testName")).toHaveCount(3);
    await page.getByText("Eliminar seleccionadas").click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Eliminar" })
      .click();
    await expect(page.locator(".testName")).toHaveCount(1);
    await expect(page.locator(".testName")).toContainText("C");
    const saved = await db.project.findUniqueOrThrow({
      where: { id: project.id },
    });
    expect(saved.data.cases.map((c) => c.id)).toEqual(["C"]);
    expect(saved.data.suites).toBeUndefined();
  } finally {
    server.close();
    await db.job.deleteMany({ where });
    await db.project.delete({ where: { id: project.id } });
    await db.$disconnect();
  }
});

test("Navegación lenta y captura final fallida conservan el resultado original", async () => {
  test.setTimeout(45000);
  const { execute } = require("../worker.cjs");
  const server = http.createServer((req, res) => {
    if (req.url === "/blocked.woff") return;
    setTimeout(
      () => {
        res.setHeader("Content-Type", "text/html");
        res.end(
          "<style>@font-face{font-family:test;src:url(/blocked.woff)} body{font-family:test}</style>Prueba",
        );
      },
      req.url === "/slow" ? 10500 : 0,
    );
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  async function run(path, extra = []) {
    let saved;
    const store = {
      job: {
        findUnique: async () => ({ status: "En curso" }),
        updateMany: async ({ data }) => {
          saved = data;
        },
      },
    };
    await execute(
      {
        id: 0,
        kind: "cases",
        result: { steps: [] },
        payload: {
          settings: {
            browser: "chromium",
            width: 800,
            height: 600,
            parallel: 1,
            timeout: 500,
            shot: true,
            captureTimeout: 500,
            retries: 0,
            slow: 0,
          },
          env: { vars: "", url: "http://127.0.0.1:" + server.address().port },
          item: {
            id: "slow",
            name: "Carga",
            steps: [{ action: "Navegar", value: path }, ...extra],
          },
          cases: [],
          flows: [],
        },
      },
      store,
    );
    return saved;
  }
  try {
    const success = await run("/slow");
    expect(success.status).toBe("Exitosa");
    expect(success.result.steps[0].ms).toBeGreaterThan(10000);
    expect(success.result.steps[0].captureWarning).toContain("500 ms");
    expect(success.result.resources.minAvailableMiB).toBeGreaterThanOrEqual(0);
    expect(success.result.resources.peakCpu).toBeGreaterThanOrEqual(0);
    expect(success.result.resources.peakCpu).toBeLessThanOrEqual(100);
    const failure = await run("/", [
      { action: "Clic", locator: { value: "#missing" } },
    ]);
    expect(failure.status).toBe("Fallida");
    expect(failure.result.steps[1].error).toContain("locator.click");
    expect(failure.result.steps[1].captureWarning).toContain("500 ms");
    expect(failure.result.error).toBeUndefined();
    const explicit = await run("/", [{ action: "Captura" }]);
    expect(explicit.status).toBe("Fallida");
    expect(explicit.result.steps[1].error).toContain("screenshot");
    expect(explicit.result.steps[1].shot).toBeUndefined();
  } finally {
    server.closeAllConnections();
    server.close();
  }
});

test("Mis pruebas conserva el seguimiento y reintenta solo las fallidas", async ({
  page,
}) => {
  const db = new PrismaClient();
  let valid = false;
  const server = http.createServer((req, res) => {
    res.setHeader("Content-Type", "text/html");
    res.end("<p>" + (valid ? "Listo" : "Espera") + "</p>");
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const project = await db.project.create({
    data: {
      name: "QA seguimiento",
      data: {
        envs: [
          {
            id: "local",
            name: "Local",
            url: "http://127.0.0.1:" + server.address().port,
            vars: "",
          },
        ],
        cases: ["Una", "Dos"].map((id, i) => ({
          id,
          name: id,
          steps: [
            { action: "Flujo", target: "inicio" },
            { action: "Navegar", value: "/omitida", enabled: false },
            ...(i
              ? [
                  {
                    action: "Contiene",
                    locator: { value: "p", name: "Resultado" },
                    value: "Listo",
                  },
                ]
              : []),
          ],
        })),
        flows: [
          {
            id: "inicio",
            name: "Inicio",
            steps: [{ action: "Navegar", value: "/" }],
          },
        ],
        settings: {
          browser: "chromium",
          width: 1280,
          height: 800,
          timeout: 3000,
          slow: 0,
          parallel: 1,
          retries: 0,
          shot: false,
        },
      },
    },
  });
  const where = { projectId: project.id };
  try {
    await page.addInitScript(
      (id) => (localStorage.project = String(id)),
      project.id,
    );
    await page.goto("http://127.0.0.1:3000");
    await page.getByLabel("Seleccionar todas las pruebas visibles").check();
    await page.getByText("Ejecutar seleccionadas").click();
    const row = page.locator(".testRow").last();
    await expect(page.locator(".testList")).toBeVisible();
    await expect(row).toContainText("Paso 2 de 2", { timeout: 10000 });
    await expect(row.getByRole("progressbar")).toHaveAttribute("value", "1");
    await expect(row).toContainText("50%");
    await page.setViewportSize({ width: 375, height: 780 });
    expect(
      await row.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBeTruthy();
    await expect(row).toContainText("Falló Contiene", { timeout: 15000 });
    await row.getByText("Ver reporte", { exact: false }).click();
    await expect(page.getByRole("dialog")).toContainText("Fallida");
    await page.getByRole("button", { name: "Cerrar", exact: true }).click();
    valid = true;
    await page.getByText("Reintentar fallidas").click();
    await expect(row).toContainText("Exitosa", { timeout: 10000 });
    expect(await db.job.count({ where })).toBe(3);
    await page.setViewportSize({ width: 1280, height: 800 });
    valid = false;
    await page.locator(".testRow").last().getByTitle("Ejecutar").click();
    await row.getByText("Detener", { exact: true }).click();
    await expect(row).toContainText("Detenida");
  } finally {
    server.close();
    await db.job.deleteMany({ where });
    await db.project.delete({ where: { id: project.id } });
    await db.$disconnect();
  }
});

test("Dos visores esperan la carga y un clic sin transición se diagnostica sin repetirlo", async () => {
  const { runSelection } = require("../worker.cjs");
  const clicks = [];
  const server = http.createServer((req, res) => {
    if (req.url.startsWith("/clicked/")) {
      clicks.push(req.url);
      return res.end("ok");
    }
    if (req.url === "/data") return setTimeout(() => res.end("ok"), 650);
    res.setHeader("Content-Type", "text/html");
    res.end(`<main aria-busy="true"><button id="open">Abrir</button></main>
 <script>
 const button=document.querySelector("button");
 let ready=false;
 button.onclick=()=>{
   fetch("/clicked"+location.pathname+(ready?"":"-early"));
   if(ready && location.pathname==="/1")document.body.insertAdjacentHTML("beforeend","<input id='name'>");
 };
 fetch("/data").then(r=>r.text()).then(()=>{
   ready=true;
   document.querySelector("main").setAttribute("aria-busy","false");
 });
 </script>`);
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const jobs = [1, 2].map((id) => ({
    id,
    kind: "cases",
    projectId: 1,
    status: "Pendiente",
    result: { steps: [] },
    payload: {
      batchId: "visible-sync",
      settings: {
        browser: "chromium",
        visible: true,
        parallel: 2,
        width: 800,
        height: 600,
        timeout: 4000,
        retries: 0,
      },
      env: { vars: "", url: "http://127.0.0.1:" + server.address().port },
      item: {
        id,
        name: "Prueba " + id,
        steps: [
          { action: "Navegar", value: "/" + id },
          {
            action: "Clic",
            locator: { value: 'button:text-is("Abrir")', name: "Abrir" },
          },
          {
            action: "Escribir",
            value: "OK",
            locator: { value: "#name", name: "Nombre" },
            timeout: 800,
          },
        ],
      },
    },
  }));
  const store = {
    job: {
      findMany: async () => jobs.map(({ id }) => ({ id })),
      findUnique: async ({ where }) => jobs[where.id - 1],
      updateMany: async ({ where, data }) => {
        const job = jobs[where.id - 1];
        if (job.status !== where.status) return { count: 0 };
        job.status = data.status;
        return { count: 1 };
      },
    },
  };
  try {
    await runSelection(jobs[0], store);
    expect(jobs.map((j) => j.status)).toEqual(["Exitosa", "Fallida"]);
    expect(clicks.sort()).toEqual(["/clicked/1", "/clicked/2"]);
    expect(jobs[1].result.steps.at(-1).diagnostic).toContain("Abrir");
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
