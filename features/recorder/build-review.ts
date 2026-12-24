import { applyAutomaticRandom } from "@/features/editor/step-value";
import type { Row } from "@/shared/types/domain";

export function buildReviewItem(
  kind: string,
  steps: Row[],
  draft: Row,
  projectData: Row,
): Row {
  const resume = draft.result.resume;
  if (resume) {
    const original = resume.original;
    const changed =
      JSON.stringify(
        projectData[kind].find((item: Row) => item.id === original.id),
      ) !== JSON.stringify(original);

    return {
      ...original,
      ...(changed
        ? { id: undefined, name: original.name + " (copia)" }
        : {}),
      draftId: draft.id,
      steps: [
        ...applyAutomaticRandom(steps, resume.until),
        ...original.steps.slice(resume.until),
      ],
    };
  }

  const filteredSteps =
    draft.result.omitStartFlow && steps[0]?.action === "Flujo"
      ? steps.slice(1)
      : steps;

  return {
    draftId: draft.id,
    name: draft.name === "Grabación" ? "" : draft.name,
    steps: applyAutomaticRandom(filteredSteps),
  };
}
