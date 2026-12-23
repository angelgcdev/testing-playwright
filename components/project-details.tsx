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
import { Button } from "./ui/button";
import type { Row } from "./dashboard";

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
  if (value === null)
    return (
      <div className="projectTitle">
        <h1>{name}</h1>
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
  return (
    <form
      className="projectTitle"
      onSubmit={(e) => {
        e.preventDefault();
        if (!value.trim() || busy) return;
        if (value.trim() !== name)
          return rename(value.trim(), () => setValue(null));
        setValue(null);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !busy) setValue(null);
      }}
    >
      <input
        autoFocus
        aria-label="Nombre del proyecto"
        required
        value={value}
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
  const [menu, setMenu] = useState("");
  return (
    <section aria-label="Entornos">
      <div className="sectionline">
        <h2>
          Entornos <small>({environments.length})</small>
        </h2>
        <Button
          variant="outline"
          disabled={recording}
          onClick={() => edit("envs")}
        >
          <Plus /> Nuevo entorno
        </Button>
      </div>
      {environments.map((row) => {
        const current = row.id === env.id;
        const user = row.email || row.vars.match(/^EMAIL=(.*)$/m)?.[1];
        return (
          <section className="projectPanel" key={row.id}>
            <div>
              <h3>
                <Globe2 />
                {row.name}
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
                  variant="outline"
                  size="sm"
                  onClick={() => useEnv(row.id)}
                >
                  Usar
                </Button>
              )}
              <div
                className="more"
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) setMenu("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setMenu("");
                    e.currentTarget.querySelector("button")?.focus();
                  }
                }}
              >
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={recording}
                  aria-label={"Opciones de " + row.name}
                  aria-expanded={menu === row.id}
                  onClick={() => setMenu(menu === row.id ? "" : row.id)}
                >
                  <Ellipsis />
                </Button>
                {menu === row.id && (
                  <div className="popup" onClick={() => setMenu("")}>
                    <button onClick={() => edit("envs", row)}>
                      <Pencil />
                      Editar
                    </button>
                    <button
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
                      Duplicar
                    </button>
                    {environments.length > 1 && (
                      <button className="deleteEnv" onClick={() => remove(row)}>
                        <Trash2 />
                        Eliminar
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>
        );
      })}
    </section>
  );
}
