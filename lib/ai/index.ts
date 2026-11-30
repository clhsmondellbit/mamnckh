import { OpenAICompatibleChatProvider, OpenRouterSafetyProvider } from '@/lib/ai/openrouter';
import { getAIProviderConfig } from '@/lib/ai/provider-config';
import type { ChatModelProvider, SafetyModelProvider } from '@/lib/ai/types';

export function getChatProvider(): ChatModelProvider {
  // Validate provider configuration before returning an adapter; no credentials
  // are ever included in a client-facing response or telemetry event.
  getAIProviderConfig();
  return new OpenAICompatibleChatProvider();
}

export function getSafetyProvider(): SafetyModelProvider {
  return new OpenRouterSafetyProvider();
}
