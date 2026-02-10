/**
 * AiGenerateDialog - Reusable AI generation dialog component
 * Used across Skills, Droids, Hooks, Commands, and Agents pages
 */

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Wand2, Loader2, AlertCircle, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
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
import { useModels } from "@/hooks";
import { chatCompletion, type AIConfig, type AIProvider } from "@/lib/ai/client";
import { SYSTEM_PROMPTS, generateUserPrompt, parseAIResponse, type ConfigType } from "@/lib/ai/prompts";
import type { CustomModel } from "@/types";

interface AiGenerateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  configType: ConfigType;
  onGenerated: (config: unknown) => void;
  title?: string;
  description?: string;
  placeholder?: string;
}

// Get AI config from localStorage
function getStoredAiConfig(): Partial<AIConfig> | null {
  try {
    const stored = localStorage.getItem("ai_config");
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
}

// Save AI config to localStorage
function saveAiConfig(config: Partial<AIConfig>) {
  localStorage.setItem("ai_config", JSON.stringify(config));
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
  const { data: models = [] } = useModels();
  
  const [prompt, setPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showConfig, setShowConfig] = useState(false);
  
  // AI Config state
  const storedConfig = getStoredAiConfig();
  const [provider, setProvider] = useState<AIProvider>(storedConfig?.provider || "openai");
  const [baseUrl, setBaseUrl] = useState(storedConfig?.baseUrl || "");
  const [apiKey, setApiKey] = useState(storedConfig?.apiKey || "");
  const [selectedModel, setSelectedModel] = useState(storedConfig?.model || "");
  const [useByokModel, setUseByokModel] = useState(false);
  const [byokModelId, setByokModelId] = useState("");

  const configTypeNames: Record<ConfigType, string> = {
    skill: t("skills.title"),
    droid: t("droids.title"),
    hook: t("hooks.title"),
    command: t("commands.title"),
    agent: t("agents.title"),
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    
    setGenerating(true);
    setError(null);
    
    try {
      let config: AIConfig;
      
      if (useByokModel && byokModelId) {
        // Use BYOK model from Models page
        const byokModel = models.find((m: CustomModel) => m.model === byokModelId);
        if (!byokModel) {
          throw new Error(t("ai.modelNotFound") || "Selected model not found");
        }
        config = {
          provider: byokModel.provider as AIProvider,
          baseUrl: byokModel.baseUrl || "",
          apiKey: byokModel.apiKey || "",
          model: byokModel.model,
        };
      } else {
        // Use custom config
        if (!apiKey) {
          throw new Error(t("ai.apiKeyRequired") || "API Key is required");
        }
        config = {
          provider,
          baseUrl,
          apiKey,
          model: selectedModel || getDefaultModel(provider),
        };
        // Save config for future use
        saveAiConfig({ provider, baseUrl, model: selectedModel });
      }
      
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

  const getDefaultModel = (p: AIProvider): string => {
    switch (p) {
      case "anthropic":
        return "claude-sonnet-4-20250514";
      case "openai":
        return "gpt-4o";
      default:
        return "";
    }
  };

  const hasValidConfig = useByokModel ? !!byokModelId : !!apiKey;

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
          {/* AI Config Toggle */}
          <div className="flex items-center justify-between">
            <Label className="text-sm text-muted-foreground">
              {t("ai.modelConfig") || "Model Configuration"}
            </Label>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowConfig(!showConfig)}
            >
              <Settings2 className="h-4 w-4 mr-1" />
              {showConfig ? t("common.close") : t("ai.configure") || "Configure"}
            </Button>
          </div>
          
          {/* AI Config Panel */}
          {showConfig && (
            <div className="space-y-3 rounded-md border p-3 bg-muted/30">
              {/* Use BYOK Model Toggle */}
              {models.length > 0 && (
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="use-byok"
                    checked={useByokModel}
                    onChange={(e) => setUseByokModel(e.target.checked)}
                    className="rounded"
                  />
                  <Label htmlFor="use-byok" className="text-sm">
                    {t("ai.useByokModel") || "Use model from Models page"}
                  </Label>
                </div>
              )}
              
              {useByokModel ? (
                <div className="space-y-1.5">
                  <Label className="text-xs">{t("ai.selectModel") || "Select Model"}</Label>
                  <Select value={byokModelId} onValueChange={setByokModelId}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder={t("ai.selectModelPlaceholder") || "Choose a model..."} />
                    </SelectTrigger>
                    <SelectContent>
                      {models.map((m: CustomModel) => (
                        <SelectItem key={m.model} value={m.model}>
                          {m.displayName || m.model}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-xs">{t("ai.provider") || "Provider"}</Label>
                      <Select value={provider} onValueChange={(v) => setProvider(v as AIProvider)}>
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
                      <Label className="text-xs">{t("ai.model") || "Model"}</Label>
                      <input
                        type="text"
                        value={selectedModel}
                        onChange={(e) => setSelectedModel(e.target.value)}
                        placeholder={getDefaultModel(provider)}
                        className="h-8 w-full rounded-md border px-2 text-xs"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">{t("ai.baseUrl") || "Base URL"} ({t("common.optional") || "optional"})</Label>
                    <input
                      type="text"
                      value={baseUrl}
                      onChange={(e) => setBaseUrl(e.target.value)}
                      placeholder="https://api.openai.com/v1"
                      className="h-8 w-full rounded-md border px-2 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">{t("ai.apiKey") || "API Key"} *</Label>
                    <input
                      type="password"
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder="sk-..."
                      className="h-8 w-full rounded-md border px-2 text-xs"
                    />
                  </div>
                </>
              )}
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
          
          {/* Config Warning */}
          {!hasValidConfig && !showConfig && (
            <p className="text-xs text-muted-foreground">
              {t("ai.configRequired") || "Click 'Configure' to set up your AI model before generating."}
            </p>
          )}
        </div>
        
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button
            onClick={handleGenerate}
            disabled={generating || !prompt.trim() || !hasValidConfig}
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
