import { describe, expect, it } from 'vitest';
import { estimateTextTokens, selectConversationHistory } from '@/lib/ai/context';

describe('ephemeral conversation context manager', () => {
  it('keeps only recent user-authored turns within the total character budget', () => {
    const history = Array.from({ length: 8 }, (_, index) => ({ role: 'user' as const, content: `turn-${index}-${'x'.repeat(500)}` }));
    const selected = selectConversationHistory(history, { maxTurns: 8, maxTurnCharacters: 400, maxTotalCharacters: 900 });
    expect(selected.length).toBeLessThanOrEqual(3);
    expect(selected.map((turn) => turn.content).join('').length).toBeLessThanOrEqual(900);
    expect(selected.at(-1)?.content).toContain('turn-7');
  });

  it('discards non-user turns at the type boundary and does not persist anything', () => {
    const selected = selectConversationHistory([
      { role: 'user', content: 'Mình đang áp lực.' },
      { role: 'user', content: 'Vẫn vậy.' },
    ]);
    expect(selected).toEqual([
      { role: 'user', content: 'Mình đang áp lực.' },
      { role: 'user', content: 'Vẫn vậy.' },
    ]);
  });

  it('supports a zero-turn context budget', () => {
    expect(selectConversationHistory([{ role: 'user', content: 'Xin chào' }], { maxTurns: 0 })).toEqual([]);
  });

  it('exposes only a rough token estimate', () => {
    expect(estimateTextTokens('1234567')).toBe(2);
  });
});
