import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  CircleDot,
  FolderKanban,
  Globe2,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  X,
  type LucideIcon,
} from "lucide-react";
import type { Row } from "./dashboard";

const groups = [
  { title: "Pruebas", items: ["cases", "flows"] },
  { title: "Ejecuciones", items: ["jobs"] },
  { title: "Recursos", items: ["files", "projects"] },
];

export function Navigation({
  nav,
  tab,
  projects,
  project,
  environment,
  recording,
  running,
  dark,
  theme,
  choose,
  navigate,
}: {
  nav: Record<string, [string, LucideIcon, string?, string?]>;
  tab: string;
  projects: Row[];
  project?: Row;
  environment: ReactNode;
  recording: boolean;
  running: boolean;
  dark: boolean;
  theme: () => void;
  choose: (id: number) => void;
  navigate: (key: string) => void;
}) {
  const [compact, setCompact] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1001px)");
    const mobile = window.matchMedia("(max-width: 700px)");
    const resize = () => {
      if (!mobile.matches) drawer.current?.close();
      setCompact(desktop.matches ? localStorage.sidebar === "compact" : true);
    };
    resize();
    desktop.addEventListener("change", resize);
    mobile.addEventListener("change", resize);
    return () => {
      desktop.removeEventListener("change", resize);
      mobile.removeEventListener("change", resize);
    };
  }, []);
  function visit(key: string) {
    drawer.current?.close();
    navigate(key);
    window.scrollTo(0, 0);
  }
  function item(key: string) {
    const [label, Icon] = nav[key];
    const count = ["cases", "flows"].includes(key)
      ? project?.data[key].length
      : undefined;
    return (
      <button
        key={key}
        className="navItem"
        aria-label={label}
        title={label}
        aria-current={
          (tab === "envs" ? "projects" : tab === "suites" ? "cases" : tab) ===
          key
            ? "page"
            : undefined
        }
        onClick={() => visit(key)}
      >
        <Icon />
        <span>{label}</span>
        {count !== undefined && <small>{count}</small>}
        {key === "jobs" && running && (
          <i className="live" aria-label="Ejecución activa" />
        )}
      </button>
    );
  }
  const ThemeIcon = dark ? Sun : Moon;
  const sidebar = (
    <nav aria-label="Navegación principal" className="sideNav">
      <div className="sideLogo">
        <button
          className="brand"
          aria-label="Testora, inicio"
          onClick={() => visit("cases")}
        >
          <svg viewBox="0 0 36 36" fill="none">
            <rect width="36" height="36" rx="11" fill="#4f46e5" />
            <path
              d="m8 18 7 7 13-15M9 10h8"
              stroke="white"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>Testora</span>
        </button>
        <button
          className="navToggle mobileOnly"
          aria-label="Cerrar menú"
          onClick={() => drawer.current?.close()}
        >
          <X />
        </button>
      </div>
      {project && (
        <>
          <label className="picker projectPicker" title={project.name}>
            <FolderKanban />
            <select
              aria-label="Proyecto"
              disabled={recording}
              value={project.id}
              onChange={(e) => {
                drawer.current?.close();
                choose(+e.target.value);
              }}
            >
              {projects.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
            <ChevronsUpDown />
          </label>
          {groups.map((group) => (
            <div className="navGroup" key={group.title}>
              <div className="navCaption">{group.title}</div>
              {group.items.map(item)}
            </div>
          ))}
        </>
      )}
      <div className="navFooter">
        {project && item("settings")}
        <button
          className="navItem"
          title="Cambiar tema"
          aria-label="Cambiar tema"
          onClick={theme}
        >
          <ThemeIcon />
          <span>{dark ? "Modo claro" : "Modo oscuro"}</span>
        </button>
      </div>
    </nav>
  );
  const toggleLabel = compact ? "Expandir menú" : "Contraer menú";
  return (
    <>
      <aside className={compact ? "sideRail compact" : "sideRail"}>
        {sidebar}
      </aside>
      <dialog
        ref={drawer}
        className="sideDrawer"
        aria-label="Menú"
        onClick={(e) => {
          if (e.target === e.currentTarget) drawer.current?.close();
        }}
      >
        {sidebar}
      </dialog>
      <header className="appBar">
        <button
          className="navToggle mobileOnly"
          aria-label="Abrir menú"
          onClick={() => drawer.current?.showModal()}
        >
          <Menu />
        </button>
        <button
          className="navToggle desktopOnly"
          title={toggleLabel}
          aria-label={toggleLabel}
          aria-expanded={!compact}
          onClick={() => {
            localStorage.sidebar = compact ? "full" : "compact";
            setCompact(!compact);
          }}
        >
          {compact ? <PanelLeftOpen /> : <PanelLeftClose />}
        </button>
        {project && (
          <>
            <div className="crumb">
              <span>{project.name}</span>
              <ChevronRight />
              <strong>{nav[tab][0]}</strong>
            </div>
            <div className="push" />
            {recording && (
              <button
                className="recordLink"
                aria-label="Ver grabación"
                title="Ver grabación"
                onClick={() => visit("record")}
              >
                <CircleDot />
                <span>Grabación</span>
              </button>
            )}
            <label className="picker environment">
              <Globe2 />
              {environment}
              <ChevronDown />
            </label>
          </>
        )}
      </header>
    </>
  );
}
