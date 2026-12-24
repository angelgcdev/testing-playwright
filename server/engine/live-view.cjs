const { centerTestWindow } = require("./test-window.cjs");

// The viewer has its own context. Resizing or closing it cannot change
// the page under test, its viewport, or its input coordinates.
async function openLiveView(browser, source, name, placement) {
  const view = await browser.newPage({ viewport: null });
  try {
    await centerTestWindow(view, "chromium", placement).catch((error) =>
      console.warn("No se pudo centrar el visor:", error.message),
    );
    const { width, height } = source.viewportSize();
    await view.setContent(`
      <html lang="es"><meta charset="utf-8">
      <style>
        body { margin:0; background:#17191e; color:white; display:grid;
               place-items:center; font:15px system-ui; overflow:hidden }
        img { position:fixed; inset:0; width:100%; height:100%; object-fit:contain }
        #testora-cursor {
          position:fixed; left:0; top:0; width:24px; height:24px;
          pointer-events:none; z-index:20; opacity:0;
          transform:translate3d(-40px,-40px,0);
          transition:transform 240ms cubic-bezier(.22,1,.36,1), opacity 180ms ease;
          filter:drop-shadow(0 2px 5px rgba(0,0,0,.45));
        }
        #testora-ripple {
          position:fixed; left:0; top:0; width:34px; height:34px;
          margin:-17px 0 0 -17px; border-radius:999px;
          border:2.5px solid #8b7eff; background:rgba(103,88,255,.22);
          pointer-events:none; z-index:19; opacity:0;
        }
        #testora-ripple.play {
          animation:testora-pulse 420ms cubic-bezier(.16,1,.3,1) forwards;
        }
        @keyframes testora-pulse {
          0% { opacity:.95; transform:translate3d(var(--rx),var(--ry),0) scale(.35) }
          100% { opacity:0; transform:translate3d(var(--rx),var(--ry),0) scale(1.9) }
        }
      </style>
      <span>Preparando vista de la prueba…</span>
      <img alt="">
      <div id="testora-ripple"></div>
      <svg id="testora-cursor" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 2l15 11.2-6.5.9 3.6 6.7-2.6 1.3-3.6-6.7-5 4.4V2z"
              fill="#6758ff" stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round"/>
      </svg>
      <script>
        window.__testoraMove = (x, y, vw, vh, kind) => {
          const cursor = document.getElementById("testora-cursor");
          const ripple = document.getElementById("testora-ripple");
          if (!cursor || !vw || !vh) return;
          const rw = window.innerWidth, rh = window.innerHeight;
          const scale = Math.min(rw / vw, rh / vh);
          const ox = (rw - vw * scale) / 2;
          const oy = (rh - vh * scale) / 2;
          const px = ox + x * scale;
          const py = oy + y * scale;
          cursor.style.opacity = "1";
          cursor.style.transform = "translate3d(" + px + "px," + py + "px,0)";
          if (ripple && (kind === "click" || kind === "dblclick")) {
            ripple.style.setProperty("--rx", px + "px");
            ripple.style.setProperty("--ry", py + "px");
            ripple.classList.remove("play");
            void ripple.offsetWidth;
            ripple.classList.add("play");
          }
        };
      </script>
      </html>`);
    await view.evaluate(
      (title) => (document.title = title),
      `Testora · ${name} · ${width} × ${height} · Solo lectura`,
    );
    const image = await view.waitForSelector("img", { state: "attached" });
    view.on("framenavigated", (frame) => {
      if (frame === view.mainFrame()) void view.close().catch(() => {});
    });

    source.once("close", () => view.close().catch(() => {}));
    const display = (data) =>
      image.evaluate((img, data) => {
        document.querySelector("span")?.remove();
        img.src = "data:image/jpeg;base64," + data;
      }, data);
    if (source.context().browser()?.browserType().name() === "chromium") {
      try {
        await streamChromium(source, view, display, placement?.count);
        return view;
      } catch (error) {
        console.warn(
          "Transmisión CDP no disponible. Se usarán capturas.",
          error.message,
        );
      }
    }

    // Firefox and WebKit do not support Chromium's screencast protocol.
    let timer;
    const active = () => !source.isClosed() && !view.isClosed();
    const render = async () => {
      if (!active()) return;
      try {
        const frame = await source.screenshot({
          type: "jpeg",
          quality: 80,
          caret: "initial",
          timeout: 1000,
        });
        await display(frame.toString("base64"));
      } catch {
        // A navigation can invalidate a frame. Retry on the next tick.
      }
      if (active()) timer = setTimeout(render, 80);
    };
    view.once("close", () => clearTimeout(timer));
    void render();
    return view;
  } catch (error) {
    await view.close().catch(() => {});
    throw error;
  }
}

