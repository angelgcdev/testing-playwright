import { Layers, Workflow, FlaskConical, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { duration } from "@/shared/jobs";
import type { Row } from "@/shared/types/domain";

const STATUS_DOT_CLASS: Record<string, string> = {
  Exitosa: "bg-emerald-500",
  Fallida: "bg-rose-500",
  Interrumpida: "bg-rose-500",
  Detenida: "bg-amber-500",
  "En curso": "bg-primary animate-pulse",
  Pendiente: "bg-muted-foreground",
};

const STATUS_BADGE_CLASS: Record<string, string> = {
  Exitosa:
    "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  Fallida:
    "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-400",
  Interrumpida:
    "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-400",
  Detenida:
    "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  "En curso": "border-primary/30 bg-primary/10 text-primary",
  Pendiente: "border-border bg-muted text-muted-foreground",
};

export function Status({ value }: { value: string }) {
  const badgeClass =
    STATUS_BADGE_CLASS[value] ?? "border-border bg-muted text-foreground";
  const dotClass = STATUS_DOT_CLASS[value] ?? "bg-current";
  return (
    <Badge
      variant="outline"
      className={`badge gap-1.5 font-medium ${badgeClass}`}
    >
      <span className={`size-1.5 rounded-full ${dotClass}`} />
      {value}
    </Badge>
  );
}

export function History({
  jobs,
  open,
}: {
  jobs: Row[];
  open: (job: Row) => void;
}) {
  if (!jobs.length) {
    return (
      <p className="px-6 py-10 text-center text-sm text-muted-foreground">
        No hay ejecuciones que mostrar. Revisa los filtros o ejecuta una prueba.
      </p>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Nombre</TableHead>
          <TableHead>Estado</TableHead>
          <TableHead>Entorno</TableHead>
          <TableHead>Navegador</TableHead>
          <TableHead>Duración</TableHead>
          <TableHead>Fecha y hora</TableHead>
          <TableHead className="w-10" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {jobs.map((job) => {
          const Icon =
            job.kind === "suites"
              ? Layers
              : job.kind === "flows"
                ? Workflow
                : FlaskConical;
          return (
            <TableRow
              key={job.id}
              className="cursor-pointer"
              onClick={() => open(job)}
            >
              <TableCell>
                <button
                  type="button"
                  className="inline-flex items-center gap-2.5 text-left font-medium text-foreground"
                >
                  <Icon className="size-4 shrink-0 text-muted-foreground" />
                  <span>{job.name}</span>
                </button>
              </TableCell>
              <TableCell>
                <Status value={job.status} />
              </TableCell>
              <TableCell className="text-muted-foreground">
                {job.result.env}
              </TableCell>
              <TableCell className="capitalize text-muted-foreground">
                {job.result.browser}
              </TableCell>
              <TableCell className="tabular-nums text-muted-foreground">
                {duration(job.elapsed)}
              </TableCell>
              <TableCell className="whitespace-nowrap text-muted-foreground">
                {new Date(job.created).toLocaleString("es", {
                  day: "2-digit",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </TableCell>
              <TableCell>
                <ChevronRight className="size-4 text-muted-foreground" />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
