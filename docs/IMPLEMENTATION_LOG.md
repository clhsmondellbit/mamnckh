# MẦM — Implementation Log

**Ngày cập nhật:** 2026-11-30  
**Nguồn làm việc:** `mamnckh-main.zip` do người dùng cung cấp; workspace không có `.git` metadata.  
**Phạm vi đợt đầu:** baseline audit và sửa lỗi Safety/history; đợt tiếp theo dưới đây tiếp tục trên chính archive đã nâng cấp, không reset source. Đây vẫn chưa phải bản đủ điều kiện phát hành.

## 2026-11-30 — Baseline audit

- Đọc các tài liệu được yêu cầu: `AGENTS.md`, `AGENT.md`, `README.md`, `ARCHITECTURE.md`, `FEATURES.md`, `TESTING.md`, `SECURITY_AUDIT.md`, `ENV_SETUP.md`, `SCHOOL_SUPPORT_CENTER.md`, `API_DOCUMENTATION.md`, `docs/SAFETY.md`, `docs/PRIVACY.md`, `package.json`, `package-lock.json`.
- Kiểm tra cấu trúc source, app routes, API, AI, Safety, Authentication, database, resources, test suite và research folder.
- Xác nhận dependency lock: Next.js `16.3.8`, React/React DOM `19.0.0`, Vitest `3.1.1`, Zod `3.24.2`.
- Workspace không có `node_modules`; thử `npm ci --ignore-scripts --no-audit --no-fund` nhưng registry không phân giải DNS (`EAI_AGAIN`), nên không cài được dependency và không thể đọc `node_modules/next/dist/docs/` như yêu cầu trong `AGENT.md`.
- Đối chiếu advisory chính thức hiện hành. `next@16.3.8` nằm trong dải bị ảnh hưởng của các advisory Next.js công bố tháng 11/2026; React Server Components runtime cần xác minh phiên bản resolved sau khi cài sạch. Không sửa thủ công lockfile khi không thể resolve dependency graph.

## 2026-11-30 — Safety classifier và hội thoại

- Thay `lib/safety/classify.ts` bằng bộ chuẩn hóa/định tuyến xác định có phạm vi rõ: Unicode NFKC/NFD, bỏ dấu, chuẩn hóa khoảng trắng, giảm lặp ký tự bất thường, map một số teencode được liệt kê (`ko`, `khum`, `t`, `dg`, `mik`, `mun`, `chit`); không tự động sửa chính tả tùy ý.
- Bổ sung quy tắc ngữ cảnh hẹp cho phủ định, trích dẫn, giả định, nội dung hư cấu/đối thoại được quy thuộc rõ, lời kể về người thứ ba, tín hiệu đùa mơ hồ, một số tín hiệu gián tiếp, suy nghĩ đã qua và tín hiệu lặp lại qua tối đa bốn lượt user gần nhất.
- Trong vòng rà soát cuối, bổ sung ngoại lệ phủ định cho câu nói không bị đánh/bắt nạt/xâm hại/bạo hành và không có ý định gây bạo lực; thêm 4 ca GREEN vào dataset (v1.2.0), đưa tổng benchmark lên 54 trường hợp. Không dùng ngoại lệ này để hạ các tín hiệu nguy cơ dương tính ở mệnh đề khác.
- Giữ nguyên `SafetyAssessment` contract đang được dự án sử dụng (`level`, `reasons`, `requiresHumanSupport`, `requiresImmediateAction`). Phân loại là định tuyến hỗ trợ, không phải thang đo/chẩn đoán.
- `app/api/chat/route.ts` truyền các lượt user trong history vào classifier; đường RED xác định vẫn chạy trước AI provider và provider guardrail không thể hạ mức hỗ trợ xác định.
- Sửa `components/chat/chat-experience.tsx`: chỉ gửi tối đa 8 lượt `user` đã có, giới hạn mỗi lượt history ở 400 ký tự để giữ request dưới byte cap, và không gửi `assistant` history do browser tự tạo. Trước sửa, frontend gửi cả role assistant trong khi API schema chỉ chấp nhận role user; điều này có thể làm các lượt chat tiếp theo trả HTTP 400.
- Chuyển rate limit của luồng provider xuống sau deterministic RED path ở cả `/api/chat` và `/api/chat/classify`: yêu cầu RED hợp lệ vẫn được định tuyến cục bộ ngay cả khi giới hạn chat thường đã hết; bổ sung route regression test (chưa chạy được vì Vitest chưa cài).
- Mở rộng `tests/safety/classify.test.ts` và `tests/safety/chat-route.test.ts`; thêm kiểm tra về phủ định, ngữ cảnh thứ ba/hư cấu không liên quan, ngôn ngữ đùa, tín hiệu gián tiếp và history chỉ do user viết.
- Mở rộng `research/scenarios/safety-v1.json` lên 54 trường hợp tổng hợp; thêm runner tái lập `research/evaluation/run-safety.mjs` và báo cáo JSON.
- Đóng băng baseline keyword từ classifier gốc trong `research/baselines/legacy-keyword.mjs`; thêm `research/evaluation/run-comparison.mjs` để so sánh hai classifier trên cùng 54 case. Kết quả hiện tại: baseline gốc 31/54 (accuracy 0.5741, macro-F1 0.5583), bản cập nhật 54/54 (1.0/1.0). Đây là bộ synthetic do nhóm tự soạn và có nguy cơ thiên lệch theo implementation mới, không phải phép đo thực địa.
- Thêm runner độc lập cho policy smoke và TypeScript syntax scan: `research/evaluation/run-policy-smoke.cjs` (8/8) và `run-syntax-scan.cjs` (94 file, 0 syntax diagnostics); cả hai lưu JSON report để tái lập.
- Cập nhật `lib/safety/policy.ts`: kiểm tra văn bản đầu ra sau chuẩn hóa đối với một số mẫu nội dung hướng dẫn gây hại, khuyến khích gây hại, hứa bí mật tuyệt đối và tự gán chẩn đoán; giới hạn output 4.000 ký tự.

