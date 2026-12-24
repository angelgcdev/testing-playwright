import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Pencil, Zap, LockKeyhole, Link2 } from "lucide-react";
import { labels, protectedValue } from "@/shared/value-sources.cjs";
import type { Row } from "@/shared/types/domain";

const types: Record<string, string> = labels;
function suggest(step: Row) {
  const field = [step.inputType, step.locator?.name, step.locator?.value]
    .join(" ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (/e-?mail|correo/.test(field)) return "email";
  if (/telefono|celular|phone|movil|\btel\b/.test(field)) return "phone";
  if (/ciudad|city/.test(field)) return "city";
  if (/direccion|address/.test(field)) return "address";
  if (/precio|price|importe/.test(field)) return "price";
  if (
    /descripcion|description|comentario|comments|detalle|observaciones/.test(
      field,
    )
  )
    return "text";
  if (/producto|product/.test(field)) return "product";
  if (/nombre.?completo|full.?name/.test(field)) return "fullName";
  if (/apellido|last.?name|surname/.test(field)) return "lastName";
  if (/nombre|first.?name/.test(field)) return "firstName";
  if (/fecha|date/.test(field)) return "date";
  if (/numero|number|cantidad|stock/.test(field)) return "number";
  return undefined;
}

function sources(steps: Row[], index: number) {
  return steps.slice(0, index).flatMap((step, i) =>
    step.generate &&
    step.dataId &&
    step.enabled !== false &&
    step.action === "Escribir" &&
    !protectedValue(step)
      ? [
          {
            id: step.dataId,
            label: `Paso ${i + 1} · ${step.locator?.name || types[step.generate]}`,
          },
        ]
      : [],
  );
}
function automaticType(step: Row, index: number, steps: Row[]) {
  if (
    step.action !== "Escribir" ||
    step.enabled === false ||
    step.reuse ||
    protectedValue(step) ||
    /\{\{/.test(step.value)
  )
    return;
  const type = suggest(step);
  // A manually typed login address may not yet be linked to an environment.
  if (
    type === "email" &&
    steps
      .slice(index + 1, index + 4)
      .some(
        (next) =>
          next.action === "Escribir" &&
          (next.inputType === "password" ||
            next.value === "{{SECRET_PASSWORD}}"),
      )
  )
    return;
  return type;
}

function generated(step: Row, type: string) {
  return {
    generate: type,
    dataId: step.dataId || crypto.randomUUID(),
    reuse: undefined,
  };
}

export function applyAutomaticRandom(steps: Row[], from = 0) {
  return steps.map((s, i) => {
    if (i < from || s.generate) return s;
    const type = automaticType(s, i, steps);
    return type ? { ...s, ...generated(s, type) } : s;
  });
}

export function RandomSwitch({
  steps,
  apply,
}: {
  steps: Row[];
  apply: (next: Row[]) => void;
}) {
  const count = steps.filter((s) => s.enabled !== false && s.generate).length;
  const active = count > 0;
  const eligible = steps.map(automaticType);
  const available =
    eligible.some(Boolean) ||
    steps.some((s) => s.enabled !== false && s.preset?.generate);
  function toggle() {
    if (active) {
      apply(
        steps.map((s) =>
          s.generate || s.reuse
            ? {
                ...s,
                preset: { generate: s.generate, reuse: s.reuse },
                generate: undefined,
                reuse: undefined,
              }
            : s,
        ),
      );
      return;
    }
    const restored = new Set<string>();
    apply(
      steps.map((s, i) => {
        if (protectedValue(s)) return s;
        if (s.preset?.reuse && restored.has(s.preset.reuse))
          return { ...s, reuse: s.preset.reuse, preset: undefined };
        const type = s.preset?.generate || eligible[i];
        if (!type || s.action !== "Escribir" || s.reuse) return s;
        const patch = generated(s, type);
        if (s.enabled !== false) restored.add(patch.dataId);
        return { ...s, ...patch, preset: undefined };
      }),
    );
  }
  return (
    <div className="flex flex-wrap-reverse items-center gap-3">
      {active && (
        <small role="status" className="text-xs text-muted-foreground">
          {count} {count === 1 ? "campo generado" : "campos generados"}
        </small>
      )}
      <Switch
        aria-label="Datos aleatorios"
        checked={active}
        disabled={!active && !available}
        onCheckedChange={toggle}
        title={
          active
            ? "Volver a los valores originales"
            : available
              ? "Generar datos para los campos reconocidos"
              : "Sin campos reconocidos para generar automáticamente"
        }
      />
      <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-foreground">
        <Zap className="size-3.5 text-primary" />
        Datos aleatorios
      </span>
    </div>
  );
}

type StepProps = {
  step: Row;
  steps: Row[];
  index: number;
  update: (patch: Row) => void;
};
const examples: Record<string, string> = {
  firstName: "Ana",
  lastName: "García",
  fullName: "Ana García",
  email: "qa-…@example.com",
  address: "Calle Mayor 12",
  city: "Madrid",
  product: "Camiseta de algodón",
  price: "125.50",
  number: "48",
  date: "2025-04-20",
  text: "Texto breve de ejemplo.",
};

export function StepSummary({
  step,
  steps,
  index,
  update,
  children,
}: StepProps & { children: string }) {
  const locked =
    protectedValue(step) && (step.action === "Escribir" || !!step.value);
  const canSwitch = step.action === "Escribir" && !locked && !step.reuse;
  if (!canSwitch && !locked && !step.reuse)
    return <div className="min-w-0 flex-1 break-words">{children}</div>;
  const Icon = locked ? LockKeyhole : Link2;
  let missing = false;
  let hint = "Las credenciales se mantienen sin cambios.";
  if (!locked && step.generate) {
    const example =
      step.generate === "phone"
        ? "712345678901234".slice(0, step.digits ?? 9)
        : examples[step.generate];
    hint = [
      types[step.generate],
      "Se genera un valor en cada ejecución.",
      example && "Ejemplo: " + example,
    ]
      .filter(Boolean)
      .join("\n");
  } else if (!locked && step.reuse) {
    const origin = sources(steps, index).find((item) => item.id === step.reuse);
    missing = !origin;
    hint = origin
      ? "Usa el dato de " + origin.label
      : "Selecciona un paso anterior habilitado.";
  }
  if (canSwitch)
    return (
      <>
        <div className="min-w-0 flex-1 break-words">{children}</div>
        <ToggleGroup
          type="single"
          className="shrink-0 gap-1 rounded-lg border border-border bg-card p-1"
          aria-label={"Modo de entrada del paso " + (index + 1)}
          value={step.generate ? "generate" : "manual"}
          onClick={(event) => event.preventDefault()}
          onValueChange={(mode) => {
            if (!mode) return;
            if (mode === "manual") {
              update({
                generate: undefined,
                reuse: undefined,
                preset: { generate: step.generate },
              });
            } else {
              update(
                generated(
                  step,
                  step.preset?.generate || suggest(step) || "text",
                ),
              );
            }
          }}
        >
          <ToggleGroupItem
            value="manual"
            className="h-8 px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
            onClick={(e) => {
              const panel = e.currentTarget.closest("details");
              if (panel) panel.open = true;
            }}
          >
            <Pencil aria-hidden="true" size={14} /> Manual
          </ToggleGroupItem>
          <ToggleGroupItem
            value="generate"
            className="h-8 px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
            title={step.generate ? hint : "Usar un valor generado"}
          >
            <Zap aria-hidden="true" size={14} /> Generado
          </ToggleGroupItem>
        </ToggleGroup>
      </>
    );
  return (
    <>
      <div className="min-w-0 flex-1 break-words">
        {step.action === "Escribir"
          ? children
          : step.action + " en " + (step.locator?.name || "el campo")}
      </div>
      <em
        className={`flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium not-italic ${
          locked
            ? "bg-transparent text-muted-foreground"
            : "bg-accent text-primary"
        }`}
        title={hint}
        aria-description={hint}
      >
        {(!locked || step.action !== "Escribir") && (
          <Icon aria-hidden="true" className="size-3.5" />
        )}
        {missing ? (
          <small role="alert" className="text-destructive">
            Falta el paso de origen
          </small>
        ) : locked ? (
          "Protegido"
        ) : (
          "Reutilizado"
        )}
      </em>
    </>
  );
}

export function hasEditableValue(step: Row) {
  return !step.generate && !step.reuse && !protectedValue(step);
}

export function StepValue({
  step,
  update,
}: Pick<StepProps, "step" | "update">) {
  if (!hasEditableValue(step)) return null;
  return (
    <Input
      aria-label="Valor"
      value={step.value ?? ""}
      placeholder={
        step.action === "Escribir" ? "Texto público" : "Valor o {{VARIABLE}}"
      }
      onChange={(e) => update({ value: e.target.value })}
    />
  );
}
