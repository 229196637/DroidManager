/**
 * ModelSelector - A dropdown component for selecting models
 * Shows built-in models and BYOK (custom) models from settings
 */

import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, ChevronsUpDown, Sparkles, Zap, Brain, Server } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { useModels } from "@/hooks";
import type { CustomModel } from "@/types";

// Built-in model definitions
interface BuiltInModel {
  id: string;
  name: string;
  provider: "anthropic" | "openai" | "google";
  tier: "fast" | "balanced" | "powerful";
}

const BUILT_IN_MODELS: BuiltInModel[] = [
  // Anthropic
  { id: "claude-sonnet-4-5-20250929", name: "Claude Sonnet 4.5", provider: "anthropic", tier: "balanced" },
  { id: "claude-opus-4-5-20251101", name: "Claude Opus 4.5", provider: "anthropic", tier: "powerful" },
  { id: "claude-haiku-3-5-20250929", name: "Claude Haiku 3.5", provider: "anthropic", tier: "fast" },
  // OpenAI
  { id: "gpt-4o", name: "GPT-4o", provider: "openai", tier: "balanced" },
  { id: "gpt-4o-mini", name: "GPT-4o Mini", provider: "openai", tier: "fast" },
  { id: "o1", name: "o1", provider: "openai", tier: "powerful" },
  { id: "o1-mini", name: "o1 Mini", provider: "openai", tier: "balanced" },
  // Google
  { id: "gemini-2.0-flash", name: "Gemini 2.0 Flash", provider: "google", tier: "fast" },
  { id: "gemini-1.5-pro", name: "Gemini 1.5 Pro", provider: "google", tier: "balanced" },
];

const PROVIDER_COLORS: Record<string, string> = {
  anthropic: "text-orange-400 bg-orange-400/10",
  openai: "text-green-400 bg-green-400/10",
  google: "text-blue-400 bg-blue-400/10",
  "generic-chat-completion-api": "text-purple-400 bg-purple-400/10",
};

const TIER_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  fast: Zap,
  balanced: Sparkles,
  powerful: Brain,
};