function streamProfile(count = 1) {
  if (count <= 1) return { fps: 30, quality: 80 };
  if (count <= 2) return { fps: 20, quality: 80 };
  if (count <= 4) return { fps: 15, quality: 75 };
  if (count <= 8) return { fps: 10, quality: 70 };
  return { fps: 5, quality: 65 };
}

async function streamChromium(source, view, display, count) {
  const { fps, quality } = streamProfile(count);
  const viewport = source.viewportSize();
  const session = await source.context().newCDPSession(source);
  let stopped = false,
    pending,
    rendering = false;
  const stop = async () => {
    if (stopped) return;
    stopped = true;
    pending = undefined;
    session.off("Page.screencastFrame", receive);
    await session.send("Page.stopScreencast").catch(() => {});
    await session.detach().catch(() => {});
  };
  // Limit presentation rather than dropping every Nth source frame. A
  // single change on an otherwise static page must reach the viewer.
  async function receive({ data, sessionId }) {
    if (stopped) return;
    void session.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    pending = data;
    if (rendering) return;
    rendering = true;
    while (pending && !stopped) {
      const frame = pending;
      pending = undefined;
      await Promise.all([
        display(frame).catch(stop),
        new Promise((resolve) => setTimeout(resolve, Math.ceil(1000 / fps))),
      ]);
    }
    rendering = false;
  }
  view.once("close", stop);
  session.on("Page.screencastFrame", receive);
  let current;
  async function fit(width, height) {
    if (
      stopped ||
      !Number.isInteger(width) ||
      !Number.isInteger(height) ||
      width < 1 ||
      height < 1
    )
      return;
    const maxWidth = Math.min(viewport.width, width);
    const maxHeight = Math.min(viewport.height, height);
    if (current?.maxWidth === maxWidth && current.maxHeight === maxHeight)
      return;
    const options = { format: "jpeg", quality, maxWidth, maxHeight };
    if (current) await session.send("Page.stopScreencast");
    if (stopped) return;
    try {
      await session.send("Page.startScreencast", options);
      current = options;
    } catch (error) {
      if (!current) throw error;
      // Preserve the last working stream if resizing fails.
      if (!stopped) await session.send("Page.startScreencast", current);
    }
  }
  try {
    let resizing = Promise.resolve();
    await view.exposeFunction("fitTestoraStream", (width, height) => {
      resizing = resizing.then(() => fit(width, height)).catch(stop);
      return resizing;
    });
    const size = await view.evaluate(() => {
      let timer;
      window.addEventListener("resize", () => {
        clearTimeout(timer);
        timer = setTimeout(
          () => window.fitTestoraStream(innerWidth, innerHeight),
          200,
        );
      });
      return [innerWidth, innerHeight];
    });
    resizing = fit(...size);
    await resizing;
    if (view.isClosed()) await stop();
  } catch (error) {
    await stop();
    throw error;
  }
}

const CURSOR_ACTIONS = {
  Clic: "click",
  "Doble clic": "dblclick",
  Marcar: "click",
  Desmarcar: "click",
  Escribir: "move",
  Limpiar: "move",
  Seleccionar: "move",
  "Pasar cursor": "move",
  Tecla: "move",
  Desplazar: "move",
};

async function moveLiveCursor(view, source, locator, action) {
  const kind = CURSOR_ACTIONS[action];
  if (!kind || !view || view.isClosed() || !locator) return;
  const vp = source.viewportSize();
  if (!vp?.width || !vp?.height) return;
  const box = await locator.boundingBox({ timeout: 300 }).catch(() => null);
  if (!box) return;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  if (view.isGrid) {
    await view.page
      .evaluate(
        ([idx, cx, cy, vw, vh, mode]) =>
          window.__gridMove?.(idx, cx, cy, vw, vh, mode),
        [view.index, x, y, vp.width, vp.height, kind],
      )
      .catch(() => {});
  } else {
    await view
      .evaluate(
        ([cx, cy, vw, vh, mode]) => window.__testoraMove?.(cx, cy, vw, vh, mode),
        [x, y, vp.width, vp.height, kind],
      )
      .catch(() => {});
  }
  await new Promise((r) => setTimeout(r, kind === "move" ? 150 : 220));
}

