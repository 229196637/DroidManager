import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  FileText,
  Save,
  Loader2,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { AgentsFile, ConfigScope } from "@/types";

import Editor from "@monaco-editor/react";

const TEMPLATE_SECTIONS: { label: string; content: string }[] = [
  {
    label: "Coding Guidelines",
    content: `<coding_guidelines>
# Coding Guidelines

## Style
- Use consistent naming conventions
- Write clear comments for complex logic

## Architecture
- Follow established patterns in the codebase
- Keep modules focused and cohesive
</coding_guidelines>`,
  },
  {
    label: "Project Context",
    content: `## Project Context

This project is a [description]. Key technical details:

- **Language**: 
- **Framework**: 
- **Architecture**: 
`,
  },
  {
    label: "Important Reminders",
    content: `## Important Reminders

- Always present your plan before writing code
- Follow existing patterns in the codebase
- Handle edge cases and error states
- Write complete, production-ready code
`,
  },
  {
    label: "Testing Requirements",
    content: `## Testing Requirements

- Write tests for all new functionality
- Cover normal flow, edge cases, and error conditions
- Maintain existing test coverage
`,
  },
];

function scopeLabel(scope: ConfigScope): string {
  return scope.type === "global"
    ? "Global"
    : scope.path.split(/[\\/]/).pop() ?? "Project";
}

export default function AgentsPage() {
  const [files, setFiles] = useState<AgentsFile[]>([]);
  const [selectedFile, setSelectedFile] = useState<AgentsFile | null>(null);
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  const loadFiles = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await invoke<AgentsFile[]>("list_agents_files");
      setFiles(result);
      if (result.length > 0 && !selectedFile) {
        selectFile(result[0]);
      }
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  };

  const selectFile = async (file: AgentsFile) => {
    setSelectedFile(file);
    setError(null);
    try {
      const file_content = await invoke<string>("get_agents_content", {
        path: file.path,
      });
      setContent(file_content);
      setDirty(false);
    } catch (err) {
      setError(String(err));
      setContent("");
    }
  };

  useEffect(() => {
    loadFiles();
  }, []);

  const handleSave = async () => {
    if (!selectedFile) return;
    setSaving(true);
    setError(null);
    try {
      await invoke("save_agents_content", {
        path: selectedFile.path,
        content,
      });
      setDirty(false);
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  const insertTemplate = (template_content: string) => {
    setContent((prev) => {
      const new_content = prev ? prev + "\n\n" + template_content : template_content;
      setDirty(true);
      return new_content;
    });
  };

  return (
    <div className="flex h-full gap-0 overflow-hidden">
      {/* Left Panel */}
      <div className="flex w-72 shrink-0 flex-col border-r">
        <div className="flex items-center justify-between p-3">
          <h2 className="text-sm font-semibold">AGENTS.md Files</h2>
        </div>

        <Separator />

        <ScrollArea className="flex-1">
          <div className="p-2">
            {loading && files.length === 0 ? (
              <div className="flex items-center justify-center py-10">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : files.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <FileText className="mb-2 h-8 w-8 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  No AGENTS.md files found
                </p>
              </div>
            ) : (
              files.map((file) => (
                <button
                  key={file.path}
                  onClick={() => selectFile(file)}
                  className={cn(
                    "mb-1 flex w-full flex-col items-start rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-accent",
                    selectedFile?.path === file.path && "bg-accent"
                  )}
                >
                  <div className="flex w-full items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="font-medium">AGENTS.md</span>
                    </div>
                    <Badge variant="secondary" className="text-[10px]">
                      {scopeLabel(file.scope)}
                    </Badge>
                  </div>
                  <p className="mt-1 truncate text-[10px] text-muted-foreground">
                    {file.path}
                  </p>
                </button>
              ))
            )}
          </div>
        </ScrollArea>
      </div>

      {/* Right Panel - Editor */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {!selectedFile ? (
          <div className="flex h-full flex-col items-center justify-center text-muted-foreground">
            <FileText className="mb-4 h-16 w-16 opacity-20" />
            <p className="text-lg font-medium">No file selected</p>
            <p className="text-sm">Select an AGENTS.md file from the list</p>
          </div>
        ) : (
          <>
            {/* Toolbar */}
            <div className="flex items-center justify-between border-b px-4 py-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">
                  {selectedFile.path}
                </span>
                {dirty && (
                  <Badge variant="outline" className="text-[10px] text-yellow-400">
                    Unsaved
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm">
                      <Plus className="mr-1 h-3 w-3" />
                      Insert Template
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {TEMPLATE_SECTIONS.map((tmpl) => (
                      <DropdownMenuItem
                        key={tmpl.label}
                        onClick={() => insertTemplate(tmpl.content)}
                      >
                        {tmpl.label}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button
                  size="sm"
                  onClick={handleSave}
                  disabled={saving || !dirty}
                >
                  {saving ? (
                    <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                  ) : (
                    <Save className="mr-1 h-3 w-3" />
                  )}
                  Save
                </Button>
              </div>
            </div>

            {error && (
              <div className="border-b border-destructive/50 bg-destructive/10 px-4 py-2 text-sm text-destructive">
                {error}
              </div>
            )}

            {/* Editor */}
            <div className="flex-1">
              <Editor
                height="100%"
                language="markdown"
                theme="vs-dark"
                value={content}
                onChange={(v) => {
                  setContent(v ?? "");
                  setDirty(true);
                }}
                options={{
                  minimap: { enabled: false },
                  fontSize: 13,
                  wordWrap: "on",
                  lineNumbers: "on",
                  scrollBeyondLastLine: false,
                  padding: { top: 12 },
                }}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