interface ModelSelectorProps {
  value: string;
  onChange: (value: string) => void;
  includeInherit?: boolean;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

export function ModelSelector({
  value,
  onChange,
  includeInherit = true,
  placeholder,
  disabled = false,
  className,
}: ModelSelectorProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { data: customModels = [] } = useModels();

  const resolvedPlaceholder = placeholder || t("modelSelector.placeholder");

  // Get display name for current value
  const displayName = useMemo(() => {
    if (!value) return resolvedPlaceholder;
    if (value === "inherit") return t("modelSelector.inheritFromParent");
    
    // Check built-in models
    const builtIn = BUILT_IN_MODELS.find((m) => m.id === value);
    if (builtIn) return builtIn.name;
    
    // Check custom models (with custom: prefix)
    if (value.startsWith("custom:")) {
      const modelId = value.replace("custom:", "");
      const custom = customModels.find((m: CustomModel) => m.model === modelId);
      if (custom) return custom.displayName || custom.model;
    }
    
    // Check custom models (without prefix)
    const custom = customModels.find((m: CustomModel) => m.model === value);
    if (custom) return custom.displayName || custom.model;
    
    return value;
  }, [value, customModels, resolvedPlaceholder, t]);

  const handleSelect = (selectedValue: string) => {
    onChange(selectedValue);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn("w-full justify-between", className)}
        >
          <span className="truncate">{displayName}</span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[400px] p-0" align="start">
        <Command>
          <CommandInput placeholder={t("modelSelector.searchPlaceholder")} />
          <CommandList>
            <CommandEmpty>{t("modelSelector.noModelFound")}</CommandEmpty>
            
            {/* Inherit option */}
            {includeInherit && (
              <CommandGroup heading={t("modelSelector.special")}>
                <CommandItem
                  value="inherit"
                  onSelect={() => handleSelect("inherit")}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value === "inherit" ? "opacity-100" : "opacity-0"
                    )}
                  />
                  <div className="flex items-center gap-2">
                    <Server className="h-4 w-4 text-muted-foreground" />
                    <span>{t("modelSelector.inheritFromParent")}</span>
                  </div>
                  <Badge variant="secondary" className="ml-auto text-[10px]">
                    {t("modelSelector.default")}
                  </Badge>
                </CommandItem>
              </CommandGroup>
            )}

            <CommandSeparator />

            {/* Built-in Anthropic models */}
            <CommandGroup heading={t("modelSelector.providerAnthropic")}>
              {BUILT_IN_MODELS.filter((m) => m.provider === "anthropic").map((model) => {
                const TierIcon = TIER_ICONS[model.tier];
                return (
                  <CommandItem
                    key={model.id}
                    value={model.id}
                    onSelect={() => handleSelect(model.id)}
                  >
                    <Check
                      className={cn(
                        "mr-2 h-4 w-4",
                        value === model.id ? "opacity-100" : "opacity-0"
                      )}
                    />
                    <div className="flex items-center gap-2 flex-1">
                      <TierIcon className="h-4 w-4 text-orange-400" />
                      <span>{model.name}</span>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn("text-[10px]", PROVIDER_COLORS.anthropic)}
                    >
                      {model.tier}
                    </Badge>
                  </CommandItem>
                );
              })}
            </CommandGroup>

            {/* Built-in OpenAI models */}
            <CommandGroup heading={t("modelSelector.providerOpenAI")}>
              {BUILT_IN_MODELS.filter((m) => m.provider === "openai").map((model) => {
                const TierIcon = TIER_ICONS[model.tier];
                return (
                  <CommandItem
                    key={model.id}
                    value={model.id}
                    onSelect={() => handleSelect(model.id)}
                  >
                    <Check
                      className={cn(
                        "mr-2 h-4 w-4",
                        value === model.id ? "opacity-100" : "opacity-0"
                      )}
                    />
                    <div className="flex items-center gap-2 flex-1">
                      <TierIcon className="h-4 w-4 text-green-400" />
                      <span>{model.name}</span>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn("text-[10px]", PROVIDER_COLORS.openai)}
                    >
                      {model.tier}
                    </Badge>
                  </CommandItem>
                );
              })}
            </CommandGroup>

            {/* Built-in Google models */}
            <CommandGroup heading={t("modelSelector.providerGoogle")}>
              {BUILT_IN_MODELS.filter((m) => m.provider === "google").map((model) => {
                const TierIcon = TIER_ICONS[model.tier];
                return (
                  <CommandItem
                    key={model.id}
                    value={model.id}
                    onSelect={() => handleSelect(model.id)}
                  >
                    <Check
                      className={cn(
                        "mr-2 h-4 w-4",
                        value === model.id ? "opacity-100" : "opacity-0"
                      )}
                    />
                    <div className="flex items-center gap-2 flex-1">
                      <TierIcon className="h-4 w-4 text-blue-400" />
                      <span>{model.name}</span>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn("text-[10px]", PROVIDER_COLORS.google)}
                    >
                      {model.tier}
                    </Badge>
                  </CommandItem>
                );
              })}
            </CommandGroup>

            {/* Custom BYOK models */}
            {customModels.length > 0 && (
              <>
                <CommandSeparator />
                <CommandGroup heading={t("modelSelector.customModels")}>
                  {customModels.map((model: CustomModel, idx: number) => (
                    <CommandItem
                      key={model.model + idx}
                      value={`custom:${model.model}`}
                      onSelect={() => handleSelect(`custom:${model.model}`)}
                    >
                      <Check
                        className={cn(
                          "mr-2 h-4 w-4",
                          value === `custom:${model.model}` ? "opacity-100" : "opacity-0"
                        )}
                      />
                      <div className="flex items-center gap-2 flex-1">
                        <Server className="h-4 w-4 text-purple-400" />
                        <span>{model.displayName || model.model}</span>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn("text-[10px]", PROVIDER_COLORS[model.provider] || PROVIDER_COLORS["generic-chat-completion-api"])}
                      >
                        {model.provider}
                      </Badge>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
