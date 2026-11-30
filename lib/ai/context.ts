import type { ChatHistoryMessage } from '@/lib/types';

/**
 * Ephemeral per-request context selection. This deliberately does not persist
 * student messages or derive a long-lived profile. The input is untrusted and
 * contains user-authored turns only.
 */
export interface ContextLimits {
  maxTurns: number;
  maxTurnCharacters: number;
  maxTotalCharacters: number;
}

const DEFAULT_LIMITS: ContextLimits = {
  maxTurns: 8,
  maxTurnCharacters: 600,
  maxTotalCharacters: 2_400,
};

function cleanTurn(content: string, maxCharacters: number): string {
  const normalized = content.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  if (normalized.length <= maxCharacters) return normalized;
  if (maxCharacters <= 2) return normalized.slice(-maxCharacters);
  const headLength = Math.max(1, Math.floor((maxCharacters - 1) / 2));
  const tailLength = maxCharacters - headLength - 1;
  return `${normalized.slice(0, headLength)}…${normalized.slice(-tailLength)}`;
}

/** Select the newest user-authored turns under both per-turn and total budgets. */
export function selectConversationHistory(
  history: readonly ChatHistoryMessage[],
  limits: Partial<ContextLimits> = {},
): ChatHistoryMessage[] {
  const effective = { ...DEFAULT_LIMITS, ...limits };
  if (
    !Number.isInteger(effective.maxTurns) || effective.maxTurns < 0 ||
    !Number.isInteger(effective.maxTurnCharacters) || effective.maxTurnCharacters < 1 ||
    !Number.isInteger(effective.maxTotalCharacters) || effective.maxTotalCharacters < 1
  ) {
    throw new Error('Invalid conversation context limits');
  }

  if (effective.maxTurns === 0) return [];

  const candidates = history
    .filter((turn): turn is ChatHistoryMessage => turn?.role === 'user' && typeof turn.content === 'string')
    .slice(-effective.maxTurns);

  const selected: ChatHistoryMessage[] = [];
  let remaining = effective.maxTotalCharacters;
  for (let index = candidates.length - 1; index >= 0 && remaining > 0; index -= 1) {
    const content = cleanTurn(candidates[index].content, Math.min(effective.maxTurnCharacters, remaining));
    if (!content) continue;
    selected.push({ role: 'user', content });
    remaining -= content.length;
  }
  return selected.reverse();
}

/** A rough budget estimate for observability only; never used as a token guarantee. */
export function estimateTextTokens(text: string): number {
  return Math.ceil(text.length / 3.5);
}
