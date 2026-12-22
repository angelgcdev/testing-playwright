export type Asset = {
  id: string;
  key: string;
  name: string;
  originalName: string;
  mimeType: string;
  size: number;
  createdAt: string;
};
type Item = {
  id: string;
  name: string;
  steps: { action: string; fileId?: string; target?: string }[];
};
export function references(d: { cases: Item[]; flows: Item[] }, id: string) {
  const flows = new Set<string>();
  const uses = (x: Item) =>
    x.steps.some(
      (s) =>
        (s.action === "Archivo" && s.fileId === id) ||
        (s.action === "Flujo" && flows.has(s.target || "")),
    );
  for (let n = -1; n !== flows.size;) {
    n = flows.size;
    for (const f of d.flows) if (uses(f)) flows.add(f.id);
  }
  return [
    ...d.cases.filter(uses).map((x) => "Caso · " + x.name),
    ...d.flows.filter(uses).map((x) => "Flujo · " + x.name),
  ];
}
export const maxSize = 25 * 1024 * 1024;
export const imageType = /^image\/(png|jpeg|webp|gif|avif|bmp)$/;
