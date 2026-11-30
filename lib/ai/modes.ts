import { normalizeVietnamese } from '@/lib/safety/classify';
import type { SupportTopic } from '@/lib/types';

export const CONVERSATION_MODES = [
  'listening',
  'reflection',
  'problem_analysis',
  'decision_support',
  'communication',
  'study_support',
  'resource_guidance',
  'human_support',
] as const;

export type ConversationMode = (typeof CONVERSATION_MODES)[number];

interface ModeRule {
  mode: ConversationMode;
  topic?: SupportTopic;
  patterns: RegExp[];
  weight: number;
}

const rules: ModeRule[] = [
  {
    mode: 'human_support', weight: 12,
    patterns: [
      /\b(muon|can|co the) (gap|noi chuyen voi) (thay|co|giao vien|nguoi lon|tu van vien)\b/i,
      /\b(tim|ket noi|lien he) (nguoi ho tro|tu van hoc duong|thay co|giao vien)\b/i,
      /\b(can nguoi lon giup|khong muon o mot minh)\b/i,
    ],
  },
  {
    mode: 'resource_guidance', topic: 'other', weight: 10,
    patterns: [
      /\b(tim|goi y|cho minh) (tai lieu|nguon|thong tin|dia chi|noi ho tro|duong day)\b/i,
      /\b(co the lien he o dau|nguon ho tro nao|thong tin chinh thuc)\b/i,
    ],
  },
  {
    mode: 'decision_support', weight: 9,
    patterns: [
      /\b(phan van|khong biet nen chon|nen chon|lua chon nao|quyet dinh|so sanh cac cach)\b/i,
      /\b(neu chon|mot mat|mat khac|uu diem|nhuoc diem)\b/i,
    ],
  },
  {
    mode: 'communication', topic: 'communication', weight: 8,
    patterns: [
      /\b(soan|viet|chuan bi) (tin nhan|loi noi|cach noi|email)\b/i,
      /\b(lam sao de noi|noi chuyen voi|giai thich voi|tu choi|xin loi|dat gioi han)\b/i,
      /\b(giao tiep|trinh bay y kien)\b/i,
    ],
  },
  {
    mode: 'study_support', topic: 'study_pressure', weight: 7,
    patterns: [
      /\b(bai tap|lich hoc|ke hoach hoc tap|lap ke hoach|phan chia nhiem vu|kiem tra|thi cu|diem so|qua tai viec hoc|dong luc hoc|on tap)\b/i,
      /\b(hoc mon|thoi gian bieu|deadline|bai kiem tra)\b/i,
    ],
  },
  {
    mode: 'problem_analysis', weight: 6,
    patterns: [
      /\b(phan tich|tim nguyen nhan|vi sao lai|tai sao lai|dieu gi dang xay ra|nhin ro van de)\b/i,
      /\b(co nhieu van de|khong hieu chuyen gi|muon hieu ro hon)\b/i,
    ],
  },
  {
    mode: 'reflection', topic: 'emotion_regulation', weight: 5,
    patterns: [
      /\b(nhin lai ban than|tu nhin nhan|phan tu|nhat ky|goi ten cam xuc|nhan dien cam xuc)\b/i,
      /\b(minh dang cam thay gi|cam xuc cua minh|suy nghi cua minh)\b/i,
    ],
  },
];

const topicMode: Partial<Record<SupportTopic, ConversationMode>> = {
  study_pressure: 'study_support', exams: 'study_support', low_grades: 'study_support', motivation: 'study_support',
  friends: 'communication', communication: 'communication', emotion_regulation: 'reflection',
};

/** Deterministic intent routing. Safety assessment runs separately and always takes precedence. */
export function selectConversationMode(message: string, selectedTopic?: SupportTopic): ConversationMode {
  const normalized = normalizeVietnamese(message);
  const scored = rules
    .map((rule) => ({ mode: rule.mode, score: rule.patterns.reduce((sum, pattern) => sum + (pattern.test(normalized) ? rule.weight : 0), 0) }))
    .filter((candidate) => candidate.score > 0)
    .sort((a, b) => b.score - a.score);

  // A concrete intent in the actual message outranks the optional topic chip.
  // This prevents a stale `friends`/`study` selection from hiding a request
  // to reach a trusted adult or find a resource.
  if (scored[0]) return scored[0].mode;
  return (selectedTopic && topicMode[selectedTopic]) || 'listening';
}
