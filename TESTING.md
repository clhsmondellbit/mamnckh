# TESTING — MẦM Phase 2

## Hồ sơ kiểm thử lịch sử được ghi trong archive nguồn (không chạy lại trong đợt nâng cấp này)

| Kiểm tra | Trạng thái | Kết quả thực tế |
|---|---|---|
| Đọc source + kiểm tra cấu trúc | Historical PASS | Được ghi trong tài liệu nguồn; baseline hiện tại được kiểm tra lại và ghi ở `docs/IMPLEMENTATION_LOG.md`. |
| TypeScript syntax-only parse (historical) | Historical PASS | Tài liệu nguồn ghi nhận kết quả parse-only; không phải typecheck. |
| Runtime utility smoke checks | Historical PASS | 23 Node assertions: phone normalization/format, AI routing, process-local rate limit, AES-256-GCM round-trip/tamper rejection và scrypt password hash/verify. |
| Unit test Vitest: phone/orchestrator | BLOCKED | `npm test -- --reporter=dot` exit 127 (`vitest: not found`); không thể cài do npm registry DNS không hoạt động. |
| TypeScript (`npm run typecheck`) | BLOCKED | Script exit 2; dependencies và typings của dự án không được cài nên global `tsc` không thể resolve Next/React/Vitest/Node modules. |
| ESLint (`npm run lint`) | BLOCKED | Script exit 127 (`eslint: not found`). |
| Integration test PostgreSQL | BLOCKED | Không có PostgreSQL server/credentials được cung cấp trong sandbox. |
| Appointment concurrency test | BLOCKED | Chưa có PostgreSQL instance để kiểm tra transaction và advisory lock end-to-end. |
| AI provider | BLOCKED | Không có API key/provider credentials. |
| Production build (`npm run build`) | BLOCKED | Script exit 127 (`next: not found`); không thể clean-install Next.js/SWC do npm registry trả `EAI_AGAIN`. |
| Dependency audit (`npm audit --audit-level=high`) | BLOCKED | Exit 1 do `registry.npmjs.org` DNS `EAI_AGAIN`; không phải kết quả audit sạch. |
| Desktop/mobile browser QA | BLOCKED | Không có browser automation/server build đã chạy trong môi trường này. |
| Migration apply/rollback | BLOCKED | Không có PostgreSQL instance. Migration SQL đã được tạo nhưng chưa áp dụng vào DB thực. |
| Archive content check | Historical PASS | Kết quả đóng gói của phiên bản nguồn trước; archive nâng cấp hiện tại sẽ được kiểm tra riêng trước bàn giao. |

TypeScript syntax scan dùng `transpileModule` để parse 94 file triển khai/kiểm thử (95 file TypeScript tổng cộng nếu tính một `.d.ts`), không kiểm tra semantic types, module resolution hay generated Next types. `package.json` và root dependency metadata trong `package-lock.json` đã được đối chiếu và khớp.

Không có kiểm tra bị ghi PASS nếu chưa thực sự chạy. Bản này chưa đủ điều kiện deploy public do dependency security advisory và các hạng mục BLOCKED bên trên. Unit test file đã được thêm không có nghĩa test runner đã execute.

## Test commands for CI / staging

```bash
npm ci
npm run typecheck
npm run lint
npm run test
npm run build
npm audit --audit-level=high
```

## Required integration scenarios

