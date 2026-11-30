export type AIProviderName = 'openrouter' | 'openai-compatible';

export interface AIProviderConfig {
  provider: AIProviderName;
  baseUrl: string;
  apiKey: string;
  chatModel: string;
  safetyModel: string;
  timeoutMs: number;
  maxOutputTokens: number;
}

const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
const DEFAULT_CHAT_MODEL = 'qwen/qwen3-30b-a3b:free';
const DEFAULT_SAFETY_MODEL = 'nvidia/nemotron-3.5-content-safety:free';

function boundedInteger(raw: string | undefined, fallback: number, min: number, max: number): number {
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isInteger(parsed) ? Math.max(min, Math.min(max, parsed)) : fallback;
}

function normalizeBaseUrl(raw: string, environment: string): string {
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error('AI_BASE_URL must be a valid absolute URL'); }
  const isLoopback = ['localhost', '127.0.0.1', '::1'].includes(url.hostname);
  if (url.username || url.password || url.search || url.hash) throw new Error('AI_BASE_URL must not contain credentials, query parameters, or a fragment');
  if (url.protocol !== 'https:' && !(environment !== 'production' && url.protocol === 'http:' && isLoopback)) {
    throw new Error('AI_BASE_URL must use HTTPS (HTTP is allowed only for local development)');
  }
  return url.toString().replace(/\/+$/, '');
}

export function getAIProviderConfig(env: NodeJS.ProcessEnv = process.env): AIProviderConfig {
  const providerValue = (env.AI_PROVIDER || 'openrouter').trim().toLowerCase();
  if (providerValue !== 'openrouter' && providerValue !== 'openai-compatible') {
    throw new Error('AI_PROVIDER must be openrouter or openai-compatible');
  }
  const provider: AIProviderName = providerValue;
  const apiKey = provider === 'openrouter' ? (env.OPENROUTER_API_KEY || env.AI_API_KEY || '') : (env.AI_API_KEY || '');
  if (!apiKey.trim()) throw new Error(provider === 'openrouter' ? 'OPENROUTER_API_KEY is not configured' : 'AI_API_KEY is not configured');
  const rawBaseUrl = env.AI_BASE_URL || (provider === 'openrouter' ? OPENROUTER_BASE_URL : '');
  if (!rawBaseUrl) throw new Error('AI_BASE_URL is required for the openai-compatible provider');
  const chatModel = (env.AI_MODEL || (provider === 'openrouter' ? DEFAULT_CHAT_MODEL : '')).trim();
  if (!chatModel || chatModel.length > 160) throw new Error('AI_MODEL is missing or invalid');

  return {
    provider,
    baseUrl: normalizeBaseUrl(rawBaseUrl, env.NODE_ENV || 'development'),
    apiKey,
    chatModel,
    safetyModel: (env.SAFETY_MODEL || DEFAULT_SAFETY_MODEL).trim().slice(0, 160),
    timeoutMs: boundedInteger(env.AI_TIMEOUT_MS, 20_000, 2_000, 60_000),
    maxOutputTokens: boundedInteger(env.AI_MAX_OUTPUT_TOKENS, 350, 64, 1_000),
  };
}
