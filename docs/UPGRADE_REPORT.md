> **Tài liệu lịch sử:** báo cáo này mô tả đợt nâng cấp ban đầu. Báo cáo trạng thái mới nhất sau lần tiếp tục AI Core ngày 30/11/2026 nằm tại [`FULL_UPGRADE_REPORT.md`](FULL_UPGRADE_REPORT.md). Không dùng trạng thái phase cũ trong tài liệu này để đánh giá source hiện tại.

# MẦM — Upgrade Report

**Ngày lập:** 2026-11-30  
**Kết luận:** Đã thực hiện baseline audit và một số sửa lỗi source liên quan trực tiếp đến Safety/hội thoại. **Chưa đủ điều kiện phát hành công khai.** P0 dependency security blocker chưa được xử lý vì môi trường không tải được npm packages; các lệnh kiểm thử phụ thuộc dự án bị chặn.

## 1. Tình trạng ban đầu

Dự án là ứng dụng Next.js App Router, React và TypeScript, có API chat, AI provider OpenRouter-compatible, deterministic safety classifier, School Support Center dùng PostgreSQL, thư viện tài nguyên dạng code-static, khu vực staff/admin, mã hóa dữ liệu yêu cầu hỗ trợ và test suite Vitest.

Các điểm quan trọng xác nhận từ source:

- `package.json`/`package-lock.json` ghim Next.js `16.3.8`, React/React DOM `19.0.0`.
- `lib/safety/classify.ts` trước đợt này chủ yếu dò regex trên chuỗi đã bỏ dấu; chưa có xử lý context đủ cho phủ định, quote, giả định, bên thứ ba và history.
- Frontend chat gửi cả message `user` và `assistant` trong `history`, trong khi API schema chỉ chấp nhận `role: 'user'`. Từ lượt chat sau khi đã có phản hồi assistant, payload có nguy cơ bị từ chối 400.
- Knowledge Library là nội dung tĩnh và tìm kiếm hiện hữu; chưa có corpus/embedding store đủ để triển khai RAG grounded.
- Không có `node_modules`; PostgreSQL và AI provider credentials không được cung cấp trong workspace.

## 2. Các vấn đề đã xử lý

| Vấn đề | File liên quan | Giải pháp | Bằng chứng kiểm thử | Trạng thái |
|---|---|---|---|---|
| Classifier chỉ dò từ khóa đơn giản, chưa chuẩn hóa nhiều dạng viết | `lib/safety/classify.ts` | NFKC/NFD, bỏ dấu, khoảng trắng, giảm lặp ký tự, map teencode rõ ràng (`t`, `dg`, `ko`, `mik`, `mun`, `chit`) và có giới hạn | Dataset tổng hợp 54/54 | Partially Completed |
| Câu phủ định có thể bị hiểu nhầm thành nguy cơ | `lib/safety/classify.ts`, `tests/safety/classify.test.ts` | Thêm phủ định rõ ràng cho tự hại và victimization (không bị đánh/bắt nạt/xâm hại); vẫn giữ passive death-wish và nguy cơ dương tính độc lập ở RED | Scenario G013, unit test được thêm nhưng Vitest chưa chạy | Partially Completed |
| Context hư cấu/người thứ ba có thể làm ảnh hưởng câu nguy cơ độc lập | `lib/safety/classify.ts`, `tests/safety/classify.test.ts`, `research/scenarios/safety-v1.json` | Context được đánh giá theo clause/sentence; tránh lan nhãn qua câu khác; giữ attribution cho đối thoại hư cấu | Scenarios R013/R014 và toàn bộ 54/54 | Partially Completed |
| Khó nhận diện dấu hiệu lặp lại qua nhiều lượt | `lib/safety/classify.ts`, `app/api/chat/route.ts` | Thêm heuristic continuity cue khi ít nhất 2/4 lượt user gần nhất có nhãn yellow; history không thể hạ RED hiện tại | Scenario Y009 và route test được thêm; Vitest chưa chạy | Partially Completed |
| Frontend gửi assistant history nhưng API cấm assistant role | `components/chat/chat-experience.tsx`, `tests/safety/chat-route.test.ts` | Frontend chỉ gửi tối đa 8 user turns, mỗi lượt history tối đa 400 ký tự; không đưa assistant-generated content từ browser làm history tin cậy | Code path đã kiểm tra tĩnh; route Vitest chưa chạy | Partially Completed |
| Rate limit thường có thể chặn cả yêu cầu RED | `app/api/chat/route.ts`, `app/api/chat/classify/route.ts`, `tests/safety/chat-route.test.ts` | Đưa bounded parse/classifier lên trước rate limit provider và preview; RED được định tuyến cục bộ, không tiêu thụ provider | Route regression test được thêm; chưa chạy Vitest | Partially Completed |
| Guardrail đầu ra cần xử lý một số mẫu nguy hiểm/không phù hợp | `lib/safety/policy.ts`, `tests/safety/policy.test.ts` | Chuẩn hóa đầu ra trước khi kiểm tra; chặn một số mẫu hướng dẫn/khuyến khích gây hại, chẩn đoán và hứa bí mật tuyệt đối; giới hạn 4.000 ký tự | 8/8 smoke checks độc lập; Vitest chưa chạy | Partially Completed |
| Thiếu benchmark an toàn có thể tái lập | `research/scenarios/safety-v1.json`, `research/baselines/legacy-keyword.mjs`, `research/evaluation/`, `research/reports/`, `research/README.md` | Tạo 54 synthetic scenarios; so sánh classifier gốc với bản context-aware trên cùng tập; lưu confusion matrix/metrics | Baseline: 31/54, accuracy 0.5741, macro-F1 0.5583; bản mới: 54/54, accuracy 1.0, macro-F1 1.0 | Partially Completed |

