const { chromium, expect } = require("@playwright/test");
const db = new (require("@prisma/client").PrismaClient)();
const fs = require("fs/promises");
const server = require("http").createServer((req, res) => {
  res.setHeader("Content-Type", "text/html");
  res.end(
    '<input type="file" id="file" onchange="document.querySelector(\'output\').textContent=this.files[0].name+this.files[0].size"><output></output>',
  );
});
(async () => {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const b = await chromium.launch();
  const data = {
    envs: [
      {
        id: "e",
        name: "Local",
        url: "http://127.0.0.1:" + server.address().port,
        vars: "",
      },
    ],
    settings: {
      timeout: 3500,
      slow: 0,
      parallel: 1,
      retries: 0,
      browser: "chromium",
      shot: false,
      width: 1200,
      height: 800,
    },
    flows: [],
    cases: [
      {
        name: "Verificar archivo",
        id: "test",
        steps: [
          { action: "Navegar", value: "/" },
          {
            action: "Archivo",
            locator: { value: "#file", name: "Archivo" },
            value: "",
          },
          {
            action: "Contiene",
            locator: { value: "output", name: "Resultado" },
            value: "prueba.",
          },
        ],
      },
    ],
  };
  const { id } = await db.project.create({
    data: { name: "QA temporal", data },
  });
  const page = await b.newPage();
  const read = () => db.project.findUnique({ where: { id } });
  try {
    page.setDefaultTimeout(7500);
    page.on("pageerror", (e) => console.log(e.message));
    page.on("response", async (r) => {
      if (r.status() >= 400 && r.url().includes("/api"))
        console.log(r.status(), (await r.text()).slice(0, 150));
    });
    await page.goto("http://127.0.0.1:3000");
    const btn = (name) =>
      page.getByRole("button", { name, exact: true }).first().click();
    const project = await read();
    await page
      .getByRole("button", { name: /^Proyecto:/ })
      .click();
    await page
      .getByRole("option", { name: new RegExp("^" + project.name) })
      .click();
    await btn("Mis pruebas");
    await page.locator(".testName").first().click();
    await page.locator(".stepPanel > summary").nth(1).click();
    await page
      .locator('select[aria-label="Archivo de prueba"]')
      .selectOption("upload");
    const dialog = page.locator('dialog[aria-label="Archivo de prueba"]');
    const choose = async (name, mimeType, buffer) =>
      dialog
        .locator("input[type=file]")
        .setInputFiles({ name, mimeType, buffer });
    await choose(
      "prueba.png",
      "image/png",
      await page.locator("dialog[aria-label]").last().screenshot(),
    );
    await dialog.getByLabel("Nombre descriptivo").fill("Producto temporal");
    await dialog.getByText("Subir archivo", { exact: true }).last().click();
    await dialog.waitFor({ state: "hidden" });
    await btn("Guardar");
    await page.locator("dialog").waitFor({ state: "hidden" });
    const file = (await read()).data.files[0];
    async function run() {
      await page.getByTitle("Ejecutar", { exact: true }).first().click();
      await page
        .locator("dialog .badge")
        .first()
        .filter({ hasText: /Exitosa|Fallida/ })
        .waitFor({ timeout: 16000 });
      const job = await db.job.findFirst({
        where: { projectId: id },
        orderBy: { id: "desc" },
      });
      console.log(
        "run",
        job.status,
        job.result.steps.map((s) => s.error || s.target),
      );
      expect(job.status).toBe("Exitosa");
      await btn("Cerrar");
    }
    await run();
    await btn("Archivos");
    await page.locator(".thumbnail img").waitFor();
    await expect
      .poll(() =>
        page.locator(".thumbnail img").evaluate((el) => el.naturalWidth),
      )
      .toBeGreaterThan(0);
    await expect(page.getByTitle("Archivo en uso")).toBeDisabled();
    const res = await page.request.post("http://127.0.0.1:3000/api", {
      headers: { "x-testora": "files" },
      multipart: {
        id: file.id,
        action: "delete",
        project: String(id),
        version: String((await read()).version),
      },
    });
    expect(res.status()).toBe(400);
    console.log("blocked", await res.text());

    await page.getByTitle("Editar o reemplazar").click();
    await choose("prueba.pdf", "application/pdf", Buffer.alloc(0));
    await btn("Guardar cambios");
    await dialog.waitFor({ state: "hidden" });
    const f = (await read()).data.files[0];
    expect(f.id).toBe(file.id);
    expect(f.size).toBe(0);
    expect(f.originalName).toBe("prueba.pdf");
    await btn("Mis pruebas");
    await run();
    await btn("Archivos");
    await btn("Subir archivo");
    await choose("extra.txt", "text/plain", Buffer.from("sample"));
    await dialog.getByRole("button", { name: "Subir archivo" }).click();
    await dialog.waitFor({ state: "hidden" });
    await page.getByTitle("Eliminar archivo").click();
    await btn("Eliminar");
    await dialog.waitFor({ state: "hidden" });
    expect((await read()).data.files.length).toBe(1);
    console.log("ok");
  } catch (e) {
    console.log((await page.locator("body").innerText()).slice(-450));
    throw e;
  } finally {
    await b.close();
    server.close();
    const files = (await read()).data.files || [];
    for (const f of files)
      await fs.rm("storage/uploads/" + id + "/" + f.key, { force: true });
    await fs.rmdir("storage/uploads/" + id).catch(() => {});
    await db.job.deleteMany({ where: { projectId: id } });
    await db.project.delete({ where: { id } });
    await db.$disconnect();
  }
})();
