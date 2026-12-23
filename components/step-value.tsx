import { ToggleGroup, ToggleGroupItem } from "./ui/toggle-group";
import { Pencil, Zap, LockKeyhole, Link2 } from "lucide-react";
import { labels, protectedValue } from "@/lib/value-sources.cjs";
import type { Row } from "./dashboard";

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
    <div className="randomControl">
      {active && (
        <small role="status">
          {count} {count === 1 ? "campo generado" : "campos generados"}
        </small>
      )}
      <button
        type="button"
        role="switch"
        aria-label="Datos aleatorios"
        aria-checked={active}
        disabled={!active && !available}
        onClick={toggle}
        title={
          active
            ? "Volver a los valores originales"
            : available
              ? "Generar datos para los campos reconocidos"
              : "Sin campos reconocidos para generar automáticamente"
        }
      >
        <Zap /> Datos aleatorios <i />
      </button>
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
    return <div className="stepLabel">{children}</div>;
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
        <div className="stepLabel">
          {step.generate
            ? "Escribir en " + (step.locator?.name || "el campo")
            : children}
        </div>
        <ToggleGroup
          type="single"
          className="valueMode"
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
            onClick={(e) => {
              const panel = e.currentTarget.closest("details");
              if (panel) panel.open = true;
            }}
          >
            <Pencil aria-hidden="true" size={14} /> Manual
          </ToggleGroupItem>
          <ToggleGroupItem
            value="generate"
            title={step.generate ? hint : "Usar un valor generado"}
          >
            <Zap aria-hidden="true" size={14} /> Generado
          </ToggleGroupItem>
        </ToggleGroup>
      </>
    );
  return (
    <>
      <div className="stepLabel">
        {step.action} en {step.locator?.name || "el campo"}
      </div>
      <em
        className={"sourceBadge " + (locked ? "credentialSource" : "reuse")}
        title={hint}
        aria-description={hint}
      >
        <Icon aria-hidden="true" />
        {missing ? (
          <small role="alert">Falta el paso de origen</small>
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
    <input
      aria-label="Valor"
      value={step.value ?? ""}
      placeholder={
        step.action === "Escribir" ? "Texto público" : "Valor o {{VARIABLE}}"
      }
      onChange={(e) => update({ value: e.target.value })}
    />
  );
}

export function ReuseValue({ step, steps, index, update }: StepProps) {
  if (protectedValue(step)) return null;
  const previous = sources(steps, index);
  if (!previous.length && !step.reuse) return null;
  const missing = step.reuse && !previous.some((p) => p.id === step.reuse);
  return (
    <label>
      Reutilizar dato
      <select
        aria-label="Reutilizar dato"
        value={missing ? "" : step.reuse || "none"}
        required={step.enabled !== false && !!step.reuse}
        onChange={(e) =>
          update({
            generate: undefined,
            reuse: e.target.value === "none" ? undefined : e.target.value,
          })
        }
      >
        {missing && (
          <option value="" disabled>
            Selecciona un paso anterior
          </option>
        )}
        <option value="none">
          {step.generate ? "Sin reutilizar" : "Texto manual"}
        </option>
        {previous.map((p) => (
          <option key={p.id} value={p.id}>
            {p.label}
          </option>
        ))}
      </select>
    </label>
  );
}
