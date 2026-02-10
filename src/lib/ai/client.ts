/**
 * AI API Client - Supports OpenAI, Anthropic, and generic chat completion APIs
 * Reference: NewAPI format for compatibility
 */

export type AIProvider = 'openai' | 'anthropic' | 'generic';

export interface AIConfig {
  provider: AIProvider;
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatCompletionRequest {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  max_tokens?: number;
  stream?: boolean;
}

export interface ChatCompletionResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: {
    index: number;
    message: ChatMessage;
    finish_reason: string;
  }[];
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

/**
 * Get default base URL for provider
 */
export function getDefaultBaseUrl(provider: AIProvider): string {
  switch (provider) {
    case 'openai':
      return 'https://api.openai.com/v1';
    case 'anthropic':
      return 'https://api.anthropic.com/v1';
    case 'generic':
    default:
      return '';
  }
}

/**
 * Build headers for API request
 */
function buildHeaders(config: AIConfig): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  switch (config.provider) {
    case 'anthropic':
      headers['x-api-key'] = config.apiKey;
      headers['anthropic-version'] = '2023-06-01';
      break;
    case 'openai':
    case 'generic':
    default:
      headers['Authorization'] = `Bearer ${config.apiKey}`;
      break;
  }

  return headers;
}

/**
 * Convert messages to Anthropic format if needed
 */
function convertToAnthropicFormat(messages: ChatMessage[]): { system?: string; messages: { role: string; content: string }[] } {
  const systemMessage = messages.find(m => m.role === 'system');
  const otherMessages = messages.filter(m => m.role !== 'system');
  
  return {
    system: systemMessage?.content,
    messages: otherMessages.map(m => ({
      role: m.role,
      content: m.content,
    })),
  };
}

/**
 * Send chat completion request
 */
export async function chatCompletion(
  config: AIConfig,
  messages: ChatMessage[],
  options?: {
    temperature?: number;
    maxTokens?: number;
  }
): Promise<string> {
  const baseUrl = config.baseUrl || getDefaultBaseUrl(config.provider);
  
  if (!baseUrl) {
    throw new Error('Base URL is required');
  }
  
  if (!config.apiKey) {
    throw new Error('API Key is required');
  }

  const headers = buildHeaders(config);
  let endpoint: string;
  let body: unknown;

  if (config.provider === 'anthropic') {
    endpoint = `${baseUrl}/messages`;
    const { system, messages: anthropicMessages } = convertToAnthropicFormat(messages);
    body = {
      model: config.model,
      max_tokens: options?.maxTokens || 4096,
      system,
      messages: anthropicMessages,
      temperature: options?.temperature,
    };
  } else {
    // OpenAI and generic format
    endpoint = `${baseUrl}/chat/completions`;
    body = {
      model: config.model,
      messages,
      temperature: options?.temperature,
      max_tokens: options?.maxTokens,
    };
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`API request failed: ${response.status} - ${errorText}`);
  }

  const data = await response.json();

  // Extract content based on provider
  if (config.provider === 'anthropic') {
    // Anthropic format
    return data.content?.[0]?.text || '';
  } else {
    // OpenAI format
    return data.choices?.[0]?.message?.content || '';
  }
}

/**
 * Test API connection
 */
export async function testConnection(config: AIConfig): Promise<{ success: boolean; message: string; latency?: number }> {
  const startTime = Date.now();
  
  try {
    const response = await chatCompletion(config, [
      { role: 'user', content: 'Say "OK" if you can hear me.' }
    ], { maxTokens: 10 });
    
    const latency = Date.now() - startTime;
    
    return {
      success: true,
      message: `Connection successful. Response: ${response.substring(0, 50)}`,
      latency,
    };
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}
