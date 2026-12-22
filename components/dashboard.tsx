import { Layers, Workflow, FlaskConical, ChevronRight } from "lucide-react";
export type Row = Record<string, any>;
export const duration = (ms: number) =>
  ms
    ? (ms / 1000).toLocaleString("es", { maximumFractionDigits: 2 }) + " s"
    : "—";
export const active = (j: Row) => ["Pendiente", "En curso"].includes(j.status);
export function Status({ value }: { value: string }) {
  return (
    <span className={"badge " + value.split(" ")[0]}>
      <i />
      {value}
    </span>
  );
}
export function History({
  jobs,
  open,
}: {
  jobs: Row[];
  open: (j: Row) => void;
}) {
  return (
    <div className="scroll">
      {!jobs.length ? (
        <p className="empty">
          No hay ejecuciones que mostrar. Revisa los filtros o ejecuta una
          prueba.
        </p>
      ) : (
        <table>
          <thead>
            <tr>
              {[
                "Nombre",
                "Estado",
                "Ambiente",
                "Navegador",
                "Duración",
                "Fecha y hora",
                "",
              ].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {jobs.map((j) => {
              const Icon =
                j.kind === "suites"
                  ? Layers
                  : j.kind === "flows"
                    ? Workflow
                    : FlaskConical;
              return (
                <tr key={j.id} onClick={() => open(j)}>
                  <td>
                    <button className="rowname">
                      <Icon />
                      {j.name}
                    </button>
                  </td>
                  <td>
                    <Status value={j.status} />
                  </td>
                  <td>{j.result.env}</td>
                  <td className="capitalize">{j.result.browser}</td>
                  <td>{duration(j.elapsed)}</td>
                  <td>
                    {new Date(j.created).toLocaleString("es", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td>
                    <ChevronRight />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
