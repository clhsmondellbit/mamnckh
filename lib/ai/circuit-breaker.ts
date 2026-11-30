interface CircuitState {
  failures: number;
  openUntil: number;
  probeInFlight: boolean;
}

const states = new Map<string, CircuitState>();
const FAILURE_THRESHOLD = 3;
const COOLDOWN_MS = 30_000;

export class ProviderCircuitOpenError extends Error {
  readonly code = 'provider_circuit_open';
  constructor() {
    super('AI provider is temporarily unavailable');
    this.name = 'ProviderCircuitOpenError';
  }
}

/**
 * Process-local breaker to stop repeated calls to a failing provider. It is a
 * reliability aid, not a distributed circuit breaker; each deployment
 * instance maintains its own state.
 */
export async function withProviderCircuitBreaker<T>(key: string, operation: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const state = states.get(key) ?? { failures: 0, openUntil: 0, probeInFlight: false };
  let isProbe = false;

  if (state.openUntil > now) throw new ProviderCircuitOpenError();
  if (state.openUntil > 0) {
    if (state.probeInFlight) throw new ProviderCircuitOpenError();
    state.probeInFlight = true;
    isProbe = true;
  }
  states.set(key, state);

  try {
    const result = await operation();
    state.failures = 0;
    state.openUntil = 0;
    state.probeInFlight = false;
    return result;
  } catch (error) {
    state.probeInFlight = false;
    state.failures += 1;
    if (isProbe || state.failures >= FAILURE_THRESHOLD) state.openUntil = Date.now() + COOLDOWN_MS;
    states.set(key, state);
    throw error;
  }
}

export function resetProviderCircuitsForTests(): void {
  states.clear();
}

export function providerCircuitSnapshot(): Record<string, { failures: number; open: boolean }> {
  const now = Date.now();
  return Object.fromEntries([...states.entries()].map(([key, value]) => [key, {
    failures: value.failures,
    open: value.openUntil > now,
  }]));
}
