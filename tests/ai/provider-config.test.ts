import { describe, expect, it } from 'vitest';
import { getAIProviderConfig } from '@/lib/ai/provider-config';

describe('AI provider configuration', () => {
  it('preserves OpenRouter defaults while requiring a server-side key', () => {
    expect(() => getAIProviderConfig({ NODE_ENV: 'test', AI_PROVIDER: 'openrouter' } as NodeJS.ProcessEnv)).toThrow(/OPENROUTER_API_KEY/);
    expect(getAIProviderConfig({ NODE_ENV: 'test', AI_PROVIDER: 'openrouter', OPENROUTER_API_KEY: 'test-key' } as NodeJS.ProcessEnv)).toMatchObject({
      provider: 'openrouter', baseUrl: 'https://openrouter.ai/api/v1', chatModel: 'qwen/qwen3-30b-a3b:free', timeoutMs: 20_000,
    });
  });

  it('supports an OpenAI-compatible endpoint with HTTPS and an explicit model', () => {
    expect(getAIProviderConfig({
      NODE_ENV: 'production', AI_PROVIDER: 'openai-compatible', AI_API_KEY: 'test-key',
      AI_BASE_URL: 'https://api.example.test/v1/', AI_MODEL: 'model-a',
    } as NodeJS.ProcessEnv)).toMatchObject({ provider: 'openai-compatible', baseUrl: 'https://api.example.test/v1', chatModel: 'model-a' });
  });

  it('rejects insecure remote endpoints in production', () => {
    expect(() => getAIProviderConfig({
      NODE_ENV: 'production', AI_PROVIDER: 'openai-compatible', AI_API_KEY: 'test-key',
      AI_BASE_URL: 'http://api.example.test/v1', AI_MODEL: 'model-a',
    } as NodeJS.ProcessEnv)).toThrow(/HTTPS/);
  });

  it('allows local HTTP only outside production', () => {
    expect(getAIProviderConfig({
      NODE_ENV: 'development', AI_PROVIDER: 'openai-compatible', AI_API_KEY: 'test-key',
      AI_BASE_URL: 'http://localhost:1234/v1', AI_MODEL: 'model-a',
    } as NodeJS.ProcessEnv).baseUrl).toBe('http://localhost:1234/v1');
  });
});
