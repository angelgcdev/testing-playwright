const { test, expect } = require("@playwright/test");
const { record } = require("../lib/recorder.cjs");
const { PrismaClient } = require("@prisma/client");
const { protectPassword } = require("../lib/credentials.cjs");
const http = require("node:http");
test("Grabar, validar un modal, guardar y reproducir", async ({
  page,
  context,
}) => {
  test.setTimeout(65000);
  page.setDefaultTimeout(5000);
  const db = new PrismaClient();
  const server = http.createServer((req, res) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(
      req.url === "/"
        ? `<form action="/productos"><label>Correo<input type="email" id="correo"></label><input type="password"><button>Entrar</button></form>`
        : `<button onclick="document.querySelector('dialog').showModal()">Nuevo</button><dialog><label>Producto<input name="producto"></label><button onclick="document.querySelector('output').textContent=document.querySelector('dialog input').value">Guardar</button><output></output></dialog>`,
    );
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  let project;
  try {
    const env = {
      id: "local",
      url: origin,
      name: "Local",
      email: "ana@example.org",
      vars: "",
      protectedPassword: await protectPassword("fake-test-secret"),
    };
    const steps = [{ action: "Navegar", value: "/" }];
    let state = "play";
    await page.goto(origin);
    const recording = record(page, {
      origin,
      env,
      files: [],
      steps,
      control: async () => state,
    });
    await page.getByText("Validar", { exact: true }).waitFor();
    state = "pause";
    await page.getByText("Ⅱ En pausa").waitFor();
    await page.locator("#correo").fill("ignorar");
    state = "play";
    await page.getByText("● Testora").waitFor();
    await page.locator("#correo").fill(env.email);
    await page
      .locator("input[type=password]")
      .pressSequentially("fake-test-secret");
    await page.getByText("Entrar").click();
    await page.getByText("Nuevo").click();
    await page.getByLabel("Producto").fill("Teclado");
    await page.getByText("Guardar").click();
    await page.getByText("Validar", { exact: true }).click();
    await page.locator("output").click();
    await page.getByText("Detener", { exact: true }).click();
    await recording;
    expect(steps.map((s) => s.action)).toEqual([
      "Navegar",
      "Escribir",
      "Escribir",
      "Clic",
      "Clic",
      "Escribir",
      "Clic",
      "Visible",
    ]);
    expect(steps[1].value).toBe("{{EMAIL}}");
    expect(steps[2].value).toBe("{{SECRET_PASSWORD}}");
    expect(JSON.stringify(steps)).not.toContain("fake-test-secret");
    const data = {
      envs: [env],
      cases: [],
      flows: [],
      suites: [],
      files: [],
      settings: {
        browser: "chromium",
        width: 1200,
        height: 750,
        timeout: 4000,
        parallel: 1,
        slow: 0,
        retries: 0,
        shot: false,
      },
    };
    project = await db.project.create({ data: { name: "Testora QA", data } });
    const projectId = project.id;
    await db.job.create({
      data: {
        projectId,
        kind: "record",
        name: "Grabación",
        status: "Lista",
        payload: {},
        result: {
          steps: [],
          captured: steps,
          env: "Local",
          browser: "chromium",
        },
      },
    });
    const ui = await context.newPage();
    ui.setDefaultTimeout(7000);
    await ui.goto("http://127.0.0.1:3000");
    const click = (name) =>
      ui.getByRole("button", { name, exact: true }).first().click();
    await ui
      .getByLabel("Proyecto", { exact: true })
      .selectOption(String(projectId));
    await click("Grabador");
    await click("Guardar como caso");
    await ui.getByLabel("Nombre", { exact: true }).fill("Alta de producto");
    await ui
      .getByLabel("Acción 8", { exact: true })
      .selectOption("Texto exacto");
    await ui
      .locator(".step")
      .nth(7)
      .getByLabel("Valor", { exact: true })
      .fill("Teclado");
    await click("Guardar");
    await ui.getByTitle("Ejecutar", { exact: true }).first().click();
    await expect(ui.locator("dialog .badge").first()).toHaveText("Exitosa", {
      timeout: 15000,
    });
    await click("Cerrar");
    await click("Grabador");
    await click("Iniciar grabación");
    await expect(ui.getByText("Grabando", { exact: true })).toBeVisible({
      timeout: 12000,
    });
    await click("Pausar");
    await click("Reanudar");
    await click("Detener");
    await click("Guardar como flujo");
    await ui.getByLabel("Nombre", { exact: true }).fill("Visitar inicio");
    await click("Guardar");
    await expect(ui.getByText("Visitar inicio", { exact: true })).toBeVisible();
  } finally {
    if (project) {
      await db.job.deleteMany({ where: { projectId: project.id } });
      await db.project.delete({ where: { id: project.id } });
    }
    await db.$disconnect();
    server.close();
  }
});
