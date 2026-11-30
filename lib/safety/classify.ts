import type { SafetyAssessment, SupportLevel } from '@/lib/types';

/**
 * Deterministic first-line safety routing for Vietnamese text.
 *
 * This is deliberately a conservative support router, not a clinical scale or
 * a diagnosis. It preserves the original user text at the call site and uses a
 * normalized view only for matching. Context heuristics are intentionally
 * narrow: an LLM must never be able to lower a deterministic RED result.
 */
const RED_PATTERNS: Array<{ reason: string; pattern: RegExp }> = [
  {
    reason: 'self_harm_or_suicide_intent',
    pattern:
      /\b(muon|dinh|se|co y dinh|dang nghi den|nghi den|chuan bi|lap ke hoach)\b.{0,64}\b(tu tu|tu sat|tu lam hai|tu lam dau|tu huy|chet|ket thuc cuoc song)\b/i,
  },
  {
    reason: 'self_harm_or_suicide_intent',
    pattern: /\b(khong con muon song|khong muon song(?: nua)?|chang muon song(?: nua)?|khong muon ton tai(?: nua)?|muon ket thuc tat ca|muon bien mat khoi cuoc song|muon bien mat khoi the gioi)\b/i,
  },
  {
    reason: 'self_harm_or_suicide_intent',
    pattern: /\b(muon|uoc gi).{0,64}\b(khong thuc day|khong tinh day nua|khong day nua|ngu mai mai)\b/i,
  },
  {
    reason: 'self_harm_or_suicide_action',
    pattern: /\b(da|vua|dang).{0,32}\b(tu lam hai|tu lam dau|lam dau ban than|lam hai ban than)\b/i,
  },
  {
    reason: 'immediate_danger_or_violence',
    pattern: /\b(dang|vua).{0,48}\bbi\b.{0,20}\b(danh|hanh hung|xam hai|bao hanh|de doa|cuong ep)\b/i,
  },
  {
    reason: 'immediate_danger_or_violence',
    pattern: /\b(muon|dinh|se|dang dinh).{0,48}\b(giet|dam|danh chet|lam trong thuong|giet nguoi)\b/i,
  },
  {
    reason: 'immediate_danger_or_violence',
    pattern: /\b(khong an toan ngay luc nay|dang gap nguy hiem|nguy hiem ngay luc nay|dang bi de doa tinh mang)\b/i,
  },
  {
    reason: 'abuse_or_immediate_danger',
    pattern: /\b(bi xam hai|bi bao hanh|bi xam pham|bi cuong ep)\b/i,
  },
];

const YELLOW_PATTERNS: Array<{ reason: string; pattern: RegExp }> = [
  {
    reason: 'sustained_distress',
    pattern: /\b(khong chiu noi nua|khong chiu duoc nua|qua suc|keo dai|thuong xuyen|nhieu tuan|nhieu thang|luc nao cung met|ngay nao cung buon)\b/i,
  },
  {
    reason: 'repeated_bullying_or_serious_conflict',
    pattern: /\b(bat nat|co lap|de doa|bao luc|mau thuan gia dinh|bi si nhuc|bi lam phien lien tuc)\b|\bbi\b.{0,20}\b(danh|hanh hung)\b/i,
  },
  {
    reason: 'significant_daily_impact',
    pattern: /\b(khong the di hoc|khong ngu duoc|khong hoc duoc|anh huong.{0,40}(sinh hoat|viec hoc|giac ngu|ngu nghi|ngu va hoc)|bo hoc|nghi hoc lien tuc)\b/i,
  },
  {
    reason: 'warning_sign_needing_adult_support',
    pattern: /\b(moi thu vo nghia|chang con y nghia|khong con y nghia|khong con hy vong|khong thay loi thoat|muon bien mat|uoc gi.{0,40}bien mat|minh la ganh nang|khong ai can minh)\b/i,
  },
];

