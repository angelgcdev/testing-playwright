import { ArrowRight, FolderKanban, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { RowMenu } from "@/features/projects/project-details";
import type { Row } from "@/shared/types/domain";

export function ProjectList({
  projects,
  busy,
  recording,
  search,
  onOpen,
  onRename,
  onDelete,
}: {
  projects: Row[];
  busy: boolean;
  recording: boolean;
  search: React.ReactNode;
  onOpen: (projectId: number) => void;
  onRename: (project: Row) => void;
  onDelete: (project: Row) => void;
}) {
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-4 py-4 md:px-6">
        {search}
        <small className="text-xs text-muted-foreground">
          {projects.length} registros
        </small>
      </div>
      {!projects.length && (
        <p className="px-6 py-10 text-center text-sm text-muted-foreground">
          Sin coincidencias.
        </p>
      )}
      <div className="divide-y divide-border">
        {projects.map((item) => (
          <div
            key={item.id}
            className="flex items-center gap-4 px-4 py-4 transition-colors hover:bg-muted/40 md:px-6"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
              <FolderKanban className="size-4" />
            </span>
            <button
              type="button"
              className="min-w-0 flex-1 text-left disabled:opacity-50"
              disabled={recording}
              onClick={() => onOpen(item.id)}
            >
              <div className="truncate text-sm font-semibold text-foreground">
                {item.name}
              </div>
              <div className="truncate text-xs text-muted-foreground">
                {item.data.envs.length}{" "}
                {item.data.envs.length === 1 ? "entorno" : "entornos"} ·{" "}
                {item.data.envs[0].url}
              </div>
            </button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 text-muted-foreground hover:text-foreground"
              disabled={recording}
              title="Abrir proyecto"
              aria-label={"Abrir " + item.name}
              onClick={() => onOpen(item.id)}
            >
              <ArrowRight className="size-4" />
            </Button>
            <RowMenu name={item.name} disabled={busy || recording}>
              <DropdownMenuItem onSelect={() => onRename(item)}>
                <Pencil />
                Renombrar
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onSelect={() =>
                  onDelete({
                    id: item.id,
                    name: item.name,
                    version: item.version,
                  })
                }
              >
                <Trash2 />
                Eliminar proyecto
              </DropdownMenuItem>
            </RowMenu>
          </div>
        ))}
      </div>
    </Card>
  );
}
