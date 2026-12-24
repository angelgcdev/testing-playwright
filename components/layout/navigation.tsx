"use client";

import {
  CircleDot,
  HelpCircle,
  Moon,
  Sun,
  type LucideIcon,
} from "lucide-react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { ProjectSwitcher } from "@/features/projects/switcher-menu";
import type { Row } from "@/shared/types/domain";

const NAV_GROUPS = [
  { title: "Pruebas", items: ["cases", "flows"] },
  { title: "Ejecuciones", items: ["jobs"] },
  { title: "Recursos", items: ["files", "projects"] },
];

type NavMap = Record<string, [string, LucideIcon, string?, string?]>;

export function AppSidebar({
  nav,
  tab,
  project,
  running,
  dark,
  onToggleTheme,
  onNavigate,
  onStartTour,
}: {
  nav: NavMap;
  tab: string;
  project?: Row;
  running: boolean;
  dark: boolean;
  onToggleTheme: () => void;
  onNavigate: (key: string) => void;
  onStartTour: () => void;
}) {
  const { setOpenMobile } = useSidebar();
  const ThemeIcon = dark ? Sun : Moon;

  function visit(key: string) {
    setOpenMobile(false);
    onNavigate(key);
    window.scrollTo(0, 0);
  }

  function renderNavItem(key: string) {
    const [label, Icon] = nav[key];
    const count = ["cases", "flows"].includes(key)
      ? project?.data[key].length
      : undefined;
    const isActive = (tab === "envs" ? "projects" : tab) === key;

    return (
      <SidebarMenuItem key={key}>
        <SidebarMenuButton
          tooltip={label}
          isActive={isActive}
          data-tour={`nav-${key}`}
          aria-label={label}
          aria-current={isActive ? "page" : undefined}
          onClick={() => visit(key)}
        >
          <Icon />
          <span>{label}</span>
          {key === "jobs" && running && (
            <i
              className="ml-auto size-2 rounded-full bg-emerald-500"
              aria-label="Ejecución activa"
            />
          )}
        </SidebarMenuButton>
        {count !== undefined && (
          <SidebarMenuBadge>{count}</SidebarMenuBadge>
        )}
      </SidebarMenuItem>
    );
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              aria-label="Testora, inicio"
              onClick={() => visit("cases")}
            >
              <svg
                viewBox="0 0 36 36"
                fill="none"
                className="size-8 shrink-0"
              >
                <rect width="36" height="36" rx="11" fill="#4f46e5" />
                <path
                  d="m8 18 7 7 13-15M9 10h8"
                  stroke="white"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="truncate text-base font-bold tracking-tight">
                Testora
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {project &&
          NAV_GROUPS.map((group) => (
            <SidebarGroup key={group.title}>
              <SidebarGroupLabel>{group.title}</SidebarGroupLabel>
              <SidebarMenu>{group.items.map(renderNavItem)}</SidebarMenu>
            </SidebarGroup>
          ))}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          {project && renderNavItem("settings")}
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Ver guía"
              data-tour="tour-trigger"
              aria-label="Ver guía"
              onClick={() => {
                setOpenMobile(false);
                onStartTour();
              }}
            >
              <HelpCircle />
              <span>Guía</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Cambiar tema"
              aria-label="Cambiar tema"
              onClick={onToggleTheme}
            >
              <ThemeIcon />
              <span>{dark ? "Modo claro" : "Modo oscuro"}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

export function AppHeader({
  nav,
  tab,
  projects,
  project,
  recording,
  onSelectProject,
  onNavigate,
  onNewProject,
  onManageProjects,
}: {
  nav: NavMap;
  tab: string;
  projects: Row[];
  project?: Row;
  recording: boolean;
  onSelectProject: (id: number) => void;
  onNavigate: (key: string) => void;
  onNewProject: () => void;
  onManageProjects: () => void;
}) {
  const { setOpenMobile } = useSidebar();

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background px-4">
      <SidebarTrigger className="-ml-1" />
      {project && (
        <>
          <Separator orientation="vertical" className="mr-1 h-4" />
          <Breadcrumb className="min-w-0">
            <BreadcrumbList className="flex-nowrap">
              <BreadcrumbItem className="hidden truncate sm:inline-flex">
                <span className="truncate text-muted-foreground">
                  {project.name}
                </span>
              </BreadcrumbItem>
              <BreadcrumbSeparator className="hidden sm:block" />
              <BreadcrumbItem className="min-w-0">
                <BreadcrumbPage className="truncate font-medium">
                  {nav[tab][0]}
                </BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <div className="flex-1" />
          {recording && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive"
              aria-label="Ver grabación"
              title="Ver grabación"
              onClick={() => {
                setOpenMobile(false);
                onNavigate("record");
                window.scrollTo(0, 0);
              }}
            >
              <CircleDot className="size-4" />
              <span className="hidden sm:inline">Grabación</span>
            </Button>
          )}
          <ProjectSwitcher
            projects={projects}
            project={project}
            disabled={recording}
            onSelect={onSelectProject}
            onNew={onNewProject}
            onManage={onManageProjects}
            onAction={() => setOpenMobile(false)}
          />
        </>
      )}
    </header>
  );
}
