import { useEffect, useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  Terminal,
  Search,
  Plus,
  Trash2,
  Save,
  Loader2,
  Wand2,
  PenLine,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
import { cn } from "@/lib/utils";
import { useProjects, useCommands, useSaveCommand, useDeleteCommand } from "@/hooks";
import { AiGenerateDialog } from "@/components/AiGenerateDialog";
import type { SlashCommand, ConfigScope, CommandType, Project } from "@/types";

function createBlankCommand(): SlashCommand {
  return {
    name: "",
    filename: "",
    description: "",
    argumentHint: "",
    commandType: "markdown",
    body: "",
    scope: { type: "global" },
    filePath: "",
  };
}

function scopeLabel(scope: ConfigScope, t: (key: string) => string): string {
  return scope.type === "global"
    ? t("common.global")
    : scope.path.split(/[\\/]/).pop() ?? t("common.project");
}

function filenameToSlug(filename: string): string {
  return filename
    .replace(/\.md$/i, "")
    .replace(/[^a-zA-Z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
}

export default function CommandsPage() {
  const { t } = useTranslation();
  const { data: projects = [] } = useProjects();
  const { data: commands = [], isLoading: loading } = useCommands();
  const saveCommandMutation = useSaveCommand();
  const deleteCommandMutation = useDeleteCommand();

  const [selectedCommand, setSelectedCommand] = useState<SlashCommand | null>(null);
  const [editCommand, setEditCommand] = useState<SlashCommand | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [scopeFilter, setScopeFilter] = useState<string>("all");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  
  // Create mode selection
  const [createModeDialogOpen, setCreateModeDialogOpen] = useState(false);
  const [aiGenerateDialogOpen, setAiGenerateDialogOpen] = useState(false);

  useEffect(() => {
    if (selectedCommand) {
      setEditCommand({ ...selectedCommand });
      setIsNew(false);
    }
  }, [selectedCommand]);

  const filtered_commands = useMemo(() => {
    let result = commands;
    if (scopeFilter !== "all") {
      if (scopeFilter === "global") {
        result = result.filter((c: SlashCommand) => c.scope.type === "global");
      } else {
        result = result.filter(
          (c: SlashCommand) => c.scope.type === "project" && c.scope.path === scopeFilter
        );
      }
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (c: SlashCommand) =>
          c.name.toLowerCase().includes(q) ||
          c.filename.toLowerCase().includes(q) ||
          (c.description ?? "").toLowerCase().includes(q)
      );
    }
    return result;
  }, [commands, scopeFilter, search]);

  const grouped_commands = useMemo(() => {
    const groups: Record<string, SlashCommand[]> = {};
    for (const cmd of filtered_commands) {
      const key = scopeLabel(cmd.scope, t);
      if (!groups[key]) groups[key] = [];
      groups[key].push(cmd);
    }
    return groups;
  }, [filtered_commands]);

  const slug_preview = useMemo(() => {
    if (!editCommand?.filename) return "";
    return filenameToSlug(editCommand.filename);
  }, [editCommand?.filename]);

  const handleNew = () => {
    setCreateModeDialogOpen(true);
  };

  const handleManualCreate = () => {
    setCreateModeDialogOpen(false);
    const blank = createBlankCommand();
    setEditCommand(blank);
    setIsNew(true);
    setSelectedCommand(null);
  };

  const handleAiCreate = () => {
    setCreateModeDialogOpen(false);
    setAiGenerateDialogOpen(true);
  };

  const handleAiGenerated = (config: unknown) => {
    const generated = config as {
      name?: string;
      filename?: string;
      description?: string;
      argumentHint?: string;
      commandType?: CommandType;
      body?: string;
    };
    
    const generatedCommand: SlashCommand = {
      name: generated.name || "",
      filename: generated.filename || `${generated.name || "new-command"}.md`,
      description: generated.description || "",
      argumentHint: generated.argumentHint || "",
      commandType: generated.commandType || "markdown",
      body: generated.body || "",
      scope: { type: "global" },
      filePath: "",
    };
    
    setEditCommand(generatedCommand);
    setIsNew(true);
    setSelectedCommand(null);
  };

  const handleSave = async () => {
    if (!editCommand || !editCommand.filename.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const to_save = {
        ...editCommand,
        name: editCommand.name || filenameToSlug(editCommand.filename),
      };
      await saveCommandMutation.mutateAsync(to_save);
      setIsNew(false);
      setSelectedCommand(to_save);
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedCommand) return;
    setSaving(true);
    setError(null);
    try {
      await deleteCommandMutation.mutateAsync({
        scope: selectedCommand.scope,
        name: selectedCommand.name,
      });
      setSelectedCommand(null);
      setEditCommand(null);
      setDeleteDialogOpen(false);
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  const updateField = <K extends keyof SlashCommand>(
    key: K,
    value: SlashCommand[K]
  ) => {
    if (!editCommand) return;
    setEditCommand({ ...editCommand, [key]: value });
  };

  return (
    <div className="flex h-full gap-0 overflow-hidden">
      {/* Left Panel */}
      <div className="flex w-80 shrink-0 flex-col border-r">
        <div className="p-3">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t("commands.searchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        <div className="px-3 pb-2">
          <Select value={scopeFilter} onValueChange={setScopeFilter}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder={t("commands.filterByScope")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("commands.allScopes")}</SelectItem>
              <SelectItem value="global">{t("common.global")}</SelectItem>
              {projects.map((p: Project) => (
                <SelectItem key={p.path} value={p.path}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Separator />

        <ScrollArea className="flex-1">
          <div className="p-2">
            {loading && commands.length === 0 ? (
              <div className="flex items-center justify-center py-10">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : filtered_commands.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <Terminal className="mb-2 h-8 w-8 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">{t("commands.noCommands")}</p>
              </div>
            ) : (
              Object.entries(grouped_commands).map(([group, items]) => (
                <div key={group} className="mb-3">
                  <p className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {group}
                  </p>
                  {items.map((cmd) => (
                    <button
                      key={`${cmd.scope.type}-${cmd.name}`}
                      onClick={() => setSelectedCommand(cmd)}
                      className={cn(
                        "mb-1 flex w-full flex-col items-start rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-accent",
                        selectedCommand?.name === cmd.name &&
                          selectedCommand?.scope.type === cmd.scope.type &&
                          "bg-accent"
                      )}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="font-mono text-xs font-medium">
                          /{cmd.name}
                        </span>
                        <div className="flex gap-1">
                          <Badge
                            variant="outline"
                            className="text-[10px]"
                          >
                            {cmd.commandType}
                          </Badge>
                          <Badge variant="secondary" className="text-[10px]">
                            {scopeLabel(cmd.scope, t)}
                          </Badge>
                        </div>
                      </div>
                      {cmd.description && (
                        <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                          {cmd.description}
                        </p>
                      )}
                    </button>
                  ))}
                </div>
              ))
            )}
          </div>
        </ScrollArea>

        <Separator />

        <div className="p-2">
          <Button onClick={handleNew} className="w-full" size="sm">
            <Plus className="mr-1 h-3 w-3" />
            {t("commands.newCommand")}
          </Button>
        </div>
      </div>

      {/* Right Panel */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {!editCommand ? (
          <div className="flex h-full flex-col items-center justify-center text-muted-foreground">
            <Terminal className="mb-4 h-16 w-16 opacity-20" />
            <p className="text-lg font-medium">{t("commands.noSelected")}</p>
            <p className="text-sm">
              {t("commands.selectHint")}
            </p>
          </div>
        ) : (
          <ScrollArea className="h-full">
            <div className="space-y-4 p-4">
              {error && (
                <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
                  {error}
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="cmd-filename">{t("commands.form.filename")}</Label>
                <Input
                  id="cmd-filename"
                  value={editCommand.filename}
                  onChange={(e) => updateField("filename", e.target.value)}
                  placeholder={t("commands.form.filenamePlaceholder")}
                  readOnly={!isNew}
                  className={cn(!isNew && "opacity-60")}
                />
                {slug_preview && (
                  <p className="text-xs text-muted-foreground">
                    {t("commands.slug")}: <span className="font-mono">/{slug_preview}</span>
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cmd-desc">{t("commands.form.description")}</Label>
                <textarea
                  id="cmd-desc"
                  value={editCommand.description}
                  onChange={(e) => updateField("description", e.target.value)}
                  placeholder={t("commands.form.descriptionPlaceholder")}
                  rows={2}
                  className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cmd-hint">{t("commands.form.argumentHint")}</Label>
                <Input
                  id="cmd-hint"
                  value={editCommand.argumentHint}
                  onChange={(e) => updateField("argumentHint", e.target.value)}
                  placeholder={t("commands.form.argumentHintPlaceholder")}
                />
              </div>

              <div className="space-y-1.5">
                <Label>{t("commands.form.commandType")}</Label>
                <Select
                  value={editCommand.commandType}
                  onValueChange={(v) =>
                    updateField("commandType", v as CommandType)
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="prompt">{t("commands.form.typePrompt")}</SelectItem>
                    <SelectItem value="tool">{t("commands.form.typeTool")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>{t("commands.form.scope")}</Label>
                <Select
                  value={
                    editCommand.scope.type === "global"
                      ? "global"
                      : editCommand.scope.path
                  }
                  onValueChange={(v) => {
                    if (v === "global") {
                      updateField("scope", { type: "global" });
                    } else {
                      updateField("scope", { type: "project", path: v });
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="global">{t("common.global")}</SelectItem>
                    {projects.map((p: Project) => (
                      <SelectItem key={p.path} value={p.path}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cmd-body">{t("commands.form.body")}</Label>
                <textarea
                  id="cmd-body"
                  value={editCommand.body}
                  onChange={(e) => updateField("body", e.target.value)}
                  placeholder={t("commands.form.bodyPlaceholder")}
                  rows={12}
                  className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-xs shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>

              <div className="flex gap-2 pb-4">
                <Button
                  onClick={handleSave}
                  disabled={saving || !editCommand.filename.trim()}
                >
                  {saving ? (
                    <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                  ) : (
                    <Save className="mr-1 h-3 w-3" />
                  )}
                  {t("common.save")}
                </Button>
                {!isNew && selectedCommand && (
                  <Button
                    variant="destructive"
                    onClick={() => setDeleteDialogOpen(true)}
                  >
                    <Trash2 className="mr-1 h-3 w-3" />
                    {t("common.delete")}
                  </Button>
                )}
              </div>
            </div>
          </ScrollArea>
        )}
      </div>

      {/* Delete Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("commands.deleteCommand")}</DialogTitle>
            <DialogDescription>
              {t("commands.deleteConfirmWithName", { name: selectedCommand?.name })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
            >
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={saving}
            >
              {saving && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
              {t("common.delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Mode Selection Dialog */}
      <Dialog open={createModeDialogOpen} onOpenChange={setCreateModeDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("commands.newCommand")}</DialogTitle>
            <DialogDescription>
              {t("createMode.description")}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <Button
              variant="outline"
              className="h-auto flex-col items-start gap-2 p-4 text-left"
              onClick={handleAiCreate}
            >
              <div className="flex items-center gap-2">
                <Wand2 className="h-5 w-5 text-purple-500" />
                <span className="font-semibold">{t("createMode.aiGenerate")}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                {t("createMode.aiGenerateDescription")}
              </p>
            </Button>
            <Button
              variant="outline"
              className="h-auto flex-col items-start gap-2 p-4 text-left"
              onClick={handleManualCreate}
            >
              <div className="flex items-center gap-2">
                <PenLine className="h-5 w-5 text-blue-500" />
                <span className="font-semibold">{t("createMode.manualCreate")}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                {t("createMode.manualCreateDescription")}
              </p>
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* AI Generate Dialog */}
      <AiGenerateDialog
        open={aiGenerateDialogOpen}
        onOpenChange={setAiGenerateDialogOpen}
        configType="command"
        onGenerated={handleAiGenerated}
      />
    </div>
  );
}
