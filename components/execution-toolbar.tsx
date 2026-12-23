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
} from "lucide-react";
import chromium from "@browser-logos/chromium/chromium_48x48.png";
import firefox from "@browser-logos/firefox/firefox_48x48.png";
import webkit from "@browser-logos/webkit/webkit_48x48.png";
import type { ReactElement, ReactNode } from "react";
import type { Row } from "./dashboard";
import { Button } from "./ui/button";

const browsers = [
  { value: "chromium", label: "Chromium", logo: chromium },
  { value: "firefox", label: "Firefox", logo: firefox },
  { value: "webkit", label: "WebKit", logo: webkit },
].map(({ value, label, logo }) => ({
  value,
  label,
  icon: <img src={logo.src} width={18} height={18} alt="" />,
}));

const modes = [1, 2, 3, 4].map((n) => ({
  value: String(n),
  label: n === 1 ? "Secuencial" : "Paralelo ×" + n,
  icon: n === 1 ? <ListOrdered /> : <Layers />,
}));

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
  hint,
  options,
  value,
  disabled,
  change,
}: {
  label: string;
  hint: string;
  options: { value: string; label: string; icon: ReactNode }[];
  value: string;
  disabled: boolean;
  change: (v: string) => void;
}) {
  return (
    <Select.Root value={value} disabled={disabled} onValueChange={change}>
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
  showMode,
  busy,
  update,
  open,
}: {
  settings: Row;
  showMode: boolean;
  busy: boolean;
  update: (patch: Row) => void;
  open: () => void;
}) {
  return (
    <Tooltip.Provider delayDuration={400}>
      <div role="group" aria-label="Ejecución del proyecto" className="runBar">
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
            hint="En grupos y selecciones, ejecuta las pruebas una a una o varias a la vez."
            options={modes}
            value={String(settings.parallel)}
            disabled={busy}
            change={(parallel) => update({ parallel: Number(parallel) })}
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
    </Tooltip.Provider>
  );
}
