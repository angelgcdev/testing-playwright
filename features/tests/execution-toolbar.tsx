import {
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
import { useEffect, useState } from "react";
import type { ReactElement, ReactNode } from "react";
import type { Row } from "@/shared/types/domain";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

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
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent sideOffset={6} collisionPadding={10}>
        {text}
      </TooltipContent>
    </Tooltip>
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
    <Select
      onOpenChange={onOpenChange}
      value={value}
      disabled={disabled}
      onValueChange={change}
    >
      <Hint text={hint}>
        <SelectTrigger aria-label={label} className="min-w-[150px] bg-card">
          <SelectValue />
        </SelectTrigger>
      </Hint>
      <SelectContent position="popper" align="start" sideOffset={5}>
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            textValue={option.label}
          >
            <span className="flex items-center gap-2">
              {option.icon}
              <span>{option.label}</span>
              {option.value === "auto" && (
                <small className="ml-1 text-xs text-muted-foreground">
                  Recomendado
                </small>
              )}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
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
  const [customOpen, setCustomOpen] = useState(false);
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
    <TooltipProvider delayDuration={400}>
      <div
        role="group"
        aria-label="Ejecución del proyecto"
        className="mb-6 flex flex-wrap items-center gap-3 md:mb-8"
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
              if (value === "custom") setCustomOpen(true);
              else
                update({ parallel: value === "auto" ? value : Number(value) });
            }}
          />
        )}
        <Hint text="Abre una ventana del navegador durante la ejecución.">
          <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl bg-secondary px-4 text-sm font-medium text-secondary-foreground transition-colors hover:bg-accent hover:text-accent-foreground">
            <Eye className="size-4 text-muted-foreground" />
            <span>Mostrar navegador</span>
            <Switch
              checked={!!settings.visible}
              disabled={busy}
              onCheckedChange={(visible) => update({ visible })}
            />
          </label>
        </Hint>
        {environment}
        <Hint text="Evidencias y opciones avanzadas">
          <Button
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
        <div
          className="mb-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border-l-[3px] border-warning bg-warning/10 px-4 py-4 text-[13px] text-foreground"
          role="status"
        >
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
      <Dialog open={customOpen} onOpenChange={setCustomOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Paralelismo personalizado</DialogTitle>
            <DialogDescription>
              Este límite manual puede superar la capacidad del servidor. Cada
              prueba abre su propio navegador.
            </DialogDescription>
          </DialogHeader>
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              const parallel = Number(
                new FormData(event.currentTarget).get("parallel"),
              );
              setCustomOpen(false);
              if (parallel !== settings.parallel) update({ parallel });
            }}
          >
            <div className="grid gap-2">
              <Label htmlFor="custom-parallel">Pruebas simultáneas (2–32)</Label>
              <Input
                id="custom-parallel"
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
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                type="button"
                onClick={() => setCustomOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit">Aplicar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </TooltipProvider>
  );
}