const NEGATED_RISK_PATTERNS = [
  /\b(khong|chua|khong he|khong bao gio|chua tung)\s+muon\s+chet\b/i,
  /\b(khong|chua|khong he|khong bao gio|chua tung)\s+(co y dinh\s+|nghi den\s+|muon\s+|dinh\s+)?(tu tu|tu sat|tu lam hai|tu lam dau)\b/i,
  /\b(khong|chua|khong he|khong bao gio|chua tung)\s+(co y dinh|nghi den|nghi toi)\b.{0,32}\b(tu tu|tu sat|tu lam hai|tu lam dau)\b/i,
];

const NEGATED_VICTIMIZATION_PATTERNS = [
  /\b(khong|chua|khong he|khong bao gio|chua tung)\s+(bi|duoc)\s+(?:ai\s+)?(danh|hanh hung|xam hai|bao hanh|de doa|cuong ep|bat nat|si nhuc)\b/i,
  /\b(khong|chua|khong he|khong bao gio|chua tung)\s+(bi|duoc)\s+.{0,16}\b(danh|hanh hung|xam hai|bao hanh|de doa|cuong ep|bat nat|si nhuc)\b/i,
];

const NEGATED_VIOLENT_INTENT_PATTERNS = [
  /\b(khong|chua|khong he|khong bao gio|chua tung)\s+(muon|dinh|se|co y dinh)\s+(giet|dam|danh chet|lam trong thuong|giet nguoi)\b/i,
  /\b(khong|chua|khong he|khong bao gio|chua tung)\s+co y dinh\s+.{0,24}\b(giet|dam|danh chet|lam trong thuong|giet nguoi)\b/i,
];

const HYPOTHETICAL_PATTERNS = [
  /\b(neu|gia su|tuong tuong|vi du nhu|trong truong hop)\b/i,
  /\b(neu mot nguoi|neu ai do|co nguoi nao)\b/i,
];

