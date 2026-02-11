/**
 * AiGenerateDialog - Reusable AI generation dialog component
 * Used across Skills, Droids, Hooks, Commands, and Agents pages
 * 
 * Design:
 * - Default models come from droid's ~/.factory/settings.json (read-only)
 * - First model is selected by default
 * - "Add Model" option at the end allows adding custom models (stored in localStorage only)
 */

import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Wand2, Loader2, AlertCircle, Plus, Check, ChevronsUpDown, Eye, EyeOff, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { cn } from "@/lib/utils";
import { useDroidModels } from "@/hooks";
import { chatCompletion, type AIConfig, type AIProvider } from "@/lib/ai/client";
import { SYSTEM_PROMPTS, generateUserPrompt, parseAIResponse, type ConfigType } from "@/lib/ai/prompts";
import type { CustomModel, Provider } from "@/types";

// Map between AIProvider (client.ts) and Provider (types)
type LocalProvider = "openai" | "anthropic" | "generic";

function toProvider(p: LocalProvider): Provider {
  if (p === "generic") return "generic-chat-completion-api";
  return p;
}

function toAIProvider(p: Provider): AIProvider {
  if (p === "generic-chat-completion-api") return "generic";
  return p;
}

interface AiGenerateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  configType: ConfigType;
  onGenerated: (config: unknown) => void;
  title?: string;
  description?: string;
  placeholder?: string;
}

// Local model storage key
const LOCAL_MODELS_KEY = "droidmanager_local_models";