1. Public API không trả contact chưa xác minh/inactive.
2. Phone/email chỉ public khi đúng kênh consent đã được ghi nhận.
3. Điện thoại trả E.164 đúng, anchor `tel:` và copy button chỉ kích hoạt do người dùng.
4. Search accent-insensitive, filter topic/mode/intake.
5. Tạo appointment với slot: một yêu cầu thắng; request thứ hai cùng slot bị từ chối.
6. Hai slot overlap cùng contact không thể mở.
7. Manual time request luôn `pending`, không hiển thị như confirmed.
8. Hủy/từ chối giải phóng reserved slot; đổi lịch quay lại pending.
9. Không cho phép `pending → completed`, `cancelled → confirmed`, `rejected → confirmed`.
10. Teacher/counselor chỉ đọc và cập nhật yêu cầu gắn đúng `support_contact_id`.
11. Admin/role mutation có origin check; deactivated staff cookie bị vô hiệu ở lần request kế.
12. Request PII được encrypt; DB không chứa plain note/phone/name; cancellation token chỉ lưu hash; đổi mật khẩu/quyền hoặc tự vô hiệu hóa liên kết hồ sơ sẽ tăng session version/thu hồi phiên cũ.
13. Student có thể quản lý yêu cầu sau khi tải lại trang bằng request ID + cancellation token; hủy yêu cầu cần xác nhận trong UI.
14. Journal/local data không xuất hiện trong `/api/chat` hoặc `/api/appointments` trừ khi người dùng nhập một phần nội dung mới và xác nhận riêng.
15. AI: deterministic red path không gọi provider; provider failure không hạ safety level; forged assistant-history rejected.
16. Retention endpoint từ chối thiếu/sai CRON_SECRET; cleanup xóa terminal >90d, giữ pending quá 180 ngày và confirmed có ngày hẹn quá 180 ngày.

## Local browser QA checklist

- Desktop 1280px+, tablet 768px, mobile 360px.
- Keyboard tab order, focus visible, form labels, error states, empty states.
- Màn hình có/không có phone/email, hồ sơ limited/not accepting.
- Trình duyệt hỗ trợ `tel:` và trình duyệt desktop không có handler.
- Clipboard permission denied.
- Ứng dụng gọi điện yêu cầu người dùng xác nhận; không auto call.
- Test với school contacts được xác minh trong staging, không dùng người/số giả.

## Migration checks on staging

- Snapshot/backup trước khi apply.
- Apply `sql/schema.sql`, sau đó migration `002`.
- Verify constraints/indexes/FK.
- Tạo Super Admin, contact nháp, verify consent false/true, teacher user, slot và appointment.
- Test slot booking bằng hai session concurrent.
- Test key backup/restore trước khi nhập dữ liệu thật.

## Cập nhật kiểm thử nâng cấp — 2026-11-30

| Kiểm tra mới | Trạng thái | Kết quả thực tế |
|---|---|---|
| Safety synthetic evaluator v1 (`node --experimental-strip-types research/evaluation/run-safety.mjs`) | PASS | 54/54 kịch bản, accuracy 1.0, macro-F1 1.0; confusion matrix lưu tại `research/reports/safety-v1-latest.json`. Dataset tự soạn, chưa expert-reviewed, không phải clinical/real-world validation. |
| Legacy vs context-aware comparison (`node --experimental-strip-types research/evaluation/run-comparison.mjs`) | PASS | Cùng 54 kịch bản: baseline gốc 31/54 (accuracy 0.5741, macro-F1 0.5583); bản mới 54/54. Dataset tự soạn, chưa expert-reviewed và có nguy cơ favor implementation mới. |
| TypeScript syntax scan (`node research/evaluation/run-syntax-scan.cjs`) | PASS | 94 file `.ts`/`.tsx`, TypeScript 5.8.3, 0 syntax diagnostics. Đây chỉ parse/transpile syntax; không phải typecheck. |
| Policy and response contract smoke (`node research/evaluation/run-policy-smoke.cjs`) | PASS | 8/8 assertions sau khi transpile `classify.ts`/`policy.ts` bằng TypeScript API; không thay thế Vitest. |
| Chat history boundary regression source | ADDED, execution BLOCKED | Frontend lọc user turns trước khi gửi; API route test mới kiểm tra context history và giới hạn byte của history. Không thể chạy do `vitest` chưa được cài. |
| RED path rate-limit regression source | ADDED, execution BLOCKED | Route test tiêu thụ hạn mức chat thường rồi xác nhận RED vẫn được trả lời cục bộ; chưa chạy do `vitest` chưa cài. |
| `npm audit --audit-level=high --offline` | NOT A CLEAN AUDIT | Lệnh offline trả `0 vulnerabilities`, nhưng không nhận advisory feed mới trong sandbox disconnected. Không dùng kết quả đó chứng nhận sạch; xem `SECURITY_AUDIT.md`. |

