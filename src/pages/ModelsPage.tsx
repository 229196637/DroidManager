import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Brain,
  Plus,
  Trash2,
  Save,
  Loader2,
  Eye,
  EyeOff,
  CheckCircle2,
  XCircle,
  Zap,
  X,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { cn } from "@/lib/utils";
import {
  useModels,
  useModelDefaults,
  useSaveModel,
  useDeleteModel,
  useTestModelConnection,
  useSaveModelDefaults,
} from "@/hooks";
import type { CustomModel, Provider, SessionDefaultSettings } from "@/types";

function createBlankModel(): CustomModel {
  return {
    model: "",
    id: "",
    index: undefined,
    displayName: "",
    baseUrl: "",
    apiKey: "",
    provider: "anthropic",
    maxOutputTokens: 0,
    noImageSupport: false,
    supportsImages: true,
    extraArgs: {},
    extraHeaders: {},
  };
}

const PROVIDER_LABELS: Record<Provider, string> = {
  anthropic: "Anthropic",
  openai: "OpenAI",
  "generic-chat-completion-api": "Generic Chat Completion API",
};

function providerColor(provider: Provider): string {
  switch (provider) {
    case "anthropic":
      return "bg-orange-500/10 text-orange-400 border-orange-500/20";
    case "openai":
      return "bg-green-500/10 text-green-400 border-green-500/20";
    default:
      return "bg-blue-500/10 text-blue-400 border-blue-500/20";
  }
}

