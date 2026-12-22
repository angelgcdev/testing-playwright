// This function runs only in the visible page selected for recording.
function install({ origin, binding, paused, remember }) {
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
    const candidates = [];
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
      if (unique(css)) candidates.push(css);
    }
    if (
      ["button", "a", "summary"].includes(tag) &&
      text &&
      [...document.querySelectorAll(tag)].filter(
        (n) => n.innerText?.trim().replace(/\s+/g, " ") === text,
      ).length === 1 &&
      el.innerText.trim().replace(/\s+/g, " ") === text
    ) {
      candidates.push(tag + ":text-is(" + JSON.stringify(text) + ")");
    }
    if (candidates.length)
      return { name, value: candidates[0], alternatives: candidates.slice(1) };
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
    const event = { action, locator: loc, value };
    if (
      remember &&
      action === "Escribir" &&
      el.type === "password" &&
      !/new-password|one-time-code|cc-/i.test(el.autocomplete)
    )
      event.password = el.value;
    send(event).catch(() => {});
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
    const undo = document.createElement("button");
    undo.textContent = "Deshacer";
    undo.title =
      "Quitar la última acción grabada. No revierte cambios en el sitio.";
    undo.onclick = () => {
      send({ action: "Deshacer" });
      cancel();
    };
    stop.before(undo);
    const menu = document.createElement("section");
    menu.style.cssText =
      "position:absolute;bottom:calc(100% + 6px);right:0;display:grid;gap:6px;max-height:60vh;overflow:auto;background:#202139;border-radius:10px;width:min(280px,85vw);font:14px system-ui;color:white";
    root.append(menu);
    const ring = document.createElement("span");
    ring.style.cssText =
      "position:fixed;pointer-events:none;outline:3px solid #6758ff;background:#635bff25;border-radius:4px;display:none";
    root.prepend(ring);
    pick.onclick = () => {
      clearSelection();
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
  function clearSelection() {
    const root = overlay.shadowRoot;
    root.querySelector("section").replaceChildren();
    root.querySelector("span").style.display = "none";
  }
  function cancel() {
    validating = false;
    clearSelection();
    render();
  }
  function choose(el) {
    const menu = overlay.shadowRoot.querySelector("section");
    menu.replaceChildren();
    const title = document.createElement("strong");
    title.textContent = "¿Qué quieres comprobar?";
    title.style.padding = "10px";
    menu.append(title);
    const option = (action, label, value = "") => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = label;
      btn.style.cssText = "margin:0 8px 8px;padding:9px;text-align:left";
      btn.onclick = () => {
        if (el.isConnected) emit(action, el, value);
        cancel();
      };
      menu.append(btn);
    };
    option("Visible", "Es visible");
    const text = el.innerText?.trim();
    if (
      text &&
      text.length <= 200 &&
      !el.matches("textarea,select,input") &&
      !el.isContentEditable &&
      !el.querySelector("input,textarea,[contenteditable]")
    )
      option("Texto exacto", "Texto exacto · " + text, text);
    if (el.matches("input,textarea,select,button")) {
      option(
        el.matches(":disabled") ? "Deshabilitado" : "Habilitado",
        el.matches(":disabled") ? "Está deshabilitado" : "Está habilitado",
      );
      if (el.matches("input,textarea,select") && el.required)
        option("Obligatorio", "Es obligatorio");
      if (["checkbox", "radio"].includes(el.type))
        option(
          el.checked ? "Marcado" : "Sin marcar",
          el.checked ? "Está marcado" : "Está sin marcar",
        );
      else if (
        el.matches("textarea,select,input") &&
        !el.multiple &&
        !touchedPasswords.has(el) &&
        !["password", "file", "hidden"].includes(el.type) &&
        !/password|contrase[ñn]a|one-time-code|cc-/i.test(
          el.autocomplete + " " + el.name,
        )
      )
        option("Valor", "Valor · " + (el.value || "(vacío)"), el.value);
    }
    menu.querySelector("button").focus();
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
    root.querySelectorAll("button")[1].disabled = paused;
  }
  window[binding + "State"] = (state) => {
    paused = state;
    if (overlay) clearSelection();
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
  listen("pointermove", (_, el) => {
    if (
      !validating ||
      overlay.shadowRoot.querySelector("section").childElementCount
    )
      return;
    const { x, y, width, height } = el.getBoundingClientRect();
    Object.assign(overlay.shadowRoot.querySelector("span").style, {
      display: "block",
      left: x + "px",
      top: y + "px",
      width: width + "px",
      height: height + "px",
    });
  });
  for (const name of ["pointerdown", "mousedown", "pointerup", "mouseup"])
    listen(name, (e, el) => {
      if (validating) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (name === "pointerup" && el.matches(":disabled")) choose(el);
      }
    });
  window.addEventListener(
    "keydown",
    (e) => {
      if (validating && e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        cancel();
      }
    },
    true,
  );
  listen("click", (event, el) => {
    if (validating) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const target =
        el.closest("button,a,label")?.control || el.closest("button,a") || el;
      // Checkbox state is restored after the canceled click returns.
      setTimeout(() => {
        if (validating && target.isConnected) choose(target);
      }, 0);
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
const { protectPassword } = require("./credentials.cjs");
async function record(page, options) {
  const { origin, env, files, steps, control } = options;
  const binding = "testora" + randomUUID().replaceAll("-", "");
  let finished = false,
    paused = false,
    dirty = true;
  const originalLength = steps.length;
  const passwords = new WeakMap();
  const params = {
    origin,
    binding,
    paused: false,
    remember: !!options.remember,
  };
  const allowed = new Set([
    "Visible",
    "Texto exacto",
    "Valor",
    "Marcado",
    "Sin marcar",
    "Obligatorio",
    "Habilitado",
    "Deshabilitado",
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
    if (event?.action === "Deshacer" && steps.length > originalLength) {
      steps.pop();
      dirty = true;
      return;
    }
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
        alternatives: Array.isArray(event.locator.alternatives)
          ? event.locator.alternatives
              .filter((x) => typeof x === "string" && x.length <= 2048)
              .slice(0, 6)
          : [],
        name: String(event.locator.name).slice(0, 120),
        value: event.locator.value.slice(0, 2048),
      },
      value: event.value.slice(0, 8192),
      enabled: true,
    };
    const last = steps.at(-1);
    if (step.action === "Valor" && env.email && step.value === env.email)
      step.value = "{{EMAIL}}";
    if (step.action === "Escribir") {
      if (
        params.remember &&
        step.value === "{{SECRET_PASSWORD}}" &&
        typeof event.password === "string" &&
        event.password.length <= 1024
      )
        passwords.set(step, event.password);
      const email = env.email || env.vars.match(/^EMAIL=(.*)$/m)?.[1];
      if (email && step.value === email) step.value = "{{EMAIL}}";
      if (
        steps.length > originalLength &&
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
  if (params.remember) {
    const fields = steps
      .slice(originalLength)
      .filter(
        (step) =>
          step.action === "Escribir" && step.value === "{{SECRET_PASSWORD}}",
      );
    const password = fields.length === 1 && passwords.get(fields[0]);
    if (password) return protectPassword(password);
  }
}
module.exports = { record };
