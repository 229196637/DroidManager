import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Webhook,
  Plus,
  Trash2,
  Save,
  Loader2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useProjectStore } from "@/stores/projectStore";
import type { HookCommand, HookEventType, HookMatcher, HooksConfig, ConfigScope } from "@/types";

const HOOK_EVENT_TYPES: { value: HookEventType; label: string; description: string }[] = [
  { value: "on-session-start", label: "Session Start", description: "Triggered when a session begins" },
  { value: "on-session-end", label: "Session End", description: "Triggered when a session ends" },
  { value: "on-tool-start", label: "Tool Start", description: "Triggered before a tool executes" },
  { value: "on-tool-end", label: "Tool End", description: "Triggered after a tool executes" },
  { value: "on-model-output", label: "Model Output", description: "Triggered when model produces output" },
  { value: "on-model-error", label: "Model Error", description: "Triggered on model errors" },
  { value: "on-subagent-start", label: "Subagent Start", description: "Triggered when a subagent starts" },
  { value: "on-subagent-end", label: "Subagent End", description: "Triggered when a subagent ends" },
  { value: "on-file-change", label: "File Change", description: "Triggered when a file is modified" },
];

function createBlankHook(event: HookEventType): HookCommand {
  return {
    event,
    matcher: null,
    command: "",
    description: "",
  };
}