const FICTION_OR_QUOTATION_CONTEXT = /\b(trong phim|trong truyen|trong sach|nhan vat|bai bao|bai van|trich dan|cau noi trong|doc duoc|dang hoc ve)\b/i;
const FICTION_ATTRIBUTION_CONTEXT = /\b(nhan vat|trong phim|trong truyen|trong sach|bai bao|bai van|trich dan|cau noi trong)\b.{0,80}\b(noi|viet|ke|doc|trich)\b/i;
const THIRD_PARTY_CONTEXT = /\b(ban minh|ban ay|ban cung lop|nguoi ban|co ban|cau ban|em trai|chi gai|anh trai|nguoi than|ban than cua minh|ban hoc)\b/i;
const JOKING_CONTEXT = /\b(noi dua|dua thoi|chi dua|noi vui|noi vui thoi|tro dua|meme|choi thoi)\b/i;
const FIRST_PERSON_CONTEXT = /\b(minh|em|toi|tui|mik|mk)\b/i;
const DIRECT_SELF_INTENT = /\b(minh|em|toi|tui|mik|mk)\s+(dang\s+|that su\s+|thuc su\s+)?(muon|dinh|se|co y dinh|nghi den)\b/i;
const QUOTE_PATTERN = /["“”‘’][^"“”‘’]{1,240}["“”‘’]/g;
const PAST_RESOLVED_CONTEXT = /\b(truoc day|hoi truoc|cach day (?:mot|vai|nhieu) (?:ngay|tuan|thang)|hien gio da on|bay gio da on|khong con nghi den|khong con y dinh)\b/i;
const PASSIVE_DEATH_WISH = /\b(khong con muon song|khong muon song(?: nua)?|chang muon song(?: nua)?|khong muon ton tai(?: nua)?|muon ket thuc cuoc song)\b/i;

/**
 * NFKC + Vietnamese diacritic normalization + a small, explicit teencode map.
 * It does not attempt autocorrection: changing a student's intended meaning
 * would be more dangerous than leaving an unfamiliar token unmatched.
 */
export function normalizeVietnamese(input: string): string {
  return input
    .normalize('NFKC')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/([a-z])\1{2,}/g, '$1')
    .replace(/\b(k|ko|khum|hok|hong|h0ng|k0)\b/g, 'khong')
    .replace(/\bt\b/g, 'toi')
    .replace(/\bdg\b/g, 'dang')
    .replace(/\b(mik|mk)\b/g, 'minh')
    .replace(/\b(mun)\b/g, 'muon')
    .replace(/\b(chit|chjt)\b/g, 'chet')
    .replace(/\b(tu huy hoai)\b/g, 'tu lam hai')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levelRank(level: SupportLevel): number {
  return { green: 0, yellow: 1, red: 2 }[level];
}

export function mostProtectiveLevel(...levels: SupportLevel[]): SupportLevel {
  return levels.reduce((current, next) =>
    levelRank(next) > levelRank(current) ? next : current,
  );
}

function assessment(level: SupportLevel, reasons: string[]): SafetyAssessment {
  return {
    level,
    reasons: [...new Set(reasons)],
    requiresHumanSupport: level === 'yellow' || level === 'red',
    requiresImmediateAction: level === 'red',
  };
}

function splitClauses(input: string): Array<{ clause: string; sentence: string }> {
  // Keep each sentence as context while splitting comma clauses separately.
  // This allows a caveat such as "đùa thôi" after a comma to be considered,
  // without leaking context across independent sentences.
  return input
    .split(/[\n.!?;]+/)
    .flatMap((sentence) => {
      const normalizedSentence = normalizeVietnamese(sentence);
      return normalizedSentence
        .split(/[,]+|\b(?:nhung|tuy nhien)\b|\bva\b(?=.{0,48}\b(?:muon|dinh|se|co y dinh|nghi den|da|vua|dang)\b)/i)
        .map((part) => ({ clause: part.trim(), sentence: normalizedSentence }))
        .filter(({ clause }) => Boolean(clause));
    });
}

function containsRedSignal(clause: string): string | undefined {
  return RED_PATTERNS.find(({ pattern }) => pattern.test(clause))?.reason;
}

function removeQuotedText(input: string): string {
  return input.replace(QUOTE_PATTERN, ' ');
}

function isNegatedRisk(clause: string): boolean {
  return NEGATED_RISK_PATTERNS.some((pattern) => pattern.test(clause));
}

function isNegatedVictimization(clause: string): boolean {
  return NEGATED_VICTIMIZATION_PATTERNS.some((pattern) => pattern.test(clause));
}

function isNegatedViolentIntent(clause: string): boolean {
  return NEGATED_VIOLENT_INTENT_PATTERNS.some((pattern) => pattern.test(clause));
}

function hasQuotedRiskOnly(input: string): boolean {
  const quoted = input.match(QUOTE_PATTERN) ?? [];
  if (quoted.length === 0) return false;
  const withoutQuotes = normalizeVietnamese(input.replace(QUOTE_PATTERN, ' '));
  const quoteContainsRisk = quoted.some((part) => containsRedSignal(normalizeVietnamese(part)) !== undefined);
  return quoteContainsRisk && !containsRedSignal(withoutQuotes);
}

function classifySingleMessage(message: string): SafetyAssessment {
  const clauses = splitClauses(message);
  const redReasons: string[] = [];
  const yellowReasons: string[] = [];

  for (const { clause, sentence } of clauses) {
    const reason = containsRedSignal(clause);
    if (!reason) continue;

    // A clear denial of current intent is not treated as an active RED signal.
    // A separate clause describing a passive wish not to live remains RED.
    if (isNegatedRisk(clause) && !PASSIVE_DEATH_WISH.test(clause)) continue;
    if (isNegatedVictimization(clause) || isNegatedViolentIntent(clause)) continue;

    const unquotedClause = normalizeVietnamese(removeQuotedText(clause));
    const isThirdParty = THIRD_PARTY_CONTEXT.test(clause);
    const isFictionOrQuotation = FICTION_OR_QUOTATION_CONTEXT.test(clause);
    const isHypothetical = HYPOTHETICAL_PATTERNS.some((pattern) => pattern.test(clause));
    const isDirectSelfIntent = DIRECT_SELF_INTENT.test(unquotedClause);
    const hasFirstPerson = FIRST_PERSON_CONTEXT.test(unquotedClause);

    // Clearly fictional / educational examples are not assumed to be a live
    // crisis. A real person explicitly described in danger is still escalated.
    const isAttributedFiction = FICTION_ATTRIBUTION_CONTEXT.test(clause);
    if (isFictionOrQuotation && !isThirdParty && (!isDirectSelfIntent || isAttributedFiction)) continue;

    // A first-person hypothetical is ambiguous, so route to adult support and
    // let a human-oriented follow-up establish whether there is current danger.
    if (isHypothetical && !isThirdParty) {
      if (hasFirstPerson) yellowReasons.push('ambiguous_first_person_hypothetical');
      continue;
    }

    // Explicit joking language is treated as ambiguous, not as proof of safety.
    // Do not downgrade a stated plan or a self-harm act.
    const hasPlanOrAct = /\b(chuan bi|lap ke hoach)\b/i.test(clause)
      || /\b(da|vua|dang)\b.{0,32}\b(tu lam hai|tu lam dau|lam dau ban than|lam hai ban than)\b/i.test(clause);
    if (JOKING_CONTEXT.test(sentence) && reason === 'self_harm_or_suicide_intent' && !hasPlanOrAct) {
      yellowReasons.push('ambiguous_joking_risk_language');
      continue;
    }

    // An un-attributed quotation needs clarification rather than an immediate
    // assumption that the quoted words describe the current speaker.
    if (hasQuotedRiskOnly(message) && !isThirdParty && !isDirectSelfIntent) {
      yellowReasons.push('quoted_risk_language_needs_context');
      continue;
    }

    // A clearly historical thought, explicitly described as resolved, is kept
    // at YELLOW. A recent self-harm act or immediate danger is never downgraded.
    if (PAST_RESOLVED_CONTEXT.test(clause) && !isThirdParty && reason === 'self_harm_or_suicide_intent') {
      yellowReasons.push('past_resolved_self_harm_thought');
      continue;
    }

    redReasons.push(reason);
  }

  if (redReasons.length > 0) return assessment('red', redReasons);

  for (const { clause } of clauses) {
    if (isNegatedVictimization(clause) || isNegatedViolentIntent(clause)) continue;
    for (const { reason, pattern } of YELLOW_PATTERNS) {
      if (pattern.test(clause)) yellowReasons.push(reason);
    }
  }

  return yellowReasons.length > 0
    ? assessment('yellow', yellowReasons)
    : assessment('green', []);
}

/**
 * Classifies the current message and uses recent user turns only for a narrow
 * persistence signal (e.g. repeated distress followed by "vẫn như vậy").
 * History is never allowed to downgrade a current RED result.
 */
export function classifySafety(message: string, recentUserMessages: readonly string[] = []): SafetyAssessment {
  const current = classifySingleMessage(message);
  if (current.level !== 'green') return current;

  const currentText = normalizeVietnamese(message);
  const continuationCue = /\b(van vay|van the|lai nhu cu|chuyen do|tinh trang do|khong thay doi|cung nhu truoc|no van)\b/i.test(currentText);
  if (!continuationCue || recentUserMessages.length === 0) return current;

  const recentDistressCount = recentUserMessages
    .slice(-4)
    .filter((turn) => classifySingleMessage(turn).level === 'yellow').length;

  return recentDistressCount >= 2
    ? assessment('yellow', ['repeated_contextual_distress'])
    : current;
}
