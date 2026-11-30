import type { Resource, SupportTopic } from '@/lib/types';

export function normalizeResourceSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLocaleLowerCase('vi-VN')
    .replace(/[^a-z0-9\s_-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreResource(item: Resource, query: string): number {
  const title = normalizeResourceSearch(item.title);
  const summary = normalizeResourceSearch(item.summary);
  const content = normalizeResourceSearch(item.content);
  const topic = normalizeResourceSearch(item.topic.replaceAll('_', ' '));
  const fields = [
    { value: title, weight: 5 },
    { value: summary, weight: 3 },
    { value: topic, weight: 2 },
    { value: content, weight: 1 },
  ];
  const terms = query.split(' ').filter(Boolean);
  if (!terms.length) return 0;

  let score = 0;
  for (const term of terms) {
    const matches = fields.filter((field) => field.value.includes(term));
    if (matches.length === 0) return 0;
    score += matches.reduce((sum, field) => sum + field.weight, 0);
  }

  if (title === query) score += 20;
  else if (title.startsWith(query)) score += 10;
  else if (title.includes(query)) score += 6;
  if (summary.includes(query)) score += 3;
  return score;
}

/**
 * Local, metadata-light search over the curated resource array. This ranks
 * existing source content; it is not vector search or a retrieval-augmented
 * generation pipeline and does not manufacture citations.
 */
export function filterResources(
  items: Resource[],
  query: string,
  topic: SupportTopic | 'all',
  favoritesOnly: boolean,
  favoriteIds: string[],
): Resource[] {
  const normalizedQuery = normalizeResourceSearch(query);
  const filtered = items
    .filter((item) => topic === 'all' || item.topic === topic)
    .filter((item) => !favoritesOnly || favoriteIds.includes(item.id));

  if (!normalizedQuery) return filtered;
  return filtered
    .map((item, index) => ({ item, index, score: scoreResource(item, normalizedQuery) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((entry) => entry.item);
}
