import { describe, expect, it } from 'vitest';
import { selectConversationMode } from '@/lib/ai/modes';
import { orchestrateSupportRequest } from '@/lib/ai/orchestrator';

describe('conversation mode selection', () => {
  it('routes requests for a real person above ordinary conversation modes', () => {
    expect(selectConversationMode('Mình muốn gặp cô tư vấn học đường để nói chuyện về lịch học.')).toBe('human_support');
  });

  it('selects resource guidance only for a concrete resource request', () => {
    expect(selectConversationMode('Bạn có thể tìm tài liệu chính thức về quản lý áp lực học tập không?')).toBe('resource_guidance');
  });

  it('selects decision support for explicit choices', () => {
    expect(selectConversationMode('Mình phân vân không biết nên chọn phương án nào.')).toBe('decision_support');
  });

  it('selects communication help for preparing a message', () => {
    expect(selectConversationMode('Giúp mình soạn tin nhắn xin lỗi bạn nhé.')).toBe('communication');
  });

  it('selects study support for study planning', () => {
    expect(selectConversationMode('Giúp mình lập kế hoạch ôn tập tuần này.')).toBe('study_support');
  });

  it('selects problem analysis when explicitly asked to find causes', () => {
    expect(selectConversationMode('Mình muốn phân tích nguyên nhân vì sao hai đứa hay cãi nhau.')).toBe('problem_analysis');
  });

  it('selects reflection for an explicit emotion-labeling request', () => {
    expect(selectConversationMode('Giúp mình gọi tên cảm xúc và nhìn lại bản thân.')).toBe('reflection');
  });

  it('defaults to listening and uses a selected topic only when the message has no clearer intent', () => {
    expect(selectConversationMode('Hôm nay mình thấy hơi mệt.')).toBe('listening');
    expect(orchestrateSupportRequest('Xin chào', 'friends')).toMatchObject({ mode: 'communication', module: 'communication', topicHint: 'friends' });
  });

  it('does not let a selected topic override an explicit request for a trusted adult', () => {
    expect(orchestrateSupportRequest('Mình muốn gặp cô tư vấn học đường ngay', 'friends')).toMatchObject({ mode: 'human_support', module: 'human_support_routing', topicHint: 'other' });
  });

  it('does not let a selected topic override an explicit resource request', () => {
    expect(orchestrateSupportRequest('Bạn có thể tìm tài liệu chính thức về an toàn học đường không?', 'study_pressure')).toMatchObject({ mode: 'resource_guidance', module: 'knowledge' });
  });
});