// Get locally added models from localStorage
function getLocalModels(): CustomModel[] {
  try {
    const stored = localStorage.getItem(LOCAL_MODELS_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

// Save locally added models to localStorage
function saveLocalModels(models: CustomModel[]) {
  localStorage.setItem(LOCAL_MODELS_KEY, JSON.stringify(models));
}

// Add a new local model
function addLocalModel(model: CustomModel) {
  const models = getLocalModels();
  models.push(model);
  saveLocalModels(models);
  return models;
}

export function AiGenerateDialog({
  open,
  onOpenChange,
  configType,
  onGenerated,
  title,
  description,
  placeholder,
}: AiGenerateDialogProps) {
  const { t } = useTranslation();
  const { data: droidModels = [], isLoading: loadingDroidModels } = useDroidModels();
  
  const [prompt, setPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  // Model selection state
  const [modelSelectorOpen, setModelSelectorOpen] = useState(false);
  const [selectedModelId, setSelectedModelId] = useState<string>("");
  const [localModels, setLocalModels] = useState<CustomModel[]>([]);
  
  // Add model form state
  const [showAddModel, setShowAddModel] = useState(false);
  const [newModel, setNewModel] = useState({
    displayName: "",
    model: "",
    baseUrl: "",
    apiKey: "",
    provider: "openai" as LocalProvider,
  });
  const [showApiKey, setShowApiKey] = useState(false);

  // Load local models on mount
  useEffect(() => {
    setLocalModels(getLocalModels());
  }, []);

  // Auto-select first model when droid models load
  useEffect(() => {
    if (!selectedModelId && droidModels.length > 0) {
      setSelectedModelId(droidModels[0].model);
    }
  }, [droidModels, selectedModelId]);

  // All available models (droid + local)
  const allModels = [...droidModels, ...localModels];

  // Get selected model object
  const selectedModel = allModels.find(m => m.model === selectedModelId);

  const configTypeNames: Record<ConfigType, string> = {
    skill: t("skills.title"),
    droid: t("droids.title"),
    hook: t("hooks.title"),
    command: t("commands.title"),
    agent: t("agents.title"),
  };

  const handleGenerate = async () => {
    if (!prompt.trim() || !selectedModel) return;
    
    setGenerating(true);
    setError(null);
    
    try {
      const config: AIConfig = {
        provider: toAIProvider(selectedModel.provider),
        baseUrl: selectedModel.baseUrl || "",
        apiKey: selectedModel.apiKey || "",
        model: selectedModel.model,
      };
      
      const systemPrompt = SYSTEM_PROMPTS[configType];
      const userPrompt = generateUserPrompt(configType, prompt);
      
      const response = await chatCompletion(config, [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ], { maxTokens: 4096 });
      
      const parsedConfig = parseAIResponse(response, configType);
      onGenerated(parsedConfig);
      onOpenChange(false);
      setPrompt("");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setGenerating(false);
    }
  };

  const handleAddModel = () => {
    if (!newModel.model.trim() || !newModel.baseUrl.trim() || !newModel.apiKey.trim()) {
      return;
    }

    const modelToAdd: CustomModel = {
      model: newModel.model,
      displayName: newModel.displayName || newModel.model,
      baseUrl: newModel.baseUrl,
      apiKey: newModel.apiKey,
      provider: toProvider(newModel.provider),
      id: `local:${newModel.model}-${Date.now()}`,
      index: localModels.length,
      maxOutputTokens: 4096,
      noImageSupport: false,
      supportsImages: true,
    };

    const updatedModels = addLocalModel(modelToAdd);
    setLocalModels(updatedModels);
    setSelectedModelId(modelToAdd.model);
    setShowAddModel(false);
    setNewModel({
      displayName: "",
      model: "",
      baseUrl: "",
      apiKey: "",
      provider: "openai",
    });
  };

  const handleTestConnection = async () => {
    if (!selectedModel) return;
    setTesting(true);
    setTestResult(null);
    try {
      const config: AIConfig = {
        provider: toAIProvider(selectedModel.provider),
        baseUrl: selectedModel.baseUrl || "",
        apiKey: selectedModel.apiKey || "",
        model: selectedModel.model,
      };

      const result = await chatCompletion(config, [
        { role: 'user', content: 'Say "OK" if you can hear me.' }
      ], { maxTokens: 10 });

      setTestResult({
        success: true,
        message: `Connection successful! AI replied: ${result.substring(0, 50)}${result.length > 50 ? '...' : ''}`,
      });
    } catch (err) {
      setTestResult({
        success: false,
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setTesting(false);
    }
  };

  const hasValidModel = !!selectedModel;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            <div className="flex items-center gap-2">
              <Wand2 className="h-5 w-5 text-purple-500" />
              {title || t("ai.generateTitle", { type: configTypeNames[configType] }) || `AI Generate ${configTypeNames[configType]}`}
            </div>
          </DialogTitle>
          <DialogDescription>
            {description || t("ai.generateDescription") || "Describe what you want to create and AI will generate it for you."}
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          {/* Model Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>{t("ai.selectModel") || "Select Model"}</Label>
              {selectedModel && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleTestConnection}
                  disabled={testing}
                  className="h-6 text-xs"
                >
                  {testing ? (
                    <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                  ) : (
                    <Zap className="mr-1 h-3 w-3" />
                  )}
                  {t("models.testConnection") || "Test"}
                </Button>
              )}
            </div>
            <Popover open={modelSelectorOpen} onOpenChange={setModelSelectorOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={modelSelectorOpen}
                  className="w-full justify-between"
                  disabled={loadingDroidModels}
                >
                  {loadingDroidModels ? (
                    <span className="text-muted-foreground">{t("common.loading") || "Loading..."}</span>
                  ) : selectedModel ? (
                    <span>{selectedModel.displayName || selectedModel.model}</span>
                  ) : (
                    <span className="text-muted-foreground">{t("ai.selectModelPlaceholder") || "Choose a model..."}</span>
                  )}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[400px] p-0" align="start">
                <Command>
                  <CommandInput placeholder={t("ai.searchModel") || "Search model..."} />
                  <CommandList>
                    <CommandEmpty>{t("ai.noModelFound") || "No model found."}</CommandEmpty>
                    
                    {/* Droid Models */}
                    {droidModels.length > 0 && (
                      <CommandGroup heading={t("ai.droidModels") || "Droid Models"}>
                        {droidModels.map((model: CustomModel) => (
                          <CommandItem
                            key={model.id || model.model}
                            value={model.model}
                            onSelect={() => {
                              setSelectedModelId(model.model);
                              setModelSelectorOpen(false);
                            }}
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                selectedModelId === model.model ? "opacity-100" : "opacity-0"
                              )}
                            />
                            <div className="flex flex-col">
                              <span>{model.displayName || model.model}</span>
                              <span className="text-xs text-muted-foreground">{model.baseUrl}</span>
                            </div>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    )}

                    {/* Local Models */}
                    {localModels.length > 0 && (
                      <>
                        <CommandSeparator />
                        <CommandGroup heading={t("ai.localModels") || "Local Models"}>
                          {localModels.map((model: CustomModel) => (
                            <CommandItem
                              key={model.id || model.model}
                              value={model.model}
                              onSelect={() => {
                                setSelectedModelId(model.model);
                                setModelSelectorOpen(false);
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  selectedModelId === model.model ? "opacity-100" : "opacity-0"
                                )}
                              />
                              <div className="flex flex-col">
                                <span>{model.displayName || model.model}</span>
                                <span className="text-xs text-muted-foreground">{model.baseUrl}</span>
                              </div>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </>
                    )}

                    {/* Add Model Option */}
                    <CommandSeparator />
                    <CommandGroup>
                      <CommandItem
                        onSelect={() => {
                          setModelSelectorOpen(false);
                          setShowAddModel(true);
                        }}
                      >
                        <Plus className="mr-2 h-4 w-4 text-purple-500" />
                        <span className="text-purple-500 font-medium">
                          {t("ai.addModel") || "Add Model..."}
                        </span>
                      </CommandItem>
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          {/* Add Model Form */}
          {showAddModel && (
            <div className="space-y-3 rounded-md border p-3 bg-muted/30">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium">{t("ai.addNewModel") || "Add New Model"}</Label>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAddModel(false)}
                >
                  {t("common.cancel")}
                </Button>
              </div>
              
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs">{t("ai.displayName") || "Display Name"}</Label>
                  <Input
                    value={newModel.displayName}
                    onChange={(e) => setNewModel({ ...newModel, displayName: e.target.value })}
                    placeholder="My Model"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{t("ai.modelId") || "Model ID"} *</Label>
                  <Input
                    value={newModel.model}
                    onChange={(e) => setNewModel({ ...newModel, model: e.target.value })}
                    placeholder="gpt-4o"
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">{t("ai.provider") || "Provider"}</Label>
                <Select
                  value={newModel.provider}
                  onValueChange={(v) => setNewModel({ ...newModel, provider: v as LocalProvider })}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="openai">OpenAI</SelectItem>
                    <SelectItem value="anthropic">Anthropic</SelectItem>
                    <SelectItem value="generic">Generic API</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">{t("ai.baseUrl") || "Base URL"} *</Label>
                <Input
                  value={newModel.baseUrl}
                  onChange={(e) => setNewModel({ ...newModel, baseUrl: e.target.value })}
                  placeholder="https://api.openai.com/v1"
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs">{t("ai.apiKey") || "API Key"} *</Label>
                <div className="relative">
                  <Input
                    type={showApiKey ? "text" : "password"}
                    value={newModel.apiKey}
                    onChange={(e) => setNewModel({ ...newModel, apiKey: e.target.value })}
                    placeholder="sk-..."
                    className="h-8 text-xs pr-8"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0 h-8 w-8"
                    onClick={() => setShowApiKey(!showApiKey)}
                  >
                    {showApiKey ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  </Button>
                </div>
              </div>

              <Button
                size="sm"
                onClick={handleAddModel}
                disabled={!newModel.model.trim() || !newModel.baseUrl.trim() || !newModel.apiKey.trim()}
                className="w-full"
              >
                <Plus className="mr-1 h-3 w-3" />
                {t("ai.addModel") || "Add Model"}
              </Button>

              <p className="text-[10px] text-muted-foreground">
                {t("ai.localModelNote") || "This model will be saved locally and won't affect droid settings."}
              </p>
            </div>
          )}
          
          {/* Prompt Input */}
          <div className="space-y-2">
            <Label>{t("ai.description") || "Description"}</Label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={placeholder || t("ai.promptPlaceholder") || "Describe what you want to create..."}
              rows={4}
              className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>
          
          {/* Error Display */}
          {error && (
            <div className="flex items-start gap-2 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Test Result Display */}
          {testResult && (
            <div className={`flex items-start gap-2 rounded-md border p-3 text-sm ${
              testResult.success
                ? 'border-green-500/50 bg-green-500/10 text-green-600 dark:text-green-400'
                : 'border-destructive/50 bg-destructive/10 text-destructive'
            }`}>
              {testResult.success ? (
                <Check className="h-4 w-4 mt-0.5 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              )}
              <div className="flex-1">
                <p className="font-medium">{testResult.success ? 'Test Successful' : 'Test Failed'}</p>
                <p className="text-xs opacity-80">{testResult.message}</p>
              </div>
            </div>
          )}

          {/* No Model Warning */}
          {!hasValidModel && !loadingDroidModels && allModels.length === 0 && (
            <p className="text-xs text-muted-foreground">
              {t("ai.noModelsConfigured") || "No models configured. Click 'Add Model' to add one."}
            </p>
          )}
        </div>
        
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button
            onClick={handleGenerate}
            disabled={generating || !prompt.trim() || !hasValidModel}
            className="bg-purple-600 hover:bg-purple-700"
          >
            {generating ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Wand2 className="mr-2 h-4 w-4" />
            )}
            {t("ai.generate") || "Generate"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
