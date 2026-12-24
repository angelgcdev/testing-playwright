import { ArrowRight, FolderKanban, Pencil, Trash2 } from "lucide-react";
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
    <section className="card flush projectList">
      <div className="sectionline">
        {search}
        <small>{projects.length} registros</small>
      </div>
      {!projects.length && <p className="empty">Sin coincidencias. </p>}
      {projects.map((item) => (
        <div className="entry" key={item.id}>
          <span className="tile">
            <FolderKanban />
          </span>
          <button
            className="grow projectName"
            disabled={recording}
            onClick={() => onOpen(item.id)}
          >
            <b>{item.name}</b>
            <p>
              {item.data.envs.length}{" "}
              {item.data.envs.length === 1 ? "entorno" : "entornos"} ·{" "}
              {item.data.envs[0].url}
            </p>
          </button>
          <div className="tools">
            <button
              disabled={recording}
              title="Abrir proyecto"
              aria-label={"Abrir " + item.name}
              onClick={() => onOpen(item.id)}
            >
              <ArrowRight />
            </button>
          </div>
          <RowMenu name={item.name} disabled={busy || recording}>
            <button onClick={() => onRename(item)}>
              <Pencil />
              Renombrar
            </button>
            <button
              onClick={() =>
                onDelete({
                  id: item.id,
                  name: item.name,
                  version: item.version,
                })
              }
            >
              <Trash2 />
              Eliminar proyecto
            </button>
          </RowMenu>
        </div>
      ))}
    </section>
  );
}
