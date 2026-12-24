// This function runs only in the visible page selected for recording.
function install({ origin, binding, paused, count = 0, canUndo = false }) {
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
  const flash = (el) => {
    const ring = overlay?.shadowRoot?.querySelector(".flash");
    if (!ring || !el?.getBoundingClientRect) return;
    const { x, y, width, height } = el.getBoundingClientRect();
    if (!width && !height) return;
    Object.assign(ring.style, {
      display: "block",
      left: x + "px",
      top: y + "px",
      width: width + "px",
      height: height + "px",
    });
    clearTimeout(flash.timer);
    flash.timer = setTimeout(() => (ring.style.display = "none"), 350);
  };
  const emit = (action, el, value = "") => {
    if (paused) return;
    if (action === "URL") {
      send({ action, value }).catch(() => {});
      count += 1;
      canUndo = true;
      render();
      return;
    }
    if (!el?.localName) return;
    const loc = locator(el);
    if (touchedPasswords.has(el) || el.type === "password")
      loc.name = "Contraseña";
    const event = { action, locator: loc, value };
    if (action === "Escribir")
      event.inputType = touchedPasswords.has(el) ? "password" : el.type;
    flash(el);
    count += 1;
    canUndo = true;
    render();
    send(event).catch(() => {});
  };
  const posKey = "testora.overlayPos";
  let crosshair;
  const setCrosshair = (on) => {
    if (on) {
      if (!crosshair) {
        crosshair = document.createElement("style");
        crosshair.textContent = "*,*::before,*::after{cursor:crosshair!important}";
      }
      if (!crosshair.isConnected)
        (document.head || document.documentElement).append(crosshair);
    } else crosshair?.remove();
  };
  const positionMenu = () => {
    const menu = overlay?.shadowRoot?.querySelector("section");
    if (!menu) return;
    const rect = overlay.getBoundingClientRect();
    const down = rect.top < window.innerHeight * 0.45;
    const alignLeft = rect.left < window.innerWidth * 0.35;
    menu.style.top = down ? "calc(100% + 6px)" : "auto";
    menu.style.bottom = down ? "auto" : "calc(100% + 6px)";
    menu.style.left = alignLeft ? "0" : "auto";
    menu.style.right = alignLeft ? "auto" : "0";
  };
  const applyPos = (left, top) => {
    const rect = overlay.getBoundingClientRect();
    const maxX = Math.max(0, window.innerWidth - rect.width);
    const maxY = Math.max(0, window.innerHeight - rect.height);
    const x = Math.max(0, Math.min(maxX, left));
    const y = Math.max(0, Math.min(maxY, top));
    overlay.style.left = x + "px";
    overlay.style.top = y + "px";
    overlay.style.right = "auto";
    overlay.style.bottom = "auto";
    positionMenu();
    return { x, y };
  };
  function mount() {
    if (!document.body || overlay?.isConnected) return;
    overlay = document.createElement("div");
    overlay.style.cssText =
      "position:fixed;right:12px;bottom:12px;z-index:2147483647";
    const root = overlay.attachShadow({ mode: "open" });
    root.innerHTML =
      '<style>' +
      'div{font:13px system-ui;background:#1b1c30;color:white;display:flex;align-items:center;gap:6px;padding:6px 8px;border-radius:12px;border:1px solid rgba(255,255,255,.1);box-shadow:0 6px 24px #0005}' +
      'button{font:inherit;font-weight:500;cursor:pointer;padding:6px 10px;border:1px solid transparent;border-radius:8px;transition:background .12s,opacity .12s}' +
      'button:disabled{opacity:.4;cursor:default}' +
      'button.pick{background:#6758ff;color:#fff}button.pick:hover:not(:disabled){background:#5748eb}' +
      'button.undo{background:rgba(255,255,255,.1);color:#e4e6f5;border-color:rgba(255,255,255,.14)}button.undo:hover:not(:disabled){background:rgba(255,255,255,.18)}' +
      'button.stop{background:rgba(244,63,94,.2);color:#fecdd3;border-color:rgba(244,63,94,.35)}button.stop:hover:not(:disabled){background:rgba(244,63,94,.32)}' +
      'b{display:inline-flex;align-items:center;gap:5px;padding:0 5px 0 2px;color:#fda4af;cursor:grab;user-select:none;touch-action:none;white-space:nowrap;font-weight:600}' +
      'b:active{cursor:grabbing}' +
      'b[data-state="paused"]{color:#fbbf24}' +
      'b[data-state="checking"]{color:#c4b5fd}' +
      'b::before{content:"⋮⋮";letter-spacing:-2px;opacity:.45;font-size:11px;margin-right:1px}' +
      'section{box-shadow:0 8px 28px #0006;border:1px solid rgba(255,255,255,.1)}' +
      'section button{background:rgba(255,255,255,.08);color:#fff;border:1px solid rgba(255,255,255,.1);text-align:left}' +
      'section button:hover{background:#6758ff;border-color:#6758ff}' +
      'section header{padding:10px 10px 8px;border-bottom:1px solid rgba(255,255,255,.12);display:grid;gap:2px}' +
      'section header small{color:#a5b4fc;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '</style><div><b></b><button class="pick" type="button" title="Comprobar que un texto, botón o estado sea el esperado">Comprobar</button><button class="stop" type="button">Detener</button></div>';
    const [pick, stop] = root.querySelectorAll("button");
    const bar = root.querySelector("div");
    const handle = root.querySelector("b");
    const undo = document.createElement("button");
    undo.className = "undo";
    undo.textContent = "Deshacer";
    undo.title =
      "Quitar la última acción grabada. No revierte cambios en el sitio.";
    undo.onclick = () => {
      if (!canUndo) return;
      send({ action: "Deshacer" });
      cancel();
    };
    stop.before(undo);
    const menu = document.createElement("section");
    menu.style.cssText =
      "position:absolute;bottom:calc(100% + 6px);right:0;display:grid;gap:6px;max-height:60vh;overflow:auto;background:#1b1c30;border-radius:10px;width:min(280px,85vw);font:13.5px system-ui;color:white";
    root.append(menu);
    const ring = document.createElement("span");
    ring.className = "ring";
    ring.style.cssText =
      "position:fixed;pointer-events:none;outline:3px solid #6758ff;background:#635bff25;border-radius:4px;display:none";
    const flashRing = document.createElement("span");
    flashRing.className = "flash";
    flashRing.style.cssText =
      "position:fixed;pointer-events:none;outline:3px solid #22c55e;background:#22c55e22;border-radius:4px;display:none";
    const tip = document.createElement("em");
    tip.style.cssText =
      "position:fixed;pointer-events:none;display:none;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:12px/1.2 system-ui;font-style:normal;background:#202139;color:white;padding:4px 7px;border-radius:6px;box-shadow:0 2px 8px #0004";
    root.prepend(ring, flashRing, tip);
    handle.title = "Arrastra para mover la barra";
    handle.onpointerdown = (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      const rect = overlay.getBoundingClientRect();
      const offsetX = e.clientX - rect.left;
      const offsetY = e.clientY - rect.top;
      handle.setPointerCapture(e.pointerId);
      const onMove = (ev) => applyPos(ev.clientX - offsetX, ev.clientY - offsetY);
      const onUp = (ev) => {
        handle.releasePointerCapture(ev.pointerId);
        handle.removeEventListener("pointermove", onMove);
        handle.removeEventListener("pointerup", onUp);
        const pos = applyPos(ev.clientX - offsetX, ev.clientY - offsetY);
        try {
          sessionStorage.setItem(posKey, JSON.stringify(pos));
        } catch {}
      };
      handle.addEventListener("pointermove", onMove);
      handle.addEventListener("pointerup", onUp);
    };
    const showQuickChecks = () => {
      menu.replaceChildren();
      positionMenu();
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = "Comprobar URL actual";
      btn.style.cssText = "margin:8px;padding:9px;text-align:left";
      btn.onclick = () => {
        emit("URL", null, location.href);
        cancel();
      };
      menu.append(btn);
    };
    pick.onclick = () => {
      clearSelection();
      validating = !validating;
      if (validating) showQuickChecks();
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
      if (overlay.style.left) {
        const rect = overlay.getBoundingClientRect();
        applyPos(rect.left, rect.top);
      }
    };
    position();
    try {
      const saved = JSON.parse(sessionStorage.getItem(posKey) || "null");
      if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y))
        applyPos(saved.x, saved.y);
    } catch {}
    window.addEventListener("resize", () => {
      if (overlay.style.left) {
        const rect = overlay.getBoundingClientRect();
        applyPos(rect.left, rect.top);
      }
    });
    bar.style.cursor = "default";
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
    root.querySelector(".ring").style.display = "none";
    root.querySelector("em").style.display = "none";
  }
  function cancel() {
    validating = false;
    clearSelection();
    render();
  }
  function choose(el) {
    const menu = overlay.shadowRoot.querySelector("section");
    menu.replaceChildren();
    positionMenu();
    const header = document.createElement("header");
    const title = document.createElement("strong");
    title.textContent = "¿Qué quieres comprobar?";
    const targetName = (
      el.getAttribute("aria-label") ||
      el.labels?.[0]?.innerText ||
      el.innerText ||
      el.placeholder ||
      el.name ||
      ""
    )
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 48);
    const sub = document.createElement("small");
    sub.textContent = el.localName + (targetName ? " · " + targetName : "");
    header.append(title, sub);
    menu.append(header);
    const option = (action, label, value = "") => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = label;
      btn.style.cssText = "margin:0 8px 6px;padding:9px";
      if (menu.children.length === 1) btn.style.marginTop = "8px";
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
    ) {
      option("Texto exacto", "Texto exacto · " + text, text);
      option("Contiene", "Contiene texto · " + text, text);
    }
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
    const badge = root.querySelector("b");
    badge.dataset.state = paused
      ? "paused"
      : validating
        ? "checking"
        : "recording";
    badge.textContent = paused
      ? "Ⅱ En pausa"
      : validating
        ? "Elige elemento"
        : "● " + count;
    const [pick, undo] = root.querySelectorAll("button");
    pick.textContent = validating ? "Cancelar" : "Comprobar";
    pick.disabled = paused;
    undo.disabled = paused || !canUndo;
    setCrosshair(validating && !paused);
  }
  window[binding + "State"] = (state) => {
    if (typeof state === "boolean") {
      paused = state;
      if (overlay) clearSelection();
      validating = false;
    } else if (state && typeof state === "object") {
      if (typeof state.paused === "boolean" && state.paused !== paused) {
        paused = state.paused;
        if (overlay) clearSelection();
        validating = false;
      }
      if (typeof state.count === "number") count = state.count;
      if (typeof state.canUndo === "boolean") canUndo = state.canUndo;
    }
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
      overlay.shadowRoot.querySelector("section").children.length > 1
    )
      return;
    const { x, y, width, height } = el.getBoundingClientRect();
    Object.assign(overlay.shadowRoot.querySelector(".ring").style, {
      display: "block",
      left: x + "px",
      top: y + "px",
      width: width + "px",
      height: height + "px",
    });
    const tip = overlay.shadowRoot.querySelector("em");
    const label = (
      el.getAttribute("aria-label") ||
      el.labels?.[0]?.innerText ||
      el.innerText ||
      el.placeholder ||
      el.name ||
      ""
    )
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 40);
    tip.textContent = el.localName + (label ? " · " + label : "");
    tip.style.display = "block";
    const tipTop = y > 30 ? y - 28 : Math.min(window.innerHeight - 28, y + height + 6);
    const tipLeft = Math.max(4, Math.min(window.innerWidth - 264, x));
    tip.style.left = tipLeft + "px";
    tip.style.top = tipTop + "px";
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
    count: steps.length,
    canUndo: false,
  };
  const allowed = new Set([
    "Visible",
    "Texto exacto",
    "Contiene",
    "URL",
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
  const syncState = () =>
    page
      .evaluate(
        ([key, value]) => window[key]?.(value),
        [
          binding + "State",
          { paused, count: steps.length, canUndo: steps.length > originalLength },
        ],
      )
      .catch(() => {});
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
      (event.action !== "URL" && typeof event.locator?.value !== "string")
    )
      return;
    const step =
      event.action === "URL"
        ? {
            action: "URL",
            value: event.value.slice(0, 8192),
            enabled: true,
          }
        : {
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
  page.on("load", syncState);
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
    if (next !== paused || changed) {
      paused = next;
      await syncState();
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  page.off("load", syncState);
}
module.exports = { record };
