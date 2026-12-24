"use client";

import {
  ArrowRight,
  CircleDot,
  HelpCircle,
  Plus,
  Search,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProjectTitle } from "@/features/projects/project-details";
import { startCasesTour } from "@/lib/tour";
import type { Row } from "@/shared/types/domain";

type PageHeaderProps = {
  tab: string;
  origin: string;
  nav: Record<string, [string, unknown, string?, string?]>;
  project: Row;
  draft?: Row;
  recording: boolean;
  dark: boolean;
  busy: boolean;
  rowsCount: number;
  expanded: boolean;
  scope?: Row;
  onNavigate: (tab: string) => void;
  onToggleSearch: () => void;
  onNewFile: () => void;
  onEditNew: (tab: string) => void;
  onRenameProject: (name: string, done: () => void) => void;
};

export function PageHeader({
  tab,
  origin,
  nav,
  project,
  draft,
  recording,
  dark,
  busy,
  rowsCount,
  expanded,
  scope,
  onNavigate,
  onToggleSearch,
  onNewFile,
  onEditNew,
  onRenameProject,
}: PageHeaderProps) {
  const [title, , noun, subtitle] = nav[tab];
  const library = ["cases", "flows"].includes(tab);
  const projectDetail = tab === "envs";
  const config = ["projects", "envs", "files"].includes(tab);

  const centerRecord = tab === "record" && !draft;

  return (
    <>
      {tab === "record" && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mb-3 pl-0 text-muted-foreground hover:bg-transparent hover:text-foreground"
          onClick={() => onNavigate(origin)}
        >
          ← {nav[origin][0]}
        </Button>
      )}
      {projectDetail && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mb-3 pl-0 text-muted-foreground hover:bg-transparent hover:text-foreground"
          onClick={() => onNavigate("projects")}
        >
          ← Proyectos
        </Button>
      )}
      <div
        className={
          centerRecord
            ? "mb-8 flex flex-col items-center text-center md:mb-10"
            : "mb-8 flex flex-wrap items-center justify-between gap-4 md:mb-10"
        }
      >
        {projectDetail ? (
          <>
            <ProjectTitle
              key={project.id}
              name={project.name}
              busy={busy}
              rename={onRenameProject}
            />
            <Button onClick={() => onNavigate("cases")}>
              Ver pruebas <ArrowRight />
            </Button>
          </>
        ) : (
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              {tab === "record"
                ? draft
                  ? draft.name
                  : origin === "flows"
                    ? "Nuevo flujo"
                    : "¿Qué quieres probar?"
                : title}
            </h1>
            {config && !projectDetail && (
              <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
            )}
          </div>
        )}
        {library && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              {tab === "cases" && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8 text-muted-foreground hover:text-foreground"
                  title="Guía de Mis pruebas"
                  aria-label="Guía de Mis pruebas"
                  onClick={() => startCasesTour({ dark })}
                >
                  <HelpCircle />
                </Button>
              )}
              {rowsCount > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8 text-muted-foreground hover:text-foreground"
                  data-tour={tab === "cases" ? "cases-search" : undefined}
                  title="Buscar y filtrar"
                  aria-label="Buscar y filtrar"
                  aria-expanded={expanded}
                  onClick={onToggleSearch}
                >
                  {expanded ? <X /> : <Search />}
                </Button>
              )}
            </div>
            <Button
              data-tour={tab === "cases" ? "cases-create" : undefined}
              onClick={() => onNavigate("record")}
            >
              {draft ? <CircleDot /> : <Plus />}
              {draft
                ? recording
                  ? "Ver grabación"
                  : "Revisar borrador"
                : tab === "flows"
                  ? "Nuevo flujo"
                  : "Crear prueba"}
            </Button>
          </div>
        )}
        {config && !projectDetail && (
          <Button onClick={() => (tab === "files" ? onNewFile() : onEditNew(tab))}>
            <Plus />
            {tab === "files" ? "Subir archivo" : "Nuevo " + noun}
          </Button>
        )}
        {scope && (
          <Button variant="outline" onClick={() => onNavigate("jobs")}>
            {scope.name}
            <X />
          </Button>
        )}
      </div>
      {draft && !library && tab !== "record" && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="mb-4"
          onClick={() => onNavigate("record")}
        >
          <CircleDot />
          {recording ? "Grabación en curso" : "Revisar grabación"} ·{" "}
          {draft.name}
          <ArrowRight />
        </Button>
      )}
    </>
  );
}
