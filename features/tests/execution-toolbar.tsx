import * as Select from "@radix-ui/react-select";
import * as Switch from "@radix-ui/react-switch";
import * as Tooltip from "@radix-ui/react-tooltip";
import {
  Check,
  ChevronDown,
  Eye,
  Layers,
  ListOrdered,
  Settings2,
  SlidersHorizontal,
  Zap,
} from "lucide-react";
import chromium from "@browser-logos/chromium/chromium_48x48.png";
import firefox from "@browser-logos/firefox/firefox_48x48.png";
import webkit from "@browser-logos/webkit/webkit_48x48.png";
import { useEffect, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";
import type { Row } from "@/shared/types/domain";
import { Button } from "@/components/ui/button";

const browsers = [
  { value: "chromium", label: "Chromium", logo: chromium },
  { value: "firefox", label: "Firefox", logo: firefox },
  { value: "webkit", label: "WebKit", logo: webkit },
].map(({ value, label, logo }) => ({
  value,
  label,
  icon: <img src={logo.src} width={18} height={18} alt="" />,
}));

const manual = (n: number) => ({
  value: String(n),
  label: n === 1 ? "Secuencial" : "Paralelo ×" + n,
  icon: n === 1 ? <ListOrdered /> : <Layers />,
});

function Hint({ text, children }: { text: string; children: ReactElement }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Content sideOffset={6} collisionPadding={10} className="runHint">
        {text}
      </Tooltip.Content>
    </Tooltip.Root>
  );
}

function Choice({
  label,
  onOpenChange,
  hint,
  options,
  value,
  disabled,
  change,
}: {
  label: string;
  onOpenChange?: (open: boolean) => void;
  hint: string;
  options: { value: string; label: string; icon: ReactNode }[];
  value: string;
  disabled: boolean;
  change: (v: string) => void;
}) {
  return (
    <Select.Root
      onOpenChange={onOpenChange}
      value={value}
      disabled={disabled}
      onValueChange={change}
    >
      <Hint text={hint}>
        <Select.Trigger aria-label={label} className="runControl">
          <Select.Value />
          <Select.Icon asChild>
            <ChevronDown />
          </Select.Icon>
        </Select.Trigger>
      </Hint>
      <Select.Content
        className="runOptions"
        position="popper"
        align="start"
        sideOffset={5}
        collisionPadding={8}
      >
        <Select.Viewport>
          {options.map((option) => (
            <Select.Item
              key={option.value}
              value={option.value}
              textValue={option.label}
            >
              <Select.ItemText>
                <span className="runChoice">
                  {option.icon}
                  {option.label}
                </span>
              </Select.ItemText>
              {option.value === "auto" && <small>Recomendado</small>}
              <Select.ItemIndicator>
                <Check />
              </Select.ItemIndicator>
            </Select.Item>
          ))}
        </Select.Viewport>
      </Select.Content>
    </Select.Root>
  );
}

