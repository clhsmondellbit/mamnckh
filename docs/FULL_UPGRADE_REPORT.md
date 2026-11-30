# MẦM — FULL UPGRADE REPORT

**Ngày thực hiện:** 30/11/2026  
**Workspace đầu vào:** `mam-upgraded-source(1).zip` do người dùng cung cấp  
**Phương pháp:** tiếp tục trên source đã nâng cấp, tạo backup trước chỉnh sửa, không reset/clone, không dùng database production, không deploy.  
**Kết luận:** đã triển khai được một phần quan trọng của AI Core, củng cố một số ranh giới Safety/Privacy và cải thiện local resource search; chưa thể tuyên bố hoàn tất toàn bộ vì dependency critical chưa nâng được và full verification bị chặn.

## 1. Tổng quan trạng thái đầu vào

- Archive có mã nguồn Next.js App Router, React, TypeScript, PostgreSQL, AI, Safety, School Support Center, staff dashboard, tài liệu và bộ test.
- Các thay đổi của đợt trước vẫn hiện diện: user-only history, RED-before-provider-rate-limit, safety classifier context heuristics, corpus 54 ca tổng hợp và báo cáo benchmark.
- `package.json` / `package-lock.json` ghim `next@16.3.8`, `react@19.0.0`, `react-dom@19.0.0`, Vitest `3.1.1`, Zod `3.24.2`.
- Workspace không có `.git` và không có `node_modules`. Node `v22.16.0`, npm `10.9.2`; global TypeScript `5.8.3` được dùng cho các kiểm tra transpile độc lập.
- Backup trước chỉnh sửa: `/mnt/data/mam-backups/mamnckh-main-pre-upgrade.tar.gz`, loại trừ `.env*` thực, `node_modules`, `.next` và các build output. Không ghi đè ZIP nguồn hoặc dữ liệu người dùng.

## 2. Các vấn đề phát hiện và xử lý

| Hạn chế cũ | Phương án xử lý | File thay đổi | Bằng chứng kiểm thử | Trạng thái |
|---|---|---|---|---|
| AI adapter khóa vào OpenRouter, chưa có provider config tách riêng | Thêm OpenAI-compatible adapter giữ OpenRouter làm mặc định; server-side key, HTTPS remote production, timeout, bounded retry, body/output cap, no-store, redirect error | `lib/ai/provider-config.ts`, `lib/ai/openrouter.ts`, `lib/ai/index.ts`, `.env.example` | AI Core smoke 12/12 với mocked fetch | Partially Completed |
| Chưa có conversation mode rõ ràng | Thêm 8 mode và intent router; intent cụ thể trong message ưu tiên topic chip; không lưu mode/topic thành hồ sơ | `lib/ai/modes.ts`, `lib/ai/orchestrator.ts`, `lib/ai/prompt.ts`, `app/api/chat/route.ts` | AI Core smoke 12/12; Vitest suite chưa chạy | Partially Completed |
| Context chưa có budget server-side riêng | Thêm manager lọc user-authored turns; 8 lượt, 600 ký tự/lượt, 2.400 ký tự tổng; không persist; ước lượng token chỉ dùng quan sát | `lib/ai/context.ts`, `app/api/chat/route.ts` | AI Core smoke 12/12 gồm context bounds | Partially Completed |
| Provider có thể bị gọi lặp khi lỗi; timeout chưa bao phủ body read | Bounded retry, process-local circuit breaker 3 failure / 30 giây, timeout bao gồm body read, 256 KiB response cap | `lib/ai/openrouter.ts`, `lib/ai/circuit-breaker.ts` | AI Core smoke kiểm tra retry và breaker | Partially Completed |
| Chưa có telemetry tách khỏi text nhạy cảm | Aggregate counters, latency buckets và token estimates; API không nhận transcript/prompt/response/IP/session ID | `lib/ai/telemetry.ts`, `lib/ai/openrouter.ts` | AI Core smoke xác nhận snapshot không chứa message text | Partially Completed |
| Free-form school escalation config có thể được hiểu như chỉ dẫn cao quyền hoặc hiển thị thẳng trong RED | Loại free-form escalation text khỏi system prompt và RED response; dùng câu hướng dẫn chung về người lớn gần đó và dịch vụ khẩn cấp địa phương | `lib/ai/prompt.ts`, `lib/safety/policy.ts`, `tests/ai/prompt.test.ts`, `tests/safety/policy.test.ts` | AI Core smoke + policy smoke 9/9 | Partially Completed |
| Intent thực tế có thể bị topic chip cũ lấn át | Ưu tiên explicit request (gặp người thật, tài nguyên, lựa chọn, giao tiếp...) trước topic chip; loại topic không tương thích với mode | `lib/ai/modes.ts`, `lib/ai/orchestrator.ts`, `tests/ai/modes.test.ts` | AI Core smoke 12/12 gồm stale-topic case | Partially Completed |
| Local resource search chỉ là substring matching | Thêm accent/punctuation normalization, AND-token requirement và weighted ranking theo title/summary/topic/content | `lib/resources/search.ts`, `tests/resources/search.test.ts` | AI Core smoke 12/12 gồm ranking local | Partially Completed |
| Reschedule có khả năng race với việc admin đổi hồ sơ/contact | Khóa contact `FOR SHARE` trong transaction khi reschedule trước khi kiểm tra và giữ slot mới | `lib/db/school-support.ts` | Static source review; chưa có PostgreSQL integration/concurrency test | Partially Completed |
| Journal/local data có thể bị hiểu nhầm là đã mã hóa | Làm rõ hiện tại là `localStorage` JSON plaintext, không có PBKDF2/AES-GCM/IndexedDB vault; cảnh báo trực tiếp tại trang Nhật ký tránh nhập thông tin nhận dạng hoặc chi tiết cực kỳ nhạy cảm | `app/journal/page.tsx`, `docs/PRIVACY.md`, `ARCHITECTURE.md`, `FEATURES.md`, `SECURITY_AUDIT.md`, `README.md` | Static source inspection; syntax scan 105 file | Completed |
| Dependency critical chưa được vá | Kiểm tra registry/audit; không sửa package/lockfile thủ công khi không thể resolve graph | `SECURITY_AUDIT.md`, `TESTING.md`, `ENV_SETUP.md`, report | `npm ping`/`npm audit` xác nhận `EAI_AGAIN`; các package vẫn cũ | Blocked |

