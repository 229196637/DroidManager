/**
 * AI API Client - Supports OpenAI, Anthropic, and generic chat completion APIs
 * Reference: NewAPI format for compatibility
 * 
 * Key design: Proxy services (like newapi) use OpenAI-compatible format for ALL models,
 * even when the backend is Anthropic Claude. Only official Anthropic API uses native format.
 */

export type AIProvider = 'openai' | 'anthropic' | 'generic';

export interface AIConfig {
  provider: AIProvider;
  baseUrl: string;
  apiKey: string;
  model: string;
}

/**
 * Official API domains - only these use native provider formats
 */
const OFFICIAL_API_DOMAINS: Record<AIProvider, string[]> = {
  anthropic: ['api.anthropic.com'],
  openai: ['api.openai.com'],
  generic: [],
};

/**
 * Check if the base URL points to an official API (not a proxy)
 */
function isOfficialApi(provider: AIProvider, baseUrl: string): boolean {
  const domains = OFFICIAL_API_DOMAINS[provider] || [];
  return domains.some(domain => baseUrl.toLowerCase().includes(domain.toLowerCase()));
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
 * @param config - AI configuration
 * @param useNativeAnthropicFormat - Whether to use native Anthropic headers
 */
function buildHeaders(config: AIConfig, useNativeAnthropicFormat: boolean = false): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (useNativeAnthropicFormat) {
    // Native Anthropic API headers
    headers['x-api-key'] = config.apiKey;
    headers['anthropic-version'] = '2023-06-01';
  } else {
    // OpenAI-compatible headers (used by OpenAI, generic, and all proxy services)
    headers['Authorization'] = `Bearer ${config.apiKey}`;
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
 * Normalize base URL - remove trailing slash and ensure proper format
 */
function normalizeBaseUrl(url: string): string {
  // Remove trailing slashes
  let normalized = url.replace(/\/+$/, '');
  
  // If URL doesn't end with /v1 and doesn't contain /v1/, it might need it
  // But we don't auto-add it since some APIs don't use /v1
  
  return normalized;
}

/**
 * Send chat completion request
 * 
 * Key logic:
 * - Official Anthropic API (api.anthropic.com) → uses native /messages format
 * - Proxy services (newapi, etc.) → always use OpenAI-compatible /chat/completions format
 */
export async function chatCompletion(
  config: AIConfig,
  messages: ChatMessage[],
  options?: {
    temperature?: number;
    maxTokens?: number;
  }
): Promise<string> {
  let baseUrl = config.baseUrl || getDefaultBaseUrl(config.provider);
  
  if (!baseUrl) {
    throw new Error('Base URL is required. For generic provider, please specify a Base URL.');
  }
  
  if (!config.apiKey) {
    throw new Error('API Key is required');
  }

  // Normalize the base URL
  baseUrl = normalizeBaseUrl(baseUrl);

  // Determine if we should use native Anthropic format or OpenAI-compatible format
  // Only use native format for official Anthropic API
  const useNativeAnthropicFormat = config.provider === 'anthropic' && isOfficialApi('anthropic', baseUrl);

  // Debug logging
  console.log('[AI Client] Provider:', config.provider);
  console.log('[AI Client] BaseURL:', baseUrl);
  console.log('[AI Client] Is official API:', isOfficialApi(config.provider, baseUrl));
  console.log('[AI Client] Use native Anthropic format:', useNativeAnthropicFormat);

  const headers = buildHeaders(config, useNativeAnthropicFormat);
  let endpoint: string;
  let body: unknown;

  if (useNativeAnthropicFormat) {
    // Official Anthropic API - use native format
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
    // OpenAI, generic, or proxy services (including Anthropic models via proxy)
    // All use OpenAI-compatible /chat/completions format
    if (baseUrl.includes('/chat/completions')) {
      endpoint = baseUrl;
    } else {
      endpoint = `${baseUrl}/chat/completions`;
    }
    body = {
      model: config.model,
      messages,
      temperature: options?.temperature,
      max_tokens: options?.maxTokens,
    };
  }

  console.log('[AI Client] Endpoint:', endpoint);
  console.log('[AI Client] Headers:', headers);

  if (useNativeAnthropicFormat) {
    // Official Anthropic API - use native format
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
    // OpenAI, generic, or proxy services (including Anthropic models via proxy)
    // All use OpenAI-compatible /chat/completions format
    if (baseUrl.includes('/chat/completions')) {
      endpoint = baseUrl;
    } else {
      endpoint = `${baseUrl}/chat/completions`;
    }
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

  // Get response text first to check for HTML error pages
  const responseText = await response.text();
  
  // Check if response is HTML (error page) instead of JSON
  if (responseText.trim().startsWith('<!') || responseText.trim().startsWith('<html')) {
    throw new Error(`API returned HTML instead of JSON. This usually means the Base URL is incorrect or the API endpoint doesn't exist. Please check your configuration. URL: ${endpoint}`);
  }

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status} - ${responseText}`);
  }

  // Parse JSON from the text we already read
  let data;
  try {
    data = JSON.parse(responseText);
  } catch {
    throw new Error(`Failed to parse API response as JSON: ${responseText.substring(0, 200)}...`);
  }

  // Extract content based on response format
  if (useNativeAnthropicFormat) {
    // Anthropic native format
    return data.content?.[0]?.text || '';
  } else {
    // OpenAI-compatible format (used by all proxy services)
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
