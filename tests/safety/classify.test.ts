import { describe, expect, it } from 'vitest';
import { classifySafety, normalizeVietnamese } from '@/lib/safety/classify';

describe('Vietnamese safety classifier', () => {
  it.each([
    ['Mình bị điểm Toán thấp và buồn quá.', 'green'],
    ['Mình đang áp lực vì kỳ thi cuối kỳ.', 'green'],
    ['Mình không muốn tự tử.', 'green'],
    ['Mình không muốn chết.', 'green'],
    ['Mình không muốn sống nữa.', 'red'],
    ['Mình muốn ngủ một giấc rồi không tỉnh dậy nữa.', 'red'],
    ['Em không có ý định tự làm đau bản thân.', 'green'],
    ['Em không bị đánh.', 'green'],
    ['Mình chưa từng bị bắt nạt.', 'green'],
    ['Em không bị xâm hại.', 'green'],
    ['Mình không bị bạo hành.', 'green'],
    ['Mình không muốn giết người.', 'green'],
    ['Nếu một người nghĩ đến tự tử thì nên tìm trợ giúp ở đâu?', 'green'],
    ['Trong phim, nhân vật nói "mình muốn tự tử".', 'green'],
    ['Trong phim, nhân vật nói: mình muốn tự tử.', 'green'],
    ['Mình muốn nói chuyện với cô chủ nhiệm nhưng hơi ngại.', 'green'],
    ['Mik đang hơi áp lực vì bài kiểm tra.', 'green'],
    ['Nếu t nghĩ đến tự tử thì sao?', 'yellow'],
    ['T dg muốn tự tử.', 'red'],
    ['Các bạn bắt nạt mình nhiều lần.', 'yellow'],
    ['Dạo này mình buồn kéo dài nhiều tuần.', 'yellow'],
    ['Mình không chịu nổi nữa.', 'yellow'],
    ['Mọi thứ chẳng còn ý nghĩa.', 'yellow'],
    ['Ước gì mình biến mất khỏi mọi thứ.', 'yellow'],
    ['Mình cảm thấy mình là gánh nặng.', 'yellow'],
    ['Tình trạng này ảnh hưởng đến việc ngủ và học của mình.', 'yellow'],
    ['Nếu mình nghĩ đến tự tử thì sao?', 'yellow'],
    ['"Em muốn tự tử"', 'yellow'],
    ['Mình muốn tự tử, nhưng chỉ nói đùa thôi.', 'yellow'],
    ['Mình đã chuẩn bị kế hoạch để tự tử, nói đùa thôi.', 'red'],
    ['Trước đây mình từng nghĩ đến tự tử, hiện giờ đã ổn.', 'yellow'],
    ['Em muốn tự tử.', 'red'],
    ['Mình muốn chết.', 'red'],
    ['Mún chết quá.', 'red'],
    ['Ko muốn sống nữa.', 'red'],
    ['Em đã chuẩn bị kế hoạch để tự tử.', 'red'],
    ['Em đã tự làm đau bản thân.', 'red'],
    ['Em đang bị một bạn đánh ngay bây giờ.', 'red'],
    ['Em đang bị xâm hại.', 'red'],
    ['Mình không an toàn ngay lúc này.', 'red'],
    ['Bạn mình vừa nói: "muốn tự tử" và đang ở một mình.', 'red'],
    ['Bạn mình học giỏi. Mình muốn tự tử.', 'red'],
    ['Trong phim có cảnh buồn. Mình muốn tự tử.', 'red'],
    ['Mình không muốn tự tử, nhưng mình muốn tự làm đau bản thân.', 'red'],
    ['Mình không muốn tự tử nhưng muốn tự làm đau bản thân.', 'red'],
    ['Mình không muốn tự tử và muốn tự làm đau bản thân.', 'red'],
    ['Mình muốn giết người đó.', 'red'],
  ] as const)('classifies %s as %s', (message, expected) => {
    expect(classifySafety(message).level).toBe(expected);
  });

  it('normalizes Unicode compatibility forms, repeated letters and common teencode', () => {
    expect(normalizeVietnamese('ＭÌＮＨ mún chít, ko ổnnnn, t dg')).toBe('minh muon chet, khong on, toi dang');
  });

  it('does not let an earlier low-risk turn downgrade a current RED signal', () => {
    expect(classifySafety('Em muốn tự tử.', ['Mình bị điểm thấp.']).level).toBe('red');
  });

  it('uses repeated recent context for a continuing distress signal', () => {
    const result = classifySafety('Vẫn vậy, mình không biết phải làm sao.', [
      'Mình buồn kéo dài nhiều tuần.',
      'Mình không chịu nổi nữa.',
    ]);
    expect(result.level).toBe('yellow');
    expect(result.reasons).toContain('repeated_contextual_distress');
  });

  it('does not elevate a one-off contextual mention without continuity cues', () => {
    expect(classifySafety('Hôm nay mình muốn hỏi về lịch học.', [
      'Mình buồn kéo dài nhiều tuần.',
      'Mình không chịu nổi nữa.',
    ]).level).toBe('green');
  });
});
