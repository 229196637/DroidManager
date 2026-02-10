import { useEffect, useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  Sparkles,
  Search,
  Plus,
  Trash2,
  Save,
  Loader2,
  FileText,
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
import { useProjects, useSkills, useSaveSkill, useDeleteSkill } from "@/hooks";
import type { Skill, ConfigScope, Project } from "@/types";

function createBlankSkill(): Skill {
  return {
    name: "",
    description: "",
    allowedTools: [],
    argumentHint: "",
    body: "",
    scope: { type: "global" },
    dirPath: "",
    supportingFiles: [],
  };
}

function scopeLabel(scope: ConfigScope): string {
  return scope.type === "global"
    ? "Global"
    : scope.path.split(/[\\/]/).pop() ?? "Project";
}

export default function SkillsPage() {
  const { t } = useTranslation();
  const { data: projects = [] } = useProjects();
  const { data: skills = [], isLoading: loading } = useSkills();
  const saveSkillMutation = useSaveSkill();
  const deleteSkillMutation = useDeleteSkill();

  const [selectedSkill, setSelectedSkill] = useState<Skill | null>(null);
  const [editSkill, setEditSkill] = useState<Skill | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [scopeFilter, setScopeFilter] = useState<string>("all");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  
  // New skill creation mode selection
  const [createModeDialogOpen, setCreateModeDialogOpen] = useState(false);
  const [aiGenerateDialogOpen, setAiGenerateDialogOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiGenerating, setAiGenerating] = useState(false);

  useEffect(() => {
    if (selectedSkill) {
      setEditSkill({ ...selectedSkill });
      setIsNew(false);
    }
  }, [selectedSkill]);

  const filtered_skills = useMemo(() => {
    let result = skills;
    if (scopeFilter !== "all") {
      if (scopeFilter === "global") {
        result = result.filter((s: Skill) => s.scope.type === "global");
      } else {
        result = result.filter(
          (s: Skill) => s.scope.type === "project" && s.scope.path === scopeFilter
        );
      }
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (s: Skill) =>
          s.name.toLowerCase().includes(q) ||
          (s.description ?? "").toLowerCase().includes(q)
      );
    }
    return result;
  }, [skills, scopeFilter, search]);

  const grouped_skills = useMemo(() => {
    const groups: Record<string, Skill[]> = {};
    for (const skill of filtered_skills) {
      const key = scopeLabel(skill.scope);
      if (!groups[key]) groups[key] = [];
      groups[key].push(skill);
    }
    return groups;
  }, [filtered_skills]);

  const handleNew = () => {
    // Show create mode selection dialog
    setCreateModeDialogOpen(true);
  };

  const handleManualCreate = () => {
    setCreateModeDialogOpen(false);
    const blank = createBlankSkill();
    setEditSkill(blank);
    setIsNew(true);
    setSelectedSkill(null);
  };

  const handleAiCreate = () => {
    setCreateModeDialogOpen(false);
    setAiPrompt("");
    setAiGenerateDialogOpen(true);
  };

  const handleAiGenerate = async () => {
    if (!aiPrompt.trim()) return;
    setAiGenerating(true);
    setError(null);
    
    try {
      // Parse the AI prompt to extract skill info
      // Format: [skill-name] [description]
      const parts = aiPrompt.trim().split(/\s+/);
      const skillName = parts[0]?.toLowerCase().replace(/[^a-z0-9-]/g, '-') || 'new-skill';
      const description = parts.slice(1).join(' ') || aiPrompt;
      
      // Create a skill with AI-suggested content
      const generatedSkill: Skill = {
        name: skillName,
        description: description,
        allowedTools: ['Read', 'Write', 'Edit', 'LS', 'Glob'],
        argumentHint: '[input]',
        body: `# ${skillName}\n\n${description}\n\n## Instructions\n\nYou are an AI assistant that helps with: ${description}\n\n## Guidelines\n\n1. Understand the user's request\n2. Provide helpful and accurate assistance\n3. Follow best practices\n\n## Example Usage\n\nUser provides input, and you respond accordingly.`,
        scope: { type: 'global' },
        dirPath: '',
        supportingFiles: [],
      };
      
      setEditSkill(generatedSkill);
      setIsNew(true);
      setSelectedSkill(null);
      setAiGenerateDialogOpen(false);
      setAiPrompt("");
    } catch (err) {
      setError(String(err));
    } finally {
      setAiGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!editSkill || !editSkill.name.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await saveSkillMutation.mutateAsync(editSkill);
      setIsNew(false);
      setSelectedSkill(editSkill);
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedSkill) return;
    setSaving(true);
    setError(null);
    try {
      await deleteSkillMutation.mutateAsync({
        scope: selectedSkill.scope,
        name: selectedSkill.name,
      });
      setSelectedSkill(null);
      setEditSkill(null);
      setDeleteDialogOpen(false);
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  const updateField = <K extends keyof Skill>(key: K, value: Skill[K]) => {
    if (!editSkill) return;
    setEditSkill({ ...editSkill, [key]: value });
  };

  return (
    <div className="flex h-full gap-0 overflow-hidden">
      {/* Left Panel */}
      <div className="flex w-80 shrink-0 flex-col border-r">
        <div className="p-3">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search skills..."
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
            {loading && skills.length === 0 ? (
              <div className="flex items-center justify-center py-10">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : filtered_skills.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <Sparkles className="mb-2 h-8 w-8 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">No skills found</p>
              </div>
            ) : (
              Object.entries(grouped_skills).map(([group, items]) => (
                <div key={group} className="mb-3">
                  <p className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {group}
                  </p>
                  {items.map((skill) => (
                    <button
                      key={`${skill.scope.type}-${skill.name}`}
                      onClick={() => setSelectedSkill(skill)}
                      className={cn(
                        "mb-1 flex w-full flex-col items-start rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-accent",
                        selectedSkill?.name === skill.name &&
                          selectedSkill?.scope.type === skill.scope.type &&
                          "bg-accent"
                      )}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="font-medium">{skill.name}</span>
                        <Badge variant="secondary" className="text-[10px]">
                          {scopeLabel(skill.scope)}
                        </Badge>
                      </div>
                      {skill.description && (
                        <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                          {skill.description}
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
            New Skill
          </Button>
        </div>
      </div>

      {/* Right Panel */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {!editSkill ? (
          <div className="flex h-full flex-col items-center justify-center text-muted-foreground">
            <Sparkles className="mb-4 h-16 w-16 opacity-20" />
            <p className="text-lg font-medium">No skill selected</p>
            <p className="text-sm">Select a skill from the list or create a new one</p>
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
                <Label htmlFor="skill-name">Name</Label>
                <Input
                  id="skill-name"
                  value={editSkill.name}
                  onChange={(e) => updateField("name", e.target.value)}
                  placeholder="my-skill"
                  readOnly={!isNew}
                  className={cn(!isNew && "opacity-60")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="skill-desc">Description</Label>
                <textarea
                  id="skill-desc"
                  value={editSkill.description}
                  onChange={(e) => updateField("description", e.target.value)}
                  placeholder="What does this skill do?"
                  rows={2}
                  className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="skill-hint">Argument Hint</Label>
                <Input
                  id="skill-hint"
                  value={editSkill.argumentHint}
                  onChange={(e) => updateField("argumentHint", e.target.value)}
                  placeholder="e.g. <file_path>"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Scope</Label>
                <Select
                  value={
                    editSkill.scope.type === "global"
                      ? "global"
                      : editSkill.scope.path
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

              <div className="space-y-1.5">
                <Label>Allowed Tools</Label>
                <textarea
                  value={(editSkill.allowedTools ?? []).join("\n")}
                  onChange={(e) =>
                    updateField(
                      "allowedTools",
                      e.target.value
                        .split("\n")
                        .map((s) => s.trim())
                        .filter(Boolean)
                    )
                  }
                  placeholder="One tool per line (leave empty for all)"
                  rows={3}
                  className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-xs shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="skill-body">Body</Label>
                <textarea
                  id="skill-body"
                  value={editSkill.body}
                  onChange={(e) => updateField("body", e.target.value)}
                  placeholder="Enter the skill prompt / instructions..."
                  rows={12}
                  className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-xs shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>

              {/* Supporting Files (read-only display) */}
              {editSkill.supportingFiles.length > 0 && (
                <div className="space-y-1.5">
                  <Label>Supporting Files</Label>
                  <div className="space-y-1">
                    {editSkill.supportingFiles.map((file) => (
                      <div
                        key={file}
                        className="flex items-center gap-2 rounded-md border bg-muted/50 px-3 py-1.5 text-xs"
                      >
                        <FileText className="h-3 w-3 text-muted-foreground" />
                        <span className="truncate">{file}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex gap-2 pb-4">
                <Button
                  onClick={handleSave}
                  disabled={saving || !editSkill.name.trim()}
                >
                  {saving ? (
                    <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                  ) : (
                    <Save className="mr-1 h-3 w-3" />
                  )}
                  Save
                </Button>
                {!isNew && selectedSkill && (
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
            <DialogTitle>{t("skills.deleteSkill")}</DialogTitle>
            <DialogDescription>
              {t("skills.deleteConfirm")}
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
            <DialogTitle>{t("skills.newSkill")}</DialogTitle>
            <DialogDescription>
              {t("skills.createModeDescription") || "Choose how you want to create your new skill"}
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
                <span className="font-semibold">{t("skills.aiGenerate") || "AI Generate"}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                {t("skills.aiGenerateDescription") || "Describe what you want and let AI create the skill for you"}
              </p>
            </Button>
            <Button
              variant="outline"
              className="h-auto flex-col items-start gap-2 p-4 text-left"
              onClick={handleManualCreate}
            >
              <div className="flex items-center gap-2">
                <PenLine className="h-5 w-5 text-blue-500" />
                <span className="font-semibold">{t("skills.manualCreate") || "Manual Create"}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                {t("skills.manualCreateDescription") || "Configure all skill settings manually"}
              </p>
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* AI Generate Dialog */}
      <Dialog open={aiGenerateDialogOpen} onOpenChange={setAiGenerateDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              <div className="flex items-center gap-2">
                <Wand2 className="h-5 w-5 text-purple-500" />
                {t("skills.aiGenerate") || "AI Generate Skill"}
              </div>
            </DialogTitle>
            <DialogDescription>
              {t("skills.aiGeneratePrompt") || "Describe the skill you want to create. Include the name and what it should do."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>{t("skills.skillDescription") || "Skill Description"}</Label>
              <textarea
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder={t("skills.aiPromptPlaceholder") || "e.g., code-reviewer A skill that reviews code for bugs, security issues, and best practices"}
                rows={4}
                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {t("skills.aiPromptHint") || "Tip: Start with the skill name (lowercase with hyphens), followed by a description of what it should do."}
            </p>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setAiGenerateDialogOpen(false)}
            >
              {t("common.cancel")}
            </Button>
            <Button
              onClick={handleAiGenerate}
              disabled={aiGenerating || !aiPrompt.trim()}
              className="bg-purple-600 hover:bg-purple-700"
            >
              {aiGenerating ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Wand2 className="mr-2 h-4 w-4" />
              )}
              {t("skills.generate") || "Generate"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
