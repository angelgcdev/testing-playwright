import { Zap, LockKeyhole, Link2, Pencil } from "lucide-react";
import { labels, protectedValue } from "@/lib/value-sources.cjs";
import type { Row } from "./dashboard";

const types: Record<string, string> = labels;
const credentials = ["{{EMAIL}}", "{{SECRET_PASSWORD}}"];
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
  if (/numero|number|cantidad/.test(field)) return "number";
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
export function generatedSummary(step: Row, steps: Row[], index: number) {
  if (step.generate)
    return (
      "Generar " +
      (types[step.generate] || "Dato aleatorio").toLowerCase() +
      " en " +
      (step.locator?.name || "el campo")
    );
  if (step.reuse) {
    const source = sources(steps, index).find((x) => x.id === step.reuse);
    return source
      ? step.action +
          " en " +
          (step.locator?.name || "el campo") +
          " · Reutilizar " +
          source.label
      : "Selecciona un paso anterior para reutilizar el dato";
  }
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
export function QuickSource({ step, steps, index, update }: StepProps) {
  if (step.action !== "Escribir" && !step.reuse) return null;
  if (protectedValue(step))
    return (
      <em className="credentialSource">
        <LockKeyhole />
        {credentials.includes(step.value) ? "Entorno" : "Protegido"}
      </em>
    );
  const previous = sources(steps, index);
  const suggested = suggest(step);
  const mode = step.generate ? "generate" : step.reuse ? "reuse" : "manual";
  return (
    <div className={"quickSource " + mode}>
      {mode === "generate" ? (
        <Zap />
      ) : mode === "reuse" ? (
        <Link2 />
      ) : (
        <Pencil />
      )}
      <select
        aria-label={"Datos del paso " + (index + 1)}
        disabled={step.enabled === false}
        value={step.generate || (step.reuse ? "ref:" + step.reuse : "manual")}
        onChange={(e) => {
          const value = e.target.value;
          if (value === "manual")
            update({ generate: undefined, reuse: undefined });
          else if (value.startsWith("ref:"))
            update({ generate: undefined, reuse: value.slice(4) });
          else update(generated(step, value));
        }}
      >
        <option value="manual">Manual</option>
        {step.action === "Escribir" && (
          <optgroup label="Generado">
            {Object.entries(types).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
                {suggested === key && !step.generate ? " · Sugerido" : ""}
              </option>
            ))}
          </optgroup>
        )}
        {previous.length > 0 && (
          <optgroup label="Reutilizar dato">
            {previous.map((p) => (
              <option key={p.id} value={"ref:" + p.id}>
                {p.label}
              </option>
            ))}
          </optgroup>
        )}
        {step.reuse && !previous.some((p) => p.id === step.reuse) && (
          <option disabled value={"ref:" + step.reuse}>
            Falta origen
          </option>
        )}
      </select>
    </div>
  );
}

export function StepValue({ step, steps, index, update }: StepProps) {
  const writing = step.action === "Escribir";
  const previous = sources(steps, index);
  const locked = protectedValue(step);
  const credential = writing && credentials.includes(step.value);
  const source = step.generate
    ? "generate"
    : step.reuse
      ? "reuse"
      : credential
        ? step.value
        : "";
  const suggested = suggest(step);
  const valid = previous.some((p) => p.id === step.reuse);
  function change(source: string) {
    const reset = { generate: undefined, reuse: undefined };
    if (source === "generate") update(generated(step, suggested || "text"));
    else if (source === "reuse") update({ ...reset, reuse: previous[0].id });
    else update({ ...reset, value: source || (credential ? "" : step.value) });
  }
  return (
    <div className="stepValue">
      {(writing || step.reuse || (previous.length > 0 && !locked)) && (
        <select
          aria-label="Origen del valor"
          value={source}
          onChange={(e) => change(e.target.value)}
        >
          <option value="">Texto manual</option>
          {writing && (
            <>
              <option value="{{EMAIL}}">Correo del entorno</option>
              <option value="{{SECRET_PASSWORD}}">
                Contraseña del entorno
              </option>
              {!locked && <option value="generate">Dato aleatorio</option>}
            </>
          )}
          {((!locked && previous.length > 0) || step.reuse) && (
            <option value="reuse">Reutilizar dato</option>
          )}
        </select>
      )}
      {step.generate ? (
        <>
          <select
            aria-label="Tipo de dato aleatorio"
            value={step.generate}
            onChange={(e) => update({ generate: e.target.value })}
          >
            {Object.entries(types).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
                {suggested === key ? " · Sugerido" : ""}
              </option>
            ))}
          </select>
          {step.generate === "phone" && (
            <label>
              Dígitos
              <input
                type="number"
                min={1}
                max={15}
                required={step.enabled !== false}
                value={step.digits ?? 9}
                onChange={(e) =>
                  update({
                    digits: e.target.value === "" ? "" : Number(e.target.value),
                  })
                }
              />
            </label>
          )}
          <small>
            Se genera al ejecutar. Puedes reutilizarlo en pasos posteriores.
          </small>
        </>
      ) : step.reuse ? (
        <>
          <select
            aria-label="Paso que genera el dato"
            required={step.enabled !== false}
            value={valid ? step.reuse : ""}
            onChange={(e) => update({ reuse: e.target.value })}
          >
            {!valid && <option value="">Selecciona un paso anterior</option>}
            {previous.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          {!valid && (
            <small role="alert">
              El paso de origen debe estar habilitado y aparecer antes.
            </small>
          )}
        </>
      ) : (
        !credential && (
          <input
            aria-label="Valor"
            value={step.value ?? ""}
            placeholder={writing ? "Texto público" : "Valor o {{VARIABLE}}"}
            onChange={(e) => update({ value: e.target.value })}
          />
        )
      )}
    </div>
  );
}
