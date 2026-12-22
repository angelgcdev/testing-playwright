import { Copy, Globe2, KeyRound, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "./ui/button";
import type { Row } from "./dashboard";

export function ProjectDetails({
  project,
  env,
  tab,
  go,
  useEnv,
  recording,
  edit,
  remove,
}: {
  project: Row;
  env: Row;
  tab: string;
  go: (key: string) => void;
  useEnv: (id: string) => void;
  recording: boolean;
  edit: (kind: string, row?: Row) => void;
  remove: (row: Row) => void;
}) {
  const environments: Row[] = project.data.envs;
  return (
    <>
      <nav className="projectTabs" aria-label="Secciones del proyecto">
        <button
          aria-current={tab === "general" ? "page" : undefined}
          onClick={() => go("general")}
        >
          General
        </button>
        <button
          aria-current={tab === "envs" ? "page" : undefined}
          onClick={() => go("envs")}
        >
          Entornos <small>{environments.length}</small>
        </button>
      </nav>
      {tab === "general" ? (
        <>
          <section className="card projectPanel">
            <div>
              <small>Nombre del proyecto</small>
              <h3>{project.name}</h3>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => edit("projects", project)}
            >
              <Pencil />
              Editar nombre
            </Button>
          </section>
          <section className="card projectPanel">
            <div>
              <small>Entorno activo</small>
              <h3>{env.name}</h3>
              <p>{env.url}</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => go("envs")}>
              Gestionar entornos
            </Button>
          </section>
          <Button onClick={() => go("cases")}>Ver pruebas</Button>
        </>
      ) : (
        <>
          <div className="heading">
            <div>
              <h2>Entornos</h2>
              <p>Define la URL y las credenciales para cada entorno.</p>
            </div>
            <Button disabled={recording} onClick={() => edit("envs")}>
              <Plus />
              Nuevo entorno
            </Button>
          </div>
          {environments.map((row) => {
            const current = row.id === env.id;
            const user = row.email || row.vars.match(/^EMAIL=(.*)$/m)?.[1];
            return (
              <section className="card projectPanel" key={row.id}>
                <div>
                  <h3>
                    <Globe2 />
                    {row.name}{" "}
                    {current && <span className="activeEnv">Activo</span>}
                  </h3>
                  <p>{row.url}</p>
                  <small>
                    <KeyRound />
                    {user ||
                      (row.hasPassword
                        ? "Contraseña guardada"
                        : "Sin credenciales")}
                    {user && !row.hasPassword && " · Sin contraseña"}
                  </small>
                </div>
                <div className="actions">
                  {!current && (
                    <Button
                      disabled={recording}
                      variant="ghost"
                      size="sm"
                      onClick={() => useEnv(row.id)}
                    >
                      Usar
                    </Button>
                  )}
                  <Button
                    disabled={recording}
                    variant="outline"
                    size="sm"
                    onClick={() => edit("envs", row)}
                  >
                    <Pencil />
                    Editar
                  </Button>
                  <div className="tools">
                    <button
                      disabled={recording}
                      aria-label={"Duplicar " + row.name}
                      title="Duplicar sin contraseña"
                      onClick={() =>
                        edit("envs", {
                          ...row,
                          id: undefined,
                          hasPassword: false,
                          name: row.name + " (copia)",
                        })
                      }
                    >
                      <Copy />
                    </button>
                    {environments.length > 1 && (
                      <button
                        disabled={recording}
                        aria-label={"Eliminar " + row.name}
                        title="Eliminar"
                        onClick={() => remove(row)}
                      >
                        <Trash2 />
                      </button>
                    )}
                  </div>
                </div>
              </section>
            );
          })}
        </>
      )}
    </>
  );
}
