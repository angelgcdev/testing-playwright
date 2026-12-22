// This function runs only in the visible page selected for recording.
function install({ origin, binding, paused }) {
  if (window !== window.top || location.origin !== origin) return;
  const send = window[binding];
  let validating = false,
    overlay;
  const touchedPasswords = new WeakSet();
  let enterTime = -Infinity;
  const markPasswords = () =>
    document
      .querySelectorAll("input[type=password]")
      .forEach((el) => touchedPasswords.add(el));
  markPasswords();
  new MutationObserver(markPasswords).observe(document, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["type"],
  });
  function locator(el) {
    const tag = el.localName;
    const label =
      el.getAttribute("aria-label") || el.labels?.[0]?.innerText.trim();
    const text = (el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 90);
    const name = (
      label ||
      el.placeholder ||
      el.name ||
      text ||
      el.id ||
      tag
    ).slice(0, 110);
    const unique = (selector) =>
      document.querySelectorAll(selector).length === 1 && el.matches(selector);
    for (const key of [
      "data-testid",
      "id",
      "name",
      "aria-label",
      "placeholder",
      "href",
    ]) {
      const raw = el.getAttribute(key);
      if (
        !raw ||
        raw.length > 120 ||
        raw.includes("?") ||
        (key === "id" && /\d{5,}|^:|^radix-/.test(raw))
      )
        continue;
      const css = tag + "[" + key + '="' + CSS.escape(raw) + '"]';
      if (unique(css)) return { name, value: css };
    }
    if (
      ["button", "a", "summary"].includes(tag) &&
      text &&
      [...document.querySelectorAll(tag)].filter(
        (n) => n.innerText?.trim().replace(/\s+/g, " ") === text,
      ).length === 1 &&
      el.innerText.trim().replace(/\s+/g, " ") === text
    ) {
      return { name, value: tag + ":text-is(" + JSON.stringify(text) + ")" };
    }
    const parts = [];
    for (let n = el; n; n = n.parentElement) {
      if (
        n.id &&
        document.querySelectorAll("#" + CSS.escape(n.id)).length === 1
      ) {
        parts.unshift("#" + CSS.escape(n.id));
        break;
      }
      const siblings = n.parentElement
        ? [...n.parentElement.children].filter(
            (s) => s.localName === n.localName,
          )
        : [n];
      parts.unshift(
        n.localName +
          (siblings.length > 1
            ? ":nth-of-type(" + (siblings.indexOf(n) + 1) + ")"
            : ""),
      );
      if (unique(parts.join(" > "))) break;
    }
    return { name, value: parts.join(" > ") };
  }
  const emit = (action, el, value = "") => {
    if (paused || !el?.localName) return;
    const loc = locator(el);
    if (touchedPasswords.has(el) || el.type === "password")
      loc.name = "Contraseña";
    send({ action, locator: loc, value }).catch(() => {});
  };
  function mount() {
    if (!document.body || overlay?.isConnected) return;
    overlay = document.createElement("div");
    overlay.style.cssText =
      "position:fixed;right:12px;bottom:12px;z-index:2147483647";
    const root = overlay.attachShadow({ mode: "open" });
    root.innerHTML =
      '<style>div{font:13px system-ui;background:#202139;color:white;display:flex;align-items:center;gap:10px;padding:7px 10px;border-radius:12px;box-shadow:0 4px 20px #0003}button{font:inherit;cursor:pointer;padding:6px 9px;border:none;border-radius:7px;background:white;color:#382196}b{color:#ffa6bb}</style><div><b></b><button type="button">Validar</button><button type="button">Detener</button></div>';
    const [pick, stop] = root.querySelectorAll("button");
    pick.onclick = () => {
      validating = !validating;
      render();
    };
    stop.onclick = () => {
      paused = true;
      render();
      send({ action: "Fin" });
    };
    const position = () => {
      const parent =
        [...document.querySelectorAll("dialog[open]")].at(-1) || document.body;
      if (parent && overlay.parentNode !== parent) parent.append(overlay);
    };
    position();
    new MutationObserver(position).observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["open"],
    });
    render();
  }
  function render() {
    const root = overlay?.shadowRoot;
    if (!root) return;
    root.querySelector("b").textContent = paused
      ? "Ⅱ En pausa"
      : validating
        ? "Selecciona un elemento"
        : "● Testora";
    const pick = root.querySelector("button");
    pick.textContent = validating ? "Cancelar" : "Validar";
    pick.disabled = paused;
  }
  window[binding + "State"] = (state) => {
    paused = state;
    validating = false;
    render();
  };
  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount, { once: true });
  const listen = (type, fn) =>
    window.addEventListener(
      type,
      (e) => {
        if (
          paused ||
          !e.isTrusted ||
          e.target === overlay ||
          !(e.target instanceof Element)
        )
          return;
        fn(e, e.target);
      },
      true,
    );
  listen("click", (event, el) => {
    if (validating) {
      event.preventDefault();
      event.stopImmediatePropagation();
      validating = false;
      render();
      emit("Visible", el);
      return;
    }
    if (event.detail === 0 && performance.now() - enterTime < 500) return;
    const button = el.closest(
      'button,a,[role="button"],[role="link"],[role="tab"],[role="menuitem"],summary',
    );
    if (
      !button &&
      (el.closest("select,textarea,option,[contenteditable=true]") ||
        el.closest("label")?.control ||
        el.matches(
          "input:not([type=button]):not([type=submit]):not([type=reset])",
        ))
    )
      return;
    emit("Clic", button || el);
  });
  function input(el) {
    if (
      !el.matches("input,textarea,[contenteditable=true]") ||
      ["file", "checkbox", "radio", "hidden", "submit", "button"].includes(
        el.type,
      )
    )
      return;
    if (
      el.type === "password" ||
      /password|one-time-code|cc-number|cc-csc/i.test(el.autocomplete || "") ||
      /password|contrase[ñn]a/i.test(el.name || "")
    )
      touchedPasswords.add(el);
    const value = touchedPasswords.has(el)
      ? "{{SECRET_PASSWORD}}"
      : el.isContentEditable
        ? el.innerText
        : el.value;
    emit("Escribir", el, value);
  }
  listen("input", (_, el) => input(el));
  listen("change", (_, el) => {
    if (el.matches("select")) emit("Seleccionar", el, el.value);
    else if (el.type === "file" && el.files?.length)
      emit("Archivo", el, el.files[0].name);
    else if (["checkbox", "radio"].includes(el.type))
      emit(el.checked ? "Marcar" : "Desmarcar", el);
    else input(el);
  });
  listen("keydown", (e, el) => {
    if (e.key === "Enter" && el.matches("input")) enterTime = performance.now();
    if (
      !e.isComposing &&
      ["Enter", "Escape", "Tab"].includes(e.key) &&
      el.matches("input,textarea,[contenteditable=true]")
    )
      emit("Tecla", el, e.key);
  });
}
const { randomUUID } = require("node:crypto");
async function record(page, options) {
  const { origin, env, files, steps, control } = options;
  const binding = "testora" + randomUUID().replaceAll("-", "");
  let finished = false,
    paused = false,
    dirty = true;
  const params = { origin, binding, paused: false };
  const allowed = new Set([
    "Visible",
    "Clic",
    "Escribir",
    "Archivo",
    "Seleccionar",
    "Marcar",
    "Desmarcar",
    "Tecla",
  ]);
  await page.exposeBinding(binding, ({ frame }, event) => {
    if (
      frame !== page.mainFrame() ||
      !frame.url().startsWith(origin + "/") ||
      finished
    )
      return;
    if (event?.action === "Fin") {
      finished = true;
      return;
    }
    if (
      paused ||
      !allowed.has(event?.action) ||
      typeof event.value !== "string" ||
      typeof event.locator?.value !== "string"
    )
      return;
    const step = {
      action: event.action,
      locator: {
        name: String(event.locator.name).slice(0, 120),
        value: event.locator.value.slice(0, 2048),
      },
      value: event.value.slice(0, 8192),
      enabled: true,
    };
    const last = steps.at(-1);
    if (step.action === "Escribir") {
      const email = env.email || env.vars.match(/^EMAIL=(.*)$/m)?.[1];
      if (email && step.value === email) step.value = "{{EMAIL}}";
      if (
        last?.action === "Escribir" &&
        last.locator.value === step.locator.value
      )
        steps.pop();
    }
    if (step.action === "Archivo") {
      const matches = files.filter((f) => f.originalName === step.value);
      if (matches.length === 1) step.fileId = matches[0].id;
      step.fileName = step.value;
      step.value = "";
    }
    steps.push(step);
    dirty = true;
  });
  await page.addInitScript(install, params);
  if (new URL(page.url()).origin === origin)
    await page.evaluate(install, params);
  const started = Date.now();
  while (
    !finished &&
    !page.isClosed() &&
    Date.now() - started < 30 * 60 * 1000
  ) {
    const changed = dirty;
    dirty = false;
    const state = await control(changed);
    if (state === "stop") break;
    const next = state === "pause";
    if (next !== paused) {
      paused = next;
      await page
        .evaluate(
          ([key, value]) => window[key]?.(value),
          [binding + "State", paused],
        )
        .catch(() => {});
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}
module.exports = { record };