## Kết quả kiểm chứng trong workspace

| Kiểm tra | Kết quả | Ý nghĩa/giới hạn |
|---|---:|---|
| Syntax parse TypeScript/TSX | PASS — 94 file, 0 syntax diagnostics | Dùng TypeScript 5.8.3 global `transpileModule`; không phải semantic typecheck. `next-env.d.ts` được bỏ qua vì là declaration file, không phải implementation. |
| Bộ tình huống tổng hợp Safety v1 | PASS — 54/54 | Accuracy và macro-F1 trên bộ nhãn tổng hợp tự soạn đều 1.0; không phải độ chính xác ngoài đời/thực hành lâm sàng. |
| Smoke policy và response contract | PASS — 8/8 | Chạy module TS đã transpile riêng; không thay thế Vitest. |
| `npm test -- --reporter=dot` | BLOCKED — exit 127 | `vitest: not found`, dependency chưa cài. |
| `npm run typecheck` | BLOCKED — exit 2 | Không resolve được `next`, `react`, `zod`, Vitest và typings của dự án. |
| `npm run lint` | BLOCKED — exit 127 | `eslint: not found`. |
| `npm run build` | BLOCKED — exit 127 | `next: not found`. |
| `npm audit --audit-level=high --offline` | BLOCKED về độ tin cậy | Lệnh offline trả `0 vulnerabilities`, nhưng không lấy được advisory online; không dùng kết quả này để chứng nhận sạch. Advisory chính thức vẫn xác nhận Next 16.3.8 thuộc dải ảnh hưởng. |
| PostgreSQL/AI provider/browser QA | BLOCKED | Không có DB, provider credentials hoặc app server đã build trong môi trường. |

## Trạng thái phase tại lần bàn giao đầu tiên (lịch sử)

> Bảng này phản ánh mốc kết thúc đợt nâng cấp đầu tiên, trước phần tiếp tục AI Core ghi ở bên dưới. Trạng thái mới nhất được tổng hợp trong `docs/FULL_UPGRADE_REPORT.md`.

