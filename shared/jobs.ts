import type { Row } from "@/shared/types/domain";

export const duration = (ms: number) =>
  ms
    ? (ms / 1000).toLocaleString("es", { maximumFractionDigits: 2 }) + " s"
    : "—";

export const active = (job: Row) => ["Pendiente", "En curso"].includes(job.status);
