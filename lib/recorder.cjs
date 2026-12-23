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
    const stable = (value) =>
      value &&
      value.length <= 120 &&
      !/\d{5,}|^:|^radix-|^_r_[\da-z]+_|[a-f0-9]{8}-[a-f0-9]{4}-|^[a-f0-9]{12,}$/i.test(
        value,
      );
    const attr = (key, value) => "[" + key + '="' + CSS.escape(value) + '"]';
    const unique = (root, css, target) => {
      const hits = root.querySelectorAll(css);
      return hits.length === 1 && hits[0] === target;
    };
    // Never recover a scoped control using a selector from another container.
    let root = document,
      scope;
    const container = el.parentElement?.closest(
      'tr,[role="row"],dialog,[role="dialog"],form,li,article,[data-testid]',
    );
    if (container) {
      for (const key of ["data-testid", "id", "aria-label"]) {
        const value = container.getAttribute(key);
        if (!stable(value)) continue;
        const css = attr(key, value);
        if (unique(document, css, container)) {
          scope = { css };
          break;
        }
      }
      const section = container.localName;
      if (!scope && section === "tr") {
        const cell = container.querySelector("th,td");
        const key = cell?.innerText.trim().replace(/\s+/g, " ");
        if (
          key &&
          key.length <= 80 &&
          !cell.contains(el) &&
          !cell.querySelector("input,button,a") &&
          [...document.querySelectorAll("tr")].filter((row) =>
            [...row.cells].some(
              (c) => c.innerText.trim().replace(/\s+/g, " ") === key,
            ),
          ).length === 1
        )
          scope = { cell: key };
      }
      if (
        !scope &&
        section === "dialog" &&
        unique(document, "dialog", container)
      )
        scope = { css: "dialog" };
      if (scope) root = container;
    }
    const candidates = new Map();
    function add(score, spec) {
      const selector =
        spec.css && !scope
          ? spec.css
          : "pw:" + JSON.stringify({ ...spec, tag, scope });
      if (selector.length <= 2048) candidates.set(selector, score);
    }
    for (const [key, score] of Object.entries({
      "data-testid": 100,
      id: 92,
      name: 85,
      "aria-label": 83,
      placeholder: 64,
      href: 60,
    })) {
      const raw = el.getAttribute(key);
      if (
        !raw ||
        raw.length > 120 ||
        raw.includes("?") ||
        (["id", "name", "data-testid"].includes(key) && !stable(raw))
      )
        continue;
      const css = tag + attr(key, raw);
      if (unique(root, css, el)) add(score, { css });
    }
    const normalized = (value) => value?.trim().replace(/\s+/g, " ");
    function accessible(node) {
      const refs = node.getAttribute("aria-labelledby");
      if (refs)
        return normalized(
          refs
            .split(/\s+/)
            .map((id) => document.getElementById(id)?.textContent)
            .join(" "),
        );
      return normalized(
        node.getAttribute("aria-label") ||
          node.labels?.[0]?.innerText ||
          node.innerText,
      );
    }
    const title = accessible(el);
    // A non-interactive wrapper often has the same innerText as its button.
    const explicitRole = el.getAttribute("role");
    const peers = [...root.querySelectorAll(tag)].filter(
      (node) => !explicitRole || node.getAttribute("role") === explicitRole,
    );
    if (
      title &&
      title.length <= 90 &&
      peers.filter((n) => accessible(n) === title).length === 1
    ) {
      const role =
        el.getAttribute("role") ||
        (tag === "button"
          ? "button"
          : tag === "a" && el.hasAttribute("href")
            ? "link"
            : "");
      if (
        [
          "button",
          "link",
          "tab",
          "menuitem",
          "checkbox",
          "radio",
          "switch",
        ].includes(role)
      ) {
        add(title.length > 55 ? 58 : 96, { role, name: title });
      }
      if (
        ["input", "textarea", "select"].includes(tag) &&
        (label || el.hasAttribute("aria-labelledby"))
      ) {
        add(95, { label: title });
      }
    }
    const textSelector = ["button", "a", "summary"].includes(tag)
      ? tag
      : el.getAttribute("role") === "button"
        ? tag + '[role="button"]'
        : "";
    if (
      textSelector &&
      text &&
      normalized(el.innerText) === text &&
      [...root.querySelectorAll(textSelector)].filter(
        (n) => normalized(n.innerText) === text,
      ).length === 1
    ) {
      add(text.length > 55 ? 40 : 75, {
        css: textSelector + ":text-is(" + JSON.stringify(text) + ")",
      });
    }
    if (candidates.size) {
      const [[value, score], ...others] = [...candidates].sort(
        (a, b) => b[1] - a[1],
      );
      return {
        name,
        value,
        score,
        alternatives: others.map(([selector]) => selector),
      };
    }
    const parts = [];
    for (let n = el; n && n !== root; n = n.parentElement) {
      if (
        stable(n.id) &&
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
      if (unique(root, parts.join(" > "), el)) break;
    }
    add(10, { css: parts.join(" > ") });
    return { name, value: candidates.keys().next().value, score: 10 };
  }
  const emit = (action, el, value = "") => {
    if (paused || !el?.localName) return;
    const loc = locator(el);
    if (touchedPasswords.has(el) || el.type === "password")
      loc.name = "Contraseña";
    const event = { action, locator: loc, value };
    if (action === "Escribir")
      event.inputType = touchedPasswords.has(el) ? "password" : el.type;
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
async function record(page, options) {
  const { origin, env, files, steps, control } = options;
  const binding = "testora" + randomUUID().replaceAll("-", "");
  let finished = false,
    paused = false,
    dirty = true;
  const originalLength = steps.length;
  const params = {
    origin,
    binding,
    paused: false,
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
        score: Number(event.locator.score) || 0,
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
        ["email", "tel", "number", "date", "password"].includes(event.inputType)
      )
        step.inputType = event.inputType;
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
}
module.exports = { record };
