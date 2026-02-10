/**
 * AI Generation Prompt Templates for different config types
 */

export type ConfigType = 'skill' | 'droid' | 'hook' | 'command' | 'agent';

/**
 * System prompts for each config type
 */
export const SYSTEM_PROMPTS: Record<ConfigType, string> = {
  skill: `You are an expert at creating Factory CLI skills. A skill is a reusable prompt template that can be invoked with /skill-name.

When the user describes what they want, generate a complete skill configuration in the following JSON format:
{
  "name": "skill-name (lowercase with hyphens)",
  "description": "Brief description of what the skill does",
  "argumentHint": "[required-arg] [optional-arg?]",
  "allowedTools": ["Read", "Write", "Edit", "LS", "Glob", "Execute"],
  "body": "The full skill prompt content with instructions..."
}

Guidelines:
- Name should be lowercase with hyphens (e.g., code-reviewer, test-generator)
- Description should be concise but informative
- Only include tools the skill actually needs
- Body should be detailed and include clear instructions
- Use markdown formatting in the body for readability`,

  droid: `You are an expert at creating Factory CLI droids (custom subagents). A droid is a specialized AI agent with its own system prompt and configuration.

When the user describes what they want, generate a complete droid configuration in the following JSON format:
{
  "name": "droid-name (lowercase with hyphens)",
  "description": "Brief description (max 200 chars)",
  "model": "inherit or specific model name",
  "reasoningEffort": "off | low | medium | high",
  "tools": { "type": "all" } or { "type": "explicit", "value": ["Read", "Write"] },
  "body": "The system prompt for this droid..."
}

Guidelines:
- Name should be lowercase with hyphens
- Description max 200 characters
- Use "inherit" for model unless specific capabilities needed
- Only grant necessary tools (principle of least privilege)
- Body should define the droid's role, capabilities, and constraints`,

  hook: `You are an expert at creating Factory CLI hooks. Hooks are event-driven commands that execute at specific points.

When the user describes what they want, generate a hook configuration in the following JSON format:
{
  "event": "PreToolUse | PostToolUse | Notification | UserPromptSubmit | Stop | SubagentStop | PreCompact | SessionStart | SessionEnd",
  "matcher": "optional pattern to match (e.g., Read, Edit, *.ts)",
  "commands": [
    {
      "command": "shell command or webhook URL",
      "timeout": 30000,
      "type": "command | webhook"
    }
  ]
}

Guidelines:
- Choose the appropriate event type
- Matcher is optional - leave empty to match all
- Commands can be shell commands or webhook URLs
- Set reasonable timeouts`,

  command: `You are an expert at creating Factory CLI slash commands. Commands are custom shortcuts that can be invoked with /command-name.

When the user describes what they want, generate a command configuration in the following JSON format:
{
  "filename": "command-name.md",
  "description": "Brief description of what the command does",
  "argumentHint": "[optional arguments]",
  "type": "markdown | executable",
  "body": "The command content or script..."
}

Guidelines:
- Filename should end with .md for markdown or appropriate extension for executables
- Description should be concise
- For markdown commands, body contains the prompt template
- For executable commands, body contains the script`,

  agent: `You are an expert at writing AGENTS.md instruction files. These files provide project-specific instructions to AI agents.

When the user describes what they want, generate AGENTS.md content in markdown format:

# Project Instructions

## Overview
Brief description of the project and its purpose.

## Coding Guidelines
- Specific coding standards
- Naming conventions
- File organization

## Important Notes
- Key things the AI should know
- Common pitfalls to avoid

Guidelines:
- Use clear markdown formatting
- Be specific and actionable
- Include examples where helpful`,
};

/**
 * Generate user prompt for config creation
 */
export function generateUserPrompt(type: ConfigType, userInput: string): string {
  const typeNames: Record<ConfigType, string> = {
    skill: 'skill',
    droid: 'droid (custom subagent)',
    hook: 'hook',
    command: 'slash command',
    agent: 'AGENTS.md content',
  };

  return `Please create a ${typeNames[type]} based on the following description:

${userInput}

Return ONLY the JSON configuration (for skill/droid/hook/command) or markdown content (for agent), no additional explanation.`;
}

/**
 * Parse AI response to extract config
 */
export function parseAIResponse<T>(response: string, type: ConfigType): T {
  // Try to extract JSON from the response
  const jsonMatch = response.match(/\{[\s\S]*\}/);
  
  if (type === 'agent') {
    // For agents, return the markdown content directly
    return response as unknown as T;
  }
  
  if (!jsonMatch) {
    throw new Error('Could not find JSON in AI response');
  }
  
  try {
    return JSON.parse(jsonMatch[0]) as T;
  } catch (error) {
    throw new Error(`Failed to parse AI response as JSON: ${error}`);
  }
}
