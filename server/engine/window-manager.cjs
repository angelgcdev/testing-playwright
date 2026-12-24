const { randomUUID } = require("node:crypto");
const { execFile } = require("node:child_process");

function runPowerShell(script) {
  const encoded = Buffer.from(script, "utf16le").toString("base64");
  return new Promise((resolve) => {
    execFile(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-WindowStyle",
        "Hidden",
        "-EncodedCommand",
        encoded,
      ],
      { windowsHide: true, timeout: 5000 },
      (error, stdout) => resolve({ error, stdout }),
    );
  });
}

async function arrangeRecordingWindows(
  page,
  { index = 0, count = 1, dockHost = true } = {},
) {
  if (process.platform !== "win32") return [];
  const marker = randomUUID();
  const originalTitle = await page.title().catch(() => "");
  const safeIndex = Math.max(0, Number(index) || 0);
  const safeCount = Math.max(1, Number(count) || 1);
  const dockFlag = dockHost ? "$true" : "$false";
  await page.evaluate((title) => (document.title = title), marker).catch(() => {});
  const script = `
Add-Type -AssemblyName System.Windows.Forms
Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public class TestoraWin {
  [StructLayout(LayoutKind.Sequential)]
  public struct RECT { public int Left, Top, Right, Bottom; }
  public delegate bool Callback(IntPtr hWnd, IntPtr data);
  [DllImport("user32.dll")] public static extern bool EnumWindows(Callback cb, IntPtr data);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int size);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
  [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr hWnd, int attr, out RECT value, int size);
  public static void PlaceExact(IntPtr hWnd, IntPtr after, int x, int y, int width, int height) {
    ShowWindow(hWnd, 9);
    SetWindowPos(hWnd, after, x, y, width, height, 0x0040);
    RECT wr, er;
    if (!GetWindowRect(hWnd, out wr) || DwmGetWindowAttribute(hWnd, 9, out er, Marshal.SizeOf(typeof(RECT))) != 0) return;
    int padL = er.Left - wr.Left;
    int padT = er.Top - wr.Top;
    int padR = wr.Right - er.Right;
    int padB = wr.Bottom - er.Bottom;
    SetWindowPos(hWnd, after, x - padL, y - padT, width + padL + padR, height + padT + padB, 0x0040);
  }
  public static IntPtr Find(string marker) {
    IntPtr result = IntPtr.Zero;
    var text = new StringBuilder(256);
    EnumWindows((hWnd, data) => {
      if (GetWindowText(hWnd, text, text.Capacity) == 0 || !text.ToString().Contains(marker)) return true;
      result = hWnd;
      return false;
    }, IntPtr.Zero);
    return result;
  }
}
"@
$area = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
$leftAreaW = [int][Math]::Floor($area.Width * 0.70)
$rightX = $area.X + $leftAreaW
$rightW = $area.Width - $leftAreaW
$count = ${safeCount}
$index = ${safeIndex}
$cols = [int][Math]::Ceiling([Math]::Sqrt($count))
$rows = [int][Math]::Ceiling($count / $cols)
$col = $index % $cols
$row = [int][Math]::Floor($index / $cols)
$cellW = [int][Math]::Floor($leftAreaW / $cols)
$cellH = [int][Math]::Floor($area.Height / $rows)
$winX = $area.X + $col * $cellW
$winY = $area.Y + $row * $cellH
$winW = if ($col -eq ($cols - 1)) { $leftAreaW - ($cols - 1) * $cellW } else { $cellW }
$winH = if ($row -eq ($rows - 1)) { $area.Height - ($rows - 1) * $cellH } else { $cellH }
$saved = @()
for ($i = 0; $i -lt 10; $i++) {
  $h = [TestoraWin]::Find('${marker}')
  if ($h -ne [IntPtr]::Zero) {
    if (${dockFlag}) {
      $hostWins = Get-Process | Where-Object { $_.MainWindowHandle -ne 0 -and $_.Path -notlike '*ms-playwright*' -and $_.MainWindowTitle -like '*Testing Playwright*' }
      foreach ($hw in $hostWins) {
        $hh = $hw.MainWindowHandle
        $rect = New-Object TestoraWin+RECT
        $zoomed = [TestoraWin]::IsZoomed($hh)
        if ([TestoraWin]::GetWindowRect($hh, [ref]$rect)) {
          $saved += [pscustomobject]@{
            hwnd = $hh.ToInt64()
            maximized = [bool]$zoomed
            left = $rect.Left
            top = $rect.Top
            width = $rect.Right - $rect.Left
            height = $rect.Bottom - $rect.Top
          }
        }
        [TestoraWin]::PlaceExact($hh, [IntPtr]::Zero, $rightX, $area.Y, $rightW, $area.Height)
      }
    }
    [TestoraWin]::PlaceExact($h, [IntPtr](-1), $winX, $winY, $winW, $winH)
    [TestoraWin]::SetWindowPos($h, [IntPtr](-2), 0, 0, 0, 0, 0x0003) | Out-Null
    [TestoraWin]::SetForegroundWindow($h) | Out-Null
    break
  }
  Start-Sleep -Milliseconds 50
}
if ($saved.Count -gt 0) {
  ConvertTo-Json -InputObject @($saved) -Compress
}`;
  try {
    const { error, stdout } = await runPowerShell(script);
    if (error || !stdout?.trim()) return [];
    try {
      const parsed = JSON.parse(stdout.trim());
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  } finally {
    await page
      .evaluate((title) => (document.title = title), originalTitle)
      .catch(() => {});
  }
}

async function restoreHostWindows(saved) {
  if (process.platform !== "win32" || !saved.length) return;
  const entries = saved
    .filter((w) =>
      [w.hwnd, w.left, w.top, w.width, w.height].every(Number.isSafeInteger),
    )
    .map(
      (w) =>
        `@{ hwnd = [IntPtr]::new(${w.hwnd}); maximized = $${Boolean(w.maximized)}; left = ${w.left}; top = ${w.top}; width = ${w.width}; height = ${w.height} }`,
    );
  if (!entries.length) return;
  const script = `
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class TestoraRestore {
  [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);
}
"@
foreach ($w in @(${entries.join(", ")})) {
  if (-not [TestoraRestore]::IsWindow($w.hwnd)) { continue }
  if ($w.maximized) {
    [TestoraRestore]::ShowWindow($w.hwnd, 3) | Out-Null
  } else {
    [TestoraRestore]::ShowWindow($w.hwnd, 9) | Out-Null
    [TestoraRestore]::SetWindowPos($w.hwnd, [IntPtr]::Zero, $w.left, $w.top, $w.width, $w.height, 0x0040) | Out-Null
  }
  [TestoraRestore]::SetForegroundWindow($w.hwnd) | Out-Null
}`;
  await runPowerShell(script);
}

module.exports = { arrangeRecordingWindows, restoreHostWindows };
