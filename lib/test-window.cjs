const { execFile } = require("node:child_process");
const { randomUUID } = require("node:crypto");

function windowBounds(
  { left, top, width, height },
  { index = 0, count = 1, layout = "tile" } = {},
) {
  if (count > 1 && layout === "tile") {
    const cols = Math.ceil(Math.sqrt(count));
    const rows = Math.ceil(count / cols);
    const w = Math.floor(width / cols);
    const h = Math.floor(height / rows);
    return {
      left: left + (index % cols) * w,
      top: top + Math.floor(index / cols) * h,
      width: w,
      height: h,
    };
  }
  const w = Math.round(width * 0.85);
  const h = Math.round(height * 0.85);
  const position =
    count > 1 && layout === "cascade" ? index / (count - 1) : 0.5;
  return {
    left: left + Math.round((width - w) * position),
    top: top + Math.round((height - h) * position),
    width: w,
    height: h,
  };
}

async function centerTestWindow(page, browser, placement) {
  await page.bringToFront().catch(() => {});
  const area = await page.evaluate(() => ({
    width: screen.availWidth,
    height: screen.availHeight,
    left: screen.availLeft || 0,
    top: screen.availTop || 0,
  }));
  const target = windowBounds(area, placement);
  if (process.platform === "win32" && !placement?.index)
    return centerNativeWindow(page, target);
  if (browser !== "chromium") return;

  const session = await page.context().newCDPSession(page);
  try {
    const { windowId, bounds } = await session.send(
      "Browser.getWindowForTarget",
    );
    if (bounds.windowState !== "normal") {
      await session.send("Browser.setWindowBounds", {
        windowId,
        bounds: { windowState: "normal" },
      });
    }
    await session.send("Browser.setWindowBounds", { windowId, bounds: target });
  } finally {
    await session.detach();
  }
}

// Identify only this blank page by its temporary title, even when
// several suite windows share a browser process.
async function centerNativeWindow(page, { left, top, width, height }) {
  if (![left, top, width, height].every(Number.isSafeInteger))
    throw Error("Dimensiones de ventana inválidas");
  const marker = randomUUID();
  await page.evaluate((title) => (document.title = title), marker);
  const script = `
Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public class TestWindow {
  public delegate bool Callback(IntPtr hwnd, IntPtr data);
  [DllImport("user32.dll")] static extern bool EnumWindows(Callback cb, IntPtr data);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr hwnd, StringBuilder text, int size);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hwnd, IntPtr after, int x, int y, int w, int h, uint flags);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr hwnd);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr hwnd);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hwnd);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr hwnd, int command);
  public static bool Present(IntPtr hwnd, int x, int y, int width, int height) {
    if (IsZoomed(hwnd) || IsIconic(hwnd)) ShowWindow(hwnd, 9);
    if (!SetWindowPos(hwnd, IntPtr.Zero, x, y, width, height, 0x40)) return false;
    if (GetForegroundWindow() != hwnd && !SetForegroundWindow(hwnd)) {
      // Raise once if Windows denied activation. Never pin the test window.
      const uint keepBounds = 0x0001 | 0x0002;
      try {
        SetWindowPos(hwnd, new IntPtr(-1), 0, 0, 0, 0, keepBounds);
      } finally {
        SetWindowPos(hwnd, new IntPtr(-2), 0, 0, 0, 0, keepBounds);
      }
      SetForegroundWindow(hwnd);
    }
    return true;
  }
  public static IntPtr Find(string marker) {
    IntPtr result = IntPtr.Zero;
    var text = new StringBuilder(256);
    EnumWindows((hwnd, data) => {
      if (GetWindowText(hwnd, text, text.Capacity) == 0 || !text.ToString().Contains(marker)) return true;
      result = hwnd;
      return false;
    }, IntPtr.Zero);
    return result;
  }
}
"@
for ($i = 0; $i -lt 10; $i++) {
  $h = [TestWindow]::Find('${marker}')
  if ($h -ne [IntPtr]::Zero) {
    if ([TestWindow]::Present($h, ${left}, ${top}, ${width}, ${height})) { exit 0 }
  }
  Start-Sleep -Milliseconds 50
}
exit 1`;
  try {
    await new Promise((resolve, reject) => {
      execFile(
        "powershell.exe",
        ["-NoProfile", "-NonInteractive", "-Command", script],
        { windowsHide: true, timeout: 5000 },
        (error) =>
          error
            ? reject(new Error("Windows no pudo ajustar la ventana"))
            : resolve(),
      ).stdin.end();
    });
  } finally {
    await page.evaluate(() => (document.title = ""));
  }
}

module.exports = { centerTestWindow, windowBounds };