export default function ModelsPage() {
  const { t } = useTranslation();
  const { data: models = [], isLoading: loading } = useModels();
  const { data: defaultSettings } = useModelDefaults();
  const saveModelMutation = useSaveModel();
  const deleteModelMutation = useDeleteModel();
  const testConnectionMutation = useTestModelConnection();
  const saveDefaultsMutation = useSaveModelDefaults();

  const [editModel, setEditModel] = useState<CustomModel | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<number | null>(null);
  const [showApiKey, setShowApiKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const [headerKey, setHeaderKey] = useState("");
  const [headerValue, setHeaderValue] = useState("");
  const [extraArgsText, setExtraArgsText] = useState("");

  const [defaults, setDefaults] = useState<SessionDefaultSettings>({
    model: "",
    reasoningEffort: "medium",
    autonomyMode: "semi",
    specModeReasoningEffort: "medium",
  });

  useEffect(() => {
    if (defaultSettings) {
      setDefaults(defaultSettings);
    }
  }, [defaultSettings]);

  const openCreate = () => {
    const blank = createBlankModel();
    setEditModel(blank);
    setExtraArgsText("{}");
    setShowApiKey(false);
    setTestResult(null);
    setDialogOpen(true);
  };

  const openEdit = (model: CustomModel) => {
    setEditModel({ ...model });
    setExtraArgsText(JSON.stringify(model.extraArgs, null, 2));
    setShowApiKey(false);
    setTestResult(null);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!editModel || !editModel.model.trim() || !editModel.baseUrl.trim() || !editModel.apiKey.trim()) return;
    setSaving(true);
    setError(null);
    try {
      let parsed_args: Record<string, unknown> = {};
      try {
        parsed_args = JSON.parse(extraArgsText);
      } catch {
        parsed_args = {};
      }
      await saveModelMutation.mutateAsync({ ...editModel, extraArgs: parsed_args });
      setDialogOpen(false);
      setEditModel(null);
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (deleteTarget === null) return;
    setSaving(true);
    setError(null);
    try {
      await deleteModelMutation.mutateAsync(deleteTarget);
      setDeleteDialogOpen(false);
      setDeleteTarget(null);
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    if (!editModel) return;
    setTesting(true);
    setTestResult(null);
    try {
      let parsed_args: Record<string, unknown> = {};
      try {
        parsed_args = JSON.parse(extraArgsText);
      } catch {
        parsed_args = {};
      }
      const result = await testConnectionMutation.mutateAsync({ ...editModel, extraArgs: parsed_args });
      setTestResult(result);
    } catch (err) {
      setTestResult({ success: false, message: String(err) });
    } finally {
      setTesting(false);
    }
  };

  const addHeader = () => {
    if (!editModel || !headerKey.trim()) return;
    setEditModel({
      ...editModel,
      extraHeaders: { ...editModel.extraHeaders, [headerKey]: headerValue },
    });
    setHeaderKey("");
    setHeaderValue("");
  };

  const removeHeader = (key: string) => {
    if (!editModel) return;
    const new_headers = { ...editModel.extraHeaders };
    delete new_headers[key];
    setEditModel({ ...editModel, extraHeaders: new_headers });
  };

  const handleSaveDefaults = async () => {
    setSaving(true);
    setError(null);
    try {
      await saveDefaultsMutation.mutateAsync(defaults);
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollArea className="h-full">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{t("models.title")}</h1>
            <p className="text-muted-foreground">
              {t("models.subtitle")}
            </p>
          </div>
          <Button onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" />
            {t("models.newModel")}
          </Button>
        </div>

        {error && (
          <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </div>
        )}

        {/* Model Cards Grid */}
        {loading && models.length === 0 ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : models.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-16">
              <Brain className="mb-3 h-12 w-12 text-muted-foreground opacity-30" />
              <p className="text-lg font-medium text-muted-foreground">
                {t("models.noModels")}
              </p>
              <p className="mb-4 text-sm text-muted-foreground">
                {t("models.noModelsHint")}
              </p>
              <Button onClick={openCreate}>
                <Plus className="mr-2 h-4 w-4" />
                {t("models.newModel")}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {models.map((model, idx) => (
              <Card
                key={`${model.model}-${idx}`}
                className="cursor-pointer transition-colors hover:bg-accent/50"
                onClick={() => openEdit(model)}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-medium">
                      {model.displayName || model.model}
                    </CardTitle>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 shrink-0"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget(model.index != null && model.index >= 0 ? model.index : idx);
                        setDeleteDialogOpen(true);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <Badge
                      variant="outline"
                      className={cn("text-[10px]", providerColor(model.provider))}
                    >
                      {PROVIDER_LABELS[model.provider]}
                    </Badge>
                    <p className="truncate text-xs text-muted-foreground">
                      {model.baseUrl}
                    </p>
                    {model.model !== model.displayName && model.displayName && (
                      <p className="text-xs text-muted-foreground">
                        ID: {model.model}
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <Separator />

        {/* Default Model Settings */}
        <div>
          <h2 className="mb-4 text-xl font-semibold">{t("models.defaults.title")}</h2>
          <Card>
            <CardContent className="space-y-4 pt-6">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>{t("models.defaults.model")}</Label>
                  <Select
                    value={defaults.model || "__none__"}
                    onValueChange={(v) =>
                      setDefaults({ ...defaults, model: v === "__none__" ? "" : v })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t("models.defaults.selectModel")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">{t("common.none")}</SelectItem>
                      {models.map((m: CustomModel) => (
                        <SelectItem key={m.id || m.model} value={m.model}>
                          {m.displayName || m.model}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>{t("models.defaults.reasoningEffort")}</Label>
                  <Select
                    value={defaults.reasoningEffort}
                    onValueChange={(v) =>
                      setDefaults({
                        ...defaults,
                        reasoningEffort: v as SessionDefaultSettings["reasoningEffort"],
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">{t("models.defaults.effortLow")}</SelectItem>
                      <SelectItem value="medium">{t("models.defaults.effortMedium")}</SelectItem>
                      <SelectItem value="high">{t("models.defaults.effortHigh")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>{t("models.defaults.autonomyMode")}</Label>
                  <Select
                    value={defaults.autonomyMode}
                    onValueChange={(v) =>
                      setDefaults({
                        ...defaults,
                        autonomyMode: v as SessionDefaultSettings["autonomyMode"],
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="full">{t("models.defaults.autonomyFull")}</SelectItem>
                      <SelectItem value="semi">{t("models.defaults.autonomySemi")}</SelectItem>
                      <SelectItem value="manual">{t("models.defaults.autonomyManual")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>{t("models.defaults.specModeReasoningEffort")}</Label>
                  <Select
                    value={defaults.specModeReasoningEffort}
                    onValueChange={(v) =>
                      setDefaults({
                        ...defaults,
                        specModeReasoningEffort: v as SessionDefaultSettings["specModeReasoningEffort"],
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">{t("models.defaults.effortLow")}</SelectItem>
                      <SelectItem value="medium">{t("models.defaults.effortMedium")}</SelectItem>
                      <SelectItem value="high">{t("models.defaults.effortHigh")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex justify-end">
                <Button onClick={handleSaveDefaults} disabled={saving}>
                  {saving ? (
                    <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                  ) : (
                    <Save className="mr-1 h-3 w-3" />
                  )}
                  {t("models.defaults.saveDefaults")}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Edit/Create Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editModel && editModel.index != null && editModel.index >= 0 ? t("models.editModel") : t("models.newModel")}
            </DialogTitle>
            <DialogDescription>
              {t("models.configureConnection")}
            </DialogDescription>
          </DialogHeader>

          {editModel && (
            <div className="space-y-4">
              {/* Basic Fields */}
              <div className="space-y-1.5">
                <Label htmlFor="model-id">{t("models.form.modelId")} *</Label>
                <Input
                  id="model-id"
                  value={editModel.model}
                  onChange={(e) =>
                    setEditModel({ ...editModel, model: e.target.value })
                  }
                  placeholder={t("models.form.modelIdPlaceholder")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="model-display">{t("models.form.displayName")}</Label>
                <Input
                  id="model-display"
                  value={editModel.displayName}
                  onChange={(e) =>
                    setEditModel({ ...editModel, displayName: e.target.value })
                  }
                  placeholder={t("models.form.displayNamePlaceholder")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="model-url">{t("models.form.baseUrl")} *</Label>
                <Input
                  id="model-url"
                  value={editModel.baseUrl}
                  onChange={(e) =>
                    setEditModel({ ...editModel, baseUrl: e.target.value })
                  }
                  placeholder={t("models.form.baseUrlPlaceholder")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="model-key">{t("models.form.apiKey")} *</Label>
                <div className="relative">
                  <Input
                    id="model-key"
                    type={showApiKey ? "text" : "password"}
                    value={editModel.apiKey}
                    onChange={(e) =>
                      setEditModel({ ...editModel, apiKey: e.target.value })
                    }
                    placeholder={t("models.form.apiKeyPlaceholder")}
                    className="pr-10"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0 h-9 w-9"
                    onClick={() => setShowApiKey(!showApiKey)}
                  >
                    {showApiKey ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>{t("models.form.provider")}</Label>
                <Select
                  value={editModel.provider}
                  onValueChange={(v) =>
                    setEditModel({ ...editModel, provider: v as Provider })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="anthropic">{t("models.providers.anthropic")}</SelectItem>
                    <SelectItem value="openai">{t("models.providers.openai")}</SelectItem>
                    <SelectItem value="generic-chat-completion-api">
                      {t("models.providers.generic-chat-completion-api")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Advanced Section */}
              <Accordion type="single" collapsible>
                <AccordionItem value="advanced">
                  <AccordionTrigger>{t("models.advancedSettings")}</AccordionTrigger>
                  <AccordionContent className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="max-tokens">{t("models.form.maxOutputTokens")}</Label>
                      <Input
                        id="max-tokens"
                        type="number"
                        value={editModel.maxOutputTokens || ""}
                        onChange={(e) =>
                          setEditModel({
                            ...editModel,
                            maxOutputTokens: parseInt(e.target.value) || 0,
                          })
                        }
                        placeholder={t("models.form.maxOutputTokensPlaceholder")}
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <Label htmlFor="supports-images">{t("models.form.supportsImages")}</Label>
                      <Switch
                        id="supports-images"
                        checked={editModel.supportsImages}
                        onCheckedChange={(checked) =>
                          setEditModel({
                            ...editModel,
                            supportsImages: checked,
                            noImageSupport: !checked,
                          })
                        }
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label>{t("models.form.extraArgs")}</Label>
                      <textarea
                        value={extraArgsText}
                        onChange={(e) => setExtraArgsText(e.target.value)}
                        rows={3}
                        className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-xs shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        placeholder="{}"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label>{t("models.form.extraHeaders")}</Label>
                      <div className="space-y-2">
                        {Object.entries(editModel.extraHeaders ?? {}).map(
                          ([k, v]) => (
                            <div
                              key={k}
                              className="flex items-center gap-2 rounded-md border bg-muted/50 px-2 py-1 text-xs"
                            >
                              <span className="font-medium">{k}:</span>
                              <span className="flex-1 truncate text-muted-foreground">
                                {v}
                              </span>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-5 w-5"
                                onClick={() => removeHeader(k)}
                              >
                                <X className="h-3 w-3" />
                              </Button>
                            </div>
                          )
                        )}
                        <div className="flex gap-2">
                          <Input
                            value={headerKey}
                            onChange={(e) => setHeaderKey(e.target.value)}
                            placeholder={t("models.form.headerName")}
                            className="h-8 text-xs"
                          />
                          <Input
                            value={headerValue}
                            onChange={(e) => setHeaderValue(e.target.value)}
                            placeholder={t("models.form.headerValue")}
                            className="h-8 text-xs"
                          />
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 shrink-0"
                            onClick={addHeader}
                            disabled={!headerKey.trim()}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>

              {/* Test Connection */}
              <div className="space-y-2">
                <Button
                  variant="outline"
                  onClick={handleTest}
                  disabled={testing || !editModel.model || !editModel.baseUrl || !editModel.apiKey}
                >
                  {testing ? (
                    <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                  ) : (
                    <Zap className="mr-1 h-3 w-3" />
                  )}
                  {t("models.testConnection")}
                </Button>
                {testResult && (
                  <div
                    className={cn(
                      "flex items-center gap-2 rounded-md border p-2 text-sm",
                      testResult.success
                        ? "border-green-500/30 bg-green-500/10 text-green-400"
                        : "border-destructive/30 bg-destructive/10 text-destructive"
                    )}
                  >
                    {testResult.success ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <XCircle className="h-4 w-4" />
                    )}
                    {testResult.message}
                  </div>
                )}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              onClick={handleSave}
              disabled={
                saving ||
                !editModel?.model.trim() ||
                !editModel?.baseUrl.trim() ||
                !editModel?.apiKey.trim()
              }
            >
              {saving ? (
                <Loader2 className="mr-1 h-3 w-3 animate-spin" />
              ) : (
                <Save className="mr-1 h-3 w-3" />
              )}
              {t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("models.deleteModel")}</DialogTitle>
            <DialogDescription>
              {t("models.deleteConfirmFull")}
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
    </ScrollArea>
  );
}
