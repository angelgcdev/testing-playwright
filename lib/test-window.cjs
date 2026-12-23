const { execFile } = require("node:child_process");
const { randomUUID } = require("node:crypto");

async function centerTestWindow(page, browser) {
  await page.bringToFront().catch(() => {});
  if (process.platform === "win32") return centerNativeWindow(page);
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
    const target = await page.evaluate(() => {
      const { availWidth, availHeight, availLeft, availTop } = screen;
      const width = Math.round(availWidth * 0.85);
      const height = Math.round(availHeight * 0.85);
      return {
        width,
        height,
        left: availLeft + Math.round((availWidth - width) / 2),
        top: availTop + Math.round((availHeight - height) / 2),
      };
    });
    await session.send("Browser.setWindowBounds", { windowId, bounds: target });
  } finally {
    await session.detach();
  }
}

// Identify only this blank page by its temporary title, even when
// several suite windows share a browser process.
async function centerNativeWindow(page) {
  const marker = randomUUID();
  await page.evaluate((title) => (document.title = title), marker);
  const script = `
Add-Type -AssemblyName System.Windows.Forms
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
    $a = [System.Windows.Forms.Screen]::FromHandle($h).WorkingArea
    $w = [int]($a.Width * 0.85)
    $height = [int]($a.Height * 0.85)
    if ([TestWindow]::Present($h, $a.X + ($a.Width-$w)/2, $a.Y + ($a.Height-$height)/2, $w, $height)) { exit 0 }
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

module.exports = { centerTestWindow };
