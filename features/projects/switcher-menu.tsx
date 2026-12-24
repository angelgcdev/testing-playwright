import { useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronsUpDown,
  FolderKanban,
  Pencil,
  Plus,
  Search,
  Settings2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { Row } from "@/shared/types/domain";

function hostOf(url: string) {
  try {
    return new URL(url).host;
  } catch {
    return url || "Sin URL";
  }
}

function envCredStatus(env: Row) {
  const hasEmail = !!(env.email?.trim() || env.vars?.match(/^EMAIL=.+/m));
  const hasPassword = !!env.hasPassword;
  if (hasEmail && hasPassword) {
    return {
      label: "Listo",
      dotClass: "bg-emerald-500",
    };
  }
  if (hasEmail || hasPassword) {
    return {
      label: hasEmail ? "Falta contraseña" : "Falta correo",
      dotClass: "bg-amber-500",
    };
  }
  return {
    label: "Sin credenciales",
    dotClass: "bg-muted-foreground/50",
  };
}

export function ProjectSwitcher({
  projects,
  project,
  disabled,
  onSelect,
  onNew,
  onManage,
  onAction,
}: {
  projects: Row[];
  project: Row;
  disabled: boolean;
  onSelect: (id: number) => void;
  onNew: () => void;
  onManage: () => void;
  onAction?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const filtered = projects.filter((item) =>
    item.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <div className="max-w-[44%] shrink-0" data-tour="project-switcher">
      <DropdownMenu
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) setQuery("");
        }}
      >
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            aria-label={`Proyecto: ${project.name}`}
            title={project.name}
            className="h-9 max-w-full gap-2 px-3"
          >
            <FolderKanban className="size-4 shrink-0 text-primary" />
            <span className="truncate font-medium">{project.name}</span>
            <ChevronsUpDown className="ml-auto size-4 shrink-0 text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="end"
          className="w-[280px] max-w-[calc(100vw-24px)]"
        >
          <DropdownMenuLabel className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            Proyectos
          </DropdownMenuLabel>

          {projects.length > 3 && (
            <div className="relative px-1.5 pb-1.5">
              <Search className="pointer-events-none absolute top-2 left-3.5 size-3.5 text-muted-foreground" />
              <Input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder="Buscar proyecto…"
                aria-label="Buscar proyecto"
                className="h-8 pl-8 text-xs"
              />
            </div>
          )}

          <div className="max-h-60 overflow-y-auto">
            {filtered.map((item) => {
              const active = item.id === project.id;
              const testsCount = item.data?.cases?.length ?? 0;
              const envsCount = item.data?.envs?.length ?? 0;
              return (
                <DropdownMenuItem
                  key={item.id}
                  onSelect={() => {
                    onAction?.();
                    if (!active) onSelect(item.id);
                  }}
                  className={cn(
                    "cursor-pointer gap-2 py-2",
                    active && "bg-accent",
                  )}
                >
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="truncate text-sm font-medium">
                      {item.name}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {testsCount} {testsCount === 1 ? "prueba" : "pruebas"} ·{" "}
                      {envsCount} {envsCount === 1 ? "entorno" : "entornos"}
                    </div>
                  </div>
                  {active && <Check className="size-4 shrink-0 text-primary" />}
                </DropdownMenuItem>
              );
            })}
            {!filtered.length && (
              <p className="py-3 text-center text-xs text-muted-foreground">
                Sin resultados
              </p>
            )}
          </div>

          <DropdownMenuSeparator />
          <div className="flex items-center gap-1 p-0.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="flex-1 justify-start text-xs"
              onClick={() => {
                setOpen(false);
                onAction?.();
                onNew();
              }}
            >
              <Plus />
              Nuevo proyecto
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-xs text-muted-foreground"
              onClick={() => {
                setOpen(false);
                onAction?.();
                onManage();
              }}
            >
              <Settings2 />
              Gestionar
            </Button>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export function EnvironmentSwitcher({
  environments,
  env,
  disabled,
  onSelect,
  onNew,
  onEdit,
  onManage,
}: {
  environments: Row[];
  env?: Row;
  disabled: boolean;
  onSelect: (id: string) => void;
  onNew: () => void;
  onEdit: (row: Row) => void;
  onManage: () => void;
}) {
  const [open, setOpen] = useState(false);
  if (!env) return null;

  const currentStatus = envCredStatus(env);

  return (
    <div className="max-w-full shrink-0">
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            aria-label={`Entorno activo: ${env.name}`}
            title={`${env.name} — ${env.url || ""} (${currentStatus.label})`}
            className="h-9 min-w-[140px] gap-2 bg-card px-3"
          >
            <i
              className={cn("size-2 shrink-0 rounded-full", currentStatus.dotClass)}
              aria-hidden="true"
            />
            <span className="truncate font-medium">{env.name}</span>
            <ChevronDown className="ml-auto size-4 shrink-0 text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="end"
          className="w-[280px] max-w-[calc(100vw-24px)]"
        >
          <DropdownMenuLabel className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            Entorno de prueba
          </DropdownMenuLabel>

          <div className="max-h-60 overflow-y-auto">
            {environments.map((item) => {
              const active = item.id === env.id;
              const status = envCredStatus(item);
              return (
                <DropdownMenuItem
                  key={item.id}
                  onSelect={() => {
                    if (!active) onSelect(item.id);
                  }}
                  className={cn(
                    "cursor-pointer gap-2.5 py-2",
                    active && "bg-accent",
                  )}
                >
                  <i
                    className={cn("size-2 shrink-0 rounded-full", status.dotClass)}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="truncate text-sm font-medium">
                      {item.name}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {hostOf(item.url)} · {status.label}
                    </div>
                  </div>
                  {active && <Check className="size-4 shrink-0 text-primary" />}
                </DropdownMenuItem>
              );
            })}
          </div>

          <DropdownMenuSeparator />
          <div className="flex items-center gap-1 p-0.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="flex-1 justify-start text-xs"
              onClick={() => {
                setOpen(false);
                onNew();
              }}
            >
              <Plus />
              Nuevo entorno
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-xs text-muted-foreground"
              onClick={() => {
                setOpen(false);
                onEdit(env);
              }}
            >
              <Pencil />
              Editar
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 text-muted-foreground"
              aria-label="Gestionar entornos"
              title="Gestionar entornos"
              onClick={() => {
                setOpen(false);
                onManage();
              }}
            >
              <Settings2 />
            </Button>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
