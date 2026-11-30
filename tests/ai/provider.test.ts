import { afterEach, describe, expect, it, vi } from 'vitest';
import { OpenAICompatibleChatProvider } from '@/lib/ai/openrouter';
import { resetProviderCircuitsForTests } from '@/lib/ai/circuit-breaker';
import type { ModelInput } from '@/lib/ai/types';

const originalEnv = { ...process.env };
const input: ModelInput = {
  message: 'Mình đang áp lực vì bài kiểm tra.',
  history: [{ role: 'user', content: 'Tuần trước mình cũng lo.' }],
  supportLevel: 'green',
  assistantModule: 'study_support',
  assistantMode: 'study_support',
  schoolSupport: {},
};

afterEach(() => {
  vi.unstubAllGlobals();
  resetProviderCircuitsForTests();
  for (const key of Object.keys(process.env)) if (!(key in originalEnv)) delete process.env[key];
  Object.assign(process.env, originalEnv);
});

describe('OpenAI-compatible model adapter', () => {
  it('sends a bounded no-store request and extracts only the assistant text', async () => {
    process.env.AI_PROVIDER = 'openai-compatible';
    process.env.AI_API_KEY = 'test-api-key';
    process.env.AI_BASE_URL = 'https://model.example.test/v1';
    process.env.AI_MODEL = 'test-model';
    const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      expect(init?.redirect).toBe('error');
      expect(init?.cache).toBe('no-store');
      const body = JSON.parse(String(init?.body)) as { messages: Array<{ role: string }> };
      expect(body.messages[0].role).toBe('system');
      expect(body.messages.at(-1)?.role).toBe('user');
      return new Response(JSON.stringify({ choices: [{ message: { content: '<think>internal</think>Xin chào bạn.' } }] }), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await new OpenAICompatibleChatProvider().generate(input);
    expect(result).toEqual({ text: 'Xin chào bạn.', model: 'test-model' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries a transient server response once, not indefinitely', async () => {
    process.env.AI_PROVIDER = 'openai-compatible';
    process.env.AI_API_KEY = 'test-api-key';
    process.env.AI_BASE_URL = 'https://model.example.test/v1';
    process.env.AI_MODEL = 'test-model';
    let attempts = 0;
    vi.stubGlobal('fetch', vi.fn(async () => {
      attempts += 1;
      if (attempts === 1) return new Response('', { status: 503 });
      return new Response(JSON.stringify({ choices: [{ message: { content: 'Mình đang lắng nghe.' } }] }), { status: 200 });
    }));

    const result = await new OpenAICompatibleChatProvider().generate(input);
    expect(result.text).toBe('Mình đang lắng nghe.');
    expect(attempts).toBe(2);
  });
});
