import { useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bot,
  Sparkles,
  Terminal,
  Webhook,
  Brain,
  FolderOpen,
  Plus,
  ArrowRight,
  Loader2,
  RefreshCw,
  Cloud,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { 
  useProjects, 
  useDroids, 
  useModels, 
  useSkills, 
  useCommands, 
  useHooks,
  useCachedSkills,
  useCachedDroids,
  useScanAll,
} from "@/hooks";
import type { Droid } from "@/types";
import { HOOK_EVENT_NAMES } from "@/types";
import { toast } from "sonner";

interface StatCardProps {
  title: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
  gradient?: boolean;
}

function StatCard({ title, value, icon: Icon, description, gradient }: StatCardProps) {
  return (
    <Card className={gradient ? "card-gradient-hover border-gradient" : ""}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className={`h-4 w-4 ${gradient ? "text-primary" : "text-muted-foreground"}`} />
      </CardHeader>
      <CardContent>
        <div className={`text-2xl font-bold ${gradient ? "text-gradient" : ""}`}>{value}</div>
        <p className="text-xs text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { data: projects = [], isLoading: projectsLoading } = useProjects();
  const { data: droids = [], isLoading: droidsLoading } = useDroids();
  const { data: models = [], isLoading: modelsLoading } = useModels();
  const { data: skills = [], isLoading: skillsLoading } = useSkills();
  const { data: commands = [], isLoading: commandsLoading } = useCommands();
  const { data: hooksConfig, isLoading: hooksLoading } = useHooks({ type: "global" });
  
  // Cached data from all sources (Factory, Claude Code, OpenCode)
  const { data: cachedSkills = [] } = useCachedSkills();
  const { data: cachedDroids = [] } = useCachedDroids();
  
  // Scan mutation
  const scanAll = useScanAll();

  // Auto-scan on first load
  useEffect(() => {
    // Only scan if cache is empty
    if (cachedSkills.length === 0 && cachedDroids.length === 0) {
      scanAll.mutate(undefined, {
        onSuccess: (result) => {
          if (result.skillsFound > 0 || result.droidsFound > 0) {
            toast.success(`Scanned ${result.skillsFound} skills and ${result.droidsFound} droids`);
          }
        },
        onError: (error) => {
          console.error("Scan failed:", error);
        },
      });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRescan = () => {
    scanAll.mutate(undefined, {
      onSuccess: (result) => {
        toast.success(`Found ${result.skillsFound} skills and ${result.droidsFound} droids from all sources`);
        if (result.errors.length > 0) {
          toast.warning(`${result.errors.length} errors during scan`);
        }
      },
      onError: (error) => {
        toast.error(`Scan failed: ${error}`);
      },
    });
  };

  const loading = projectsLoading || droidsLoading || modelsLoading || skillsLoading || commandsLoading || hooksLoading;

  const hooksCount = useMemo(() => {
    if (!hooksConfig) return 0;
    let total = 0;
    for (const eventName of HOOK_EVENT_NAMES) {
      const matchers = hooksConfig[eventName];
      if (matchers) {
        for (const m of matchers) {
          total += m.hooks.length;
        }
      }
    }
    return total;
  }, [hooksConfig]);

  // Count by source
  const factorySkills = cachedSkills.filter(s => s.source === "factory").length;
  const claudeSkills = cachedSkills.filter(s => s.source === "claude").length;
  const opencodeSkills = cachedSkills.filter(s => s.source === "opencode").length;
  
  const factoryDroids = cachedDroids.filter(d => d.source === "factory").length;
  const claudeDroids = cachedDroids.filter(d => d.source === "claude").length;
  const opencodeDroids = cachedDroids.filter(d => d.source === "opencode").length;

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const global_droids = droids.filter((d: Droid) => d.scope.type === "global").length;
  const project_droids = droids.filter((d: Droid) => d.scope.type === "project").length;

  return (
    <ScrollArea className="h-full">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-gradient">Dashboard</h1>
            <p className="text-muted-foreground">
              Overview of your Factory CLI configuration
            </p>
          </div>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={handleRescan}
            disabled={scanAll.isPending}
          >
            {scanAll.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="mr-2 h-4 w-4" />
            )}
            Scan All Sources
          </Button>
        </div>

        {/* Multi-source Stats */}
        {(cachedSkills.length > 0 || cachedDroids.length > 0) && (
          <Card className="border-dashed">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Cloud className="h-4 w-4 text-muted-foreground" />
                <CardTitle className="text-sm font-medium">All Sources Overview</CardTitle>
              </div>
              <CardDescription className="text-xs">
                Skills and Droids from Factory, Claude Code, and OpenCode
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-8">
                <div className="text-center">
                  <div className="text-lg font-bold text-gradient">{cachedSkills.length}</div>
                  <div className="text-xs text-muted-foreground">Total Skills</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-bold">{cachedDroids.length}</div>
                  <div className="text-xs text-muted-foreground">Total Droids</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-bold text-purple-400">{factorySkills}</div>
                  <div className="text-xs text-muted-foreground">Factory Skills</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-bold text-purple-400">{factoryDroids}</div>
                  <div className="text-xs text-muted-foreground">Factory Droids</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-bold text-orange-400">{claudeSkills}</div>
                  <div className="text-xs text-muted-foreground">Claude Skills</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-bold text-orange-400">{claudeDroids}</div>
                  <div className="text-xs text-muted-foreground">Claude Agents</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-bold text-cyan-400">{opencodeSkills}</div>
                  <div className="text-xs text-muted-foreground">OpenCode Skills</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-bold text-cyan-400">{opencodeDroids}</div>
                  <div className="text-xs text-muted-foreground">OpenCode Droids</div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Stats Grid */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <StatCard
            title="Droids"
            value={droids.length}
            icon={Bot}
            description={`${global_droids} global · ${project_droids} project`}
          />
          <StatCard
            title="Skills"
            value={skills.length}
            icon={Sparkles}
            description="Custom skills configured"
          />
          <StatCard
            title="Commands"
            value={commands.length}
            icon={Terminal}
            description="Slash commands available"
          />
          <StatCard
            title="Hook Events"
            value={hooksCount}
            icon={Webhook}
            description="Hook commands configured"
          />
          <StatCard
            title="Models"
            value={models.length}
            icon={Brain}
            description="BYOK models registered"
          />
          <StatCard
            title="Projects"
            value={projects.length}
            icon={FolderOpen}
            description="Registered project directories"
          />
        </div>

        <Separator />

        {/* Recent Projects */}
        <div>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold">Recent Projects</h2>
              <p className="text-sm text-muted-foreground">
                Registered project directories and their configurations
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/settings")}
            >
              Manage
              <ArrowRight className="ml-1 h-3 w-3" />
            </Button>
          </div>

          {projects.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-10">
                <FolderOpen className="mb-3 h-10 w-10 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  No projects registered yet
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => navigate("/settings")}
                >
                  <Plus className="mr-1 h-3 w-3" />
                  Add Project
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {projects.map((project) => (
                <Card key={project.path}>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm font-medium">
                        {project.name}
                      </CardTitle>
                      <div className="flex gap-1">
                        {project.hasFactoryDir && (
                          <Badge variant="secondary" className="text-[10px]">
                            .factory
                          </Badge>
                        )}
                        {project.hasAgentsMd && (
                          <Badge variant="secondary" className="text-[10px]">
                            AGENTS.md
                          </Badge>
                        )}
                      </div>
                    </div>
                    <CardDescription className="truncate text-xs">
                      {project.path}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex gap-4 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Bot className="h-3 w-3" />
                        {project.droidCount} droids
                      </span>
                      <span className="flex items-center gap-1">
                        <Sparkles className="h-3 w-3" />
                        {project.skillCount} skills
                      </span>
                      <span className="flex items-center gap-1">
                        <Terminal className="h-3 w-3" />
                        {project.commandCount} cmds
                      </span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        <Separator />

        {/* Quick Actions */}
        <div>
          <h2 className="mb-4 text-xl font-semibold">Quick Actions</h2>
          <div className="flex flex-wrap gap-3">
            <Button variant="gradient" onClick={() => navigate("/droids")}>
              <Bot className="mr-2 h-4 w-4" />
              New Droid
            </Button>
            <Button variant="gradient" onClick={() => navigate("/models")}>
              <Brain className="mr-2 h-4 w-4" />
              Add Model
            </Button>
            <Button variant="outline" onClick={() => navigate("/skills")}>
              <Sparkles className="mr-2 h-4 w-4" />
              New Skill
            </Button>
            <Button variant="outline" onClick={() => navigate("/commands")}>
              <Terminal className="mr-2 h-4 w-4" />
              New Command
            </Button>
            <Button variant="outline" onClick={() => navigate("/agents")}>
              <FolderOpen className="mr-2 h-4 w-4" />
              Edit AGENTS.md
            </Button>
          </div>
        </div>
      </div>
    </ScrollArea>
  );
}
