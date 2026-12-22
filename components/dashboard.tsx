import { useState } from "react";
import {
  Activity,
  CheckCircle2,
  XCircle,
  Timer,
  ArrowUpRight,
  ChevronRight,
  FlaskConical,
  Layers,
  Workflow,
  CalendarDays,
} from "lucide-react";
import { Button } from "./ui/button";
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
export function Dashboard({
  jobs,
  open,
  go,
}: {
  jobs: Row[];
  open: (j: Row) => void;
  go: (s: string) => void;
}) {
  const [days, setDays] = useState(7);
  const runs = jobs.filter(
    (j) => Date.now() - Date.parse(j.created) < days * 86400000,
  );
  const ok = runs.filter((j) => j.status === "Exitosa").length,
    bad = runs.filter((j) => j.status === "Fallida").length,
    total = ok + bad;
  const pct = total ? Math.round((ok * 100) / total) : 0;
  const avg = total
    ? runs.reduce(
        (a, j) =>
          a + (["Exitosa", "Fallida"].includes(j.status) ? j.elapsed : 0),
        0,
      ) / total
    : 0;
  const series = runs.slice(-20).reverse();
  const recent = runs.filter((j) => j.elapsed).slice(0, 5);
  const max = Math.max(...recent.map((j) => j.elapsed), 1);
  return (
    <>
      <div className="sectionline">
        <h2>Resumen de actividad</h2>
        <label className="period">
          <CalendarDays />
          <select
            aria-label="Período"
            value={days}
            onChange={(e) => setDays(+e.target.value)}
          >
            {[1, 7, 30, 90].map((n) => (
              <option key={n} value={n}>
                {n === 1 ? "Últimas 24 horas" : "Últimos " + n + " días"}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="stats">
        {[Activity, CheckCircle2, XCircle, Timer].map((Icon, i) => (
          <div className={"card metric m" + i} key={i}>
            <span className="tile">
              <Icon />
            </span>
            <div>
              <small>
                {["Ejecuciones", "Exitosas", "Fallidas", "Duración media"][i]}
              </small>
              <strong>{[runs.length, ok, bad, duration(avg)][i]}</strong>
              {series.length > 1 && <Trend jobs={series} metric={i} />}
            </div>
          </div>
        ))}
      </div>
      <div className="charts">
        <section className="card">
          <h2>Duración por ejecución</h2>
          <p>Últimas ejecuciones con tiempo registrado</p>
          {recent.length ? (
            <div className="bars">
              {recent.map((j) => (
                <button
                  key={j.id}
                  onClick={() => open(j)}
                  title={"#" + j.id + " · " + j.name + " · " + j.status}
                  className={j.status === "Fallida" ? "failedBar" : ""}
                >
                  <span>
                    #{j.id} · {j.name}
                  </span>
                  <i>
                    <b style={{ width: (100 * j.elapsed) / max + "%" }} />
                  </i>
                  <small>{duration(j.elapsed)}</small>
                </button>
              ))}
            </div>
          ) : (
            <p className="empty">
              Ejecuta tu primer caso para ver los tiempos.
            </p>
          )}
        </section>
        <section className="card">
          <h2>Tasa de éxito</h2>
          <p>Resultados de pruebas finalizadas</p>
          <div className="donutbox">
            <div
              className="donut"
              style={{
                background: total
                  ? "conic-gradient(var(--green) " +
                    (100 * ok) / total +
                    "%,var(--red) 0)"
                  : "var(--line)",
              }}
            >
              <div>
                <strong>{total ? pct + "%" : "—"}</strong>
                <small>de éxito</small>
              </div>
            </div>
            <div className="legend">
              <span>
                <i />
                Exitosas <b>{ok}</b>
              </span>
              <span>
                <i />
                Fallidas <b>{bad}</b>
              </span>
              <span>
                Total <b>{total}</b>
              </span>
            </div>
          </div>
        </section>
      </div>
      <section className="card flush">
        <div className="sectionline">
          <h2>Últimas ejecuciones</h2>
          <Button variant="ghost" size="sm" onClick={() => go("jobs")}>
            Ver todas <ArrowUpRight />
          </Button>
        </div>
        <History jobs={runs.slice(0, 5)} open={open} />
      </section>
    </>
  );
}

function Trend({ jobs, metric }: { jobs: Row[]; metric: number }) {
  const values = jobs.map((j) =>
    metric === 3
      ? j.elapsed || 0
      : metric === 0
        ? 1
        : Number(j.status === (metric === 1 ? "Exitosa" : "Fallida")),
  );
  const max = Math.max(1, ...values);
  return (
    <svg
      className="trend"
      viewBox="0 0 80 32"
      role="img"
      aria-label={
        "Últimas " + jobs.length + " ejecuciones en orden cronológico"
      }
    >
      {values.map((v, i) => {
        const h = 2 + (26 * v) / max;
        return (
          <rect
            key={jobs[i].id}
            x={78 - (values.length - i) * Math.min(9, 78 / values.length)}
            y={31 - h}
            width={Math.min(6, 54 / values.length)}
            height={h}
            rx="1.5"
            fill="currentColor"
            opacity={v ? 0.8 : 0.25}
          >
            <title>
              #{jobs[i].id} · {jobs[i].status} · {duration(jobs[i].elapsed)}
            </title>
          </rect>
        );
      })}
    </svg>
  );
}
