import { useEffect, useState, useMemo } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Terminal,
  Search,
  Plus,
  Trash2,
  Save,
  Loader2,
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
import { useProjectStore } from "@/stores/projectStore";
import type { SlashCommand, ConfigScope, CommandType } from "@/types";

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

function scopeLabel(scope: ConfigScope): string {
  return scope.type === "global"
    ? "Global"
    : scope.path.split(/[\\/]/).pop() ?? "Project";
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
  const { projects } = useProjectStore();

  const [commands, setCommands] = useState<SlashCommand[]>([]);
  const [selectedCommand, setSelectedCommand] = useState<SlashCommand | null>(null);
  const [editCommand, setEditCommand] = useState<SlashCommand | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [scopeFilter, setScopeFilter] = useState<string>("all");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const loadCommands = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await invoke<SlashCommand[]>("list_commands");
      setCommands(result);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCommands();
  }, []);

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
        result = result.filter((c) => c.scope.type === "global");
      } else {
        result = result.filter(
          (c) => c.scope.type === "project" && c.scope.path === scopeFilter
        );
      }
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (c) =>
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
      const key = scopeLabel(cmd.scope);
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
    const blank = createBlankCommand();
    setEditCommand(blank);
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
      await invoke("save_command", { command: to_save });
      await loadCommands();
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
      await invoke("delete_command", {
        scope: selectedCommand.scope,
        name: selectedCommand.name,
      });
      await loadCommands();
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
              placeholder="Search commands..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        <div className="px-3 pb-2">
          <Select value={scopeFilter} onValueChange={setScopeFilter}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="Filter by scope" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Scopes</SelectItem>
              <SelectItem value="global">Global</SelectItem>
              {projects.map((p) => (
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
                <p className="text-sm text-muted-foreground">No commands found</p>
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
                            {scopeLabel(cmd.scope)}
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
            New Command
          </Button>
        </div>
      </div>

      {/* Right Panel */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {!editCommand ? (
          <div className="flex h-full flex-col items-center justify-center text-muted-foreground">
            <Terminal className="mb-4 h-16 w-16 opacity-20" />
            <p className="text-lg font-medium">No command selected</p>
            <p className="text-sm">
              Select a command from the list or create a new one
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
                <Label htmlFor="cmd-filename">Filename</Label>
                <Input
                  id="cmd-filename"
                  value={editCommand.filename}
                  onChange={(e) => updateField("filename", e.target.value)}
                  placeholder="my-command.md"
                  readOnly={!isNew}
                  className={cn(!isNew && "opacity-60")}
                />
                {slug_preview && (
                  <p className="text-xs text-muted-foreground">
                    Slug: <span className="font-mono">/{slug_preview}</span>
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cmd-desc">Description</Label>
                <textarea
                  id="cmd-desc"
                  value={editCommand.description}
                  onChange={(e) => updateField("description", e.target.value)}
                  placeholder="What does this command do?"
                  rows={2}
                  className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cmd-hint">Argument Hint</Label>
                <Input
                  id="cmd-hint"
                  value={editCommand.argumentHint}
                  onChange={(e) => updateField("argumentHint", e.target.value)}
                  placeholder="e.g. <file_path> [options]"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Command Type</Label>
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
                    <SelectItem value="prompt">Prompt</SelectItem>
                    <SelectItem value="tool">Tool</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Scope</Label>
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
                    <SelectItem value="global">Global</SelectItem>
                    {projects.map((p) => (
                      <SelectItem key={p.path} value={p.path}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cmd-body">Body</Label>
                <textarea
                  id="cmd-body"
                  value={editCommand.body}
                  onChange={(e) => updateField("body", e.target.value)}
                  placeholder="Enter the command prompt / template..."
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
                  Save
                </Button>
                {!isNew && selectedCommand && (
                  <Button
                    variant="destructive"
                    onClick={() => setDeleteDialogOpen(true)}
                  >
                    <Trash2 className="mr-1 h-3 w-3" />
                    Delete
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
            <DialogTitle>Delete Command</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &quot;/{selectedCommand?.name}&quot;?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={saving}
            >
              {saving && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
