import { useEffect, useState, useMemo } from "react";
import {
  Bot,
  Search,
  Plus,
  Trash2,
  Save,
  Loader2,
  FileCode,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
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
import { useDroids, useSaveDroid, useDeleteDroid } from "@/hooks";
import { useModels } from "@/hooks";
import { useProjects } from "@/hooks";
import type { Droid, ConfigScope, ToolsConfig, CustomModel, Project } from "@/types";

import Editor from "@monaco-editor/react";

function createBlankDroid(): Droid {
  return {
    name: "",
    description: "",
    model: "",
    reasoningEffort: "",
    tools: { type: "all" },
    body: "",
    scope: { type: "global" },
    filePath: "",
  };
}

function scopeLabel(scope: ConfigScope): string {
  return scope.type === "global" ? "Global" : scope.path.split(/[\\/]/).pop() ?? "Project";
}

function droidToMarkdown(droid: Droid): string {
  const lines: string[] = [];
  if (droid.name) lines.push(`# ${droid.name}`);
  if (droid.description) lines.push(`\n> ${droid.description}`);
  lines.push("");
  if (droid.model) lines.push(`**Model:** ${droid.model}`);
  if (droid.reasoningEffort) lines.push(`**Reasoning Effort:** ${droid.reasoningEffort}`);
  if (droid.tools.type === "all") {
    lines.push(`**Tools:** All`);
  } else if (droid.tools.type === "category") {
    lines.push(`**Tools (Category):** ${droid.tools.value}`);
  } else if (droid.tools.type === "explicit") {
    lines.push(`**Tools (Explicit):** ${droid.tools.value.join(", ")}`);
  }
  lines.push("");
  lines.push("---");
  lines.push("");
  if (droid.body) lines.push(droid.body);
  return lines.join("\n");
}

export default function DroidsPage() {
  const { data: droids = [], isLoading: loading } = useDroids();
  const { data: models = [] } = useModels();
  const { data: projects = [] } = useProjects();
  const saveDroidMutation = useSaveDroid();
  const deleteDroidMutation = useDeleteDroid();

  const [search, setSearch] = useState("");
  const [scopeFilter, setScopeFilter] = useState<string>("all");
  const [selectedDroid, setSelectedDroid] = useState<Droid | null>(null);
  const [editDroid, setEditDroid] = useState<Droid | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sourceContent, setSourceContent] = useState("");

  useEffect(() => {
    if (selectedDroid) {
      setEditDroid({ ...selectedDroid });
      setSourceContent(droidToMarkdown(selectedDroid));
      setIsNew(false);
    }
  }, [selectedDroid]);

  const filtered_droids = useMemo(() => {
    let result = droids;
    if (scopeFilter !== "all") {
      if (scopeFilter === "global") {
        result = result.filter((d: Droid) => d.scope.type === "global");
      } else {
        result = result.filter(
          (d: Droid) => d.scope.type === "project" && d.scope.path === scopeFilter
        );
      }
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (d: Droid) =>
          d.name.toLowerCase().includes(q) ||
          (d.description ?? "").toLowerCase().includes(q)
      );
    }
    return result;
  }, [droids, scopeFilter, search]);

  const handleNew = () => {
    const blank = createBlankDroid();
    setEditDroid(blank);
    setSourceContent(droidToMarkdown(blank));
    setIsNew(true);
    setSelectedDroid(null);
  };

  const handleSave = async () => {
    if (!editDroid) return;
    if (!editDroid.name.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await saveDroidMutation.mutateAsync(editDroid);
      setIsNew(false);
      setSelectedDroid(editDroid);
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedDroid) return;
    setSaving(true);
    setError(null);
    try {
      await deleteDroidMutation.mutateAsync({
        scope: selectedDroid.scope,
        name: selectedDroid.name,
      });
      setSelectedDroid(null);
      setEditDroid(null);
      setDeleteDialogOpen(false);
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  const updateField = <K extends keyof Droid>(key: K, value: Droid[K]) => {
    if (!editDroid) return;
    setEditDroid({ ...editDroid, [key]: value });
  };

  const updateTools = (tools: ToolsConfig) => {
    if (!editDroid) return;
    setEditDroid({ ...editDroid, tools });
  };

  return (
    <div className="flex h-full gap-0 overflow-hidden">
      {/* Left Panel */}
      <div className="flex w-80 shrink-0 flex-col border-r">
        {/* Search */}
        <div className="p-3">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search droids..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Scope Filter */}
        <div className="px-3 pb-2">
          <Select value={scopeFilter} onValueChange={setScopeFilter}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="Filter by scope" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Scopes</SelectItem>
              <SelectItem value="global">Global</SelectItem>
              {projects.map((p: Project) => (
                <SelectItem key={p.path} value={p.path}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Separator />

        {/* Droid List */}
        <ScrollArea className="flex-1">
          <div className="p-2">
            {loading && droids.length === 0 ? (
              <div className="flex items-center justify-center py-10">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : filtered_droids.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <Bot className="mb-2 h-8 w-8 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">No droids found</p>
              </div>
            ) : (
              filtered_droids.map((droid) => (
                <button
                  key={`${droid.scope.type}-${droid.scope.type === "project" ? droid.scope.path : "g"}-${droid.name}`}
                  onClick={() => setSelectedDroid(droid)}
                  className={cn(
                    "mb-1 flex w-full flex-col items-start rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-accent",
                    selectedDroid?.name === droid.name &&
                      selectedDroid?.scope.type === droid.scope.type &&
                      "bg-accent"
                  )}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="font-medium">{droid.name}</span>
                    <div className="flex gap-1">
                      {droid.model && (
                        <Badge variant="outline" className="text-[10px]">
                          {droid.model}
                        </Badge>
                      )}
                      <Badge variant="secondary" className="text-[10px]">
                        {scopeLabel(droid.scope)}
                      </Badge>
                    </div>
                  </div>
                  {droid.description && (
                    <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                      {droid.description}
                    </p>
                  )}
                </button>
              ))
            )}
          </div>
        </ScrollArea>

        <Separator />

        {/* New Button */}
        <div className="p-2">
          <Button onClick={handleNew} className="w-full" size="sm">
            <Plus className="mr-1 h-3 w-3" />
            New Droid
          </Button>
        </div>
      </div>

      {/* Right Panel */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {!editDroid ? (
          <div className="flex h-full flex-col items-center justify-center text-muted-foreground">
            <Bot className="mb-4 h-16 w-16 opacity-20" />
            <p className="text-lg font-medium">No droid selected</p>
            <p className="text-sm">Select a droid from the list or create a new one</p>
          </div>
        ) : (
          <Tabs defaultValue="form" className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b px-4 py-2">
              <TabsList>
                <TabsTrigger value="form">Form</TabsTrigger>
                <TabsTrigger value="source">Source</TabsTrigger>
              </TabsList>
              {error && (
                <p className="text-xs text-destructive">{error}</p>
              )}
            </div>

            {/* Form Tab */}
            <TabsContent value="form" className="flex-1 overflow-hidden mt-0">
              <ScrollArea className="h-full">
                <div className="space-y-4 p-4">
                  {/* Name */}
                  <div className="space-y-1.5">
                    <Label htmlFor="droid-name">Name</Label>
                    <Input
                      id="droid-name"
                      value={editDroid.name}
                      onChange={(e) => updateField("name", e.target.value)}
                      placeholder="my-droid"
                      readOnly={!isNew}
                      className={cn(!isNew && "opacity-60")}
                    />
                  </div>

                  {/* Description */}
                  <div className="space-y-1.5">
                    <Label htmlFor="droid-desc">Description</Label>
                    <textarea
                      id="droid-desc"
                      value={editDroid.description}
                      onChange={(e) => updateField("description", e.target.value)}
                      placeholder="What does this droid do?"
                      rows={2}
                      className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    />
                  </div>

                  {/* Model */}
                  <div className="space-y-1.5">
                    <Label>Model</Label>
                    <Select
                      value={editDroid.model || "__inherit__"}
                      onValueChange={(v) =>
                        updateField("model", v === "__inherit__" ? "" : v)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Inherit default" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__inherit__">
                          Inherit (use default)
                        </SelectItem>
                        {models.map((m: CustomModel) => (
                          <SelectItem key={m.id || m.model} value={m.model}>
                            {m.displayName || m.model}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Reasoning Effort */}
                  <div className="space-y-1.5">
                    <Label>Reasoning Effort</Label>
                    <Select
                      value={editDroid.reasoningEffort || "off"}
                      onValueChange={(v) =>
                        updateField("reasoningEffort", v === "off" ? "" : v)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="off">Off (default)</SelectItem>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Tools Config */}
                  <div className="space-y-1.5">
                    <Label>Tools</Label>
                    <Select
                      value={editDroid.tools.type}
                      onValueChange={(v) => {
                        if (v === "all") updateTools({ type: "all" });
                        else if (v === "category")
                          updateTools({ type: "category", value: "" });
                        else updateTools({ type: "explicit", value: [] });
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Tools</SelectItem>
                        <SelectItem value="category">By Category</SelectItem>
                        <SelectItem value="explicit">Explicit List</SelectItem>
                      </SelectContent>
                    </Select>
                    {editDroid.tools.type === "category" && (
                      <Input
                        value={editDroid.tools.value}
                        onChange={(e) =>
                          updateTools({ type: "category", value: e.target.value })
                        }
                        placeholder="e.g. filesystem, git"
                        className="mt-1.5"
                      />
                    )}
                    {editDroid.tools.type === "explicit" && (
                      <textarea
                        value={editDroid.tools.value.join("\n")}
                        onChange={(e) =>
                          updateTools({
                            type: "explicit",
                            value: e.target.value
                              .split("\n")
                              .map((s) => s.trim())
                              .filter(Boolean),
                          })
                        }
                        placeholder="One tool per line"
                        rows={3}
                        className="mt-1.5 flex w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-xs shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      />
                    )}
                  </div>

                  {/* Scope */}
                  <div className="space-y-1.5">
                    <Label>Scope</Label>
                    <Select
                      value={
                        editDroid.scope.type === "global"
                          ? "global"
                          : editDroid.scope.path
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
                        {projects.map((p: Project) => (
                          <SelectItem key={p.path} value={p.path}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Body / Prompt */}
                  <div className="space-y-1.5">
                    <Label htmlFor="droid-body">System Prompt</Label>
                    <textarea
                      id="droid-body"
                      value={editDroid.body}
                      onChange={(e) => updateField("body", e.target.value)}
                      placeholder="Enter the droid's system prompt / instructions..."
                      rows={12}
                      className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-xs shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    />
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2 pb-4">
                    <Button onClick={handleSave} disabled={saving || !editDroid.name.trim()}>
                      {saving ? (
                        <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                      ) : (
                        <Save className="mr-1 h-3 w-3" />
                      )}
                      Save
                    </Button>
                    {!isNew && selectedDroid && (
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
            </TabsContent>

            {/* Source Tab */}
            <TabsContent value="source" className="flex-1 overflow-hidden mt-0">
              <div className="flex h-full flex-col">
                <div className="flex-1">
                  <Editor
                    height="100%"
                    language="markdown"
                    theme="vs-dark"
                    value={sourceContent}
                    onChange={(v) => setSourceContent(v ?? "")}
                    options={{
                      minimap: { enabled: false },
                      fontSize: 13,
                      wordWrap: "on",
                      lineNumbers: "on",
                      scrollBeyondLastLine: false,
                    }}
                  />
                </div>
                <div className="flex items-center gap-2 border-t p-3">
                  <Button
                    size="sm"
                    onClick={handleSave}
                    disabled={saving}
                  >
                    {saving ? (
                      <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                    ) : (
                      <FileCode className="mr-1 h-3 w-3" />
                    )}
                    Save from Source
                  </Button>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Droid</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &quot;{selectedDroid?.name}&quot;? This
              action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={saving}>
              {saving && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