export function ExecutionToolbar({
  settings,
  recommended,
  selectedCount,
  showMode,
  busy,
  environment,
  update,
  open,
}: {
  settings: Row;
  recommended: number;
  selectedCount: number;
  showMode: boolean;
  busy: boolean;
  environment?: ReactNode;
  update: (patch: Row) => void;
  open: () => void;
}) {
  const custom = useRef<HTMLDialogElement>(null);
  const [modeOpen, setModeOpen] = useState(false);
  const [estimate, setEstimate] = useState(recommended);
  const automatic = settings.parallel === "auto";
  const visible = !!settings.visible,
    video = !!settings.video;
  const manualCount = automatic
    ? 0
    : Math.min(settings.parallel, selectedCount);
  const checkCapacity = automatic || modeOpen || manualCount > 1;
  useEffect(() => {
    setEstimate(recommended);
    if (!showMode || !checkCapacity) return;
    const controller = new AbortController();
    async function refresh() {
      if (document.hidden) return;
      try {
        const response = await fetch(
          `/api?capacity&visible=${+visible}&video=${+video}`,
          { signal: controller.signal, cache: "no-store" },
        );
        if (response.ok) setEstimate((await response.json()).recommended);
      } catch {
        // Keep the last server estimate when offline.
      }
    }
    void refresh();
    const timer = setInterval(refresh, 15000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [showMode, checkCapacity, visible, video, recommended]);
  const limit = Math.min(estimate, selectedCount || estimate);
  const modes = [
    manual(1),
    { value: "auto", label: "Automático ×" + limit, icon: <Zap /> },
    ...[2, 3, 4, 6, 8].map(manual),
  ];
  const options = modes.some(
    (option) => option.value === String(settings.parallel),
  )
    ? modes
    : [...modes, manual(settings.parallel)];
  return (
    <Tooltip.Provider delayDuration={400}>
      <div
        role="group"
        aria-label="Ejecución del proyecto"
        className="runBar"
        data-tour="cases-runbar"
      >
        <Choice
          label="Navegador"
          hint="Navegador del proyecto. Firefox y WebKit requieren instalación en Playwright."
          options={browsers}
          value={settings.browser}
          disabled={busy}
          change={(browser) => update({ browser })}
        />
        {showMode && (
          <Choice
            label="Modo de ejecución"
            onOpenChange={setModeOpen}
            hint={
              automatic
                ? "El límite estimado se recalcula al iniciar la ejecución."
                : "Ejecuta las pruebas seleccionadas una a una o varias a la vez."
            }
            options={[
              ...options,
              {
                value: "custom",
                label: "Personalizado",
                icon: <SlidersHorizontal />,
              },
            ]}
            value={String(settings.parallel)}
            disabled={busy}
            change={(value) => {
              if (value === "custom") custom.current?.showModal();
              else
                update({ parallel: value === "auto" ? value : Number(value) });
            }}
          />
        )}
        <Hint text="Abre una ventana del navegador durante la ejecución.">
          <Switch.Root
            className="runControl runVisible"
            checked={!!settings.visible}
            disabled={busy}
            onCheckedChange={(visible) => update({ visible })}
          >
            <Eye /> Mostrar navegador
            <span className="runTrack">
              <Switch.Thumb />
            </span>
          </Switch.Root>
        </Hint>
        {environment}
        <Hint text="Evidencias y opciones avanzadas">
          <Button
            className="runControl runMore"
            size="icon"
            variant="outline"
            disabled={busy}
            aria-label="Configurar ejecución del proyecto"
            onClick={open}
          >
            <Settings2 />
          </Button>
        </Hint>
      </div>
      {showMode && manualCount > estimate && (
        <div className="capacityWarning" role="status">
          <span>
            Seleccionaste hasta {manualCount} pruebas simultáneas. El servidor
            recomienda {estimate} para evitar demoras.
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => update({ parallel: "auto" })}
          >
            Usar automático
          </Button>
        </div>
      )}
      <dialog ref={custom} aria-labelledby="customTitle">
        <form
          className="form"
          onSubmit={(event) => {
            event.preventDefault();
            const parallel = Number(
              new FormData(event.currentTarget).get("parallel"),
            );
            custom.current?.close();
            if (parallel !== settings.parallel) update({ parallel });
          }}
        >
          <h2 id="customTitle">Paralelismo personalizado</h2>
          <label>
            Pruebas simultáneas (2–32)
            <input
              key={settings.parallel}
              name="parallel"
              type="number"
              min={2}
              max={32}
              required
              defaultValue={
                settings.parallel === "auto" || settings.parallel === 1
                  ? 2
                  : settings.parallel
              }
            />
          </label>
          <p>
            Este límite manual puede superar la capacidad del servidor. Cada
            prueba abre su propio navegador.
          </p>
          <div className="actions end">
            <Button
              variant="outline"
              type="button"
              onClick={() => custom.current?.close()}
            >
              Cancelar
            </Button>
            <Button>Aplicar</Button>
          </div>
        </form>
      </dialog>
    </Tooltip.Provider>
  );
}
