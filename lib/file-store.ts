import { db } from "./db";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { references, maxSize, imageType, type Asset } from "./files";
import type { Prisma } from "@prisma/client";
const error = (error: string) => Response.json({ error }, { status: 400 });
export function assets(data: unknown): Asset[] {
  return (data as { files?: Asset[] }).files || [];
}
const folder = (project: number) => "storage/uploads/" + project;
function path(project: number, key: string) {
  if (!/^[a-f0-9-]{36}$/.test(key)) throw Error("Identificador inválido");
  return folder(project) + "/" + key;
}
export async function preview(q: URLSearchParams) {
  const p = await db.project.findUnique({
    where: { id: Number(q.get("project")) || 0 },
  });
  const f = p && assets(p.data).find((x) => x.id === q.get("asset"));
  if (!p || !f || !imageType.test(f.mimeType))
    return error("Vista previa no disponible");
  try {
    return new Response(await readFile(path(p.id, f.key)), {
      headers: {
        "Content-Type": f.mimeType,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch {
    return error("No se encontró la imagen");
  }
}
export async function manage(r: Request) {
  const length = Number(r.headers.get("content-length"));
  if (!length || length > maxSize + 65536)
    return error("El límite por archivo es de 25 MB.");
  const form = await r.formData();
  const id = Number(form.get("project"));
  const p = await db.project.findUniqueOrThrow({ where: { id } });
  const fileId = form.get("id"),
    list = assets(p.data),
    old = list.find((x) => x.id === fileId);
  const data = p.data as Prisma.JsonObject;
  const upload = form.get("file"),
    remove = form.get("action") === "delete";
  const name = String(form.get("name") || "").trim();
  if (p.version !== Number(form.get("version")))
    return error("El proyecto cambió. Actualiza la página.");
  if (fileId && !old) return error("Archivo no encontrado.");
  if (
    remove &&
    (!old ||
      references(data as unknown as Parameters<typeof references>[0], old.id)
        .length)
  )
    return error(
      "El archivo está en uso. Quita sus referencias antes de eliminarlo.",
    );
  if (!remove && (!name || name.length > 120))
    return error("Escribe un nombre de hasta 120 caracteres.");
  if (!old && !(upload instanceof File)) return error("Selecciona un archivo.");
  if (
    old &&
    (remove || upload instanceof File) &&
    (await db.job.count({
      where: { projectId: id, status: { in: ["Pendiente", "En curso"] } },
    }))
  )
    return error("Espera a que finalicen las tareas del proyecto.");
  let f = old && { ...old, name };
  let created = "";
  if (!remove && upload instanceof File) {
    if (upload.size > maxSize)
      return error("El límite por archivo es de 25 MB.");
    const originalName = upload.name
      .replace(/[\\/\x00-\x1f]/g, "_")
      .slice(-255);
    if (!originalName) return error("El archivo necesita un nombre.");
    f = {
      id: old?.id || randomUUID(),
      key: randomUUID(),
      name,
      originalName,
      mimeType: upload.type || "application/octet-stream",
      size: upload.size,
      createdAt: old?.createdAt || new Date().toISOString(),
    };
    await mkdir(folder(id), { recursive: true });
    const destination = path(id, f.key);
    await writeFile(destination, new Uint8Array(await upload.arrayBuffer()), {
      flag: "wx",
    });
    created = destination;
  }
  if (!f) return error("Falta el archivo");
  const files = list.filter((x) => x.id !== f.id);
  if (!remove) files.unshift(f);
  let saved = false;
  try {
    const change = await db.project.updateMany({
      where: { id, version: p.version },
      data: { data: { ...data, files }, version: { increment: 1 } },
    });
    if (!change.count) return error("El proyecto cambió. Actualiza la página.");
    saved = true;
  } finally {
    if (!saved && created) await rm(created, { force: true });
  }
  if (old && (remove || created)) await rm(path(id, old.key), { force: true });
  return Response.json({ file: remove ? null : f });
}