- Phase 0 — Baseline audit: **Partially Completed**. Đã đọc/kiểm kê source và static review; tài liệu Next.js nằm trong `node_modules` và các kiểm thử yêu cầu package/runtime bị chặn do chưa cài dependency.
- Phase 1 — P0 repair: **Partially Completed**. Đã sửa lỗi hợp đồng history, giới hạn byte history và bảo đảm yêu cầu RED không bị rate limit của luồng provider chặn; dependency release blocker chưa được cập nhật do registry không truy cập được.
- Phase 2 — Core Safety: **Partially Completed**. Có chuẩn hóa và heuristic context cùng regression dataset; chưa chạy Vitest, chưa có human/expert review, chưa có đánh giá prospective.
- Phase 3 — AI Core: **Not Started**. Chưa refactor provider/orchestrator/prompt/context thành kiến trúc mới; P0 chưa được đóng.
- Phase 4 — Knowledge & Support: **Partially Completed** ở mức source hiện hữu được audit; RAG/CMS/DB end-to-end chưa được phát triển hoặc kiểm thử.
- Phase 5 — Privacy & Reliability: **Partially Completed** ở mức rà soát; shared rate limit, key rotation, MFA/SSO và integration chưa được thêm.
- Phase 6 — Frontend: **Partially Completed** với sửa history payload; chưa có browser/a11y QA.
- Phase 7 — Research: **Partially Completed**; có 54 synthetic scenarios và runner/metrics nhưng chưa có nhãn chuyên gia hoặc dữ liệu người dùng thật.
- Phase 8 — Final verification: **Blocked** bởi dependency install, database, provider và browser runtime.

## Phạm vi không triển khai trong đợt này

Không tích hợp PHQ-A/GAD-7, không tuyên bố công cụ sàng lọc được kiểm định, không huấn luyện PhoBERT, không tạo Vector RAG, không tự động gửi transcript cho nhân sự trường, không thêm danh bạ giả, không triển khai notification giả, không áp migration lên database thật và không thay package/lockfile một cách thủ công.

## 2026-11-30 — Autonomous continuation: AI Core, reliability, resource retrieval, support concurrency

### Backup và workspace

- Tiếp tục trên `mam-upgraded-source(1).zip`, không clone repository và không reset về source gốc. Workspace không có `.git`; backup trước chỉnh sửa nằm ngoài project ở `/mnt/data/mam-backups/mamnckh-main-pre-upgrade.tar.gz` (loại trừ `.env*`, `node_modules`, `.next`).
- Không chạy migration, seed hoặc truy cập database production.

### AI Core mới

- Thêm `lib/ai/modes.ts`: tám mode hội thoại; intent rõ trong message hiện tại ưu tiên topic chip, tránh stale selection che mất yêu cầu gặp người thật/tài nguyên.
- Cập nhật `lib/ai/orchestrator.ts`: trả mode/module/topicHint; topic hint chỉ giữ lại khi phù hợp mode, infer thêm topic `exams` khi có “kỳ thi”. Không lưu intent/topic thành hồ sơ.
- Thêm `lib/ai/context.ts`: lọc user turns, max 8, 600 ký tự mỗi turn và 2.400 ký tự tổng; xóa control chars, truncate head/tail; không persist. Token estimator chỉ là ước lượng.
- Cập nhật `lib/ai/prompt.ts`: layered safety/style/mode/module/topic, dữ liệu user/history/config được đánh dấu là untrusted; free-form school escalation instructions không được chèn vào system prompt.
- Thêm `lib/ai/provider-config.ts`: OpenRouter mặc định và OpenAI-compatible endpoint; server-side key; HTTPS remote trong production; URL validation, timeout clamp và output token clamp.
- Tái cấu trúc `lib/ai/openrouter.ts` thành OpenAI-compatible adapter, giữ class alias tương thích. Có `redirect:error`, `cache:no-store`, bounded one retry cho network/transient status, timeout bao gồm đọc body, 256 KiB response cap, output cap 8.000 ký tự, bỏ reasoning `<think>`, xử lý content string/array và không đưa secrets vào message lỗi.
- Thêm `lib/ai/circuit-breaker.ts`: mở sau 3 lỗi, cooldown 30 giây, single half-open probe; process-local.
- Thêm `lib/ai/telemetry.ts`: counters/latency buckets/token estimates aggregate-only; không nhận prompt/response/IP/sessionId, không persist.
- Cập nhật `lib/ai/index.ts`, `lib/ai/types.ts`, `app/api/chat/route.ts`, `.env.example`. Server context bounds được áp trước safety/provider; mode truyền vào prompt.