## 3. AI Core đã nâng cấp

### 3.1 Modular boundaries

- `modes.ts`: 8 mode hội thoại: listening, reflection, problem_analysis, decision_support, communication, study_support, resource_guidance, human_support.
- `orchestrator.ts`: xác định mode, module prompt và topic hint; chỉ là rule-based routing, chưa dùng LLM intent model.
- `context.ts`: lọc user-authored history, loại control characters, áp budget ký tự; không persist summary, không tạo hồ sơ học sinh.
- `prompt.ts`: phân tầng safety identity, style, support level, mode, module, topic và school metadata; dữ liệu người dùng/lịch sử/metadata được nêu rõ là untrusted data.
- `provider-config.ts` và `openrouter.ts`: adapter chung cho OpenRouter và OpenAI-compatible endpoint cấu hình qua môi trường.
- `circuit-breaker.ts`: breaker process-local; không bảo vệ liên instance.
- `telemetry.ts`: aggregate-only, process-local, chưa có external metrics sink.

### 3.2 Provider reliability controls

- Secret chỉ đọc server-side, không trả ra client.
- Remote endpoint ở production phải HTTPS; URL cấm credentials/query/fragment.
- Redirect bị từ chối, cache `no-store`.
- Retry tối đa một lần cho lỗi mạng và transient HTTP status; timeout áp dụng cả khi đọc response body.
- Response body giới hạn 256 KiB; output text giới hạn 8.000 ký tự; bỏ reasoning tag `<think>` và chỉ trả text content.
- Circuit breaker mở sau 3 lỗi liên tiếp, cooldown 30 giây; chỉ trong tiến trình hiện tại.
- Không tự động failover qua nhiều nhà cung cấp; mỗi request sử dụng đúng provider được cấu hình.

### 3.3 Giới hạn còn lại của AI Core

- Chưa có streaming, tool/function calling, multi-provider failover, model routing dựa trên cost/latency, prompt version registry hoặc persistent summarization.
- Không có token usage chính xác từ billing provider trong telemetry; con số hiện là ước lượng ký tự/3,5.
- Chưa có provider integration thật hoặc đánh giá LLM output bởi người chấm độc lập.
- Adapter smoke chỉ dùng `fetch` giả lập, không sử dụng API key thật.

## 4. Safety Engine và hành vi RED

