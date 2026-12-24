import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import type { Prisma } from "@prisma/client";
import { db } from "@/server/db";
import { jsonError } from "@/server/http";
import { imageType, maxSize, references, type Asset } from "@/shared/files";

export function assets(data: unknown): Asset[] {
  return (data as { files?: Asset[] }).files || [];
}

const folder = (project: number) => "storage/uploads/" + project;

function filePath(project: number, key: string) {
  if (!/^[a-f0-9-]{36}$/.test(key)) throw Error("Identificador inválido");
  return folder(project) + "/" + key;
}

export async function preview(query: URLSearchParams) {
  const project = await db.project.findUnique({
    where: { id: Number(query.get("project")) || 0 },
  });
  const file =
    project && assets(project.data).find((item) => item.id === query.get("asset"));
  if (!project || !file || !imageType.test(file.mimeType)) {
    return jsonError("Vista previa no disponible", 404);
  }
  try {
    return new Response(await readFile(filePath(project.id, file.key)), {
      headers: {
        "Content-Type": file.mimeType,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch {
    return jsonError("No se encontró la imagen", 404);
  }
}

export async function manage(request: Request) {
  const length = Number(request.headers.get("content-length"));
  if (!length || length > maxSize + 65536) {
    return jsonError("El límite por archivo es de 25 MB.");
  }
  const form = await request.formData();
  const id = Number(form.get("project"));
  const project = await db.project.findUniqueOrThrow({ where: { id } });
  const fileId = form.get("id");
  const list = assets(project.data);
  const old = list.find((item) => item.id === fileId);
  const data = project.data as Prisma.JsonObject;
  const upload = form.get("file");
  const remove = form.get("action") === "delete";
  const name = String(form.get("name") || "").trim();

  if (project.version !== Number(form.get("version"))) {
    return jsonError("El proyecto cambió. Actualiza la página.", 409);
  }
  if (fileId && !old) return jsonError("Archivo no encontrado.", 404);
  if (
    remove &&
    (!old ||
      references(data as unknown as Parameters<typeof references>[0], old.id)
        .length)
  ) {
    return jsonError(
      "El archivo está en uso. Quita sus referencias antes de eliminarlo.",
      409,
    );
  }
  if (!remove && (!name || name.length > 120)) {
    return jsonError("Escribe un nombre de hasta 120 caracteres.");
  }
  if (!old && !(upload instanceof File)) {
    return jsonError("Selecciona un archivo.");
  }
  if (
    old &&
    (remove || upload instanceof File) &&
    (await db.job.count({
      where: { projectId: id, status: { in: ["Pendiente", "En curso"] } },
    }))
  ) {
    return jsonError("Espera a que finalicen las tareas del proyecto.", 409);
  }

  let nextFile = old && { ...old, name };
  let created = "";
  if (!remove && upload instanceof File) {
    if (upload.size > maxSize) {
      return jsonError("El límite por archivo es de 25 MB.");
    }
    const originalName = upload.name
      .replace(/[\\/\x00-\x1f]/g, "_")
      .slice(-255);
    if (!originalName) return jsonError("El archivo necesita un nombre.");
    nextFile = {
      id: old?.id || randomUUID(),
      key: randomUUID(),
      name,
      originalName,
      mimeType: upload.type || "application/octet-stream",
      size: upload.size,
      createdAt: old?.createdAt || new Date().toISOString(),
    };
    await mkdir(folder(id), { recursive: true });
    const destination = filePath(id, nextFile.key);
    await writeFile(destination, new Uint8Array(await upload.arrayBuffer()), {
      flag: "wx",
    });
    created = destination;
  }
  if (!nextFile) return jsonError("Falta el archivo");

  const files = list.filter((item) => item.id !== nextFile.id);
  if (!remove) files.unshift(nextFile);
  let saved = false;
  try {
    const change = await db.project.updateMany({
      where: { id, version: project.version },
      data: { data: { ...data, files }, version: { increment: 1 } },
    });
    if (!change.count) {
      return jsonError("El proyecto cambió. Actualiza la página.", 409);
    }
    saved = true;
  } finally {
    if (!saved && created) await rm(created, { force: true });
  }
  if (old && (remove || created)) {
    await rm(filePath(id, old.key), { force: true });
  }
  return Response.json({ file: remove ? null : nextFile });
}
