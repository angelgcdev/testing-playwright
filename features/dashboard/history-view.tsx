"use client";

import type { ReactNode } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { History as Runs } from "@/features/dashboard/dashboard";
import type { Row } from "@/shared/types/domain";

const JOB_STATUSES = [
  "Exitosa",
  "Fallida",
  "Pendiente",
  "En curso",
  "Detenida",
  "Interrumpida",
];

type HistoryViewProps = {
  jobs: Row[];
  filter: string;
  search: ReactNode;
  onFilterChange: (value: string) => void;
  onRefresh: () => void;
  onOpen: (job: Row) => void;
};

export function HistoryView({
  jobs,
  filter,
  search,
  onFilterChange,
  onRefresh,
  onOpen,
}: HistoryViewProps) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-4 py-4 md:px-6">
        {search}
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={filter || "__all__"}
            onValueChange={(value) =>
              onFilterChange(value === "__all__" ? "" : value)
            }
          >
            <SelectTrigger aria-label="Estado" className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Todos los estados</SelectItem>
              {JOB_STATUSES.map((status) => (
                <SelectItem key={status} value={status}>
                  {status}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 text-muted-foreground hover:text-foreground"
            title="Actualizar"
            aria-label="Actualizar"
            onClick={onRefresh}
          >
            <RefreshCw />
          </Button>
        </div>
      </div>
      <Runs jobs={jobs} open={onOpen} />
    </section>
  );
}
