const { test, expect } = require("@playwright/test");
const { record } = require("../server/engine/recorder.cjs");
const { PrismaClient } = require("@prisma/client");
const { readPassword, protectPassword } = require("../server/engine/credentials.cjs");
const http = require("node:http");
const { stepLocator } = require("../server/engine/step-locator.cjs");

test("Texto exacto en enlaces con iconos y etiquetas internas", async ({
  page,
}) => {
  await page.setContent(
    "<a>Ver Tienda</a><a>Ver Tienda Online Pro</a><a><svg></svg><span> Ver  Tienda Online </span></a><button>Ver Tienda Online</button><summary>Precio (Bs.) +</summary>",
  );
  const link = stepLocator(page, 'a:text-is("Ver Tienda Online")');
  await expect(link).toHaveText("Ver Tienda Online");
  await expect(
    stepLocator(page, 'summary:text-is("Precio (Bs.) +")'),
  ).toHaveCount(1);
  await expect(stepLocator(page, "a span")).toHaveCount(1);
  await page.setContent(
    '<div><span>PRUEBA Bs. 10.00</span></div><div tabindex="0" role="button"><span>Haz clic aquí</span></div>',
  );
  await expect(
    stepLocator(page, 'div[role="button"]:text-is("Haz clic aquí")'),
  ).toHaveCount(1);
  await page.setContent("<a>Ver Tienda Online Pro</a>");
  await expect(link).toHaveCount(0);
});
test("Carga de imagen con instrucciones en dos líneas, grabación antigua y nueva", async ({
  page,
}) => {
  const server = http.createServer((req, res) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(`<div><div role="button" tabindex="0" onclick="document.querySelector('input').click()"><svg></svg><p>Haz clic aquí o arrastra una imagen</p><p>PNG, JPG o WEBP (máximo 5 MB)</p></div></div>
      <input hidden type="file" id="imagen-input">
      <div role="button">Haz clic aquí o arrastra una imagen PNG, JPG o WEBP (máximo 5 MB) extra</div>`);
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const origin = "http://127.0.0.1:" + server.address().port;
  const steps = [];
  let stop = false,
    recording;
  try {
    await page.goto(origin);
    recording = record(page, {
      origin,
      steps,
      env: { vars: "" },
      files: [{ id: "foto", originalName: "foto.png" }],
      control: async () => (stop ? "stop" : "play"),
    });
    await page.getByText("Comprobar", { exact: true }).waitFor();
    const legacy =
      'div[role="button"]:text-is("Haz clic aquí o arrastra una imagen PNG, JPG o WEBP (máximo 5 MB)")';
    const file = {
      name: "foto.png",
      mimeType: "image/png",
      buffer: Buffer.from("imagen"),
    };
    const path = test.info().outputPath(file.name);
    await require("node:fs/promises").writeFile(path, file.buffer);
    const chooser = page.waitForEvent("filechooser");
    await stepLocator(page, legacy).click({ timeout: 2500 });
    await (await chooser).setFiles(path);
    await expect.poll(() => steps.length).toBe(2);
    await page.getByText("Detener", { exact: true }).click();
    await recording;
    expect(steps.map((s) => s.action)).toEqual(["Clic", "Archivo"]);
    expect(steps[0].locator.value).toContain('"role":"button"');
    expect(steps[1].fileId).toBe("foto");
    await page.reload();
    await stepLocator(page, steps[0].locator.value).click({ timeout: 2500 });
    const input = stepLocator(page, steps[1].locator.value);
    await input.setInputFiles(file);
    expect(await input.evaluate((el) => el.files[0].name)).toBe("foto.png");
  } finally {
    stop = true;
    server.close();
    await recording;
  }
});
test("Pide la contraseña que falta antes de ejecutar", async ({ page }) => {
  const db = new PrismaClient();
  const project = await db.project.create({
    data: {
      name: "Testora QA sin contraseña",
      data: {
        envs: [
          { id: "local", name: "Local", url: "http://127.0.0.1:1", vars: "" },
        ],
        cases: [
          {
            id: "login",
            name: "Login",
            steps: [
              {
                action: "Escribir",
                value: "{{SECRET_PASSWORD}}",
                locator: { value: "#clave" },
              },
            ],
          },
        ],
        flows: [],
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
      },
    },
  });
  try {
    await page.addInitScript((id) => {
      localStorage.project = String(id);
    }, project.id);
    await page.goto("http://127.0.0.1:3000");
    await page.getByTitle("Ejecutar", { exact: true }).first().click();
    await expect(page.locator("dialog [role=alert]")).toContainText(
      /Faltan el correo o usuario y la contraseña|Falta la contraseña/,
    );
    await page
      .getByPlaceholder("Contraseña de prueba")
      .fill("fake-test-secret");
    await page.getByRole("button", { name: "Guardar", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
    const knownAccount = await db.project.findUniqueOrThrow({
      where: { id: project.id },
    });
    expect(
      await readPassword(knownAccount.data.envs[0].protectedPassword),
    ).toBe("fake-test-secret");
    expect(await db.job.count({ where: { projectId: project.id } })).toBe(0);
  } finally {
    await db.job.deleteMany({ where: { projectId: project.id } });
    await db.project.delete({ where: { id: project.id } });
    await db.$disconnect();
  }
});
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
        ? `<form action="/productos"><label>Correo<input type="email" id="correo" name="correo" required></label><input type="password"><input type="checkbox" id="remember"><button>Entrar</button></form>`
        : `<a href="/logout">Cerrar sesión</a><button onclick="document.querySelector('dialog').showModal()">Nuevo</button><dialog><label>Producto<input name="producto"></label><button onclick="document.querySelector('output').textContent=document.querySelector('dialog input').value">Guardar</button><output></output></dialog>`,
    );
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  let project;
  try {
    const env = {
      id: "local",
      email: "ana@example.org",
      url: origin,
      name: "Local",
      vars: "",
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
    await page.getByText("Comprobar", { exact: true }).waitFor();
    state = "pause";
    await page.getByText("Ⅱ En pausa").waitFor();
    await page.locator("#correo").fill("ignorar");
    state = "play";
    await page.getByText("● 1").waitFor();
    const email = "ana@example.org";
    await page.locator("#correo").fill(email);
    await page
      .locator("input[type=password]")
      .pressSequentially("fake-test-secret");
    const pick = async (selector) => {
      await page.getByText("Comprobar", { exact: true }).click();
      await page.locator(selector).click();
      await page.getByText("Es visible", { exact: true }).waitFor();
    };
    await pick("input[type=password]");
    await expect(page.getByText(/^Valor ·/)).toHaveCount(0);
    await page.keyboard.press("Escape");
    await pick("#remember");
    await page.getByText("Está sin marcar", { exact: true }).click();
    await expect(page.locator("#remember")).not.toBeChecked();
    await page.getByText("Deshacer", { exact: true }).click();
    await pick("#correo");
    await expect(page.getByText("Es obligatorio")).toBeVisible();
    await page.getByText("Valor · " + email).click();
    await page.getByText("Deshacer", { exact: true }).click();
    await page.getByText("Entrar").click();
    await page.getByText("Nuevo").click();
    await page.getByLabel("Producto").fill("Teclado");
    await page.getByText("Guardar").click();
    await page.getByText("Comprobar", { exact: true }).click();
    await page.locator("output").click();
    await page.getByText("Es visible", { exact: true }).click();
    await page.getByText("Deshacer", { exact: true }).click();
    await page.getByText("Comprobar", { exact: true }).click();
    await page.locator("output").click();
    await page.getByText("Texto exacto · Teclado", { exact: true }).click();

    await page.getByText("Detener", { exact: true }).click();
    expect(await recording).toBeUndefined();
    const loginPassword = await protectPassword("fake-test-secret");
    expect(steps.map((s) => s.action)).toEqual([
      "Navegar",
      "Escribir",
      "Escribir",
      "Clic",
      "Clic",
      "Escribir",
      "Clic",
      "Texto exacto",
    ]);
    expect(steps[1].value).toBe("{{EMAIL}}");
    expect(steps[2].value).toBe("{{SECRET_PASSWORD}}");
    expect(JSON.stringify(steps)).not.toContain("fake-test-secret");
    expect(steps[1].locator.alternatives).toContain('input[name="correo"]');
    steps[1].locator.value = "#anterior";
    const data = {
      envs: [{ ...env, protectedPassword: loginPassword }],
      cases: [],
      flows: [],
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
        payload: { env },
        result: {
          envId: env.id,

          steps: [],
          captured: steps,
          env: "Local",
          browser: "chromium",
        },
      },
    });
    const ui = await context.newPage();
    await ui.addInitScript((id) => {
      localStorage.project = String(id);
    }, projectId);
    ui.setDefaultTimeout(7000);
    await ui.goto("http://127.0.0.1:3000");
    const click = (name) =>
      ui.getByRole("button", { name, exact: true }).first().click();
    await expect(
      ui.getByRole("button", { name: /^Proyecto:/ }),
    ).toHaveAttribute("aria-label", "Proyecto: " + (await db.project.findUniqueOrThrow({ where: { id: projectId }, select: { name: true } })).name);
    await click("Revisar borrador");
    const response = await ui.request.get(
      "http://127.0.0.1:3000/api?project=" + projectId,
    );
    const body = await response.text();
    expect(body).not.toContain(loginPassword);
    expect(body).not.toContain("fake-test-secret");
    await expect(ui.getByText(/Guardar credenciales en/)).toHaveCount(0);
    for (const i of [1, 2]) {
      const panel = ui.locator(".stepPanel").nth(i);
      await expect(panel.locator('option[value="generate"]')).toHaveCount(0);
    }
    const productMode = ui
      .locator(".stepPanel")
      .filter({ hasText: "Producto" })
      .getByRole("radio", { name: "Generado" });
    await expect(productMode).toBeChecked();
    await productMode
      .locator("..")
      .getByRole("radio", { name: "Manual" })
      .click();
    await expect(productMode).not.toBeChecked();
    await ui.locator(".stepPanel > summary").nth(7).click();
    const settings = ui.locator(".stepPanel").nth(7);
    await expect(ui.locator(".stepOptions, .advancedStep")).toHaveCount(0);
    await expect(settings.getByLabel("Acción 8")).toHaveCount(0);
    await expect(settings.getByLabel("Localizador CSS")).toHaveCount(0);
    await expect(settings.getByText("Configuración avanzada")).toHaveCount(0);
    await ui.getByLabel("Nombre", { exact: true }).fill("Alta de producto");
    await expect(settings.getByLabel("Valor", { exact: true })).toHaveValue(
      "Teclado",
    );
    await click("Guardar");
    await expect(ui.locator(".testName")).toHaveCount(1);
    const saved = await db.project.findUniqueOrThrow({
      where: { id: projectId },
    });
    expect(saved.data.envs[0].email).toBe(email);
    expect(saved.data.envs[0].protectedPassword).toBe(loginPassword);
    expect(saved.data.cases[0].steps[1].value).toBe("{{EMAIL}}");
    await ui.getByTitle("Ejecutar", { exact: true }).first().click();
    await ui.locator(".testRow .mark").first().click();
    await expect(ui.locator("dialog .badge").first()).toHaveText("Exitosa", {
      timeout: 15000,
    });
    await click("Cerrar");
    await ui.getByRole("button", { name: /^Alta de producto/ }).click();
    await click("Guardar");
    await ui.getByTitle("Ejecutar", { exact: true }).first().click();
    await ui.locator(".testRow .mark").first().click();
    await expect(ui.locator("dialog .badge").first()).toHaveText("Exitosa", {
      timeout: 15000,
    });
    await click("Cerrar");
    await click("Opciones de Alta de producto");
    await click("Duplicar");
    await click("Guardar");
    await expect(ui.locator(".testName")).toHaveCount(2);
    await ui.getByLabel("Seleccionar todas las pruebas visibles").check();
    await click("Ejecutar seleccionadas");
    await expect(ui.locator(".testRow .mark:enabled")).toHaveCount(2);
    await click("Historial");
    await expect(ui.locator("tbody .badge")).toHaveCount(4);
    await expect(ui.locator("tbody .badge")).toHaveText(
      Array(4).fill("Exitosa"),
      {
        timeout: 15000,
      },
    );
    await click("Mis pruebas");
    ui.on("dialog", (dialog) => dialog.accept());
    const original = ui.locator(".testName").first();
    await original.click();
    await expect(ui.locator(".stepPanel")).toHaveCount(8);
    await expect(
      ui.getByRole("button", { name: /Agregar acción|Agregar validación/ }),
    ).toHaveCount(0);
    await click("Guardar");
    await expect(ui.locator(".testInfo").first()).toContainText("8 pasos");
    await click("Crear prueba");
    await ui.getByLabel("Nombre de la prueba").fill("Visitar inicio");
    await expect(ui.getByRole("checkbox", { name: /Recordar/ })).toHaveCount(0);
    const startUrl = ui.getByLabel("URL de inicio");
    await expect(startUrl).toHaveValue("");
    await expect(startUrl).toHaveAttribute(
      "placeholder",
      "Ej. " + origin + "/login",
    );
    await expect(startUrl).toHaveAttribute("aria-invalid", "false");
    const recordButton = ui.getByRole("button", { name: "Iniciar grabación" });
    await expect(recordButton).toBeDisabled();
    await startUrl.fill("/login");
    await expect(startUrl).toHaveAttribute("aria-invalid", "true");
    await expect(recordButton).toBeDisabled();
    await startUrl.fill(origin);
    await click("Iniciar grabación");
    await expect(ui.getByText("Grabando", { exact: true })).toBeVisible({
      timeout: 12000,
    });
    await click("Pausar");
    await click("Reanudar");
    await click("Detener");
    await ui.getByText("Opciones de grabación", { exact: true }).click();
    await click("Guardar como flujo");
    await expect(ui.getByLabel("Nombre", { exact: true })).toHaveValue(
      "Visitar inicio",
    );
    await click("Guardar");
    await expect(
      ui.getByRole("button", { name: /^Visitar inicio/ }),
    ).toBeVisible();
  } finally {
    if (project) {
      await db.job.deleteMany({ where: { projectId: project.id } });
      await db.project.delete({ where: { id: project.id } });
    }
    await db.$disconnect();
    server.close();
  }
});

