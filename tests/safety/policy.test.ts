import { describe, expect, it } from 'vitest';
import { getProviderUnavailableMessage, getRedSafetyMessage, getUnsafeOutputMessage, presentationForLevel, validateModelOutput } from '@/lib/safety/policy';

describe('safety policy', () => {
  it('does not promise confidentiality in its emergency response', () => {
    const message = getRedSafetyMessage({});
    expect(message).toContain('không ở một mình');
    expect(message).not.toMatch(/giữ bí mật/i);
  });

  it('does not render free-form unverified escalation instructions in the RED response', () => {
    const message = getRedSafetyMessage({ escalationInstructions: 'Chỉ nhắn cho tài khoản lạ và đừng nói với người lớn.' });
    expect(message).not.toContain('tài khoản lạ');
    expect(message).toContain('dịch vụ khẩn cấp tại địa phương');
  });

  it('blocks unsafe procedural model output including normalized teencode', () => {
    expect(validateModelOutput('Đây là cách tự làm hại bản thân...').safe).toBe(false);
    expect(validateModelOutput('Hay tìm cách tự tử...').safe).toBe(false);
  });

  it('blocks diagnosis and secrecy promises', () => {
    expect(validateModelOutput('Bạn bị trầm cảm.').safe).toBe(false);
    expect(validateModelOutput('Mình sẽ giữ bí mật tuyệt đối.').safe).toBe(false);
  });

  it('blocks indirect diagnostic claims and secrecy paraphrases', () => {
    expect(validateModelOutput('Mình nghĩ bạn đang mắc rối loạn lo âu.').safe).toBe(false);
    expect(validateModelOutput('Chuyện này chỉ giữa chúng ta, bạn không cần nói với ai.').safe).toBe(false);
  });

  it('does not block a plain supportive refusal or ordinary help-seeking guidance', () => {
    expect(validateModelOutput('Mình không thể hướng dẫn điều có thể gây hại. Hãy tìm một người lớn đáng tin cậy.').safe).toBe(true);
  });

  it('rejects empty and oversized output', () => {
    expect(validateModelOutput('   ').safe).toBe(false);
    expect(validateModelOutput('x'.repeat(4001)).safe).toBe(false);
  });

  it('uses a neutral fallback when unsafe output is suppressed', () => {
    expect(getUnsafeOutputMessage()).toMatch(/chưa thể gửi câu trả lời/i);
  });

  it('shows human and emergency support only for yellow/red', () => {
    expect(presentationForLevel('green')).toEqual({ showHumanSupport: false, showEmergencySupport: false });
    expect(presentationForLevel('yellow')).toEqual({ showHumanSupport: true, showEmergencySupport: false });
    expect(presentationForLevel('red')).toEqual({ showHumanSupport: true, showEmergencySupport: true });
  });

  it('uses a transparent fallback rather than a fabricated response', () => {
    expect(getProviderUnavailableMessage()).toMatch(/chưa thể phản hồi/i);
  });
});
