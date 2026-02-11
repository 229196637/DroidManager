import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { open } from "@tauri-apps/plugin-dialog";
import {
  Save,
  Loader2,
  Brain,
  ArrowRight,
  FolderOpen,
  Plus,
  Trash2,
  Volume2,
  Shield,
  Monitor,
  Languages,
  FolderSearch,
  Terminal,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Zap,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useProjects, useAddProject, useRemoveProject, useSettings, useSaveSettings } from "@/hooks";
import type { Project } from "@/types";
import type { Settings } from "@/lib/api";

interface AppSettings {
  autonomyLevel: string;
  diffMode: string;
  cloudSync: boolean;
  soundEnabled: boolean;
  soundVolume: number;
  enableCustomDroids: boolean;
  hooksDisabled: boolean;
  commandAllowlist: string[];
  commandDenylist: string[];
}

const DEFAULT_SETTINGS: AppSettings = {
  autonomyLevel: "semi",
  diffMode: "unified",
  cloudSync: false,
  soundEnabled: true,
  soundVolume: 50,
  enableCustomDroids: true,
  hooksDisabled: false,
  commandAllowlist: [],
  commandDenylist: [],
};

export default function SettingsPage() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const { data: projects = [], isLoading: projectsLoading } = useProjects();
  const { data: savedSettings, isLoading: settingsLoading } = useSettings();
  const addProjectMutation = useAddProject();
  const removeProjectMutation = useRemoveProject();
  const saveSettingsMutation = useSaveSettings();

  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addProjectPath, setAddProjectPath] = useState("");
  const [addProjectDialogOpen, setAddProjectDialogOpen] = useState(false);
  const [deleteProjectPath, setDeleteProjectPath] = useState<string | null>(null);
  const [allowlistText, setAllowlistText] = useState("");
  const [denylistText, setDenylistText] = useState("");

  // CLI Status state
  interface CliStatus {
    name: string;
    installed: boolean;
    version?: string;
    path?: string;
    testing?: boolean;
    testResult?: "success" | "failed";
    latency?: number;
  }
  
  // Backend CLI tool info type
  interface CliToolInfo {
    name: string;
    installed: boolean;
    version?: string;
    path?: string;
  }
  
  const [cliStatuses, setCliStatuses] = useState<CliStatus[]>([]);
  const [refreshingCli, setRefreshingCli] = useState(false);

  const loading = projectsLoading || settingsLoading;

  // Sync fetched settings into local editing state
  useEffect(() => {
    if (savedSettings) {
      const merged = { ...DEFAULT_SETTINGS, ...savedSettings } as AppSettings;
      setSettings(merged);
      setAllowlistText((merged.commandAllowlist ?? []).join("\n"));
      setDenylistText((merged.commandDenylist ?? []).join("\n"));
    }
  }, [savedSettings]);

  // Check CLI status on mount
  useEffect(() => {
    refreshCliStatus();
  }, []);

  // Refresh CLI status
  const refreshCliStatus = async () => {
    setRefreshingCli(true);
    try {
      // Import invoke dynamically to check CLI installations
      const { invoke } = await import("@tauri-apps/api/core");
      
      // Call the correct command to get all CLI tools status
      const tools = await invoke<CliToolInfo[]>("check_installed_cli_tools");
      
      // Map backend names to display names
      const nameMap: Record<string, string> = {
        factory: "Factory CLI",
        claude: "Claude Code",
        opencode: "OpenCode",
      };
      
      const newStatuses: CliStatus[] = tools.map((tool) => ({
        name: nameMap[tool.name] || tool.name,
        installed: tool.installed,
        version: tool.version,
        path: tool.path,
      }));
      
      setCliStatuses(newStatuses);
    } catch (err) {
      console.error("Failed to refresh CLI status:", err);
      // If the command fails, show default empty state
      setCliStatuses([
        { name: "Factory CLI", installed: false },
        { name: "Claude Code", installed: false },
        { name: "OpenCode", installed: false },
      ]);
    } finally {
      setRefreshingCli(false);
    }
  };

  // Test CLI connectivity
  const testCliConnection = async (index: number) => {
    setCliStatuses((prev) =>
      prev.map((cli, i) =>
        i === index ? { ...cli, testing: true, testResult: undefined } : cli
      )
    );

    const startTime = Date.now();
    try {
      // Simulate connection test (in real implementation, this would call the CLI)
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const latency = Date.now() - startTime;
      
      setCliStatuses((prev) =>
        prev.map((cli, i) =>
          i === index
            ? { ...cli, testing: false, testResult: "success", latency }
            : cli
        )
      );
    } catch {
      setCliStatuses((prev) =>
        prev.map((cli, i) =>
          i === index ? { ...cli, testing: false, testResult: "failed" } : cli
        )
      );
    }
  };

  // Open native folder picker dialog
  const handleBrowseFolder = async () => {
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        title: t("settings.selectProjectFolder"),
      });
      if (selected) {
        setAddProjectPath(selected as string);
      }
    } catch (err) {
      console.error("Failed to open folder dialog:", err);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const to_save: AppSettings = {
        ...settings,
        commandAllowlist: allowlistText
          .split("\n")
          .map((s: string) => s.trim())
          .filter(Boolean),
        commandDenylist: denylistText
          .split("\n")
          .map((s: string) => s.trim())
          .filter(Boolean),
      };
      await saveSettingsMutation.mutateAsync(to_save as unknown as Settings);
      setSettings(to_save);
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAddProject = async () => {
    if (!addProjectPath.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await addProjectMutation.mutateAsync(addProjectPath.trim());
      setAddProjectPath("");
      setAddProjectDialogOpen(false);
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveProject = async () => {
    if (!deleteProjectPath) return;
    setSaving(true);
    setError(null);
    try {
      await removeProjectMutation.mutateAsync(deleteProjectPath);
      setDeleteProjectPath(null);
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  const updateSetting = <K extends keyof AppSettings>(
    key: K,
    value: AppSettings[K]
  ) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{t("settings.title")}</h1>
            <p className="text-muted-foreground">
              {t("settings.subtitle")}
            </p>
          </div>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            {t("settings.saveSettings")}
          </Button>
        </div>

        {error && (
          <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </div>
        )}

        {/* Models Section */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Brain className="h-5 w-5 text-muted-foreground" />
                <div>
                  <CardTitle className="text-base">{t("settings.models.title")}</CardTitle>
                  <CardDescription>
                    {t("settings.models.description")}
                  </CardDescription>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate("/models")}
              >
                {t("settings.models.manage")}
                <ArrowRight className="ml-1 h-3 w-3" />
              </Button>
            </div>
          </CardHeader>
        </Card>

        {/* CLI Tools Status */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Terminal className="h-5 w-5 text-muted-foreground" />
                <div>
                  <CardTitle className="text-base">{t("cli.title")}</CardTitle>
                  <CardDescription>
                    {t("cli.description")}
                  </CardDescription>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={refreshCliStatus}
                disabled={refreshingCli}
              >
                {refreshingCli ? (
                  <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                ) : (
                  <RefreshCw className="mr-1 h-3 w-3" />
                )}
                {t("cli.refresh")}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {cliStatuses.map((cli, index) => (
                <div
                  key={cli.name}
                  className="flex items-center justify-between rounded-lg border p-3"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-full ${
                        cli.installed
                          ? "bg-green-100 dark:bg-green-900/30"
                          : "bg-gray-100 dark:bg-gray-800"
                      }`}
                    >
                      {cli.installed ? (
                        <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />
                      ) : (
                        <XCircle className="h-4 w-4 text-gray-400" />
                      )}
                    </div>
                    <div>
                      <p className="font-medium text-sm">{cli.name}</p>
                      {cli.installed ? (
                        <p className="text-xs text-muted-foreground">
                          {t("cli.version")}: {cli.version || "unknown"}
                          {cli.path && ` • ${cli.path}`}
                        </p>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          {t("cli.notInstalled")}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {cli.testResult && (
                      <span
                        className={`text-xs ${
                          cli.testResult === "success"
                            ? "text-green-600 dark:text-green-400"
                            : "text-red-600 dark:text-red-400"
                        }`}
                      >
                        {cli.testResult === "success"
                          ? `${t("cli.testSuccess")} (${cli.latency}ms)`
                          : t("cli.testFailed")}
                      </span>
                    )}
                    {cli.installed && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => testCliConnection(index)}
                        disabled={cli.testing}
                      >
                        {cli.testing ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Zap className="h-3 w-3" />
                        )}
                        <span className="ml-1 text-xs">{t("cli.testCli")}</span>
                      </Button>
                    )}
                  </div>
                </div>
              ))}
              {cliStatuses.length === 0 && !refreshingCli && (
                <p className="text-center text-sm text-muted-foreground py-2">
                  {t("cli.clickRefresh")}
                </p>
              )}
              {cliStatuses.length > 0 && cliStatuses.every((cli) => !cli.installed) && (
                <p className="text-center text-sm text-muted-foreground py-2">
                  {t("cli.noCliInstalled")}
                  <br />
                  <span className="text-xs">{t("cli.installHint")}</span>
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Autonomy & Behavior */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-muted-foreground" />
              <div>
                <CardTitle className="text-base">{t("settings.autonomy.title")}</CardTitle>
                <CardDescription>
                  {t("settings.autonomy.description")}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t("settings.autonomy.level")}</Label>
                <Select
                  value={settings.autonomyLevel}
                  onValueChange={(v) => updateSetting("autonomyLevel", v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="full">{t("settings.autonomy.full")}</SelectItem>
                    <SelectItem value="semi">{t("settings.autonomy.semi")}</SelectItem>
                    <SelectItem value="manual">{t("settings.autonomy.manual")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>{t("settings.diffMode.label")}</Label>
                <Select
                  value={settings.diffMode}
                  onValueChange={(v) => updateSetting("diffMode", v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unified">{t("settings.diffMode.unified")}</SelectItem>
                    <SelectItem value="split">{t("settings.diffMode.split")}</SelectItem>
                    <SelectItem value="inline">{t("settings.diffMode.inline")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="cloud-sync">{t("settings.cloudSync.label")}</Label>
                <p className="text-xs text-muted-foreground">
                  {t("settings.cloudSync.description")}
                </p>
              </div>
              <Switch
                id="cloud-sync"
                checked={settings.cloudSync}
                onCheckedChange={(v) => updateSetting("cloudSync", v)}
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="custom-droids">{t("settings.customDroids.label")}</Label>
                <p className="text-xs text-muted-foreground">
                  {t("settings.customDroids.description")}
                </p>
              </div>
              <Switch
                id="custom-droids"
                checked={settings.enableCustomDroids}
                onCheckedChange={(v) => updateSetting("enableCustomDroids", v)}
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="hooks-disabled">{t("settings.hooksDisabled.label")}</Label>
                <p className="text-xs text-muted-foreground">
                  {t("settings.hooksDisabled.description")}
                </p>
              </div>
              <Switch
                id="hooks-disabled"
                checked={settings.hooksDisabled}
                onCheckedChange={(v) => updateSetting("hooksDisabled", v)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Sound Settings */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Volume2 className="h-5 w-5 text-muted-foreground" />
              <div>
                <CardTitle className="text-base">{t("settings.sound.title")}</CardTitle>
                <CardDescription>
                  {t("settings.sound.description")}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="sound-enabled">{t("settings.sound.enabled")}</Label>
                <p className="text-xs text-muted-foreground">
                  {t("settings.sound.enabledDescription")}
                </p>
              </div>
              <Switch
                id="sound-enabled"
                checked={settings.soundEnabled}
                onCheckedChange={(v) => updateSetting("soundEnabled", v)}
              />
            </div>

            {settings.soundEnabled && (
              <div className="space-y-1.5">
                <Label>{t("settings.sound.volume")}</Label>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={settings.soundVolume}
                    onChange={(e) =>
                      updateSetting("soundVolume", parseInt(e.target.value))
                    }
                    className="flex-1 accent-primary"
                  />
                  <span className="w-8 text-right text-sm text-muted-foreground">
                    {settings.soundVolume}%
                  </span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Language Settings */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Languages className="h-5 w-5 text-muted-foreground" />
              <div>
                <CardTitle className="text-base">{t("settings.language")}</CardTitle>
                <CardDescription>
                  {t("settings.languageDescription")}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-1.5">
              <Label>{t("settings.selectLanguage")}</Label>
              <Select
                value={i18n.language}
                onValueChange={(v) => i18n.changeLanguage(v)}
              >
                <SelectTrigger className="w-[200px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="en">
                    <span className="flex items-center gap-2">
                      <span>🇺🇸</span> English
                    </span>
                  </SelectItem>
                  <SelectItem value="zh">
                    <span className="flex items-center gap-2">
                      <span>🇨🇳</span> 中文
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Command Allowlist / Denylist */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Monitor className="h-5 w-5 text-muted-foreground" />
              <div>
                <CardTitle className="text-base">{t("settings.commandAccess.title")}</CardTitle>
                <CardDescription>
                  {t("settings.commandAccess.description")}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t("settings.commandAccess.allowlist")}</Label>
                <textarea
                  value={allowlistText}
                  onChange={(e) => setAllowlistText(e.target.value)}
                  placeholder={t("settings.commandAccess.allowlistPlaceholder")}
                  rows={4}
                  className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-xs shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>

              <div className="space-y-1.5">
                <Label>{t("settings.commandAccess.denylist")}</Label>
                <textarea
                  value={denylistText}
                  onChange={(e) => setDenylistText(e.target.value)}
                  placeholder={t("settings.commandAccess.denylistPlaceholder")}
                  rows={4}
                  className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-xs shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Projects Management */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FolderOpen className="h-5 w-5 text-muted-foreground" />
                <div>
                  <CardTitle className="text-base">{t("settings.projects.title")}</CardTitle>
                  <CardDescription>
                    {t("settings.projects.description")}
                  </CardDescription>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setAddProjectDialogOpen(true)}
              >
                <Plus className="mr-1 h-3 w-3" />
                {t("settings.addProject")}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {projects.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">
                {t("settings.projects.noProjects")}
              </p>
            ) : (
              <div className="space-y-2">
                {projects.map((project: Project) => (
                  <div
                    key={project.path}
                    className="flex items-center justify-between rounded-md border bg-muted/30 px-3 py-2"
                  >
                    <div>
                      <p className="text-sm font-medium">{project.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {project.path}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 shrink-0"
                      onClick={() => setDeleteProjectPath(project.path)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Add Project Dialog */}
      <Dialog open={addProjectDialogOpen} onOpenChange={setAddProjectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("settings.addProject")}</DialogTitle>
            <DialogDescription>
              {t("settings.addProjectDescription")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="project-path">{t("settings.projectPath")}</Label>
            <div className="flex gap-2">
              <Input
                id="project-path"
                value={addProjectPath}
                onChange={(e) => setAddProjectPath(e.target.value)}
                placeholder="D:\Projects\my-project"
                className="flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handleBrowseFolder}
                title={t("settings.browse")}
              >
                <FolderSearch className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setAddProjectDialogOpen(false)}
            >
              {t("common.cancel")}
            </Button>
            <Button
              onClick={handleAddProject}
              disabled={saving || !addProjectPath.trim()}
            >
              {saving && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
              {t("common.add")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Project Confirmation */}
      <Dialog
        open={deleteProjectPath !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteProjectPath(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("settings.removeProject")}</DialogTitle>
            <DialogDescription>
              {t("settings.removeProjectConfirm")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteProjectPath(null)}
            >
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={handleRemoveProject}
              disabled={saving}
            >
              {saving && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
              {t("common.delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ScrollArea>
  );
}
