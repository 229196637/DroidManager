import { useState } from "react";
import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  LayoutDashboard,
  Bot,
  Sparkles,
  Terminal,
  Webhook,
  FileText,
  Brain,
  Settings,
  PanelLeftClose,
  PanelLeft,
  FolderOpen,
  ChevronDown,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LanguageToggle } from "@/components/LanguageToggle";
import { cn } from "@/lib/utils";
import { useProjects } from "@/hooks";
import type { Project, ConfigScope } from "@/types";

interface NavItem {
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
  to: string;
}

const navItems: NavItem[] = [
  { labelKey: "nav.dashboard", icon: LayoutDashboard, to: "/" },
  { labelKey: "nav.droids", icon: Bot, to: "/droids" },
  { labelKey: "nav.skills", icon: Sparkles, to: "/skills" },
  { labelKey: "nav.commands", icon: Terminal, to: "/commands" },
  { labelKey: "nav.hooks", icon: Webhook, to: "/hooks" },
  { labelKey: "nav.agents", icon: FileText, to: "/agents" },
  { labelKey: "nav.models", icon: Brain, to: "/models" },
  { labelKey: "nav.settings", icon: Settings, to: "/settings" },
];

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const { t } = useTranslation();
  const { data: projects = [] } = useProjects();
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const [activeScope, setActiveScope] = useState<ConfigScope>({ type: "global" });

  const activeScopeLabel =
    activeScope.type === "global"
      ? t("common.global")
      : projects.find((p: Project) => p.path === activeScope.path)?.name ?? t("common.project");

  return (
    <aside
      className={cn(
        "flex h-full flex-col border-r border-sidebar-border bg-sidebar-background transition-all duration-200",
        collapsed ? "w-[60px]" : "w-[240px]"
      )}
    >
      {/* Header */}
      <div className="flex h-14 items-center justify-between px-3">
        {!collapsed && (
          <div className="flex items-center gap-2">
            <Bot className="h-6 w-6 text-sidebar-primary" />
            <span className="text-sm font-bold text-sidebar-primary">
              DroidManager
            </span>
          </div>
        )}
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggle}
          className={cn(
            "h-8 w-8 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
            collapsed && "mx-auto"
          )}
        >
          {collapsed ? (
            <PanelLeft className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </Button>
      </div>

      <Separator className="bg-sidebar-border" />

      {/* Navigation */}
      <ScrollArea className="flex-1 py-2">
        <nav className="flex flex-col gap-1 px-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const label = t(item.labelKey);
            const link = (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                    "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                    isActive &&
                      "bg-sidebar-accent text-sidebar-accent-foreground",
                    collapsed && "justify-center px-0"
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span>{label}</span>}
              </NavLink>
            );

            if (collapsed) {
              return (
                <Tooltip key={item.to} delayDuration={0}>
                  <TooltipTrigger asChild>{link}</TooltipTrigger>
                  <TooltipContent side="right" sideOffset={10}>
                    {label}
                  </TooltipContent>
                </Tooltip>
              );
            }

            return link;
          })}
        </nav>
      </ScrollArea>

      <Separator className="bg-sidebar-border" />

      {/* Project Selector */}
      <div className="p-2">
        <DropdownMenu open={projectMenuOpen} onOpenChange={setProjectMenuOpen}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className={cn(
                "w-full justify-start gap-2 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                collapsed && "justify-center px-0"
              )}
            >
              <FolderOpen className="h-4 w-4 shrink-0" />
              {!collapsed && (
                <>
                  <span className="flex-1 truncate text-left text-xs">
                    {activeScopeLabel}
                  </span>
                  <ChevronDown className="h-3 w-3 shrink-0 opacity-50" />
                </>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side={collapsed ? "right" : "top"}
            align="start"
            className="w-56"
          >
            <DropdownMenuItem
              onClick={() => setActiveScope({ type: "global" })}
              className={cn(
                activeScope.type === "global" && "bg-accent"
              )}
            >
              <FolderOpen className="mr-2 h-4 w-4" />
              {t("common.global")}
            </DropdownMenuItem>
            {projects.map((project) => (
              <DropdownMenuItem
                key={project.path}
                onClick={() =>
                  setActiveScope({ type: "project", path: project.path })
                }
                className={cn(
                  activeScope.type === "project" &&
                    activeScope.path === project.path &&
                    "bg-accent"
                )}
              >
                <FolderOpen className="mr-2 h-4 w-4" />
                {project.name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Theme & Language Toggle */}
      <div className={cn("p-2 border-t border-sidebar-border flex gap-1", collapsed ? "flex-col items-center" : "justify-center")}>
        <ThemeToggle />
        <LanguageToggle />
      </div>
    </aside>
  );
}
