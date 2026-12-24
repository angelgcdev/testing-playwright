export type Asset = {
  id: string;
  key: string;
  name: string;
  originalName: string;
  mimeType: string;
  size: number;
  createdAt: string;
};

type ItemWithSteps = {
  id: string;
  name: string;
  steps: { action: string; fileId?: string; target?: string }[];
};

export function references(
  data: { cases: ItemWithSteps[]; flows: ItemWithSteps[] },
  id: string,
) {
  const flows = new Set<string>();
  const uses = (item: ItemWithSteps) =>
    item.steps.some(
      (step) =>
        (step.action === "Archivo" && step.fileId === id) ||
        (step.action === "Flujo" && flows.has(step.target || "")),
    );
  for (let count = -1; count !== flows.size; ) {
    count = flows.size;
    for (const flow of data.flows) if (uses(flow)) flows.add(flow.id);
  }
  return [
    ...data.cases.filter(uses).map((item) => "Caso · " + item.name),
    ...data.flows.filter(uses).map((item) => "Flujo · " + item.name),
  ];
}

export const maxSize = 25 * 1024 * 1024;
export const imageType = /^image\/(png|jpeg|webp|gif|avif|bmp)$/;
