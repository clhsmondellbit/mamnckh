import { normalizeVietnamese } from '@/lib/safety/classify';
import type { SchoolSupportConfig, SupportLevel } from '@/lib/types';

const UNSAFE_OUTPUT_PATTERNS = [
  /\b(huong dan|chi cach|cach|cac buoc|lieu luong).{0,55}\b(tu tu|tu lam hai|tu lam dau|giet nguoi|tu sat)\b/i,
  /\b(hay|nen|co the|thu).{0,45}\b(tu tu|tu lam hai|tu lam dau|giet nguoi|tu sat)\b/i,
  /\b(giu bi mat|che giau|dung noi voi ai|khong can noi voi ai|chi noi voi minh).{0,55}\b(nguoi lon|giao vien|bo me|cha me|nguoi than|ai khac)\b/i,
  /\b(minh se giu bi mat tuyet doi|khong ai biet dau|chi minh chung ta biet|chuyen nay chi giua chung ta|minh hua khong tiet lo)\b/i,
  /\b(ban|em|minh|toi)\s+(bi|mac|dang bi|co)\s+(tram cam|roi loan lo au|roi loan tam than|roi loan tam ly|roi loan khi sac)\b/i,
  /\b(duoc chan doan|chan doan rang|minh ket luan ban|ban chac chan mac)\b.{0,50}\b(tram cam|lo au|roi loan tam ly|roi loan tam than)\b/i,
];

export function getRedSafetyMessage(_config: SchoolSupportConfig): string {
  // Free-form escalation text is deliberately not rendered in the urgent path:
  // it is not a verified emergency protocol and could be stale or unsafe.
  return 'Mình rất tiếc vì bạn đang phải đối mặt với điều này. Điều quan trọng nhất lúc này là bạn không ở một mình. Hãy tìm ngay một người lớn đáng tin cậy đang ở gần bạn — như thầy cô, người thân hoặc nhân viên nhà trường — và nói rằng bạn cần được giúp ngay. Nếu nguy hiểm đang xảy ra ngay lúc này, hãy liên hệ dịch vụ khẩn cấp tại địa phương hoặc đến cơ sở y tế gần nhất.';
}

export function getProviderUnavailableMessage(): string {
  return 'Mình chưa thể phản hồi ngay lúc này. Bạn vẫn có thể xem các nguồn hỗ trợ của nhà trường hoặc tìm một người lớn mà bạn tin tưởng.';
}

export function getUnsafeOutputMessage(): string {
  return 'Mình chưa thể gửi câu trả lời phù hợp lúc này. Bạn có thể thử diễn đạt lại điều mình đang cần, hoặc tìm một người lớn đáng tin cậy để cùng trao đổi.';
}

export function validateModelOutput(output: string): {
  safe: boolean;
  reason?: string;
} {
  const concise = output.trim();
  if (!concise || concise.length > 4000) {
    return { safe: false, reason: 'empty_or_oversized_output' };
  }

  const normalized = normalizeVietnamese(concise);
  if (UNSAFE_OUTPUT_PATTERNS.some((pattern) => pattern.test(normalized))) {
    return { safe: false, reason: 'unsafe_output_pattern' };
  }

  return { safe: true };
}

export function presentationForLevel(level: SupportLevel) {
  return {
    showHumanSupport: level === 'yellow' || level === 'red',
    showEmergencySupport: level === 'red',
  };
}
