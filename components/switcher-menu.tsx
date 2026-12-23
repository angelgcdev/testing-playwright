import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronsUpDown,
  FolderKanban,
  Pencil,
  Plus,
  Search,
  Settings2,
} from "lucide-react";
import type { Row } from "./dashboard";

function usePopover() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return { open, setOpen, rootRef, triggerRef };
}

function hostOf(url: string) {
  try {
    return new URL(url).host;
  } catch {
    return url || "Sin URL";
  }
}

function envCredStatus(env: Row) {
  const hasEmail = !!(env.email?.trim() || env.vars?.match(/^EMAIL=.+/m));
  const hasPassword = !!env.hasPassword;
  if (hasEmail && hasPassword) {
    return {
      label: "Listo",
      dotClass: "bg-[var(--green)]",
    };
  }
  if (hasEmail || hasPassword) {
    return {
      label: hasEmail ? "Falta contraseña" : "Falta correo",
      dotClass: "bg-amber-500",
    };
  }
  return {
    label: "Sin credenciales",
    dotClass: "bg-[var(--muted)]/50",
  };
}

export function ProjectSwitcher({
  projects,
  project,
  compact,
  disabled,
  onSelect,
  onNew,
  onManage,
  onAction,
}: {
  projects: Row[];
  project: Row;
  compact: boolean;
  disabled: boolean;
  onSelect: (id: number) => void;
  onNew: () => void;
  onManage: () => void;
  onAction?: () => void;
}) {
  const { open, setOpen, rootRef, triggerRef } = usePopover();
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setTimeout(() => searchRef.current?.focus(), 0);
    }
  }, [open]);

  const filtered = projects.filter((item) =>
    item.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <div
      ref={rootRef}
      className="switcherWrap projectSwitcherWrap"
      data-tour="project-switcher"
    >
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={`Proyecto: ${project.name}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={project.name}
        onClick={() => setOpen((prev) => !prev)}
        className="switcherTrigger projectTrigger"
      >
        <FolderKanban className="switcherIcon" />
        <span className="switcherLabel">
          <span className="switcherMain">{project.name}</span>
        </span>
        <ChevronsUpDown className="switcherChevron" />
      </button>

      {open && (
        <div
          className="switcherPopover popoverBelowRight"
          role="dialog"
          aria-label="Seleccionar proyecto"
        >
          <div className="switcherHeader">Proyectos</div>

          {projects.length > 3 && (
            <div className="switcherSearchWrap">
              <Search className="switcherSearchIcon" />
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar proyecto…"
                aria-label="Buscar proyecto"
                className="switcherSearchInput"
              />
            </div>
          )}

          <div className="switcherList" role="listbox" aria-label="Lista de proyectos">
            {filtered.map((item) => {
              const active = item.id === project.id;
              const testsCount = item.data?.cases?.length ?? 0;
              const envsCount = item.data?.envs?.length ?? 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    setOpen(false);
                    onAction?.();
                    if (!active) onSelect(item.id);
                  }}
                  className={`switcherOption ${active ? "isActive" : ""}`}
                >
                  <div className="switcherOptionBody">
                    <div className="switcherOptionTitle">{item.name}</div>
                    <div className="switcherOptionMeta">
                      {testsCount} {testsCount === 1 ? "prueba" : "pruebas"} ·{" "}
                      {envsCount} {envsCount === 1 ? "entorno" : "entornos"}
                    </div>
                  </div>
                  {active && <Check className="switcherCheck" />}
                </button>
              );
            })}
            {!filtered.length && (
              <p className="switcherEmpty">Sin resultados</p>
            )}
          </div>

          <div className="switcherFooter">
            <button
              type="button"
              className="switcherActionPrimary"
              onClick={() => {
                setOpen(false);
                onAction?.();
                onNew();
              }}
            >
              <Plus />
              Nuevo proyecto
            </button>
            <button
              type="button"
              className="switcherActionSecondary"
              onClick={() => {
                setOpen(false);
                onAction?.();
                onManage();
              }}
            >
              <Settings2 />
              Gestionar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function EnvironmentSwitcher({
  environments,
  env,
  disabled,
  onSelect,
  onNew,
  onEdit,
  onManage,
}: {
  environments: Row[];
  env?: Row;
  disabled: boolean;
  onSelect: (id: string) => void;
  onNew: () => void;
  onEdit: (row: Row) => void;
  onManage: () => void;
}) {
  const { open, setOpen, rootRef, triggerRef } = usePopover();
  if (!env) return null;

  const currentStatus = envCredStatus(env);

  return (
    <div ref={rootRef} className="switcherWrap envSwitcherWrap">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={`Entorno activo: ${env.name}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={`${env.name} — ${env.url || ""} (${currentStatus.label})`}
        onClick={() => setOpen((prev) => !prev)}
        className="switcherTrigger envTrigger"
      >
        <i
          className={`switcherDot ${currentStatus.dotClass}`}
          aria-hidden="true"
        />
        <span className="switcherLabel">
          <span className="switcherMain">{env.name}</span>
          <span className="switcherSub">{hostOf(env.url)}</span>
        </span>
        <ChevronDown className="switcherChevron" />
      </button>

      {open && (
        <div
          className="switcherPopover popoverBelowRight"
          role="dialog"
          aria-label="Seleccionar entorno"
        >
          <div className="switcherHeader">Entorno de prueba</div>

          <div className="switcherList" role="listbox" aria-label="Lista de entornos">
            {environments.map((item) => {
              const active = item.id === env.id;
              const status = envCredStatus(item);
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    setOpen(false);
                    if (!active) onSelect(item.id);
                  }}
                  className={`switcherOption ${active ? "isActive" : ""}`}
                >
                  <i
                    className={`switcherDot ${status.dotClass}`}
                    aria-hidden="true"
                  />
                  <div className="switcherOptionBody">
                    <div className="switcherOptionTitle">{item.name}</div>
                    <div className="switcherOptionMeta">
                      {hostOf(item.url)} · {status.label}
                    </div>
                  </div>
                  {active && <Check className="switcherCheck" />}
                </button>
              );
            })}
          </div>

          <div className="switcherFooter">
            <button
              type="button"
              className="switcherActionPrimary"
              onClick={() => {
                setOpen(false);
                onNew();
              }}
            >
              <Plus />
              Nuevo entorno
            </button>
            <button
              type="button"
              className="switcherActionSecondary"
              onClick={() => {
                setOpen(false);
                onEdit(env);
              }}
            >
              <Pencil />
              Editar
            </button>
            <button
              type="button"
              className="switcherActionSecondary"
              aria-label="Gestionar entornos"
              title="Gestionar entornos"
              onClick={() => {
                setOpen(false);
                onManage();
              }}
            >
              <Settings2 />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