Các lệnh dự án đã thử lại trong workspace không có `node_modules`:

- `npm test -- --reporter=dot` → exit 127, `vitest: not found`.
- `npm run typecheck` → exit 2, không resolve Next/React/Zod/Vitest và type declarations.
- `npm run lint` → exit 127, `eslint: not found`.
- `npm run build` → exit 127, `next: not found`.
- `npm ci --ignore-scripts --no-audit --no-fund` → không hoàn tất do npm registry DNS `EAI_AGAIN`.
- `npm audit --audit-level=high --fetch-timeout=12000 --fetch-retries=0` → exit 1, audit endpoint `https://registry.npmjs.org/-/npm/v1/security/audits/quick` lỗi `EAI_AGAIN`.

Do vậy, các test file mới chỉ có kết quả source/syntax và synthetic runner độc lập; không được ghi nhận là Vitest PASS. Các kết quả tổng hợp và giới hạn đầy đủ xem `docs/IMPLEMENTATION_LOG.md` và `docs/UPGRADE_REPORT.md`.

## Kiểm thử nâng cấp tự động — 2026-11-30 (workspace hiện tại)

| Lệnh/kiểm tra | Kết quả | Giới hạn |
|---|---|---|
| `node --experimental-strip-types research/evaluation/run-safety.mjs` | PASS — 54/54, accuracy 1.0, macro-F1 1.0 | Synthetic, nhãn tự soạn, chưa expert-reviewed; không đại diện hiệu năng thực tế. |
| `node --experimental-strip-types research/evaluation/run-comparison.mjs` | PASS — legacy 31/54; current 54/54 | Cùng corpus phát triển có thể thiên lệch về classifier mới. |
| `node research/evaluation/run-policy-smoke.cjs` | PASS — 9/9 | Isolated assertions sau transpile, không thay Vitest. |
| `node research/evaluation/run-ai-core-smoke.cjs` | PASS — 12/12 | Dùng mocked fetch; kiểm tra context, mode priority, prompt, config, circuit breaker, provider retry, telemetry và local resource ranking; không gọi provider thật. |
| `node research/evaluation/run-syntax-scan.cjs` | PASS — 105 `.ts`/`.tsx`, 0 syntax diagnostics, TypeScript 5.8.3 | Parse/transpile only, không kiểm tra semantic types/module resolution. |
| `npm ping --fetch-retries=0 --fetch-timeout=8000` | BLOCKED — `EAI_AGAIN` | DNS `registry.npmjs.org` không phân giải. |
| `npm audit --audit-level=high --fetch-retries=0 --fetch-timeout=8000` | BLOCKED | Advisory endpoint không truy cập được; không được coi là audit sạch. |
| `npm run typecheck -- --pretty false` | BLOCKED | Global `tsc` chạy nhưng thiếu React/Next/Zod/Vitest/Node typings; unresolved modules gây cascade. |
| `npm run lint -- --no-cache` | BLOCKED — `eslint: not found` | `node_modules` không có. |
| `npm test -- --reporter=dot` | BLOCKED — `vitest: not found` | Unit tests trong `tests/**` chưa được chạy. |
| `npm run build` | BLOCKED — `next: not found` | Chưa có production build. |
| PostgreSQL integration/concurrency, browser/a11y QA, real AI provider | BLOCKED | Không có DB, browser server/build hoặc API key được cấp. |

Artifacts JSON được lưu ở `research/reports/ai-core-smoke-v1-latest.json`, `policy-smoke-v1-latest.json`, `safety-v1-latest.json`, `safety-comparison-v1-latest.json` và `syntax-scan-v1-latest.json`. `npm audit` offline/online không dùng để tuyên bố dependency sạch.
