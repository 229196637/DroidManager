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
import type { HookCommand, HookMatcher, HooksConfig, ConfigScope, HookEventName } from "@/types";

interface HookEventInfo {
  name: HookEventName;
  label: string;
  description: string;
}

const HOOK_EVENT_INFO: HookEventInfo[] = [
  { name: "PreToolUse", label: "Pre Tool Use", description: "Triggered before a tool executes" },
  { name: "PostToolUse", label: "Post Tool Use", description: "Triggered after a tool executes" },
  { name: "Notification", label: "Notification", description: "Triggered on notifications" },
  { name: "UserPromptSubmit", label: "User Prompt Submit", description: "Triggered when user submits a prompt" },
  { name: "Stop", label: "Stop", description: "Triggered when execution stops" },
  { name: "SubagentStop", label: "Subagent Stop", description: "Triggered when a subagent stops" },
  { name: "PreCompact", label: "Pre Compact", description: "Triggered before context compaction" },
  { name: "SessionStart", label: "Session Start", description: "Triggered when a session begins" },
  { name: "SessionEnd", label: "Session End", description: "Triggered when a session ends" },
];

function createBlankHookCommand(): HookCommand {
  return {
    type: "command",
    command: "",
  };
}

function createBlankMatcher(): HookMatcher {
  return {
    hooks: [createBlankHookCommand()],
  };
}