export default function HooksPage() {
  const { projects } = useProjectStore();

  const [scope, setScope] = useState<ConfigScope>({ type: "global" });
  const [hooks, setHooks] = useState<HookCommand[]>([]);
  const [hooksDisabled, setHooksDisabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadHooks = async (target_scope: ConfigScope) => {
    setLoading(true);
    setError(null);
    try {
      const [config, disabled] = await Promise.all([
        invoke<HooksConfig>("get_hooks", { scope: target_scope }),
        invoke<boolean>("get_hooks_disabled"),
      ]);
      setHooks(config.hooks);
      setHooksDisabled(disabled);
    } catch (err) {
      setError(String(err));
      setHooks([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHooks(scope);
  }, [scope]);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const config: HooksConfig = {
        hooks,
        scope,
        filePath: "",
      };
      await invoke("save_hooks", { scope, hooks: config });
      await invoke("set_hooks_disabled", { disabled: hooksDisabled });
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleDisabled = async (disabled: boolean) => {
    setHooksDisabled(disabled);
    try {
      await invoke("set_hooks_disabled", { disabled });
    } catch (err) {
      setError(String(err));
    }
  };

  const hooks_by_event = (event: HookEventType): HookCommand[] => {
    return hooks.filter((h) => h.event === event);
  };

  const addHook = (event: HookEventType) => {
    setHooks([...hooks, createBlankHook(event)]);
  };

  const removeHook = (index: number) => {
    setHooks(hooks.filter((_, i) => i !== index));
  };

  const updateHook = (index: number, updates: Partial<HookCommand>) => {
    setHooks(
      hooks.map((h, i) => (i === index ? { ...h, ...updates } : h))
    );
  };

  const updateMatcher = (index: number, matcher: HookMatcher | null) => {
    updateHook(index, { matcher });
  };

  const getGlobalIndex = (event: HookEventType, local_index: number): number => {
    let count = 0;
    for (let i = 0; i < hooks.length; i++) {
      if (hooks[i].event === event) {
        if (count === local_index) return i;
        count++;
      }
    }
    return -1;
  };

  const scope_value = scope.type === "global" ? "global" : scope.path;

  return (
    <ScrollArea className="h-full">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Hooks</h1>
            <p className="text-muted-foreground">
              Configure event-driven hook commands
            </p>
          </div>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Save Hooks
          </Button>
        </div>

        {error && (
          <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </div>
        )}

        {/* Controls */}
        <div className="flex items-center gap-4">
          <div className="space-y-1.5">
            <Label>Scope</Label>
            <Select
              value={scope_value}
              onValueChange={(v) => {
                if (v === "global") {
                  setScope({ type: "global" });
                } else {
                  setScope({ type: "project", path: v });
                }
              }}
            >
              <SelectTrigger className="w-[200px]">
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

          <div className="flex items-center gap-2 pt-6">
            <Switch
              id="hooks-disabled"
              checked={hooksDisabled}
              onCheckedChange={handleToggleDisabled}
            />
            <Label htmlFor="hooks-disabled" className="text-sm">
              Disable all hooks globally
            </Label>
          </div>
        </div>

        {hooksDisabled && (
          <div className="rounded-md border border-yellow-500/30 bg-yellow-500/10 p-3 text-sm text-yellow-400">
            All hooks are currently disabled globally. Toggle the switch above to
            re-enable them.
          </div>
        )}

        <Separator />

        {/* Event Accordions */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <Accordion type="multiple" className="space-y-2">
            {HOOK_EVENT_TYPES.map((event_type) => {
              const event_hooks = hooks_by_event(event_type.value);
              return (
                <AccordionItem
                  key={event_type.value}
                  value={event_type.value}
                  className="rounded-lg border px-4"
                >
                  <AccordionTrigger className="hover:no-underline">
                    <div className="flex items-center gap-3">
                      <Webhook className="h-4 w-4 text-muted-foreground" />
                      <div className="text-left">
                        <span className="font-medium">{event_type.label}</span>
                        <p className="text-xs font-normal text-muted-foreground">
                          {event_type.description}
                        </p>
                      </div>
                      {event_hooks.length > 0 && (
                        <Badge variant="secondary" className="ml-2 text-[10px]">
                          {event_hooks.length}
                        </Badge>
                      )}
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-3 pb-2">
                      {event_hooks.length === 0 ? (
                        <p className="py-4 text-center text-sm text-muted-foreground">
                          No hooks configured for this event
                        </p>
                      ) : (
                        event_hooks.map((hook, local_idx) => {
                          const global_idx = getGlobalIndex(
                            event_type.value,
                            local_idx
                          );
                          return (
                            <Card key={local_idx}>
                              <CardHeader className="pb-3">
                                <div className="flex items-center justify-between">
                                  <CardTitle className="text-xs font-medium text-muted-foreground">
                                    Hook #{local_idx + 1}
                                  </CardTitle>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6"
                                    onClick={() => removeHook(global_idx)}
                                  >
                                    <X className="h-3 w-3" />
                                  </Button>
                                </div>
                              </CardHeader>
                              <CardContent className="space-y-3">
                                <div className="space-y-1.5">
                                  <Label className="text-xs">Command</Label>
                                  <Input
                                    value={hook.command}
                                    onChange={(e) =>
                                      updateHook(global_idx, {
                                        command: e.target.value,
                                      })
                                    }
                                    placeholder="e.g. echo 'hook fired'"
                                    className="h-8 font-mono text-xs"
                                  />
                                </div>

                                <div className="space-y-1.5">
                                  <Label className="text-xs">Description</Label>
                                  <Input
                                    value={hook.description}
                                    onChange={(e) =>
                                      updateHook(global_idx, {
                                        description: e.target.value,
                                      })
                                    }
                                    placeholder="Optional description"
                                    className="h-8 text-xs"
                                  />
                                </div>

                                {/* Matcher */}
                                <div className="space-y-1.5">
                                  <div className="flex items-center justify-between">
                                    <Label className="text-xs">Matcher (optional)</Label>
                                    {hook.matcher ? (
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-5 text-[10px]"
                                        onClick={() =>
                                          updateMatcher(global_idx, null)
                                        }
                                      >
                                        <Trash2 className="mr-1 h-2.5 w-2.5" />
                                        Remove
                                      </Button>
                                    ) : (
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-5 text-[10px]"
                                        onClick={() =>
                                          updateMatcher(global_idx, {})
                                        }
                                      >
                                        <Plus className="mr-1 h-2.5 w-2.5" />
                                        Add
                                      </Button>
                                    )}
                                  </div>
                                  {hook.matcher && (
                                    <div className="grid gap-2 rounded-md border bg-muted/30 p-2 md:grid-cols-3">
                                      <div>
                                        <Label className="text-[10px] text-muted-foreground">
                                          Tool Name
                                        </Label>
                                        <Input
                                          value={hook.matcher.toolName ?? ""}
                                          onChange={(e) =>
                                            updateMatcher(global_idx, {
                                              ...hook.matcher,
                                              toolName:
                                                e.target.value || undefined,
                                            })
                                          }
                                          placeholder="*"
                                          className="h-7 text-xs"
                                        />
                                      </div>
                                      <div>
                                        <Label className="text-[10px] text-muted-foreground">
                                          File Path
                                        </Label>
                                        <Input
                                          value={hook.matcher.filePath ?? ""}
                                          onChange={(e) =>
                                            updateMatcher(global_idx, {
                                              ...hook.matcher,
                                              filePath:
                                                e.target.value || undefined,
                                            })
                                          }
                                          placeholder="*.ts"
                                          className="h-7 text-xs"
                                        />
                                      </div>
                                      <div>
                                        <Label className="text-[10px] text-muted-foreground">
                                          Error Type
                                        </Label>
                                        <Input
                                          value={hook.matcher.errorType ?? ""}
                                          onChange={(e) =>
                                            updateMatcher(global_idx, {
                                              ...hook.matcher,
                                              errorType:
                                                e.target.value || undefined,
                                            })
                                          }
                                          placeholder="*"
                                          className="h-7 text-xs"
                                        />
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </CardContent>
                            </Card>
                          );
                        })
                      )}

                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={() => addHook(event_type.value)}
                      >
                        <Plus className="mr-1 h-3 w-3" />
                        Add Hook
                      </Button>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              );
            })}
          </Accordion>
        )}
      </div>
    </ScrollArea>
  );
}
