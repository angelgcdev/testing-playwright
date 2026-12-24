import { useState } from "react";
import {
  UploadCloud,
  FileText,
  Pencil,
  Trash2,
  Search,
  FileImage,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { imageType, maxSize, references, type Asset } from "@/shared/files";
import type { Row } from "@/shared/types/domain";

export type FileEdit = {
  asset?: Asset;
  file?: File;
  step?: number;
  remove?: boolean;
};
export type ShowFiles = (action: FileEdit) => void;
const size = (n: number) =>
  n < 1024
    ? n + " B"
    : (n < 1048576 ? n / 1024 : n / 1048576).toLocaleString("es", {
        maximumFractionDigits: 1,
      }) + (n < 1048576 ? " KB" : " MB");
const ext = (n: string) =>
  n.includes(".") ? n.split(".").pop()!.toUpperCase() : "Sin extensión";
function Thumb({ f, pid }: { f: Asset; pid: number }) {
  const [failed, set] = useState(false);
  return (
    <div className="flex h-[164px] flex-col items-center justify-center gap-2 overflow-hidden bg-muted text-muted-foreground">
      {imageType.test(f.mimeType) && !failed ? (
        <img
          alt={f.name}
          loading="lazy"
          className="h-full w-full object-contain"
          onError={() => set(true)}
          src={"/api?project=" + pid + "&asset=" + f.id + "&v=" + f.key}
        />
      ) : (
        <>
          <FileText className="size-9 text-primary" />
          <b className="font-semibold">{ext(f.originalName)}</b>
        </>
      )}
    </div>
  );
}
export function Library({ p, show }: { p: Row; show: ShowFiles }) {
  const [q, Q] = useState(""),
    [filter, F] = useState(""),
    [drag, D] = useState(false);
  const all: Asset[] = p.data.files || [];
  const visible = all.filter(
    (f) =>
      (f.name + " " + f.originalName)
        .toLowerCase()
        .includes(q.trim().toLowerCase()) &&
      (!filter || ext(f.originalName) === filter),
  );
  return (
    <>
      <button
        type="button"
        className={`mb-6 flex w-full cursor-pointer items-center justify-center gap-3.5 rounded-xl border-[1.5px] border-dashed px-4 py-7 text-left transition-colors hover:border-primary hover:bg-accent ${
          drag
            ? "border-primary bg-accent"
            : "border-border bg-card"
        }`}
        onClick={() => show({})}
        onDragOver={(e) => {
          e.preventDefault();
          D(true);
        }}
        onDragLeave={() => D(false)}
        onDrop={(e) => {
          e.preventDefault();
          D(false);
          if (e.dataTransfer.files.length)
            show({ file: e.dataTransfer.files[0] });
        }}
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-primary">
          <UploadCloud className="size-5" />
        </span>
        <span className="min-w-0 break-words">
          <b className="font-semibold text-foreground">
            Arrastra un archivo aquí o selecciónalo desde tu equipo
          </b>
          <small className="mt-1 block text-xs text-muted-foreground">
            Imágenes, documentos y archivos para pruebas · Hasta 25 MB por
            archivo
          </small>
        </span>
      </button>
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
          <Input
            aria-label="Buscar archivos"
            value={q}
            placeholder="Buscar archivos…"
            className="pl-9"
            onChange={(e) => Q(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <small className="text-xs text-muted-foreground">
            {visible.length} de {all.length}
          </small>
          <Select
            value={filter || "__all__"}
            onValueChange={(value) => F(value === "__all__" ? "" : value)}
          >
            <SelectTrigger aria-label="Filtrar formato" className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Todos los formatos</SelectItem>
              {[...new Set(all.map((f) => ext(f.originalName)))]
                .sort()
                .map((x) => (
                  <SelectItem key={x} value={x}>
                    {x}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      {!visible.length && (
        <Card className="items-center px-6 py-10 text-center">
          <FileImage className="size-8 text-muted-foreground" />
          <h2 className="text-base font-semibold">
            {all.length ? "Sin coincidencias" : "Aún no hay archivos"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {all.length
              ? "Prueba otro nombre o formato."
              : "Sube un archivo para reutilizarlo en los casos y flujos de este proyecto."}
          </p>
        </Card>
      )}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,242px),1fr))] gap-4">
        {visible.map((f) => {
          const uses = references(p.data, f.id);
          return (
            <Card className="gap-0 overflow-hidden py-0" key={f.key}>
              <Thumb f={f} pid={p.id} />
              <div className="break-words px-4 pt-4 pb-2">
                <h3 className="font-semibold">{f.name}</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {f.originalName}
                </p>
                <small className="text-xs text-muted-foreground">
                  {ext(f.originalName)} · {size(f.size)}
                </small>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="h-auto p-0"
                    onClick={() => show({ asset: f })}
                  >
                    {uses.length === 1
                      ? "1 referencia"
                      : uses.length
                        ? uses.length + " referencias"
                        : "Sin usar"}
                  </Button>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      title="Editar o reemplazar"
                      aria-label="Editar o reemplazar"
                      onClick={() => show({ asset: f })}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 hover:text-destructive"
                      disabled={!!uses.length}
                      title={
                        uses.length ? "Archivo en uso" : "Eliminar archivo"
                      }
                      aria-label={
                        uses.length ? "Archivo en uso" : "Eliminar archivo"
                      }
                      onClick={() => show({ asset: f, remove: true })}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}
export function FileDialog({
  p,
  action,
  close,
  done,
}: {
  p: Row;
  action: FileEdit;
  close: () => void;
  done: (asset?: Asset) => Promise<void>;
}) {
  const { asset, remove } = action;
  const [file, F] = useState(action.file),
    [name, N] = useState(asset?.name || action.file?.name || ""),
    [busy, B] = useState(false),
    [error, E] = useState("");
  const uses = asset ? references(p.data, asset.id) : [];
  function choose(f?: File) {
    if (f) {
      F(f);
      if (!asset && (!name || name === file?.name)) N(f.name);
      E("");
    }
  }
  async function save() {
    B(true);
    E("");
    try {
      if (file && file.size > maxSize)
        throw Error("El archivo supera el límite de 25 MB.");
      const form = new FormData();
      form.set("project", String(p.id));
      form.set("version", String(p.version));
      form.set("name", name);
      if (file) form.set("file", file);
      if (asset) form.set("id", asset.id);
      if (remove) form.set("action", "delete");
      const res = await fetch("/api", {
        method: "POST",
        headers: { "x-testora": "files" },
        body: form,
      });
      const r = await res.json();
      if (!res.ok) throw Error(r.error);
      await done(r.file);
    } catch (e) {
      E((e as Error).message);
      B(false);
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) close();
      }}
    >
      <DialogContent
        aria-label="Archivo de prueba"
        aria-describedby={undefined}
      >
        <DialogHeader>
          <DialogTitle>
            {remove
              ? "Eliminar archivo"
              : asset
                ? "Editar archivo"
                : "Subir archivo"}
          </DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          {remove ? (
            <p className="text-sm text-muted-foreground">
              ¿Eliminar definitivamente «{name}» de este proyecto?
            </p>
          ) : (
            <>
              {asset && (
                <div>
                  <b>{asset.originalName}</b>
                  <p>
                    {size(asset.size)} · {asset.mimeType} ·{" "}
                    {new Date(asset.createdAt).toLocaleDateString("es")}
                  </p>
                </div>
              )}
              <label
                className="flex w-full cursor-pointer items-center gap-3 rounded-xl border-[1.5px] border-dashed border-border bg-card p-4 text-left text-sm transition-colors hover:border-primary hover:bg-accent"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  choose(e.dataTransfer.files[0]);
                }}
              >
                <UploadCloud className="size-5 shrink-0 text-primary" />
                {file
                  ? file.name + " · " + size(file.size)
                  : asset
                    ? "Reemplazar archivo (opcional)"
                    : "Selecciona o arrastra un archivo"}
                <input
                  type="file"
                  aria-label="Archivo local"
                  onChange={(e) => choose(e.target.files?.[0])}
                />
              </label>
              <div className="grid gap-2">
                <Label htmlFor="file-asset-name">Nombre descriptivo</Label>
                <Input
                  id="file-asset-name"
                  required
                  maxLength={120}
                  value={name}
                  onChange={(e) => N(e.target.value)}
                />
              </div>
              {uses.length > 0 && (
                <div>
                  <b>Se utiliza en</b>
                  {uses.map((x, i) => (
                    <p key={i}>{x}</p>
                  ))}
                  <p>
                    Al reemplazarlo, las próximas ejecuciones usarán el nuevo
                    archivo.
                  </p>
                </div>
              )}
            </>
          )}
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={close}
            >
              Cancelar
            </Button>
            <Button
              variant={remove ? "destructive" : "default"}
              disabled={busy || (!asset && !file)}
            >
              {busy
                ? "Guardando…"
                : remove
                  ? "Eliminar"
                  : asset
                    ? "Guardar cambios"
                    : "Subir archivo"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