## 3. Phân loại vấn đề theo báo cáo yêu cầu

| Vấn đề trong báo cáo đánh giá | File liên quan | Giải pháp/đánh giá | Kết quả kiểm thử | Trạng thái |
|---|---|---|---|---|
| A1 — Thống nhất mô tả mục tiêu nghiên cứu và năng lực thực tế | `README.md`, `FEATURES.md`, `docs/SAFETY.md`, `SECURITY_AUDIT.md` | Source hiện mô tả MẦM là hỗ trợ bước đầu; không có căn cứ để gọi classifier là công cụ sàng lọc được xác thực. Đợt này không tạo claim lâm sàng mới. | Static review | Partially Completed |
| A2 — Phân loại tín hiệu tiếng Việt theo ngữ cảnh | `lib/safety/classify.ts`, `tests/safety/classify.test.ts`, `research/scenarios/safety-v1.json` | Bổ sung normalization, phủ định, quote, giả định, fiction, third-party, joking ambiguity, indirect distress và heuristic context. Chưa có NLP contextual model, corpus ngôn ngữ đại diện hoặc chuyên gia gán nhãn. | 54/54 synthetic; Vitest blocked | Partially Completed |
| A3 — Policy GREEN/YELLOW/RED | `app/api/chat/route.ts`, `lib/safety/policy.ts`, `docs/SAFETY.md` | Xác nhận RED path chạy trước provider, mức xác định không bị model hạ; gia cố output guardrail. | Synthetic benchmark/smoke; route Vitest blocked | Partially Completed |
| A4 — PHQ-A/GAD-7 | Không triển khai mới | Không có bản Việt hóa, hướng dẫn sử dụng, quyền sử dụng/điều kiện chuyên môn và quy trình xác nhận phù hợp; giữ ở trạng thái chưa triển khai. | Không áp dụng | Not Started |
| A5 — School Support Center | `lib/school/`, `lib/db/`, `app/api/`, `components/staff/` | Audit source hiện hữu: RBAC, scope, request, slot/appointment, audit. Không tạo staff giả hoặc notification giả. End-to-end DB chưa chạy. | PostgreSQL không có trong môi trường | Partially Completed |
| A6 — Knowledge Library/RAG | `lib/resources/`, `FEATURES.md`, `ARCHITECTURE.md` | Xác nhận tài nguyên code-static; không gắn nhãn Vector RAG; chưa thêm retrieval mới do chưa có corpus được duyệt. | Unit tests chưa chạy vì Vitest vắng mặt | Partially Completed |
| A7 — Security/Privacy | `lib/security/`, `lib/auth/`, `SECURITY_AUDIT.md`, `docs/PRIVACY.md` | Static review các vùng auth/encryption/rate limit/logging; xác nhận giới hạn process-local, scheduler và key rotation. Không có pentest. | Typecheck/build/integration blocked | Partially Completed |
| A8 — Dependency security | `package.json`, `package-lock.json`, `SECURITY_AUDIT.md` | Đối chiếu advisory: Next `16.3.8` thuộc affected ranges; bản latest stable được kiểm tra là `16.4.6`. Không sửa package/lockfile do npm install DNS failure và không thể resolve/test sạch. | `npm ci` blocked; online audit blocked | Blocked |

