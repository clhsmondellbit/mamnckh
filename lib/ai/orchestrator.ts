import { selectConversationMode, type ConversationMode } from '@/lib/ai/modes';
import { normalizeVietnamese } from '@/lib/safety/classify';
import type { SupportTopic } from '@/lib/types';

export type AssistantModule =
  | 'chat'
  | 'study_support'
  | 'emotional_support'
  | 'reflection'
  | 'communication'
  | 'knowledge'
  | 'human_support_routing';

export interface OrchestrationDecision {
  mode: ConversationMode;
  module: AssistantModule;
  topicHint?: SupportTopic;
}

function moduleForMode(mode: ConversationMode): AssistantModule {
  switch (mode) {
    case 'study_support': return 'study_support';
    case 'reflection': return 'reflection';
    case 'problem_analysis': return 'emotional_support';
    case 'communication': return 'communication';
    case 'resource_guidance': return 'knowledge';
    case 'human_support': return 'human_support_routing';
    case 'decision_support':
    case 'listening':
    default: return 'chat';
  }
}

function inferTopic(mode: ConversationMode, message: string): SupportTopic | undefined {
  if (mode === 'communication') return 'communication';
  if (mode === 'reflection') return 'emotion_regulation';
  if (mode === 'resource_guidance' || mode === 'human_support') return 'other';
  if (mode !== 'study_support') return undefined;
  const normalized = normalizeVietnamese(message);
  if (/\b(ky thi|thi cu|thi tot nghiep|kiem tra|on thi)\b/i.test(normalized)) return 'exams';
  if (/\b(diem|diem so|ket qua hoc tap)\b/i.test(normalized)) return 'low_grades';
  if (/\b(mat dong luc|khong co dong luc)\b/i.test(normalized)) return 'motivation';
  return 'study_pressure';
}

/** Runtime intent routing only. No inferred mode or topic is persisted as a student profile. */
export function orchestrateSupportRequest(message: string, selectedTopic?: SupportTopic): OrchestrationDecision {
  const mode = selectConversationMode(message, selectedTopic);
  const selectedTopicMatchesMode = Boolean(selectedTopic && (
    (mode === 'study_support' && ['study_pressure', 'exams', 'low_grades', 'motivation'].includes(selectedTopic)) ||
    (mode === 'communication' && ['friends', 'communication'].includes(selectedTopic)) ||
    (mode === 'reflection' && selectedTopic === 'emotion_regulation')
  ));

  return {
    mode,
    module: moduleForMode(mode),
    topicHint: selectedTopicMatchesMode ? selectedTopic : inferTopic(mode, message),
  };
}
