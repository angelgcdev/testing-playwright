import type { Row } from "@/shared/types/domain";

export async function apiRequest(
  body?: Row,
  projectId = 0,
  batches: string[] = [],
) {
  const batchQuery = batches
    .filter((key) => key.includes("-"))
    .map((key) => "&batch=" + encodeURIComponent(key))
    .join("");
  const response = await fetch(
    "/api?project=" + projectId + batchQuery,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  if (!response.ok) {
    const { error, code } = await response.json();
    throw Object.assign(Error(error), { code });
  }
  return response.json();
}
