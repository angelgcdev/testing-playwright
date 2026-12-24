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
              className="ml-auto size-2 rounded-full bg-success"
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
              aria-label="Testing Playwright, inicio"
              onClick={() => visit("cases")}
            >
              <svg
                viewBox="0 0 64 64"
                fill="none"
                className="size-8! shrink-0"
                aria-hidden="true"
              >
                <g transform="rotate(-6 26 28)">
                  <rect x="7" y="9" width="38" height="36" rx="7" fill="#03A9F4" />
                  <rect x="7" y="18" width="38" height="2" fill="#FFFFFF" />
                  <circle cx="13" cy="13.5" r="1.8" fill="#FFFFFF" />
                  <circle cx="18.5" cy="13.5" r="1.8" fill="#FFFFFF" />
                  <circle cx="24" cy="13.5" r="1.8" fill="#FFFFFF" />
                </g>
                <g transform="rotate(4 39 36)">
                  <rect x="19" y="18" width="38" height="36" rx="7" fill="#01579B" />
                  <rect x="19" y="27" width="38" height="2" fill="#FFFFFF" />
                  <circle cx="25" cy="22.5" r="1.8" fill="#FFFFFF" />
                  <circle cx="30.5" cy="22.5" r="1.8" fill="#FFFFFF" />
                  <circle cx="36" cy="22.5" r="1.8" fill="#FFFFFF" />
                  <path
                    d="M32 34.5c0-1.1 1.2-1.8 2.2-1.2l9.5 5.7c.9.5.9 1.9 0 2.4l-9.5 5.7c-1 .6-2.2-.1-2.2-1.2V34.5Z"
                    fill="#FFFFFF"
                  />
                  <path
                    d="m41.5 47.5 3.6 3.5 6.8-7.2"
                    stroke="#FFFFFF"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              </svg>
              <span className="truncate text-[15px] font-bold tracking-tight group-data-[collapsible=icon]:hidden">
                Testing Playwright
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <div
        aria-hidden="true"
        className="mx-auto my-1 hidden h-px w-6 bg-sidebar-border/80 group-data-[collapsible=icon]:block"
      />

      <SidebarContent className="group-data-[collapsible=icon]:gap-0">
        {project &&
          NAV_GROUPS.map((group, index) => (
            <div key={group.title}>
              {index > 0 && (
                <div
                  aria-hidden="true"
                  className="mx-auto my-2 hidden h-px w-6 bg-sidebar-border/80 group-data-[collapsible=icon]:block"
                />
              )}
              <SidebarGroup className="group-data-[collapsible=icon]:py-1">
                <SidebarGroupLabel>{group.title}</SidebarGroupLabel>
                <SidebarMenu className="gap-1.5">
                  {group.items.map(renderNavItem)}
                </SidebarMenu>
              </SidebarGroup>
            </div>
          ))}
      </SidebarContent>

      <div
        aria-hidden="true"
        className="mx-auto my-1 hidden h-px w-6 bg-sidebar-border/80 group-data-[collapsible=icon]:block"
      />

      <SidebarFooter>
        <SidebarMenu className="gap-1.5">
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
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 bg-background px-4">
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
