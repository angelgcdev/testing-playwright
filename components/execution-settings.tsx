import type { Row } from "./dashboard";
import { ChevronDown } from "lucide-react";

type Props = { v: Row; set: (next: Row) => void };

export function ExecutionSettings({ v, set }: Props) {
  const change = (key: string, value: unknown) => set({ ...v, [key]: value });
  const number = (
    key: string,
    label: string,
    min: number,
    max?: number,
    fallback = 0,
  ) => (
    <label>
      {label}
      <input
        type="number"
        required
        min={min}
        max={max}
        value={v[key] ?? fallback}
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
          {number(
            "navigationTimeout",
            "Navegación (ms)",
            500,
            120000,
            Math.max(30000, v.timeout),
          )}
          {number("captureTimeout", "Captura (ms)", 500, 60000, 10000)}
          {number("width", "Ancho (px)", 320, 2560)}
          {number("height", "Alto (px)", 400, 1600)}
          {number("retries", "Reintentos (0–3)", 0, 3)}
          {number("retention", "Conservar evidencias (días)", 0)}
        </div>
        <p>Con 0 días, las evidencias se conservan indefinidamente.</p>
        <label>
          Ventanas en paralelo
          <select
            value={v.windowLayout ?? "tile"}
            onChange={(e) => change("windowLayout", e.target.value)}
          >
            <option value="tile">Mosaico</option>
            <option value="cascade">Cascada</option>
            <option value="center">Centradas</option>
          </select>
        </label>
      </details>
    </div>
  );
}
