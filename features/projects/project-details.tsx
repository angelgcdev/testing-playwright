import { useState } from "react";
import {
  Check,
  Copy,
  Ellipsis,
  Globe2,
  KeyRound,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import type { Row } from "@/shared/types/domain";

export function ProjectTitle({
  name,
  rename,
  busy,
}: {
  name: string;
  rename: (value: string, done: () => void) => void;
  busy: boolean;
}) {
  const [value, setValue] = useState<string | null>(null);
  if (value === null) {
    return (
      <div className="flex min-w-0 items-center gap-2">
        <h1 className="truncate text-2xl font-bold tracking-tight">{name}</h1>
        <Button
          variant="ghost"
          size="sm"
          aria-label="Editar nombre"
          onClick={() => setValue(name)}
        >
          <Pencil />
        </Button>
      </div>
    );
  }
  return (
    <form
      className="flex min-w-0 items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!value.trim() || busy) return;
        if (value.trim() !== name) {
          return rename(value.trim(), () => setValue(null));
        }
        setValue(null);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !busy) setValue(null);
      }}
    >
      <Input
        autoFocus
        aria-label="Nombre del proyecto"
        required
        value={value}
        className="h-9 max-w-sm"
        onChange={(e) => setValue(e.target.value)}
      />
      <Button
        size="sm"
        aria-label="Guardar nombre"
        disabled={!value.trim() || busy}
      >
        <Check />
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        aria-label="Cancelar edición"
        disabled={busy}
        onClick={() => setValue(null)}
      >
        <X />
      </Button>
    </form>
  );
}

export function ProjectDetails({
  project,
  env,
  useEnv,
  recording,
  edit,
  remove,
}: {
  project: Row;
  env: Row;
  useEnv: (id: string) => void;
  recording: boolean;
  edit: (kind: string, row?: Row) => void;
  remove: (row: Row) => void;
}) {
  const environments: Row[] = project.data.envs;

  return (
    <section aria-label="Entornos" className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold tracking-tight">
          Entornos{" "}
          <small className="font-normal text-muted-foreground">
            ({environments.length})
          </small>
        </h2>
        <Button
          variant="outline"
          disabled={recording}
          onClick={() => edit("envs")}
        >
          <Plus /> Nuevo entorno
        </Button>
      </div>
      <div className="grid gap-3">
        {environments.map((row) => {
          const current = row.id === env.id;
          const user = row.email || row.vars.match(/^EMAIL=(.*)$/m)?.[1];
          return (
            <Card
              key={row.id}
              className="flex-row flex-wrap items-center justify-between gap-4 px-5 py-4"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Globe2 className="size-4 text-muted-foreground" />
                  <h3 className="text-sm font-semibold">{row.name}</h3>
                  {current && (
                    <Badge
                      variant="outline"
                      className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                    >
                      Activo
                    </Badge>
                  )}
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {row.url}
                </p>
                <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <KeyRound className="size-3.5" />
                  {user ||
                    (row.hasPassword
                      ? "Contraseña guardada"
                      : "Sin credenciales")}
                  {user && !row.hasPassword && " · Sin contraseña"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {!current && (
                  <Button
                    disabled={recording}
                    variant="outline"
                    size="sm"
                    onClick={() => useEnv(row.id)}
                  >
                    Usar
                  </Button>
                )}
                <RowMenu name={row.name} disabled={recording}>
                  <DropdownMenuItem onSelect={() => edit("envs", row)}>
                    <Pencil />
                    Editar
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    title="Duplicar sin contraseña"
                    onSelect={() =>
                      edit("envs", {
                        ...row,
                        id: undefined,
                        hasPassword: false,
                        name: row.name + " (copia)",
                      })
                    }
                  >
                    <Copy />
                    Duplicar
                  </DropdownMenuItem>
                  {environments.length > 1 && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant="destructive"
                        onSelect={() => remove(row)}
                      >
                        <Trash2 />
                        Eliminar
                      </DropdownMenuItem>
                    </>
                  )}
                </RowMenu>
              </div>
            </Card>
          );
        })}
      </div>
    </section>
  );
}

export function RowMenu({
  name,
  disabled,
  children,
}: {
  name: string;
  disabled: boolean;
  children: React.ReactNode;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          disabled={disabled}
          aria-label={"Opciones de " + name}
        >
          <Ellipsis />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