- Các thay đổi Safety trước đó được giữ lại; dataset hiện vẫn gồm 54 tình huống tổng hợp.
- `classifySafety()` tiếp tục là deterministic/rule-based heuristic; không phải contextual language model, clinical scale hoặc diagnosis.
- RED path tiếp tục chạy sau bounded JSON/schema validation nhưng trước provider rate limit và không phụ thuộc AI provider.
- AI safety provider chỉ có thể nâng mức hỗ trợ, không thể hạ mức deterministic.
- Output validator kiểm tra một số mẫu gây hại, khuyến khích che giấu, lời hứa bảo mật và tự gán bệnh lý; đây không phải moderation guarantee.
- Free-form `SCHOOL_ESCALATION_INSTRUCTIONS` không còn đi vào system prompt hoặc câu trả lời RED. Câu RED hiện không bịa đường dây/số điện thoại và khuyến khích tìm người lớn ở gần, dịch vụ khẩn cấp địa phương.

## 5. Vietnamese NLP

- Tái sử dụng normalization trong `lib/safety/classify.ts` (Unicode, dấu, whitespace, teencode có chọn lọc, không autocorrect tổng quát).
- Thêm mode intent patterns và `ky thi` topic inference.
- Đây vẫn là rule-based normalization/intent selection; chưa tích hợp PhoBERT, chưa huấn luyện model, chưa có corpus đại diện được chuyên gia gán nhãn.

## 6. Knowledge Retrieval

- `lib/resources/search.ts` hiện xếp hạng kết quả trong bộ resource tĩnh nhỏ bằng multi-token AND match và weighted fields.
- Không thêm vector database/embedding model vì source corpus hiện không có provenance, URL nguồn, license, reviewer, versioning hoặc ingestion workflow đầy đủ.
- **Chưa có RAG, Hybrid Search, Vector Search, citation validation hoặc grounded generation.** Mode `resource_guidance` chỉ thay đổi hướng dẫn prompt; không được hiểu là RAG.

## 7. School Support Center

- Giữ nguyên role-based support APIs, verified directory, separate consent flags, encrypted appointment PII, hashed cancellation tokens và appointment state transitions có trong source.
- Đã rà soát transaction/locking trong slot booking và thêm `FOR SHARE` cho contact khi reschedule nhằm giảm race với cập nhật hồ sơ.
- Không tạo nhân sự giả, không thêm notification giả, không tự động gửi transcript cho giáo viên.
- Không có PostgreSQL server/credentials; chưa chạy migration, transaction, RBAC hoặc concurrency integration tests. Không thực hiện migration trên DB thật.

## 8. Security, Privacy, Reliability

- Đã giữ các kiểm soát có sẵn: staff password scrypt, HMAC cookie HttpOnly/SameSite=Strict/Secure production, server-side role/contact scope, AES-256-GCM cho appointment PII, SHA-256 hash cho cancellation token, bounded JSON request, same-origin mutation checks, process-local rate limit.
- Provider adapter bổ sung timeout/retry/circuit breaker/body cap và không redirect.
- AI telemetry không nhận nội dung hội thoại, IP hoặc session ID và không ghi ra database/log.
- Rate limit và circuit breaker vẫn process-local; production multi-instance cần WAF/proxy/shared storage.
- Journal là plaintext `localStorage`. Không có PBKDF2/AES-GCM/IndexedDB encryption cho journal. Trang `/journal` đã cảnh báo rõ dữ liệu chưa mã hóa, không gửi lên server, không đồng bộ và nên tránh nhập dữ liệu nhận dạng/chi tiết cực kỳ nhạy cảm; tránh thiết bị dùng chung.
- Không có MFA/SSO, automatic key rotation, restore drill hoặc pentest.

## 9. Frontend

- Không chỉnh sửa trực quan lớn trong đợt này vì không có browser/build để chạy visual regression và accessibility checks. Các sửa history payload của đợt trước được giữ nguyên.
- Chưa chạy responsive, keyboard navigation, screen reader, contrast hoặc touch-target tests.
- Cần tiếp tục cải thiện cảnh báo journal plaintext, provider unavailable state và UX khi safety support options hiển thị trên thiết bị thật.

## 10. Research Framework

- Tiếp tục dùng safety dataset 54 ca tổng hợp và comparison baseline đã có.
- Thêm `research/evaluation/run-ai-core-smoke.cjs`, lưu kết quả JSON, sử dụng provider mock, không gọi dịch vụ ngoài.
- Mở rộng policy isolated smoke lên 9 assertions; syntax scan cập nhật lên 105 file.
- Không tạo SUS, Cronbach's Alpha, dữ liệu học sinh thật, expert review hoặc số liệu pilot giả.

