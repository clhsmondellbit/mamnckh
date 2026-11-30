export type AIProviderLabel = 'openrouter' | 'openai-compatible' | 'unknown';
export type AIEventName = 'request_started' | 'request_succeeded' | 'request_failed' | 'request_timeout' | 'output_rejected' | 'safety_model_unavailable';

const LATENCY_BUCKETS = [250, 500, 1_000, 2_500, 5_000, 10_000, 20_000, 60_000] as const;
interface MetricCounter { count: number; latencyBuckets: number[]; latencyTotalMs: number; estimatedInputTokens: number; estimatedOutputTokens: number }
const counters = new Map<string, MetricCounter>();

/** Aggregate-only, process-local telemetry. No prompt, response, IP, session ID, or student text is accepted. */
export function recordAIEvent(input: { provider: AIProviderLabel; event: AIEventName; durationMs?: number; estimatedInputTokens?: number; estimatedOutputTokens?: number }): void {
  const key = `${input.provider}:${input.event}`;
  const metric = counters.get(key) ?? { count: 0, latencyBuckets: Array(LATENCY_BUCKETS.length + 1).fill(0), latencyTotalMs: 0, estimatedInputTokens: 0, estimatedOutputTokens: 0 };
  metric.count += 1;
  if (typeof input.durationMs === 'number' && Number.isFinite(input.durationMs) && input.durationMs >= 0) {
    metric.latencyTotalMs += input.durationMs;
    const bucketIndex = LATENCY_BUCKETS.findIndex((limit) => input.durationMs! <= limit);
    metric.latencyBuckets[bucketIndex === -1 ? LATENCY_BUCKETS.length : bucketIndex] += 1;
  }
  if (Number.isFinite(input.estimatedInputTokens) && (input.estimatedInputTokens ?? 0) >= 0) metric.estimatedInputTokens += input.estimatedInputTokens ?? 0;
  if (Number.isFinite(input.estimatedOutputTokens) && (input.estimatedOutputTokens ?? 0) >= 0) metric.estimatedOutputTokens += input.estimatedOutputTokens ?? 0;
  counters.set(key, metric);
}

export function getAIEventSnapshot() {
  return {
    scope: 'process-local-aggregate-only',
    latencyBucketUpperBoundsMs: [...LATENCY_BUCKETS, null],
    events: Object.fromEntries([...counters.entries()].map(([key, value]) => [key, {
      count: value.count,
      latencyBuckets: [...value.latencyBuckets],
      latencyTotalMs: value.latencyTotalMs,
      estimatedInputTokens: value.estimatedInputTokens,
      estimatedOutputTokens: value.estimatedOutputTokens,
    }])),
  };
}

export function resetAITelemetryForTests(): void {
  counters.clear();
}
