import type { Row } from "@/shared/types/domain";
import { ChevronDown, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

const DEFAULT_EXECUTION_OPTIONS = {
  timeout: 5000,
  slow: 0,
  navigationTimeout: 30000,
  captureTimeout: 10000,
  width: 1280,
  height: 800,
  retries: 0,
  retention: 0,
  windowLayout: "tile",
} as const;

const VIEWPORT_PRESETS = [
  { label: "Escritorio", width: 1280, height: 800 },
  { label: "Laptop", width: 1366, height: 768 },
  { label: "Móvil", width: 390, height: 844 },
] as const;

type Props = { v: Row; set: (next: Row) => void };

export function ExecutionSettings({ v, set }: Props) {
  const change = (key: string, value: unknown) => set({ ...v, [key]: value });
  const isDefault = Object.entries(DEFAULT_EXECUTION_OPTIONS).every(
    ([key, val]) => (v[key] ?? val) === val,
  );
  const number = (
    key: string,
    label: string,
    unit: string,
    min: number,
    max?: number,
    fallback = 0,
    hint?: string,
  ) => (
    <Label className="grid content-start gap-1.5 text-[13px] font-medium text-foreground">
      <span>{label}</span>
      <div className="relative flex items-center">
        <Input
          type="number"
          required
          min={min}
          max={max}
          value={v[key] ?? fallback}
          onChange={({ target }) =>
            change(key, target.value === "" ? "" : target.valueAsNumber)
          }
          className="w-full pr-11"
        />
        <span className="pointer-events-none absolute right-3 text-xs font-normal text-muted-foreground">
          {unit}
        </span>
      </div>
      {hint && (
        <span className="text-[11px] font-normal text-muted-foreground">
          {hint}
        </span>
      )}
    </Label>
  );
  const toggle = (key: string, label: string) => (
    <div className="flex items-center justify-between gap-4 py-1">
      <Label
        htmlFor={`setting-${key}`}
        className="cursor-pointer text-sm font-normal text-foreground"
      >
        {label}
      </Label>
      <Switch
        id={`setting-${key}`}
        checked={!!v[key]}
        onCheckedChange={(checked) => change(key, checked)}
      />
    </div>
  );
  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 md:gap-6">
      <p className="m-0 text-[13px] leading-relaxed text-muted-foreground">
        Estos ajustes se guardan para todo el proyecto.
      </p>
      <fieldset className="grid min-w-0 gap-1 border-t border-border pt-4">
        <legend className="pr-3 text-sm font-semibold">Evidencias</legend>
        {toggle("shot", "Capturar al terminar cada prueba")}
        {toggle("video", "Grabar video")}
        {toggle("trace", "Guardar traza")}
        <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
          Las evidencias pueden incluir datos privados.
        </p>
      </fieldset>
      <details
        className="group min-w-0 border-t border-border pt-4"
        onInvalidCapture={(e) => {
          e.currentTarget.open = true;
        }}
      >
        <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between text-sm font-semibold text-primary">
          Opciones avanzadas{" "}
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-4 grid gap-6">
          <section className="grid gap-4">
            <h4 className="m-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Tiempos
            </h4>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {number("timeout", "Espera por acción", "ms", 500, 60000, DEFAULT_EXECUTION_OPTIONS.timeout)}
              {number("slow", "Pausa por acción", "ms", 0, 2000, DEFAULT_EXECUTION_OPTIONS.slow, "0 = velocidad normal")}
              {number(
                "navigationTimeout",
                "Navegación",
                "ms",
                500,
                120000,
                DEFAULT_EXECUTION_OPTIONS.navigationTimeout,
              )}
              {number(
                "captureTimeout",
                "Captura",
                "ms",
                500,
                60000,
                DEFAULT_EXECUTION_OPTIONS.captureTimeout,
              )}
            </div>
          </section>

          <section className="grid gap-4 border-t border-border pt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="m-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Pantalla y ventanas
              </h4>
              <div className="flex flex-wrap gap-2">
                {VIEWPORT_PRESETS.map((preset) => {
                  const active =
                    v.width === preset.width && v.height === preset.height;
                  return (
                    <Button
                      key={preset.label}
                      type="button"
                      size="sm"
                      variant={active ? "secondary" : "outline"}
                      onClick={() =>
                        set({
                          ...v,
                          width: preset.width,
                          height: preset.height,
                        })
                      }
                      className={
                        active
                          ? "h-7 border border-primary/40 px-2.5 text-[11px] text-primary"
                          : "h-7 px-2.5 text-[11px] text-muted-foreground"
                      }
                    >
                      {preset.label}
                    </Button>
                  );
                })}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {number("width", "Ancho", "px", 320, 2560, DEFAULT_EXECUTION_OPTIONS.width)}
              {number("height", "Alto", "px", 400, 1600, DEFAULT_EXECUTION_OPTIONS.height)}
            </div>
            <div className="grid content-start gap-1.5">
              <Label>Ventanas en paralelo</Label>
              <Select
                value={v.windowLayout ?? DEFAULT_EXECUTION_OPTIONS.windowLayout}
                onValueChange={(value) => change("windowLayout", value)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="tile">Mosaico</SelectItem>
                  <SelectItem value="cascade">Cascada</SelectItem>
                  <SelectItem value="center">Centradas</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </section>

          <section className="grid gap-4 border-t border-border pt-6">
            <h4 className="m-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Estabilidad y limpieza
            </h4>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {number("retries", "Reintentos", "x", 0, 3, DEFAULT_EXECUTION_OPTIONS.retries, "0–3 si falla una prueba")}
              {number("retention", "Conservar evidencias", "días", 0, undefined, DEFAULT_EXECUTION_OPTIONS.retention, "0 = indefinidamente")}
            </div>
          </section>

          <div className="flex justify-end border-t border-border pt-4">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isDefault}
              onClick={() => set({ ...v, ...DEFAULT_EXECUTION_OPTIONS })}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restablecer valores por defecto
            </Button>
          </div>
        </div>
      </details>
    </div>
  );
}
