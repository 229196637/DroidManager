import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { invoke } from "@tauri-apps/api/core";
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
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useProjectStore } from "@/stores/projectStore";
import { useDroidStore } from "@/stores/droidStore";
import { useModelStore } from "@/stores/modelStore";
import type { Skill, SlashCommand, HooksConfig, ConfigScope } from "@/types";
import { HOOK_EVENT_NAMES } from "@/types";

interface StatCardProps {
  title: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
}

function StatCard({ title, value, icon: Icon, description }: StatCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        <p className="text-xs text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { projects, loadProjects } = useProjectStore();
  const { droids, loadDroids } = useDroidStore();
  const { models, loadModels } = useModelStore();

  const [skills, setSkills] = useState<Skill[]>([]);
  const [commands, setCommands] = useState<SlashCommand[]>([]);
  const [hooksCount, setHooksCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        await Promise.all([
          loadProjects(),
          loadDroids(),
          loadModels(),
          invoke<Skill[]>("list_skills").then(setSkills).catch(() => setSkills([])),
          invoke<SlashCommand[]>("list_commands").then(setCommands).catch(() => setCommands([])),
          (async () => {
            try {
              const scope: ConfigScope = { type: "global" };
              const hooks = await invoke<HooksConfig>("get_hooks", { scope });
              let total = 0;
              for (const eventName of HOOK_EVENT_NAMES) {
                const matchers = hooks[eventName];
                if (matchers) {
                  for (const m of matchers) {
                    total += m.hooks.length;
                  }
                }
              }
              setHooksCount(total);
            } catch {
              setHooksCount(0);
            }
          })(),
        ]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const global_droids = droids.filter((d) => d.scope.type === "global").length;
  const project_droids = droids.filter((d) => d.scope.type === "project").length;

  return (
    <ScrollArea className="h-full">
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">
            Overview of your Factory CLI configuration
          </p>
        </div>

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
            <Button onClick={() => navigate("/droids")}>
              <Bot className="mr-2 h-4 w-4" />
              New Droid
            </Button>
            <Button variant="outline" onClick={() => navigate("/models")}>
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