test("Crear proyecto con credenciales y gestionar entornos independientes", async ({
  page,
}) => {
  const db = new PrismaClient();
  const name = "QA Entornos " + crypto.randomUUID();
  const button = (label) =>
    page.getByRole("button", { name: label, exact: true });
  const dialog = page.getByRole("dialog");
  try {
    await page.goto("http://127.0.0.1:3000");
    await page
      .getByRole("button", { name: /^(Proyectos|Crear proyecto)$/ })
      .click();
    if (!(await dialog.isVisible())) await button("Nuevo proyecto").click();
    await dialog.getByLabel("Nombre", { exact: true }).fill(name);
    await dialog.getByLabel("URL base").fill("https://local.example.org");
    await dialog.getByText("Credenciales de prueba", { exact: false }).click();
    await dialog.getByLabel("Correo o usuario").fill("qa@example.org");
    await dialog
      .getByPlaceholder("Contraseña de prueba")
      .fill("fake-test-secret");
    const created = page.waitForResponse(
      (r) => r.request().method() === "POST" && r.url().includes("/api"),
    );
    await button("Guardar").click();
    expect(Object.keys(await (await created).json())).toEqual(["id"]);
    await expect(
      page.getByRole("heading", { name, exact: true, level: 1 }),
    ).toBeVisible();
    await expect(button("General")).toHaveCount(0);
    await expect(page.getByText("qa@example.org")).toBeVisible();
    await button("Nuevo entorno").click();
    await dialog.getByLabel("Nombre", { exact: true }).fill("Desarrollo");
    await dialog.getByLabel("URL base").fill("https://dev.example.org");
    await button("Guardar").click();
    await button("Usar").click();
    await button("Mis pruebas").click();
    const picker = page.getByRole("button", { name: /^Entorno activo:/ });
    await expect(picker).toHaveAttribute(
      "aria-label",
      "Entorno activo: Desarrollo",
    );
    await picker.click();
    await page.getByRole("button", { name: "Gestionar entornos" }).click();
    await expect(button("Nuevo entorno")).toBeVisible();
    await expect(button("Ver pruebas")).toBeVisible();
    await expect(
      page.getByText("https://dev.example.org", { exact: true }),
    ).toBeVisible();
    await button("Proyectos").click();
    await button("Abrir " + name).click();
    await button("Opciones de Desarrollo").click();
    await button("Editar").click();
    await expect(dialog.getByLabel("URL base")).toHaveValue(
      "https://dev.example.org",
    );
    await page.keyboard.press("Escape");
    await expect(page.getByText("Sin credenciales")).toBeVisible();
    const project = await db.project.findFirstOrThrow({ where: { name } });
    const [local, dev] = project.data.envs;
    expect(local.email).toBe("qa@example.org");
    expect(await readPassword(local.protectedPassword)).toBe(
      "fake-test-secret",
    );
    expect(dev.protectedPassword).toBeUndefined();
    expect(JSON.stringify(project.data)).not.toContain("fake-test-secret");
    await button("Opciones de Local").click();
    await button("Duplicar").click();
    await expect(dialog.getByLabel("Nombre", { exact: true })).toHaveValue(
      "Local (copia)",
    );
    await button("Guardar").click();
    const copy = button("Opciones de Local (copia)");
    await copy.click();
    await button("Eliminar").click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Eliminar" })
      .click();
    await expect(copy).toHaveCount(0);
    await page.setViewportSize({ width: 375, height: 740 });
    await button("Editar nombre").click();
    await page.getByLabel("Nombre del proyecto").fill(name + " móvil");
    await button("Guardar nombre").click();
    await expect(
      page.getByRole("heading", { name: name + " móvil" }),
    ).toBeVisible();
    await expect(button("Nuevo entorno")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(375);
  } finally {
    await db.project.deleteMany({
      where: { name: { in: [name, name + " móvil"] } },
    });
    await db.$disconnect();
  }
});

test("Datos aleatorios · tipos, aislamiento y credenciales", async () => {
  const { createValueResolver } = require("../server/engine/generated-values.cjs");
  const { labels } = require("../shared/value-sources.cjs");
  const values = createValueResolver(String);
  for (const generate of Object.keys(labels)) {
    const value = await values({
      action: "Escribir",
      dataId: generate,
      generate,
      digits: 8,
    });
    expect(value.length).toBeGreaterThan(0);
    if (generate === "phone") expect(value).toMatch(/^\d{8}$/);
    expect(await values({ action: "Valor", reuse: generate })).toBe(value);
  }
  await expect(
    createValueResolver(String)({ action: "Escribir", reuse: "phone" }),
  ).rejects.toThrow(/habilitado/);
  for (const value of ["{{EMAIL}}", "{{SECRET_PASSWORD}}"]) {
    expect(await values({ action: "Escribir", value })).toBe(value);
    await expect(
      values({
        action: "Escribir",
        generate: "text",
        value,
        dataId: "invalid",
      }),
    ).rejects.toThrow(/credenciales/);
  }
});

test("Datos aleatorios · generar al ejecutar y reutilizar el correo", async ({
  page,
}) => {
  test.setTimeout(50000);
  const db = new PrismaClient();
  const received = [];
  const server = http.createServer((req, res) => {
    if (req.url.startsWith("/check?")) {
      const params = new URL(req.url, "http://localhost").searchParams;
      received.push([params.get("email"), params.get("repeat")]);
      res.end("ok");
    } else {
      res.setHeader("Content-Type", "text/html");
      res.end(
        '<form action="/check"><input id="email" name="email"><input id="repeat" name="repeat"><button>Guardar</button></form>',
      );
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  const manual = "original@example.org";
  const steps = [
    { action: "Navegar", value: "/" },
    {
      action: "Escribir",
      value: manual,
      dataId: "saved-email",
      generate: "email",
      locator: { name: "Correo", value: "#email" },
    },
    {
      action: "Escribir",
      value: manual,
      reuse: "saved-email",
      locator: { name: "Confirmar", value: "#repeat" },
    },
    {
      action: "Valor",
      value: manual,
      reuse: "saved-email",
      locator: { name: "Confirmar", value: "#repeat" },
    },
    { action: "Clic", value: "", locator: { name: "Enviar", value: "button" } },
    {
      action: "Texto exacto",
      value: "ok",
      locator: { name: "Respuesta", value: "body" },
    },
  ];
  let project;
  try {
    project = await db.project.create({
      data: {
        name: "QA Generadores",
        data: {
          envs: [{ id: "local", name: "Local", url: origin, vars: "" }],
          cases: [{ id: "test", name: "Cliente", steps }],
          flows: [],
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
        },
      },
    });
    await page.addInitScript((id) => {
      localStorage.project = String(id);
    }, project.id);
    await page.goto("http://127.0.0.1:3000");
    const panel = (i) => page.locator(".stepPanel").nth(i);

    await page.locator(".testName").click();
    const toggle = page.getByRole("switch", { name: "Datos aleatorios" });
    await expect(toggle).toBeChecked();
    await expect(panel(2).locator(".sourceBadge")).toHaveText("Reutilizado");
    await toggle.click();
    await expect(page.getByLabel("Reutilizar dato")).toHaveCount(0);
    await panel(1).locator("summary").first().click();
    const mode = panel(1).getByRole("radio", { name: "Generado" });
    await expect(mode).not.toBeChecked();
    await mode.click();
    await expect(mode).toBeChecked();
    await expect(panel(1).locator(".step input, .step select")).toHaveCount(0);
    await expect(mode).toHaveAttribute("title", /Correo/);
    await mode.click();
    await expect(mode).toBeChecked();
    await mode.press("ArrowLeft");
    await panel(1).getByRole("radio", { name: "Manual" }).press("Space");
    await expect(panel(1).getByLabel("Valor", { exact: true })).toHaveValue(
      manual,
    );
    await mode.click();
    await expect(page.getByLabel("Reutilizar dato")).toHaveCount(0);
    await toggle.click();
    await expect(panel(2).getByLabel("Valor", { exact: true })).toHaveValue(
      manual,
    );
    await toggle.click();
    for (const i of [2, 3])
      await expect(panel(i).locator(".sourceBadge")).toHaveText("Reutilizado");
    await panel(1).locator("summary").first().press("Alt+ArrowDown");
    await expect(panel(1).getByRole("alert")).toBeVisible();
    await panel(2).locator("summary").first().press("Alt+ArrowUp");
    await expect(panel(2).getByRole("alert")).toHaveCount(0);
    await page.getByRole("button", { name: "Guardar", exact: true }).click();
    await expect(page.locator(".testName")).toBeVisible();
    const stored = await db.project.findUniqueOrThrow({
      where: { id: project.id },
    });
    expect(stored.data.cases[0].steps[1].value).toBe(manual);
    expect(received).toHaveLength(0);
    for (let i = 0; i < 2; i++) {
      await page.getByTitle("Ejecutar", { exact: true }).click();
      await page.locator(".testRow .mark").click();
      await expect(page.locator("dialog .badge").first()).toHaveText(
        "Exitosa",
        { timeout: 14000 },
      );
      await page.getByRole("button", { name: "Cerrar", exact: true }).click();
      expect(received[i][0]).toMatch(/^qa-.+@example\.com$/);
      expect(received[i][1]).toBe(received[i][0]);
    }
    expect(received[1][0]).not.toBe(received[0][0]);
  } finally {
    server.close();
    if (project) {
      await db.job.deleteMany({ where: { projectId: project.id } });
      await db.project.delete({ where: { id: project.id } });
    }
    await db.$disconnect();
  }
});

test("Interruptor de datos · producto, precio y descripción sin modificar el acceso", async ({
  page,
}) => {
  const db = new PrismaClient();
  const write = (name, value) => ({
    action: "Escribir",
    locator: { name, value: "input" },
    value,
  });
  const steps = [
    write("Correo electrónico", "{{EMAIL}}"),
    write("Contraseña", "{{SECRET_PASSWORD}}"),
    { action: "Clic", locator: { name: "Nuevo producto", value: "button" } },
    write("Nombre del producto *", "producto de prueba"),
    write("Precio (Bs.) *", "10"),
    write("Descripción (opcional)", "descripción de prueba"),
    write("Referencia", "ABC123"),
    { ...write("Ciudad", "La Paz"), enabled: false },
    {
      action: "Texto exacto",
      value: "producto de prueba",
      locator: { name: "Resultado", value: "output" },
    },
  ];
  const project = await db.project.create({
    data: {
      name: "QA Shop",
      data: {
        envs: [
          {
            id: "local",
            name: "Local",
            url: "http://127.0.0.1:8000",
            vars: "",
          },
        ],
        cases: [{ id: "test", name: "Crear un producto", steps }],
        flows: [],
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
      },
    },
  });
  try {
    await page.addInitScript((id) => {
      localStorage.project = String(id);
    }, project.id);
    await page.goto("http://127.0.0.1:3000");
    await page.locator(".testName").click();
    const toggle = page.getByRole("switch", { name: "Datos aleatorios" });
    const panel = (i) => page.locator(".stepPanel").nth(i - 1);
    const badge = (i) => panel(i).locator(".sourceBadge");
    await expect(toggle).not.toBeChecked();
    await toggle.click();
    await expect(page.getByRole("status")).toHaveText("3 campos generados");
    await expect(page.locator(".credentialSource")).toHaveCount(2);
    await expect(badge(1)).toHaveText("Protegido");
    await expect(page.locator(".stepPanel > summary select")).toHaveCount(0);
    await expect(
      panel(4).getByRole("radio", { name: "Generado" }),
    ).toBeChecked();
    await expect(
      panel(4).getByRole("radio", { name: "Generado" }),
    ).toHaveAttribute("title", /Producto.*Ejemplo/s);
    await expect(
      panel(5).getByRole("radio", { name: "Generado" }),
    ).toHaveAttribute("title", /Precio/);
    await expect(
      panel(6).getByRole("radio", { name: "Generado" }),
    ).toHaveAttribute("title", /Texto/);
    for (const i of [7, 8, 9]) await expect(badge(i)).toHaveCount(0);
    await expect(panel(5).locator("summary .valueMode")).toBeVisible();
    const mode = panel(5).getByRole("radio", { name: "Generado" });
    const price = panel(5).getByLabel("Valor", { exact: true });
    const manualMode = panel(5).getByRole("radio", { name: "Manual" });
    await manualMode.click();
    await expect(manualMode).toBeChecked();
    await expect(price).toBeVisible();
    await expect(page.getByText("Reutilizar dato")).toHaveCount(0);
    await expect(panel(5).locator(".step details, .step select")).toHaveCount(
      0,
    );
    await expect(
      panel(5)
        .locator("option")
        .filter({ hasText: /del entorno/ }),
    ).toHaveCount(0);
    await expect(panel(5).getByLabel("Acción 5")).toBeHidden();
    await expect(price).toHaveValue("10");
    await price.fill("25");
    await mode.click();
    await expect(price).toHaveCount(0);
    await manualMode.click();
    await expect(price).toHaveValue("25");
    await price.fill("10");
    await panel(5).locator("summary").first().press("Enter");
    await expect(price).toBeHidden();
    await expect(page.getByRole("status")).toHaveText("2 campos generados");
    await page.setViewportSize({ width: 375, height: 740 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(375);
    await toggle.click();
    await expect(
      panel(4).getByRole("radio", { name: "Generado" }),
    ).not.toBeChecked();
    await expect(panel(4).locator(".stepLabel")).toHaveText(
      "Nombre del producto *",
    );
    const product = panel(4).getByLabel("Valor", { exact: true });
    await expect(product).toBeVisible();
    await expect(product).toHaveValue("producto de prueba");
    await expect(panel(4).locator("summary")).not.toContainText(
      "producto de prueba",
    );
    await expect(panel(9).locator(".validationIcon")).toHaveCount(1);
    await page.getByRole("button", { name: "Guardar", exact: true }).click();
    await expect(page.locator(".testName")).toBeVisible();
    const saved = await db.project.findUniqueOrThrow({
      where: { id: project.id },
    });
    const actual = saved.data.cases[0].steps;
    expect(actual.map((s) => s.value)).toEqual(steps.map((s) => s.value));
    expect(actual.some((s) => s.generate)).toBe(false);
  } finally {
    await db.project.delete({ where: { id: project.id } });
    await db.$disconnect();
  }
});

test("Renombrar y eliminar un proyecto con historial desde el menú", async ({
  page,
}) => {
  const db = new PrismaClient();
  const fs = require("node:fs/promises");
  const name = "QA eliminación " + crypto.randomUUID();
  const button = (name) => page.getByRole("button", { name, exact: true });
  const dialog = page.getByRole("dialog");
  const origin = "http://127.0.0.1:3000";
  let shot;
  try {
    // Aislar la lista para comprobar el último proyecto sin borrar otros.
    await page.route("**/api?project=*", async (route) => {
      if (route.request().method() !== "GET") return route.continue();
      const response = await route.fetch();
      const data = await response.json();
      data.projects = data.projects.filter((p) => p.name.startsWith(name));
      if (!data.projects.length) {
        data.jobs = [];
        data.draft = null;
      }
      await route.fulfill({ response, json: data });
    });
    await page.goto(origin);
    await button("Crear proyecto").click();
    await dialog.getByLabel("Nombre", { exact: true }).fill(name);
    await dialog.getByLabel("URL base").fill("https://example.org");
    await button("Guardar").click();
    await expect(page.getByRole("heading", { name })).toBeVisible();
    await button("Proyectos").click();
    await button("Opciones de " + name).click();
    await button("Renombrar").click();
    const renamed = name + " nuevo";
    await dialog.getByLabel("Nombre", { exact: true }).fill(renamed);
    await button("Guardar").click();
    const menu = button("Opciones de " + renamed);
    await menu.click();
    await button("Eliminar proyecto").click();
    await expect(dialog).toContainText(renamed);
    await button("Cancelar").click();
    const project = await db.project.findFirstOrThrow({
      where: { name: renamed },
    });
    const job = await db.job.create({
      data: {
        projectId: project.id,
        kind: "record",
        status: "Pausada",
        name,
        payload: {},
        result: { steps: [] },
      },
    });
    await menu.click();
    await button("Eliminar proyecto").click();
    const confirm = dialog.getByRole("button", { name: "Eliminar proyecto" });
    await confirm.click();
    await expect(dialog.getByRole("alert")).toContainText("grabaciones");
    await db.job.update({ where: { id: job.id }, data: { status: "Lista" } });
    shot = "storage/" + job.id + "-" + crypto.randomUUID() + ".png";
    await fs.mkdir("storage", { recursive: true });
    await fs.writeFile(shot, "QA", { flag: "wx" });
    await confirm.click();
    await expect(button("Crear proyecto")).toBeVisible();
    expect(
      await db.project.findUnique({ where: { id: project.id } }),
    ).toBeNull();
    expect(await db.job.findUnique({ where: { id: job.id } })).toBeNull();
    await expect(fs.access(shot)).rejects.toMatchObject({ code: "ENOENT" });
  } finally {
    if (shot) await fs.rm(shot, { force: true });
    const where = { name: { startsWith: name } };
    await db.job.deleteMany({ where: { project: where } });
    await db.project.deleteMany({ where });
    await db.$disconnect();
  }
});

test("Grabación semántica mantiene el contexto tras reordenar filas", async ({
  page,
}) => {
  const server = http.createServer((req, res) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(`<label for="radix-123456">Nombre</label><input id="radix-123456">
 <table><tr><td>Uno</td><td><button>Editar</button></td></tr>
 <tr><td>Dos</td><td><button><span>Editar</span></button></td></tr></table>
 <button data-testid="save">Guardar</button>`);
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const origin = "http://127.0.0.1:" + server.address().port;
  const steps = [];
  let stop = false,
    recording;
  try {
    await page.goto(origin);
    recording = record(page, {
      origin,
      steps,
      env: { vars: "" },
      files: [],
      control: async () => (stop ? "stop" : "play"),
    });
    await page.getByText("Comprobar", { exact: true }).waitFor();
    await page.getByLabel("Nombre").fill("Prueba");
    await page.getByRole("button", { name: "Editar" }).last().click();
    await page.getByTestId("save").click();
    await page.getByText("Detener", { exact: true }).click();
    await recording;
    expect(steps).toHaveLength(3);
    const [input, edit, save] = steps.map((s) => s.locator);
    expect(input.value).toContain('"label":"Nombre"');
    expect(JSON.stringify(input)).not.toContain("radix-");
    expect(edit.value).toContain('"role":"button"');
    expect(save.score).toBe(100);
    await page.setContent(`<label>Nombre<input id="nuevo"></label>
 <table><tr><td>Dos</td><td><button id="correcto">Editar</button></td></tr>
 <tr><td>Uno</td><td><button>Editar</button></td></tr></table>`);
    await expect(stepLocator(page, input.value)).toHaveId("nuevo");
    await expect(stepLocator(page, edit.value)).toHaveId("correcto");
    await page
      .locator("tr")
      .first()
      .evaluate((el) => el.remove());
    await expect(stepLocator(page, edit.value)).toHaveCount(0);
    for (const alternative of edit.alternatives)
      await expect(stepLocator(page, alternative)).toHaveCount(0);
  } finally {
    stop = true;
    server.close();
    await recording;
  }
});

test("Recuperación espera el control tardío y rechaza candidatos incompatibles", async ({
  page,
}) => {
  const { resolveLocator } = require("../server/engine/step-locator.cjs");
  const step = {
    action: "Clic",
    locator: {
      value: "#anterior",
      alternatives: ["#guardar", "button.confirmar"],
    },
  };
  await page.setContent(
    '<script>setTimeout(()=>document.body.innerHTML=\'<button id="guardar" class="confirmar">Guardar</button>\',800)</script>',
  );
  const resolved = await resolveLocator(page, step, 3000);
  expect(resolved.alternative).toBe(true);
  await expect(resolved.locator).toHaveId("guardar");
  await page.setContent(
    '<button id="guardar"></button><button class="confirmar"></button>',
  );
  await expect(resolveLocator(page, step, 2000)).rejects.toThrow(
    /varios elementos/,
  );
  const secret = await resolveLocator(
    page,
    { ...step, action: "Escribir", value: "{{SECRET_PASSWORD}}" },
    1000,
  );
  await expect(secret.locator).toHaveCount(0);
});