export default function HooksPage() {
  const { projects } = useProjectStore();

  const [scope, setScope] = useState<ConfigScope>({ type: "global" });
  const [hooksConfig, setHooksConfig] = useState<HooksConfig>({});
  const [hooksDisabled, setHooksDisabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadHooks = async (targetScope: ConfigScope) => {
    setLoading(true);
    setError(null);
    try {
      const [config, disabled] = await Promise.all([
        invoke<HooksConfig>("get_hooks", { scope: targetScope }),
        invoke<boolean>("get_hooks_disabled"),
      ]);
      setHooksConfig(config);
      setHooksDisabled(disabled);
    } catch (err) {
      setError(String(err));
      setHooksConfig({});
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
      await invoke("save_hooks", { scope, hooks: hooksConfig });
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

  // Get matchers for a specific event
  const getMatchers = (eventName: HookEventName): HookMatcher[] => {
    return hooksConfig[eventName] ?? [];
  };

  // Add a new matcher to an event
  const addMatcher = (eventName: HookEventName) => {
    const currentMatchers = getMatchers(eventName);
    setHooksConfig({
      ...hooksConfig,
      [eventName]: [...currentMatchers, createBlankMatcher()],
    });
  };

  // Remove a matcher from an event
  const removeMatcher = (eventName: HookEventName, matcherIndex: number) => {
    const currentMatchers = getMatchers(eventName);
    const newMatchers = currentMatchers.filter((_, i) => i !== matcherIndex);
    if (newMatchers.length === 0) {
      const newConfig = { ...hooksConfig };
      delete newConfig[eventName];
      setHooksConfig(newConfig);
    } else {
      setHooksConfig({
        ...hooksConfig,
        [eventName]: newMatchers,
      });
    }
  };

  // Update a matcher's pattern
  const updateMatcherPattern = (eventName: HookEventName, matcherIndex: number, pattern: string | undefined) => {
    const currentMatchers = getMatchers(eventName);
    const newMatchers = currentMatchers.map((m, i) =>
      i === matcherIndex ? { ...m, matcher: pattern } : m
    );
    setHooksConfig({
      ...hooksConfig,
      [eventName]: newMatchers,
    });
  };

  // Add a hook command to a matcher
  const addHookCommand = (eventName: HookEventName, matcherIndex: number) => {
    const currentMatchers = getMatchers(eventName);
    const newMatchers = currentMatchers.map((m, i) =>
      i === matcherIndex ? { ...m, hooks: [...m.hooks, createBlankHookCommand()] } : m
    );
    setHooksConfig({
      ...hooksConfig,
      [eventName]: newMatchers,
    });
  };

  // Remove a hook command from a matcher
  const removeHookCommand = (eventName: HookEventName, matcherIndex: number, hookIndex: number) => {
    const currentMatchers = getMatchers(eventName);
    const newMatchers = currentMatchers.map((m, i) => {
      if (i !== matcherIndex) return m;
      const newHooks = m.hooks.filter((_, hi) => hi !== hookIndex);
      return { ...m, hooks: newHooks };
    });
    // Remove matcher if no hooks left
    const filteredMatchers = newMatchers.filter(m => m.hooks.length > 0);
    if (filteredMatchers.length === 0) {
      const newConfig = { ...hooksConfig };
      delete newConfig[eventName];
      setHooksConfig(newConfig);
    } else {
      setHooksConfig({
        ...hooksConfig,
        [eventName]: filteredMatchers,
      });
    }
  };

  // Update a hook command
  const updateHookCommand = (
    eventName: HookEventName,
    matcherIndex: number,
    hookIndex: number,
    updates: Partial<HookCommand>
  ) => {
    const currentMatchers = getMatchers(eventName);
    const newMatchers = currentMatchers.map((m, i) => {
      if (i !== matcherIndex) return m;
      const newHooks = m.hooks.map((h, hi) =>
        hi === hookIndex ? { ...h, ...updates } : h
      );
      return { ...m, hooks: newHooks };
    });
    setHooksConfig({
      ...hooksConfig,
      [eventName]: newMatchers,
    });
  };

  // Count total hooks for an event
  const countHooks = (eventName: HookEventName): number => {
    const matchers = getMatchers(eventName);
    return matchers.reduce((sum, m) => sum + m.hooks.length, 0);
  };

  const scopeValue = scope.type === "global" ? "global" : scope.path;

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
              value={scopeValue}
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
            {HOOK_EVENT_INFO.map((eventInfo) => {
              const matchers = getMatchers(eventInfo.name);
              const hookCount = countHooks(eventInfo.name);
              return (
                <AccordionItem
                  key={eventInfo.name}
                  value={eventInfo.name}
                  className="rounded-lg border px-4"
                >
                  <AccordionTrigger className="hover:no-underline">
                    <div className="flex items-center gap-3">
                      <Webhook className="h-4 w-4 text-muted-foreground" />
                      <div className="text-left">
                        <span className="font-medium">{eventInfo.label}</span>
                        <p className="text-xs font-normal text-muted-foreground">
                          {eventInfo.description}
                        </p>
                      </div>
                      {hookCount > 0 && (
                        <Badge variant="secondary" className="ml-2 text-[10px]">
                          {hookCount}
                        </Badge>
                      )}
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-3 pb-2">
                      {matchers.length === 0 ? (
                        <p className="py-4 text-center text-sm text-muted-foreground">
                          No hooks configured for this event
                        </p>
                      ) : (
                        matchers.map((matcher, matcherIdx) => (
                          <Card key={matcherIdx}>
                            <CardHeader className="pb-3">
                              <div className="flex items-center justify-between">
                                <CardTitle className="text-xs font-medium text-muted-foreground">
                                  Matcher #{matcherIdx + 1}
                                </CardTitle>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6"
                                  onClick={() => removeMatcher(eventInfo.name, matcherIdx)}
                                >
                                  <X className="h-3 w-3" />
                                </Button>
                              </div>
                            </CardHeader>
                            <CardContent className="space-y-3">
                              {/* Matcher Pattern */}
                              <div className="space-y-1.5">
                                <Label className="text-xs">Matcher Pattern (optional)</Label>
                                <Input
                                  value={matcher.matcher ?? ""}
                                  onChange={(e) =>
                                    updateMatcherPattern(
                                      eventInfo.name,
                                      matcherIdx,
                                      e.target.value || undefined
                                    )
                                  }
                                  placeholder="e.g. Read, Edit, *.ts (leave empty to match all)"
                                  className="h-8 font-mono text-xs"
                                />
                              </div>

                              <Separator />

                              {/* Hook Commands */}
                              <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                  <Label className="text-xs">Commands</Label>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-6 text-[10px]"
                                    onClick={() => addHookCommand(eventInfo.name, matcherIdx)}
                                  >
                                    <Plus className="mr-1 h-2.5 w-2.5" />
                                    Add Command
                                  </Button>
                                </div>

                                {matcher.hooks.map((hook, hookIdx) => (
                                  <div
                                    key={hookIdx}
                                    className="flex items-start gap-2 rounded-md border bg-muted/30 p-2"
                                  >
                                    <div className="flex-1 space-y-2">
                                      <div className="flex gap-2">
                                        <div className="w-24">
                                          <Label className="text-[10px] text-muted-foreground">
                                            Type
                                          </Label>
                                          <Select
                                            value={hook.type}
                                            onValueChange={(v) =>
                                              updateHookCommand(eventInfo.name, matcherIdx, hookIdx, {
                                                type: v,
                                              })
                                            }
                                          >
                                            <SelectTrigger className="h-7 text-xs">
                                              <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                              <SelectItem value="command">command</SelectItem>
                                              <SelectItem value="url">url</SelectItem>
                                            </SelectContent>
                                          </Select>
                                        </div>
                                        <div className="flex-1">
                                          <Label className="text-[10px] text-muted-foreground">
                                            Command
                                          </Label>
                                          <Input
                                            value={hook.command}
                                            onChange={(e) =>
                                              updateHookCommand(eventInfo.name, matcherIdx, hookIdx, {
                                                command: e.target.value,
                                              })
                                            }
                                            placeholder="e.g. echo 'hook fired' or https://..."
                                            className="h-7 font-mono text-xs"
                                          />
                                        </div>
                                        <div className="w-20">
                                          <Label className="text-[10px] text-muted-foreground">
                                            Timeout
                                          </Label>
                                          <Input
                                            type="number"
                                            value={hook.timeout ?? ""}
                                            onChange={(e) =>
                                              updateHookCommand(eventInfo.name, matcherIdx, hookIdx, {
                                                timeout: e.target.value
                                                  ? parseInt(e.target.value)
                                                  : undefined,
                                              })
                                            }
                                            placeholder="ms"
                                            className="h-7 text-xs"
                                          />
                                        </div>
                                      </div>
                                    </div>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-6 w-6 mt-4"
                                      onClick={() =>
                                        removeHookCommand(eventInfo.name, matcherIdx, hookIdx)
                                      }
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </Button>
                                  </div>
                                ))}
                              </div>
                            </CardContent>
                          </Card>
                        ))
                      )}

                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={() => addMatcher(eventInfo.name)}
                      >
                        <Plus className="mr-1 h-3 w-3" />
                        Add Matcher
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
