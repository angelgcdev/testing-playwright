const fs = require("node:fs/promises");
const { expect } = require("@playwright/test");

async function executeStep({
  page,
  step,
  value,
  locator,
  row,
  projectId,
  files,
  remaining,
  stepTimeout,
  navigationTimeout,
  captureTimeout,
  resolveUrl,
  makeFile,
}) {
  const action = step.action;
  const check = expect.configure({ timeout: remaining() });
  const target = () => locator;

  switch (action) {
    case "Navegar":
      await page.goto(resolveUrl(value), {
        waitUntil: "domcontentloaded",
        timeout: step.timeout ? stepTimeout : navigationTimeout,
      });
      break;
    case "Clic":
      await target().click();
      break;
    case "Doble clic":
      await target().dblclick();
      break;
    case "Escribir":
      if (String(step.value).includes("{{SECRET_PASSWORD}}")) {
        const input = target().and(page.locator('input[type="password"]'));
        await input.fill(value);
      } else if (step.generate || step.reuse) {
        const input = target();
        if (
          await input.evaluate((el) =>
            el.matches(
              'input[type=password], [autocomplete*="password"], [autocomplete="one-time-code"]',
            ),
          )
        ) {
          throw Error(
            "No se permite generar datos en un campo de contraseña.",
          );
        }
        await input.fill(value);
      } else {
        await target().fill(value);
      }
      break;
    case "Limpiar":
      await target().clear();
      break;
    case "Seleccionar":
      await target().selectOption(value);
      break;
    case "Marcar":
      await target().check();
      break;
    case "Desmarcar":
      await target().uncheck();
      break;
    case "Pasar cursor":
      await target().hover();
      break;
    case "Tecla":
      await target().press(value);
      break;
    case "Desplazar":
      await target().scrollIntoViewIfNeeded();
      break;
    case "Archivo": {
      if (!step.fileId) throw Error("Selecciona un archivo de prueba");
      const file = files?.find((f) => f.id === step.fileId);
      if (!file || !/^[a-f0-9-]{36}$/.test(file.key)) {
        throw Error("Archivo de prueba no disponible");
      }
      row.target += " · " + file.name;
      const buffer = await fs.readFile(
        "storage/uploads/" + projectId + "/" + file.key,
      );
      await target().setInputFiles({
        name: file.originalName,
        mimeType: file.mimeType,
        buffer,
      });
      break;
    }
    case "Visible":
      await check(target()).toBeVisible();
      break;
    case "Oculto":
      await check(target()).toBeHidden();
      break;
    case "Texto exacto":
      await check(target()).toHaveText(value);
      break;
    case "Contiene":
      await check(target()).toContainText(value);
      break;
    case "Valor":
      await check(target()).toHaveValue(value);
      break;
    case "Habilitado":
      await check(target()).toBeEnabled();
      break;
    case "Deshabilitado":
      await check(target()).toBeDisabled();
      break;
    case "Obligatorio":
      await check(target()).toHaveJSProperty("required", true);
      break;
    case "Sin marcar":
      await check(target()).not.toBeChecked();
      break;
    case "Marcado":
      await check(target()).toBeChecked();
      break;
    case "Cantidad":
      await check(target()).toHaveCount(Number(value));
      break;
    case "URL":
      await check(page).toHaveURL(resolveUrl(value));
      break;
    case "Título":
      await check(page).toHaveTitle(value);
      break;
    case "Captura": {
      const shot = makeFile("png");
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
}

module.exports = { executeStep };
