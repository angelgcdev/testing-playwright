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
  Exitosa: "bg-success",
  Fallida: "bg-error",
  Interrumpida: "bg-error",
  Detenida: "bg-warning",
  "En curso": "bg-info animate-pulse",
  Pendiente: "bg-muted-foreground",
};

const STATUS_BADGE_CLASS: Record<string, string> = {
  Exitosa: "border-success/30 bg-success/10 text-success",
  Fallida: "border-error/30 bg-error/10 text-error",
  Interrumpida: "border-error/30 bg-error/10 text-error",
  Detenida: "border-warning/30 bg-warning/10 text-warning",
  "En curso": "border-info/30 bg-info/10 text-info",
  Pendiente: "border-border bg-muted text-muted-foreground",
};

export function Status({ value }: { value: string }) {
  const badgeClass =
    STATUS_BADGE_CLASS[value] ?? "border-border bg-muted text-foreground";
  const dotClass = STATUS_DOT_CLASS[value] ?? "bg-current";
  return (
    <Badge
      variant="outline"
      className={`gap-1.5 font-medium ${badgeClass}`}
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
                <span className="inline-flex min-w-0 items-center gap-2 text-left font-medium text-foreground">
                  <Icon className="size-4 shrink-0 text-muted-foreground" />
                  <span className="truncate">{job.name}</span>
                </span>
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
              <TableCell className="whitespace-nowrap tabular-nums text-muted-foreground">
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
