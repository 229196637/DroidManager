import { useEffect, useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  Bot,
  Search,
  Plus,
  Trash2,
  Save,
  Loader2,
  FileCode,
  Wand2,
  PenLine,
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
import { useDroids, useSaveDroid, useDeleteDroid, useProjects } from "@/hooks";
import { ModelSelector } from "@/components/ModelSelector";
import { AiGenerateDialog } from "@/components/AiGenerateDialog";
import type { Droid, ConfigScope, ToolsConfig, Project } from "@/types";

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
  const { t } = useTranslation();
  const { data: droids = [], isLoading: loading } = useDroids();
  const { data: projects = [] } = useProjects();

  const scopeLabel = (scope: ConfigScope): string => {
    return scope.type === "global"
      ? t("common.global")
      : scope.path.split(/[\\/]/).pop() ?? t("common.project");
  };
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
  
  // Create mode selection
  const [createModeDialogOpen, setCreateModeDialogOpen] = useState(false);
  const [aiGenerateDialogOpen, setAiGenerateDialogOpen] = useState(false);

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
    setCreateModeDialogOpen(true);
  };

  const handleManualCreate = () => {
    setCreateModeDialogOpen(false);
    const blank = createBlankDroid();
    setEditDroid(blank);
    setSourceContent(droidToMarkdown(blank));
    setIsNew(true);
    setSelectedDroid(null);
  };

  const handleAiCreate = () => {
    setCreateModeDialogOpen(false);
    setAiGenerateDialogOpen(true);
  };

  const handleAiGenerated = (config: unknown) => {
    const generated = config as {
      name?: string;
      description?: string;
      model?: string;
      reasoningEffort?: string;
      tools?: ToolsConfig;
      body?: string;
    };
    
    const generatedDroid: Droid = {
      name: generated.name || "new-droid",
      description: generated.description || "",
      model: generated.model || "",
      reasoningEffort: generated.reasoningEffort || "",
      tools: generated.tools || { type: "all" },
      body: generated.body || "",
      scope: { type: "global" },
      filePath: "",
    };
    
    setEditDroid(generatedDroid);
    setSourceContent(droidToMarkdown(generatedDroid));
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
              placeholder={t("droids.searchPlaceholder")}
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
              <SelectValue placeholder={t("droids.filterByScope")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("droids.allScopes")}</SelectItem>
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
                <p className="text-sm text-muted-foreground">{t("droids.noDroids")}</p>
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
            {t("droids.newDroid")}
          </Button>
        </div>
      </div>

      {/* Right Panel */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {!editDroid ? (
          <div className="flex h-full flex-col items-center justify-center text-muted-foreground">
            <Bot className="mb-4 h-16 w-16 opacity-20" />
            <p className="text-lg font-medium">{t("droids.noDroidSelected")}</p>
            <p className="text-sm">{t("droids.selectDroid")}</p>
          </div>
        ) : (
          <Tabs defaultValue="form" className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b px-4 py-2">
              <TabsList>
                <TabsTrigger value="form">{t("droids.formTab")}</TabsTrigger>
                <TabsTrigger value="source">{t("droids.sourceTab")}</TabsTrigger>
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
                    <Label htmlFor="droid-name">{t("droids.form.name")}</Label>
                    <Input
                      id="droid-name"
                      value={editDroid.name}
                      onChange={(e) => updateField("name", e.target.value)}
                      placeholder={t("droids.form.namePlaceholder")}
                      readOnly={!isNew}
                      className={cn(!isNew && "opacity-60")}
                    />
                  </div>

                  {/* Description */}
                  <div className="space-y-1.5">
                    <Label htmlFor="droid-desc">{t("droids.form.description")}</Label>
                    <textarea
                      id="droid-desc"
                      value={editDroid.description}
                      onChange={(e) => updateField("description", e.target.value)}
                      placeholder={t("droids.form.descriptionPlaceholder")}
                      rows={2}
                      className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    />
                  </div>

                  {/* Model */}
                  <div className="space-y-1.5">
                    <Label>{t("droids.form.model")}</Label>
                    <ModelSelector
                      value={editDroid.model || "inherit"}
                      onChange={(v) => updateField("model", v === "inherit" ? "" : v)}
                      includeInherit={true}
                    />
                  </div>

                  {/* Reasoning Effort */}
                  <div className="space-y-1.5">
                    <Label>{t("droids.form.reasoningEffort")}</Label>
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
                        <SelectItem value="off">{t("droids.form.reasoningOff")}</SelectItem>
                        <SelectItem value="low">{t("droids.form.reasoningLow")}</SelectItem>
                        <SelectItem value="medium">{t("droids.form.reasoningMedium")}</SelectItem>
                        <SelectItem value="high">{t("droids.form.reasoningHigh")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Tools Config */}
                  <div className="space-y-1.5">
                    <Label>{t("droids.form.tools")}</Label>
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
                        <SelectItem value="all">{t("droids.form.toolsAll")}</SelectItem>
                        <SelectItem value="category">{t("droids.form.toolsCategory")}</SelectItem>
                        <SelectItem value="explicit">{t("droids.form.toolsExplicit")}</SelectItem>
                      </SelectContent>
                    </Select>
                    {editDroid.tools.type === "category" && (
                      <Input
                        value={editDroid.tools.value}
                        onChange={(e) =>
                          updateTools({ type: "category", value: e.target.value })
                        }
                        placeholder={t("droids.form.categoryPlaceholder")}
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
                        placeholder={t("droids.form.toolsPerLine")}
                        rows={3}
                        className="mt-1.5 flex w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-xs shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      />
                    )}
                  </div>

                  {/* Scope */}
                  <div className="space-y-1.5">
                    <Label>{t("droids.scope")}</Label>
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
                        <SelectItem value="global">{t("common.global")}</SelectItem>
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
                    <Label htmlFor="droid-body">{t("droids.form.body")}</Label>
                    <textarea
                      id="droid-body"
                      value={editDroid.body}
                      onChange={(e) => updateField("body", e.target.value)}
                      placeholder={t("droids.form.bodyPlaceholder")}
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
                      {t("common.save")}
                    </Button>
                    {!isNew && selectedDroid && (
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
                    {t("droids.saveFromSource")}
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
            <DialogTitle>{t("droids.deleteDroid")}</DialogTitle>
            <DialogDescription>
              {t("droids.deleteConfirm")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
            >
              {t("common.cancel")}
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={saving}>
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
            <DialogTitle>{t("droids.newDroid")}</DialogTitle>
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
        configType="droid"
        onGenerated={handleAiGenerated}
      />
    </div>
  );
}
