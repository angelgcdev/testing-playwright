import type { Row } from "@/shared/types/domain";

export function hasEnvEmail(target: Row) {
  return !!(target.email?.trim() || target.vars?.match(/^EMAIL=.+/m));
}

export function findMissingCredentials(
  items: Row[],
  flows: Row[],
  target: Row | undefined,
): string[] {
  if (!target) return [];

  let needsEmailVar = false;
  let hasPasswordStep = false;
  let hasEmailStep = false;
  let hasPasswordVar = false;

  const visit = (steps: Row[] = [], depth = 0) => {
    if (depth > 5) return;
    for (const step of steps) {
      if (step.enabled === false) continue;
      if (step.action === "Flujo") {
        const flow = flows.find((f) => f.id === step.target);
        if (flow) visit(flow.steps, depth + 1);
        continue;
      }
      const val = String(step.value || "");
      if (val.includes("{{SECRET_PASSWORD}}")) hasPasswordVar = true;
      if (val.includes("{{EMAIL}}")) needsEmailVar = true;
      if (step.action === "Escribir") {
        const field = `${step.inputType ?? ""} ${step.locator?.name ?? ""} ${step.locator?.value ?? ""}`;
        if (
          step.inputType === "password" ||
          /password|contrase[ñn]a/i.test(field)
        ) {
          hasPasswordStep = true;
        }
        if (/e-?mail|correo/i.test(field)) hasEmailStep = true;
      }
    }
  };

  for (const item of items) {
    if (item?.steps) visit(item.steps);
  }

  const hasEmail = hasEnvEmail(target);
  const hasPassword = !!target.hasPassword;

  // Let the backend's strict MISSING_PASSWORD block handle missing secret password directly.
  if (hasPasswordVar && !hasPassword) return [];

  const missing: string[] = [];
  if ((needsEmailVar || (hasPasswordStep && hasEmailStep)) && !hasEmail) {
    missing.push("correo");
  }
  if (hasPasswordStep && !hasPassword) missing.push("contraseña");
  return missing;
}
