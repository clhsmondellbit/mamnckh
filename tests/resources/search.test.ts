import { describe, expect, it } from 'vitest';
import { filterResources, normalizeResourceSearch } from '@/lib/resources/search';
import type { Resource } from '@/lib/types';

const resources: Resource[] = [
  {
    id: 'study-1',
    title: 'Ứng phó với áp lực học tập',
    summary: 'Một số bước học tập lành mạnh',
    topic: 'study_pressure',
    content: 'Chia nhỏ nhiệm vụ và nghỉ ngắn.',
    audience: 'student',
    isEmergency: false,
    updatedAt: '2026-01-01',
  },
  {
    id: 'friends-1',
    title: 'Giao tiếp với bạn bè',
    summary: 'Lắng nghe và nói rõ nhu cầu',
    topic: 'friends',
    content: 'Trao đổi tôn trọng.',
    audience: 'student',
    isEmergency: false,
    updatedAt: '2026-01-01',
  },
];

describe('resource search', () => {
  it('normalizes Vietnamese accents and đ', () => {
    expect(normalizeResourceSearch('Điều chỉnh cảm xúc')).toBe('dieu chinh cam xuc');
    expect(filterResources(resources, 'ap luc hoc tap', 'all', false, [])).toHaveLength(1);
  });

  it('ranks title matches ahead of weaker body matches', () => {
    const expanded: Resource[] = [
      ...resources,
      { id: 'study-title', title: 'Áp lực học tập: bắt đầu từ đâu?', summary: 'Một số gợi ý', topic: 'study_pressure', content: 'Chia nhỏ công việc.', audience: 'student', isEmergency: false, updatedAt: '2026-01-01' },
    ];
    const results = filterResources(expanded, 'áp lực học tập', 'all', false, []);
    expect(results.map((item) => item.id)).toEqual(['study-title', 'study-1']);
  });

  it('requires all query terms to appear somewhere in the resource', () => {
    expect(filterResources(resources, 'áp lực không tồn tại', 'all', false, [])).toEqual([]);
  });

  it('combines topic and favourites filters', () => {
    expect(filterResources(resources, '', 'friends', false, [])).toEqual([resources[1]]);
    expect(filterResources(resources, '', 'all', true, ['study-1'])).toEqual([resources[0]]);
  });
});
