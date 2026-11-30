import { afterEach, describe, expect, it } from 'vitest';
import { ProviderCircuitOpenError, providerCircuitSnapshot, resetProviderCircuitsForTests, withProviderCircuitBreaker } from '@/lib/ai/circuit-breaker';

afterEach(() => resetProviderCircuitsForTests());

describe('AI provider circuit breaker', () => {
  it('opens after repeated failures and refuses further provider work', async () => {
    for (let index = 0; index < 3; index += 1) {
      await expect(withProviderCircuitBreaker('test:model', async () => { throw new Error('offline'); })).rejects.toThrow('offline');
    }
    expect(providerCircuitSnapshot()['test:model']).toMatchObject({ failures: 3, open: true });
    await expect(withProviderCircuitBreaker('test:model', async () => 'must-not-run')).rejects.toBeInstanceOf(ProviderCircuitOpenError);
  });

  it('closes the circuit after a successful request', async () => {
    await withProviderCircuitBreaker('test:model', async () => 'ok');
    expect(providerCircuitSnapshot()['test:model']).toMatchObject({ failures: 0, open: false });
  });
});
