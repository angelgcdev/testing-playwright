export class AppError extends Error {
  constructor(
    message: string,
    public readonly status = 400,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function jsonError(error: string, status = 400, code?: string) {
  return Response.json(code ? { code, error } : { error }, { status });
}

export function isLocalRequest(request: Request) {
  const host = request.headers.get("host") || "";
  const origin = request.headers.get("origin");
  return (
    /^(localhost|127\.0\.0\.1):3000$/.test(host) &&
    (!origin || origin === "http://" + host) &&
    ["same-origin", "none", null].includes(request.headers.get("sec-fetch-site"))
  );
}

export function handleApiError(error: unknown) {
  if (error instanceof AppError) {
    return jsonError(error.message, error.status, error.code);
  }
  console.error(error instanceof Error ? error.name : "Error");
  return jsonError("Revisa los campos, la URL y la conexión a MySQL.", 400);
}