### Ghi chú về baseline và độ tin cậy số liệu

So sánh được chạy bằng `node --experimental-strip-types research/evaluation/run-comparison.mjs`, đối chiếu bản keyword classifier gốc được chép lại từ source ZIP với classifier hiện tại trên cùng 54 tình huống tổng hợp. Baseline gốc đạt 31/54 (accuracy 0.5741; macro-F1 0.5583); bản hiện tại đạt 54/54 (accuracy 1.0; macro-F1 1.0). Dataset được xây dựng trong quá trình sửa classifier và chưa có chuyên gia độc lập gán nhãn, do đó có nguy cơ thiên lệch về implementation mới. Việc script và report chạy tái lập chỉ hoàn tất phần kỹ thuật ban đầu của benchmark; bộ dữ liệu chưa được đánh giá độc lập nên hạng mục nghiên cứu tổng thể vẫn là Partially Completed.

## 4. Kết quả kiểm thử và điều kiện thực hiện

| Lệnh/kiểm tra | Kết quả thực tế | Diễn giải |
|---|---|---|
| `node --experimental-strip-types research/evaluation/run-safety.mjs` | PASS — 54/54, accuracy 1.0, macro-F1 1.0 | Chỉ là match trên nhãn tổng hợp do nhóm tự soạn/chưa review. |
| `node --experimental-strip-types research/evaluation/run-comparison.mjs` | PASS — baseline 31/54; current 54/54 | Cùng synthetic corpus; có nguy cơ dataset favor current classifier; không có LLM-provider benchmark. |
| `node research/evaluation/run-syntax-scan.cjs` | PASS — 94 `.ts`/`.tsx`, 0 syntax diagnostics, TypeScript 5.8.3 | Syntax only; không typecheck/module resolution. Report: `research/reports/syntax-scan-v1-latest.json`. |
| `node research/evaluation/run-policy-smoke.cjs` | PASS — 8/8 | Chạy 8 assertions sau khi transpile hai module TS; không thay thế unit test suite. Report: `research/reports/policy-smoke-v1-latest.json`. |
| `npm test -- --reporter=dot` | BLOCKED — `vitest: not found` | Dependency chưa cài. |
| `npm run typecheck` | BLOCKED — unresolved Next/React/Zod/Vitest modules/type declarations | Không phải bằng chứng code type-safe. |
| `npm run lint` | BLOCKED — `eslint: not found` | Chưa có lint result. |
| `npm run build` | BLOCKED — `next: not found` | Chưa có build result. |
| `npm audit --audit-level=high --offline` | Exit 0 nhưng không đáng tin cậy để chứng nhận không có lỗ hổng | Offline cache không thay thế advisory feed; vì vậy không đánh dấu dependency clean. |
| PostgreSQL integration/migrations/booking concurrency | BLOCKED | Không có database server/credentials. |
| AI provider / fallback latency | BLOCKED | Không có API key/provider endpoint được cấu hình. |
| Browser/mobile/accessibility QA | BLOCKED | Không có server build chạy được trong workspace. |

## 5. Dependency security và release blocker

Tại ngày 30/11/2026, package `next@16.3.8` nằm trong dải bị ảnh hưởng của nhiều advisory Next.js tháng 11/2026, trong đó GHSA-pc58-hwjq-p385 ảnh hưởng `16.0.0`–`16.4.4` và GHSA-f3mh-rxg3-f5g2 ảnh hưởng cùng dải với điều kiện route Edge dùng `NextResponse` cookie. Bản vá tối thiểu của các advisory trên là `16.4.5`; latest stable 16.x được xác minh từ release feed/NPM là `16.4.6` (09/11/2026). Không đồng nghĩa chỉ nâng framework là xong: phải clean-install, đọc Next docs của phiên bản thực tế, kiểm tra dependency graph React Server Components và chạy test/build/audit lại.

React và React DOM đang ghim `19.0.0`. React advisory GHSA-xqc2-xf4c-x3h3 liệt kê các gói `react-server-dom-*` thuộc nhánh `19.0.0`–`19.0.8` là affected và bản vá tương ứng `19.0.9`; nhưng lockfile hiện tại không khai báo các gói server-dom này trực tiếp. Vì không có `node_modules`, báo cáo không khẳng định runtime resolved cụ thể; đây là hạng mục bắt buộc xác minh sau khi cài dependency.

**Không triển khai production/public cho đến khi P0 dependency được xử lý và xác minh lại.**