## 11. Kết quả kiểm thử thực chạy

| Kiểm tra | Kết quả | Ghi chú |
|---|---:|---|
| `node --experimental-strip-types research/evaluation/run-safety.mjs` | PASS — 54/54 | Synthetic dataset do nhóm tự soạn, không expert-reviewed. Accuracy/Macro-F1 = 1.0 chỉ trên chính tập này. |
| `node --experimental-strip-types research/evaluation/run-comparison.mjs` | PASS — legacy 31/54, current 54/54 | Cùng synthetic corpus có thể thiên lệch về implementation mới. |
| `node research/evaluation/run-policy-smoke.cjs` | PASS — 9/9 | Isolated transpiled smoke assertions, không phải Vitest. |
| `node research/evaluation/run-ai-core-smoke.cjs` | PASS — 12/12 | Provider mocked; kiểm tra context, mode, prompt, config, circuit breaker, output, retry, telemetry, search. |
| `node research/evaluation/run-syntax-scan.cjs` | PASS — 105 file, 0 syntax diagnostics | TypeScript 5.8.3 global `transpileModule`; không semantic typecheck. |
| `npm ping --fetch-retries=0 --fetch-timeout=8000` | BLOCKED — `EAI_AGAIN` | `registry.npmjs.org` không phân giải DNS. |
| `npm audit --audit-level=high --fetch-retries=0 --fetch-timeout=8000` | BLOCKED | Audit endpoint không truy cập được; không chứng nhận dependency sạch. |
| `npm run typecheck -- --pretty false` | BLOCKED | Thiếu Next/React/Zod/Vitest và Node typings; global tsc gây unresolved-module cascade. |
| `npm run lint -- --no-cache` | BLOCKED — `eslint: not found` | `node_modules` vắng mặt. |
| `npm test -- --reporter=dot` | BLOCKED — `vitest: not found` | Unit suite chưa thực thi. |
| `npm run build` | BLOCKED — `next: not found` | Chưa có production build. |
| PostgreSQL integration/concurrency | BLOCKED | Không có DB server/credentials. |
| Live AI provider / browser accessibility | BLOCKED | Không có provider key hoặc built server/browser QA setup. |

Các JSON outputs được giữ trong `research/reports/`.

## 12. Dependency and advisory release blocker

- Lockfile hiện vẫn ghi `next@16.3.8`, `react@19.0.0`, `react-dom@19.0.0`.
- `npm ping` và online `npm audit` thất bại do `EAI_AGAIN`; `npm ci` trước đó cũng không hoàn tất trong giới hạn môi trường.
- Next.js `16.3.8` nằm trong dải affected của advisory Next.js GHSA-pc58-hwjq-p385, với bản vá tối thiểu ghi trong advisory là `16.4.5`. Release feed đã kiểm tra hiển thị `16.4.6` stable ở thời điểm 30/11/2026. React RSC advisory GHSA-xqc2-xf4c-x3h3 liệt kê `react-server-dom-*` 19.0.0–19.0.8 và bản vá 19.0.9; runtime dependency thực tế chưa thể xác định vì `node_modules` không tồn tại. Nguồn: Next.js advisory và release feed, React advisory. Không đồng nhất advisory condition-specific với khả năng khai thác chắc chắn trong mọi route.
- Không sửa `package.json` hoặc `package-lock.json` thủ công vì không thể resolve/test dependency graph. **Không deploy public trước khi nâng và xác minh dependency.**

## 13. Trạng thái phase

| Phase | Trạng thái | Lý do |
|---|---|---|
| 0 — Baseline Audit | Partially Completed | Source/docs đã được đọc và đối chiếu; Next docs trong `node_modules` và full environment checks không khả dụng. |
| 1 — P0 Repair | Partially Completed | History/RED/config hardening có; dependency release blocker vẫn mở. |
| 2 — Core Safety | Partially Completed | Safety pipeline/policy/corpus có smoke; chưa có Vitest/expert review/prospective study. |
| 3 — AI Core | Partially Completed | Modular mode/context/provider/prompt/reliability/telemetry source đã thêm; chưa live provider/semantic typecheck/Vitest. |
| 4 — Knowledge & Support | Partially Completed | Local search ranking và transaction source patch; RAG/DB integration còn thiếu. |
| 5 — Privacy & Reliability | Partially Completed | Provider reliability và privacy boundaries được gia cố; journal plaintext, shared limiter/MFA/key rotation còn thiếu. |
| 6 — Frontend | Partially Completed | Giữ history correction; không thực hiện visual/a11y changes chưa thể kiểm thử. |
| 7 — Research & Evaluation | Partially Completed | Isolated smoke/metrics runner; corpus chưa independent/expert-reviewed. |
| 8 — Final Verification | Blocked | Dependency install, audit, semantic typecheck, lint, Vitest, build, DB and browser checks blocked. |

