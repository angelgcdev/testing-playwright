import type { Row } from "./dashboard";
import { ChevronDown } from "lucide-react";

type Props = { v: Row; set: (next: Row) => void };

export function ExecutionSettings({ v, set }: Props) {
  const change = (key: string, value: unknown) => set({ ...v, [key]: value });
  const number = (key: string, label: string, min: number, max?: number) => (
    <label>
      {label}
      <input
        type="number"
        required
        min={min}
        max={max}
        value={v[key] ?? 0}
        onChange={({ target }) =>
          change(key, target.value === "" ? "" : target.valueAsNumber)
        }
      />
    </label>
  );
  const toggle = (key: string, label: string) => (
    <label className="inline">
      {label}
      <input
        type="checkbox"
        checked={!!v[key]}
        onChange={(e) => change(key, e.target.checked)}
      />
    </label>
  );
  return (
    <div className="executionSettings">
      <p>Estos ajustes se guardan para todo el proyecto.</p>
      <div className="pair">
        <label>
          Navegador
          <select
            value={v.browser}
            onChange={(e) => change("browser", e.target.value)}
          >
            <option value="chromium">Chromium</option>
            <option value="firefox">Firefox</option>
            <option value="webkit">WebKit</option>
          </select>
        </label>
        <label>
          Modo de ejecución
          <select
            value={v.parallel}
            onChange={(e) => change("parallel", +e.target.value)}
          >
            <option value={1}>Secuencial</option>
            {[2, 3, 4].map((n) => (
              <option key={n} value={n}>
                Paralelo · {n} a la vez
              </option>
            ))}
          </select>
        </label>
      </div>
      <p aria-live="polite">
        {v.parallel === 1
          ? "Los grupos y las selecciones se ejecutan una prueba a la vez."
          : `En grupos y selecciones se ejecutan hasta ${v.parallel} pruebas a la vez. Usa pruebas independientes.`}
        {v.browser !== "chromium" &&
          " Instala el navegador elegido con Playwright."}
      </p>
      {toggle("visible", "Mostrar el navegador")}
      <fieldset>
        <legend>Evidencias</legend>
        {toggle("shot", "Capturar al terminar cada prueba")}
        {toggle("video", "Grabar video")}
        {toggle("trace", "Guardar traza")}
        <p>Las evidencias pueden incluir datos privados.</p>
      </fieldset>
      <details
        onInvalidCapture={(e) => {
          e.currentTarget.open = true;
        }}
      >
        <summary>
          Opciones avanzadas <ChevronDown />
        </summary>
        <div className="pair">
          {number("timeout", "Espera por acción (ms)", 500, 60000)}
          {number("slow", "Pausa por acción (ms)", 0, 2000)}
          {number("width", "Ancho (px)", 320, 2560)}
          {number("height", "Alto (px)", 400, 1600)}
          {number("retries", "Reintentos (0–3)", 0, 3)}
          {number("retention", "Conservar evidencias (días)", 0)}
        </div>
        <p>Con 0 días, las evidencias se conservan indefinidamente.</p>
      </details>
    </div>
  );
}