async function openGridViewer(browser, count) {
  const page = await browser.newPage({ viewport: null });
  const cols = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / cols);
  const { fps, quality } = streamProfile(count);
  await page.setContent(`
    <html lang="es"><meta charset="utf-8">
    <title>Testing Playwright · Ejecución en paralelo (${count})</title>
    <style>
      * { box-sizing: border-box; }
      body {
        margin: 0; height: 100vh; background: #081220; color: #edf4fc;
        font: 12px/1.3 "Google Sans", system-ui, sans-serif; overflow: hidden;
        display: grid; grid-template-columns: repeat(${cols}, minmax(0, 1fr));
        grid-template-rows: repeat(${rows}, minmax(0, 1fr)); gap: 6px; padding: 6px;
      }
      .slot {
        display: flex; flex-direction: column; min-width: 0; min-height: 0;
        background: #132238; border-radius: 12px; overflow: hidden; cursor: pointer;
        border: 1px solid #23364f;
      }
      .slot.passed { border-color: rgba(74, 222, 128, 0.55); }
      .slot.failed { border-color: rgba(248, 113, 113, 0.65); }
      .slot.zoomed { position: fixed; inset: 6px; z-index: 50; }
      .bar {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        padding: 5px 10px; background: #0e1a2b; flex-shrink: 0;
      }
      .name { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .badge {
        font-size: 11px; font-weight: 600; padding: 1px 7px; border-radius: 999px;
        background: rgba(56, 189, 248, 0.16); color: #38bdf8; white-space: nowrap; flex-shrink: 0;
      }
      .slot.passed .badge { background: rgba(74, 222, 128, 0.16); color: #4ade80; }
      .slot.failed .badge { background: rgba(248, 113, 113, 0.18); color: #f87171; }
      .slot.idle .badge { background: rgba(150, 174, 199, 0.15); color: #96aec7; }
      .stage { position: relative; flex: 1; min-height: 0; background: #0b1626; display: grid; place-items: center; }
      .stage span { color: #96aec7; font-size: 12px; }
      .stage img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; display: none; }
      .stage.ready img { display: block; }
      .stage.ready span { display: none; }
      .cursor {
        position: absolute; left: 0; top: 0; width: 18px; height: 18px;
        pointer-events: none; z-index: 20; opacity: 0;
        transform: translate3d(-40px,-40px,0);
        transition: transform 220ms cubic-bezier(.22,1,.36,1), opacity 160ms ease;
        filter: drop-shadow(0 2px 4px rgba(0,0,0,.5));
      }
      .ripple {
        position: absolute; left: 0; top: 0; width: 26px; height: 26px;
        margin: -13px 0 0 -13px; border-radius: 999px;
        border: 2px solid #38bdf8; background: rgba(56, 189, 248, 0.25);
        pointer-events: none; z-index: 19; opacity: 0;
      }
      .ripple.play { animation: pulse 400ms cubic-bezier(.16,1,.3,1) forwards; }
      @keyframes pulse {
        0% { opacity: .95; transform: translate3d(var(--rx),var(--ry),0) scale(.35); }
        100% { opacity: 0; transform: translate3d(var(--rx),var(--ry),0) scale(1.9); }
      }
    </style>
    ${Array.from(
      { length: count },
      (_, i) => `
      <div class="slot idle" data-slot="${i}" title="Clic para ampliar o volver a la cuadrícula">
        <div class="bar"><span class="name">En espera…</span><span class="badge">Libre</span></div>
        <div class="stage">
          <span>Esperando prueba…</span>
          <img alt="">
          <div class="ripple"></div>
          <svg class="cursor" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 2l15 11.2-6.5.9 3.6 6.7-2.6 1.3-3.6-6.7-5 4.4V2z"
                  fill="#03a9f4" stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round"/>
          </svg>
        </div>
      </div>`,
    ).join("")}
    <script>
      const STATUS_LABEL = { idle: "Libre", running: "En curso", passed: "Exitosa", failed: "Fallida" };
      document.querySelectorAll(".slot").forEach((el) => {
        el.addEventListener("click", () => el.classList.toggle("zoomed"));
      });
      window.__gridSlot = (index, name, status) => {
        const el = document.querySelector(\`.slot[data-slot="\${index}"]\`);
        if (!el) return;
        el.classList.remove("idle", "running", "passed", "failed");
        el.classList.add(status);
        if (name) el.querySelector(".name").textContent = name;
        el.querySelector(".badge").textContent = STATUS_LABEL[status] || status;
      };
      window.__gridFrame = (index, data) => {
        const el = document.querySelector(\`.slot[data-slot="\${index}"] .stage\`);
        if (!el) return;
        const img = el.querySelector("img");
        img.src = "data:image/jpeg;base64," + data;
        el.classList.add("ready");
      };
      window.__gridMove = (index, x, y, vw, vh, kind) => {
        const stage = document.querySelector(\`.slot[data-slot="\${index}"] .stage\`);
        if (!stage || !vw || !vh) return;
        const cursor = stage.querySelector(".cursor");
        const ripple = stage.querySelector(".ripple");
        const rw = stage.clientWidth, rh = stage.clientHeight;
        const scale = Math.min(rw / vw, rh / vh);
        const ox = (rw - vw * scale) / 2;
        const oy = (rh - vh * scale) / 2;
        const px = ox + x * scale;
        const py = oy + y * scale;
        cursor.style.opacity = "1";
        cursor.style.transform = "translate3d(" + px + "px," + py + "px,0)";
        if (ripple && (kind === "click" || kind === "dblclick")) {
          ripple.classList.remove("play");
          void ripple.offsetWidth;
          ripple.style.setProperty("--rx", px + "px");
          ripple.style.setProperty("--ry", py + "px");
          ripple.classList.add("play");
        }
      };
    </script>
    </html>`);

  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame()) void page.close().catch(() => {});
  });

  async function attach(source, name, index) {
    if (page.isClosed()) return undefined;
    await page
      .evaluate(([i, n]) => window.__gridSlot?.(i, n, "running"), [index, name])
      .catch(() => {});

    const setStatus = (status) => {
      if (page.isClosed()) return;
      void page
        .evaluate(([i, s]) => window.__gridSlot?.(i, "", s), [index, status])
        .catch(() => {});
    };

    const display = (data) =>
      page
        .evaluate(([i, d]) => window.__gridFrame?.(i, d), [index, data])
        .catch(() => {});

    if (source.context().browser()?.browserType().name() === "chromium") {
      try {
        const vp = source.viewportSize();
        const cellSize = await page
          .evaluate(([i]) => {
            const st = document.querySelector(`.slot[data-slot="${i}"] .stage`);
            return st ? [st.clientWidth, st.clientHeight] : [640, 360];
          }, [index])
          .catch(() => [640, 360]);
        const maxWidth = Math.max(160, Math.min(vp.width, cellSize[0]));
        const maxHeight = Math.max(120, Math.min(vp.height, cellSize[1]));
        const session = await source.context().newCDPSession(source);
        let stopped = false,
          pending,
          rendering = false;
        const stop = async () => {
          if (stopped) return;
          stopped = true;
          pending = undefined;
          session.off("Page.screencastFrame", receive);
          await session.send("Page.stopScreencast").catch(() => {});
          await session.detach().catch(() => {});
        };
        async function receive({ data, sessionId }) {
          if (stopped || page.isClosed()) return stop();
          void session
            .send("Page.screencastFrameAck", { sessionId })
            .catch(() => {});
          pending = data;
          if (rendering) return;
          rendering = true;
          while (pending && !stopped) {
            const frame = pending;
            pending = undefined;
            await Promise.all([
              display(frame),
              new Promise((r) => setTimeout(r, Math.ceil(1000 / fps))),
            ]);
          }
          rendering = false;
        }
        source.once("close", stop);
        page.once("close", stop);
        session.on("Page.screencastFrame", receive);
        await session.send("Page.startScreencast", {
          format: "jpeg",
          quality,
          maxWidth,
          maxHeight,
        });
        return {
          page,
          isGrid: true,
          index,
          isClosed: () => page.isClosed(),
          setStatus,
        };
      } catch (error) {
        console.warn("Transmisión en grilla no disponible:", error.message);
      }
    }

    let timer;
    const active = () => !source.isClosed() && !page.isClosed();
    const render = async () => {
      if (!active()) return;
      try {
        const frame = await source.screenshot({
          type: "jpeg",
          quality: 75,
          caret: "initial",
          timeout: 1000,
        });
        await display(frame.toString("base64"));
      } catch {}
      if (active()) timer = setTimeout(render, Math.max(120, Math.ceil(1000 / fps)));
    };
    source.once("close", () => clearTimeout(timer));
    page.once("close", () => clearTimeout(timer));
    void render();
    return {
      page,
      isGrid: true,
      index,
      isClosed: () => page.isClosed(),
      setStatus,
    };
  }

  return {
    page,
    attach,
    close: () => page.close().catch(() => {}),
  };
}

module.exports = { openLiveView, openGridViewer, moveLiveCursor, streamProfile };
