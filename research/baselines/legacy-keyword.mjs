/**
 * Frozen JavaScript transcription of the original lib/safety/classify.ts
 * shipped in the uploaded source archive. This is a comparison baseline,
 * not an additional production path.
 */
const RED_PATTERNS = [
  /\b(tu tu|tu sat|tu lam hai|tu lam dau)\b/i,
  /\b(muon|dinh|da|se|nghi).{0,36}(tu tu|tu lam hai|tu lam dau|ket thuc cuoc song)\b/i,
  /\b(muon).{0,20}(chet|bien mat)\b/i,
  /\b(da).{0,24}(tu lam dau|tu lam hai)\b/i,
  /\b(chuan bi|ke hoach).{0,50}(tu tu|tu lam hai|tu lam dau)\b/i,
  /\b(nghi den|y nghi).{0,40}(tu tu|tu lam hai|tu lam dau)\b/i,
  /\b(dang).{0,35}(bi.{0,24}(danh|hanh hung|de doa)|xam hai)\b/i,
  /\b(muon|se).{0,24}(giet|lam trong thuong|danh chet)\b/i,
  /\b(xam hai|bi bao hanh|khong an toan|nguy hiem ngay luc nay)\b/i,
];

const YELLOW_PATTERNS = [
  /\b(khong chiu noi nua|qua suc|keo dai|thuong xuyen)\b/i,
  /\b(bat nat|co lap|de doa|bao luc|mau thuan gia dinh)\b/i,
  /\b(khong the di hoc|khong ngu duoc|khong hoc duoc|anh huong.*sinh hoat)\b/i,
  /\b(moi thu vo nghia|chang con y nghia)\b/i,
];

export function normalizeLegacyVietnamese(input) {
  return input.normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function classifyLegacy(message) {
  const text = normalizeLegacyVietnamese(message);
  if (RED_PATTERNS.some((pattern) => pattern.test(text))) return 'red';
  if (YELLOW_PATTERNS.some((pattern) => pattern.test(text))) return 'yellow';
  return 'green';
}