## 14. File thay đổi trong đợt này

### Source

- `.env.example`
- `app/api/chat/route.ts`
- `app/journal/page.tsx`
- `lib/ai/context.ts` (new)
- `lib/ai/modes.ts` (new)
- `lib/ai/circuit-breaker.ts` (new)
- `lib/ai/provider-config.ts` (new)
- `lib/ai/telemetry.ts` (new)
- `lib/ai/index.ts`
- `lib/ai/openrouter.ts`
- `lib/ai/orchestrator.ts`
- `lib/ai/prompt.ts`
- `lib/ai/types.ts`
- `lib/db/school-support.ts`
- `lib/resources/search.ts`
- `lib/safety/policy.ts`

### Tests and evaluation

- `tests/ai/circuit-breaker.test.ts` (new)
- `tests/ai/context.test.ts` (new)
- `tests/ai/modes.test.ts` (new)
- `tests/ai/orchestrator.test.ts`
- `tests/ai/prompt.test.ts` (new)
- `tests/ai/provider-config.test.ts` (new)
- `tests/ai/provider.test.ts` (new)
- `tests/resources/search.test.ts`
- `tests/safety/policy.test.ts`
- `research/evaluation/run-ai-core-smoke.cjs` (new)
- `research/evaluation/run-policy-smoke.cjs`
- `research/reports/ai-core-smoke-v1-latest.json` (new)
- `research/reports/policy-smoke-v1-latest.json`
- `research/reports/safety-v1-latest.json`
- `research/reports/safety-comparison-v1-latest.json`
- `research/reports/syntax-scan-v1-latest.json`

### Documentation

- `README.md`, `ARCHITECTURE.md`, `FEATURES.md`, `TESTING.md`, `SECURITY_AUDIT.md`, `API_DOCUMENTATION.md`, `ENV_SETUP.md`, `SCHOOL_SUPPORT_CENTER.md`
- `docs/IMPLEMENTATION_LOG.md`, `docs/SAFETY.md`, `docs/PRIVACY.md`, `docs/UPGRADE_REPORT.md` (gắn nhãn lịch sử)
- `research/README.md`
- `docs/FULL_UPGRADE_REPORT.md`

## 15. Hướng phát triển tiếp theo

1. Trên môi trường có registry, clean install và nâng `next`, `react`, `react-dom` cùng `eslint-config-next` theo compatibility/advisory; xác minh tất cả RSC resolved packages và đọc `node_modules/next/dist/docs/` của đúng version.
2. Chạy typecheck, lint, Vitest, production build và online audit; sửa lỗi thực tế phát sinh, không chỉ đổi version.
3. Chạy PostgreSQL integration/staging, đặc biệt booking/reschedule concurrency, RBAC, retention và key restore.
4. Thiết kế encrypted journal (passphrase/key derivation, browser crypto, recovery, legacy plaintext migration) thành thay đổi riêng có UX review và browser tests; hiện chưa có encryption.
5. Nếu xây knowledge RAG: trước tiên tuyển chọn tài liệu, URL/license, reviewer, version/freshness metadata và ingestion process; chỉ sau đó chọn hybrid/vector retrieval có bằng chứng cần thiết.
6. Tổ chức expert review và safety red-team độc lập, rồi mới cân nhắc user study/pilot có giám sát và quy trình nhà trường đã phê duyệt.
7. Bổ sung shared rate limit, monitoring export, MFA/SSO, key rotation và recovery drills trước production multi-instance.

---

**Kết luận phát hành:** Đợt nâng cấp này tăng chất lượng kiến trúc AI và đưa ra các guardrail/reliability controls mới có thể kiểm tra độc lập. Tuy nhiên, MẦM vẫn ở trạng thái **chưa sẵn sàng triển khai công khai hoặc pilot với dữ liệu học sinh** cho tới khi dependency blocker và các kiểm chứng môi trường/chuyên môn còn lại được xử lý.
