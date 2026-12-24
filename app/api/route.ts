import { capacity } from "@/server/engine/concurrency.cjs";
import { clearAllSessions } from "@/server/engine/session-cache.cjs";
import {
  handleApiError,
  isLocalRequest,
  jsonError,
} from "@/server/http";
import { manage, preview } from "@/server/services/files";
import {
  controlRecording,
  readEvidenceFile,
  runJob,
  stopJob,
  stopSelectedJobs,
} from "@/server/services/jobs";
import {
  deleteProject,
  getDashboardData,
  revealEnvPassword,
  saveProject,
} from "@/server/services/projects";
import {
  controlRecordingSchema,
  deleteProjectSchema,
  revealPasswordSchema,
  runJobSchema,
  saveProjectSchema,
  stopJobSchema,
  stopSelectionSchema,
} from "@/shared/schemas/project";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isLocalRequest(request)) return jsonError("Solo acceso local", 403);
  try {
    const query = new URL(request.url).searchParams;
    if (query.has("capacity")) {
      const recommended = capacity({
        visible: query.get("visible") === "1",
        video: query.get("video") === "1",
      });
      return Response.json(
        { recommended },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    if (query.has("asset")) return preview(query);
    const file = query.get("file");
    if (file) return await readEvidenceFile(file);

    const data = await getDashboardData(
      query.get("project"),
      query.getAll("batch"),
    );
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  if (
    isLocalRequest(request) &&
    request.headers.get("x-testora") === "files" &&
    request.headers.get("content-type")?.startsWith("multipart/form-data")
  ) {
    try {
      return await manage(request);
    } catch {
      return jsonError(
        "No se pudo guardar el cambio. Comprueba el archivo y el almacenamiento.",
      );
    }
  }

  if (
    !isLocalRequest(request) ||
    !request.headers.get("content-type")?.startsWith("application/json")
  ) {
    return jsonError("Petición no autorizada", 403);
  }

  try {
    const body = await request.json();
    switch (body.action) {
      case "deleteProject":
        return Response.json(
          await deleteProject(deleteProjectSchema.parse(body)),
        );
      case "save":
        return Response.json(await saveProject(saveProjectSchema.parse(body)));
      case "control":
        return Response.json(
          await controlRecording(controlRecordingSchema.parse(body)),
        );
      case "revealPassword":
        return Response.json(
          await revealEnvPassword(revealPasswordSchema.parse(body)),
          { headers: { "Cache-Control": "no-store" } },
        );
      case "stopSelection": {
        const parsed = stopSelectionSchema.parse(body);
        return Response.json(await stopSelectedJobs(parsed.id, parsed.ids));
      }
      case "stop":
        return Response.json(await stopJob(stopJobSchema.parse(body).id));
      case "run":
        return Response.json(await runJob(runJobSchema.parse(body)));
      case "clearSessions":
        return Response.json(await clearAllSessions());
      default:
        return jsonError("Acción inválida");
    }
  } catch (error) {
    return handleApiError(error);
  }
}