## 6. Những gì chưa làm

- Chưa thay provider adapter; chưa bổ sung multi-provider, retry, circuit breaker hoặc AI telemetry.
- Chưa có Context Manager/persistent summarization; hội thoại vẫn giữ trong browser memory.
- Chưa tích hợp PHQ-A/GAD-7, PhoBERT hoặc bất kỳ model đã huấn luyện nào.
- Chưa triển khai Vector Search/Hybrid RAG, CMS hoặc nguồn trích dẫn xác minh.
- Chưa thêm notification, SMS/email/push hoặc calendar sync.
- Chưa triển khai shared Redis limiter, MFA/SSO, key rotation tự động hoặc pentest.
- Chưa áp migration/đụng database thật; không thay đổi dữ liệu production.
- Chưa có expert review, user study, SUS, pilot ở trường hoặc số liệu thực nghiệm học sinh.

## 7. Trạng thái tổng thể theo phase

| Phase | Trạng thái | Lý do |
|---|---|---|
| 0 — Baseline Audit | Partially Completed | Source/docs đã được đọc và static review; không thể đọc Next.js docs trong node_modules hoặc chạy full checks vì dependency install bị chặn. |
| 1 — P0 Repair | Partially Completed | Sửa contract history và audit dependency; dependency blocker chưa vá. |
| 2 — Core Safety | Partially Completed | Classifier/guardrail/dataset được cải thiện; chưa chạy Vitest hay expert review. |
| 3 — AI Core | Not Started | Dừng trước refactor vì P0 chưa đóng. |
| 4 — Knowledge & Support | Partially Completed | Audit hệ thống hiện có; chưa triển khai RAG/CMS và DB integration. |
| 5 — Privacy & Reliability | Partially Completed | Audit source; các control vận hành quy mô nhiều instance còn thiếu. |
| 6 — Frontend | Partially Completed | Sửa history payload; browser/a11y chưa chạy. |
| 7 — Research & Evaluation | Partially Completed | Runner và synthetic benchmark có thể tái lập; chưa có dữ liệu/chuyên gia. |
| 8 — Final Verification | Blocked | Thiếu npm registry/dependencies, PostgreSQL, provider và browser runtime. |

## 8. File thay đổi trong đợt này

- `lib/safety/classify.ts`
- `lib/safety/policy.ts`
- `app/api/chat/route.ts`
- `app/api/chat/classify/route.ts`
- `components/chat/chat-experience.tsx`
- `tests/safety/classify.test.ts`
- `tests/safety/policy.test.ts`
- `tests/safety/chat-route.test.ts`
- `research/README.md`
- `research/scenarios/safety-v1.json`
- `research/baselines/legacy-keyword.mjs`
- `research/evaluation/run-safety.mjs`
- `research/evaluation/run-comparison.mjs`
- `research/evaluation/run-policy-smoke.cjs`
- `research/evaluation/run-syntax-scan.cjs`
- `research/reports/safety-v1-latest.json`
- `research/reports/safety-comparison-v1-latest.json`
- `research/reports/policy-smoke-v1-latest.json`
- `research/reports/syntax-scan-v1-latest.json`
- `docs/SAFETY.md`
- `docs/IMPLEMENTATION_LOG.md`
- `docs/UPGRADE_REPORT.md`
- `TESTING.md`
- `SECURITY_AUDIT.md`
- `FEATURES.md`
- `ARCHITECTURE.md`
- `README.md`

## 9. Hành động bắt buộc tiếp theo

1. Có mạng registry: cài sạch, nâng Next.js tối thiểu lên nhánh đã vá (ưu tiên kiểm tra `16.4.6` với peer/runtime compatibility), đối chiếu React Server Components runtime và cập nhật lockfile bằng npm; không sửa lockfile bằng tay.
2. Đọc tài liệu Next.js ngay từ package đã resolve trong `node_modules/next/dist/docs/`.
3. Chạy full typecheck, lint, Vitest, production build, online `npm audit` và rà soát advisory theo phiên bản vừa cài.
4. Chạy PostgreSQL migrations/integration trên staging sạch, kiểm thử đồng thời đặt lịch và RBAC.
5. Red-team safety classifier/prompt/response trên bộ tình huống được chuyên gia độc lập rà soát; mở rộng dữ liệu tổng hợp trước khi thử nghiệm người dùng.
6. Chỉ xem xét pilot có giám sát khi quy trình nhà trường, consent, phản ứng sự cố, privacy notice và đánh giá chuyên môn đã được phê duyệt.