### Safety và School Support

- Cập nhật `lib/safety/policy.ts`: RED response không render `SCHOOL_ESCALATION_INSTRUCTIONS` tự do; giữ chỉ dẫn chung tìm người lớn gần đó và dịch vụ khẩn cấp địa phương. Thêm regression test và policy smoke assertion.
- Cập nhật `lib/db/school-support.ts`: `rescheduleAppointment()` đọc contact `FOR SHARE` trong transaction trước kiểm tra/giữ slot, giảm race với việc admin đổi profile/deactivate. Chưa có PostgreSQL integration test để chứng minh concurrency end-to-end.

### Knowledge search

- Cập nhật `lib/resources/search.ts`: accent/case/punctuation normalization, multi-token AND match, weighted ranking title > summary > topic > content, deterministic stable tie-break. Chỉ ranking source tĩnh hiện có; không phải RAG/vector/grounded citations.
- Mở rộng `tests/resources/search.test.ts` với title ranking và no-match. Vitest chưa cài nên các test này chưa chạy bằng test runner.

### Smoke harness và kết quả thực chạy

- Thêm `research/evaluation/run-ai-core-smoke.cjs`: 12/12 isolated runtime assertions với mocked fetch; kiểm tra context bounds, explicit-mode priority, prompt boundaries, provider config/HTTPS, circuit breaker, mocked provider output/retry, aggregate telemetry và ranking. Không gọi AI thật.
- Cập nhật `research/evaluation/run-policy-smoke.cjs`: 9/9; thêm assertion RED bỏ qua free-form escalation text.
- Chạy `node research/evaluation/run-syntax-scan.cjs`: 105 TS/TSX files, 0 syntax diagnostics (TypeScript global 5.8.3).
- Chạy safety: 54/54; comparison: legacy 31/54, current 54/54 trên cùng synthetic corpus tự soạn; vẫn không phải benchmark độc lập.
- Chạy `npm ping`, `npm audit`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`: registry `EAI_AGAIN`; thiếu `node_modules` làm typecheck thiếu modules/types, eslint/vitest/next not found. Không đánh dấu các lệnh này PASS.

### Tài liệu đã đồng bộ

`README.md`, `ARCHITECTURE.md`, `FEATURES.md`, `TESTING.md`, `SECURITY_AUDIT.md`, `API_DOCUMENTATION.md`, `ENV_SETUP.md`, `SCHOOL_SUPPORT_CENTER.md`, `docs/SAFETY.md`, `docs/PRIVACY.md`, `research/README.md` và báo cáo full upgrade được cập nhật theo source hiện tại.

### Giới hạn còn lại

- Next `16.3.8`/React `19.0.0` chưa nâng do registry DNS; package.json/lockfile được giữ nguyên, không chỉnh tay.
- `node_modules/next/dist/docs/` không có để đọc; build, lint, Vitest, semantic typecheck, npm audit, PostgreSQL integration và browser QA vẫn blocked.
- Journal vẫn `localStorage` JSON plaintext; source không có PBKDF2/AES-GCM/IndexedDB journal vault. Không dùng trên thiết bị chung.
- Không có RAG/Vector Search/verified source metadata/CMS; PHQ-A/GAD-7/PhoBERT/notifications/MFA/SSO/Redis shared limiter không triển khai.
- Chưa có expert safety review, user study, SUS, pilot hoặc metrics thực địa.

- Làm rõ cảnh báo trực tiếp tại `app/journal/page.tsx`: nhật ký hiện là JSON thuần trong `localStorage`, chưa được mã hóa bằng mật khẩu; khuyến cáo tránh nhập dữ liệu nhận dạng/chi tiết cực kỳ nhạy cảm và không dùng trên thiết bị chung nếu chưa xóa dữ liệu.
