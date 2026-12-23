const { test, expect } = require("@playwright/test");
const { PrismaClient } = require("@prisma/client");
const http = require("node:http");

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
        suites: [],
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
    await expect(summary).toContainText("Secuencial");
    for (const limit of [2, 1]) {
      peak = 0;
      await page.setViewportSize({
        width: limit === 2 ? 375 : 1280,
        height: 760,
      });
      await summary.click();
      const dialog = page.getByRole("dialog");
      await expect(dialog.getByLabel("Ancho (px)")).toBeHidden();
      await dialog.getByLabel("Modo de ejecución").selectOption(String(limit));
      await dialog.getByText("Opciones avanzadas").click();
      await expect(dialog.getByLabel("Ancho (px)")).toBeVisible();
      expect(
        await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth),
      ).toBe(true);
      await dialog
        .getByRole("button", { name: "Guardar", exact: true })
        .click();
      await expect(dialog).toBeHidden();
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.reload();
      await expect(summary).toContainText(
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
    await page.getByText("Guardar como grupo").click();
    const group = page.getByRole("dialog");
    await expect(group.locator("input:checked")).toHaveCount(2);
    await group.getByLabel("Nombre").fill("Regresión");
    await group.getByRole("button", { name: "Guardar", exact: true }).click();
    await expect(group).toBeHidden();
    await expect(page.locator(".testName")).toContainText("Regresión");
    await page.getByText("Todas las pruebas").click();
    await page.getByLabel("Seleccionar todas las pruebas visibles").check();
    await page.getByText("Eliminar seleccionadas").click();
    await expect(page.locator("main").getByRole("alert")).toContainText("en uso");
    await expect(page.locator(".testName")).toHaveCount(3);
    await page.getByText("Grupos guardados").click();
    await page.getByLabel("Opciones de Regresión").click();
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Eliminar", exact: true }).click();
    await expect(page.locator(".testName")).toHaveCount(0);
    await page.getByText("Todas las pruebas").click();
    await page.getByLabel("Seleccionar todas las pruebas visibles").check();
    page.once("dialog", (dialog) => dialog.dismiss());
    await page.getByText("Eliminar seleccionadas").click();
    await expect(page.locator(".testName")).toHaveCount(3);
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByText("Eliminar seleccionadas").click();
    await expect(page.locator(".testName")).toHaveCount(0);
  } finally {
    server.close();
    await db.job.deleteMany({ where });
    await db.project.delete({ where: { id: project.id } });
    await db.$disconnect();
  }
});
