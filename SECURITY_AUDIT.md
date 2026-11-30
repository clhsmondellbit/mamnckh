# SECURITY_AUDIT — MẦM Phase 2

Ngày kiểm toán source: 2026-11-14. Đây là static review và thay đổi source; không phải pentest, compliance certification hoặc cam kết không còn lỗ hổng.

## Kết luận phát hành

<badge>RELEASE BLOCKER</badge> `package.json` và `package-lock.json` vẫn ghim `next@16.3.8`, nằm trong các dải phiên bản bị ảnh hưởng của nhiều advisory Next.js. Các advisory vendor nêu bản vá cho nhóm Critical/High bắt đầu từ `16.4.1`: GHSA-673q-mjm6-r5xr (Critical, RCE trong điều kiện Cache Components cụ thể), GHSA-2464-fhr4-w9xw (Critical, RCE trong Image Optimization khi điều kiện SVG được đáp ứng) và GHSA-p3m5-59mp-jv5r (High, DoS với App Router/Server Actions). Các dải affected đều bao gồm `16.3.8`; chi tiết điều kiện khai thác khác nhau theo advisory. Release page ghi `v16.4.6` phát hành 09/11/2026 tại thời điểm tra cứu, nhưng không được suy luận rằng chỉ nâng lên một version bất kỳ là giải quyết mọi advisory mới: một số advisory ngày 03/11 có dải ảnh hưởng riêng hoặc chưa công bố bản vá.

`react` và `react-dom` cũng đang ghim `19.0.0`. React đã công bố advisory Critical cho các gói `react-server-dom-*` ở nhánh `19.0.0`; một advisory RSC khác tháng 10/2026 cũng liệt kê nhiều bản `react-server-dom-*` bị ảnh hưởng. Hai gói server-dom không xuất hiện thành dependency riêng trong lockfile này, nên từ lockfile hiện tại chưa thể xác định chính xác bản runtime được Next bundle. Cần xác minh graph/runtime thực tế sau clean install và theo advisory hiện hành; không kết luận rằng chỉ vì `react` package có version `19.0.0` thì tất cả gói RSC cũng đúng cùng version.

Ngoài ra, GHSA-vc7v-qv4w-wrv8 và GHSA-mfr8-8qww-v76h (03/11/2026) ảnh hưởng các đường dùng Cache Components/`use cache` với root params ở các điều kiện cụ thể; GHSA-rhh4-g77r-r9qj đề cập binary arguments truyền vào `use cache`. Source hiện tại không cấu hình `cacheComponents` và không khai báo `use cache`/`unstable_cache`, nhưng dependency audit vẫn cần kiểm tra lại sau cập nhật. `npm audit` chưa chạy thành công nên không thể chứng nhận dependency tree sạch.

Không nâng cấp package trong đợt này: `registry.npmjs.org` không phân giải DNS trong sandbox; không có npm cache; tự sửa `package.json` mà không cập nhật lockfile/install/test sẽ làm sản phẩm không tái lập được. **Không deploy public khi chưa nâng Next.js và chạy clean install/audit/test/build.**

## Kiểm soát được triển khai trong source

- Staff dùng tài khoản riêng trong PostgreSQL, mật khẩu scrypt, HMAC signed HttpOnly/SameSite=Strict cookie, Secure trên production.
- Mỗi request reload active state/role/contact assignment và kiểm tra session version từ DB; đổi mật khẩu/quyền/phân công hoặc vô hiệu hóa làm tăng version để thu hồi các cookie đã phát hành trước đó.
- Sửa hoặc ngừng công khai hồ sơ nhân sự tự động vô hiệu hóa tài khoản Teacher/School Counselor gắn với hồ sơ và tăng session version.
- Script bootstrap chỉ tạo Super Admin đầu tiên khi bảng tài khoản còn trống; tránh chạy script tạo quyền cao sau khi hệ thống đã được khởi tạo.
- RBAC role và contact scope được enforce tại API/DB service; teacher/counselor chỉ thấy yêu cầu có contact_id khớp.
- Tạo/chỉnh sửa/verify/deactivate contact được giới hạn admin/super_admin và cùng-origin.
- Public directory chỉ trả hồ sơ active + verified; phone/email chỉ public với consent riêng và timestamps.
- Chỉnh sửa hồ sơ tự thu hồi verification và public flags; available slots được đóng.
- Phone chuẩn hóa E.164 `+84...`; không tạo số mẫu.
- Appointment PII được AES-256-GCM encrypt; cancellation token chỉ lưu SHA-256 hash.
- Slot creation có advisory lock theo contact + overlap check; booking lock row `FOR UPDATE`; unique partial index bảo vệ một active appointment/slot.
- State transitions appointment được kiểm soát.
- API JSON request bounded; no-store; same-origin trên mutation; rate limits process-local.
- Audit events cho login/logout, staff account changes/list views, directory changes, appointment list access, slot creation và appointment lifecycle. Nội dung chat/note không được ghi vào audit.
- AI history chỉ chấp nhận user turns; không tin assistant messages do browser cung cấp; safety decision deterministic giữ vai trò chính.
- Deterministic RED check chạy sau bounded request parsing nhưng trước rate limit dành cho luồng provider/preview; rate limit thường không chặn phản hồi RED cục bộ.
- Journal local-only, không tự gửi vào AI context hoặc yêu cầu hỗ trợ.

## Rủi ro còn tồn tại

| Mức | Rủi ro / giới hạn | Hành động cần có trước production |
|---|---|---|
| Critical | Next.js `16.3.8` thuộc dải nhiều advisory Critical/High; RSC runtime dependency chưa xác định được từ lockfile. | Cập nhật Next.js, React/React DOM và RSC runtime theo advisory hiện hành; clean install; kiểm tra resolved dependency graph; audit/test/build trước deploy. |
| High | Chưa có MFA/SSO cho staff. | Tích hợp identity provider/2FA trước môi trường production có dữ liệu thật. |
| High | Rate limiter process-local. | Shared limiter/Redis/WAF; cấu hình trusted proxy để không nhận spoofed X-Forwarded-For. |
| High | Verification là admin attestation, không phải OTP/verification service. | Nhà trường phải xác minh ngoài hệ thống, lưu bằng chứng theo quy trình riêng và kiểm tra consent. |
| High | Retention chỉ chạy khi scheduler được cấu hình. | Thiết lập cron hàng ngày, theo dõi kết quả, thử restore/cleanup; pending/confirmed không tự xóa. |
| High | Encryption key rotation chưa tự động. | KMS/key versioning + re-encryption/rotation runbook và backup kiểm thử. |
| High | Chưa có DB integration test. | Chạy migration và transaction tests trên PostgreSQL staging, gồm booking concurrency. |
| Medium | Không có calendar sync, reminders, SMS/email/push notification. | Người phụ trách cần theo dõi queue trong dashboard; không được hứa hệ thống đã nhắc lịch. |
| Medium | Không có Content CMS/RAG. | Nội dung hiện nằm trong source; quy trình review và cập nhật nội dung cần phát triển riêng. |
| Medium | AI module routing là rule-based prompt routing, chưa persistent context summary. | Review prompt, model/provider terms, red-team tests và test tiếng Việt. |
| Medium | CSP vẫn giữ policy tương thích Next; cần nonce/hash hardening. | Kiểm thử production CSP và hydration; rà soát third-party assets. |
| Medium | Chưa chạy browser QA/a11y audit. | Kiểm thử desktop/mobile/keyboard/screen readers trên staging. |
| Medium | Legacy `support_requests` có thể chứa plain text từ giai đoạn trước. | Kiểm tra dữ liệu legacy; khóa quyền admin; purge theo chính sách; backup trước khi xóa. |

## Privacy/data flow

- Chat: browser memory; khi AI bật, tin nhắn hiện tại và tối đa 8 user turns trước được chuyển tới provider cấu hình. Provider có thể có logging/retention riêng, cần review hợp đồng.
- Check-in: không lưu thành hồ sơ tâm lý.
- Journal: localStorage; thiết bị dùng chung có thể để lộ dữ liệu cho người dùng máy sau đó. Không đưa vào context.
- Support requests: chỉ dữ liệu nhập riêng và user consent; không tự gửi chat/journal; các trường định danh và note mã hóa.
- Staff dashboard: admin có thể xem queue hỗ trợ được phân quyền theo vai trò; teacher/counselor bị giới hạn contact_id; technical_operator không có quyền appointment API.
- Contact data: public DTO chỉ trả channel được xác minh/consented; audit lưu action metadata, không ghi note.

## Dependency audit / test limits

`npm audit` chưa chạy được do registry DNS failure; vì vậy không thể xác nhận dependency tree sạch. Typecheck/lint/test/build và database integration cần được chạy trên môi trường có dependencies cài sạch. Chi tiết ở `TESTING.md`.

## Nguồn advisory cần đối chiếu lại trước deployment

- https://react.dev/blog/2025/12/03/critical-security-vulnerability-in-react-server-components
- https://github.com/react/react/security/advisories/GHSA-xqc2-xf4c-x3h3
- https://github.com/vercel/next.js/security/advisories/GHSA-vc7v-qv4w-wrv8
- https://github.com/vercel/next.js/security/advisories/GHSA-mfr8-8qww-v76h
- https://github.com/vercel/next.js/security/advisories/GHSA-rhh4-g77r-r9qj
- https://github.com/vercel/next.js/security/advisories/GHSA-673q-mjm6-r5xr
- https://github.com/vercel/next.js/security/advisories/GHSA-2464-fhr4-w9xw
- https://github.com/vercel/next.js/security/advisories/GHSA-p3m5-59mp-jv5r
- https://github.com/vercel/next.js/releases

## Cập nhật xác minh advisory — 2026-11-30

Kiểm tra lại nguồn chính thức vào ngày 30/11/2026 cho thấy:

- `next@16.3.8` thuộc affected range `>=16.0.0, <=16.4.4` của GHSA-pc58-hwjq-p385; advisory ghi bản vá `16.4.5`. Điều kiện khai thác liên quan ứng dụng self-hosted trả nguyên upstream response trong một số cấu hình reverse proxy HTTP/1.1.
- `next@16.3.8` cũng thuộc affected range `>=16.0.0, <=16.4.4` của GHSA-f3mh-rxg3-f5g2; bản vá `16.4.5`. Advisory mô tả điều kiện route Edge dùng `NextResponse` để set cookie, làm lộ giá trị cookie qua internal response header trong public response. Source hiện tại cần được đối chiếu lại runtime/route khi cài dependency; không kết luận exploit chắc chắn xảy ra ở mọi route.
- GHSA-mfr8-8qww-v76h ảnh hưởng Next `>=16.3.0, <=16.4.4` trong trường hợp kết hợp `'use cache'`, `unstable_cache()` và root params như advisory mô tả. Source hiện tại không khai báo `use cache`/`unstable_cache`, nhưng bản framework vẫn nằm trong affected range.
- Release feed của Next.js/NPM hiển thị `16.4.6` là stable `latest` tại thời điểm kiểm tra, được phát hành 09/11/2026. `16.4.5` là mốc vá tối thiểu được advisory tháng 11 nêu; `16.4.6` là ứng viên stable cần kiểm tra compatibility khi cập nhật.
- React advisory GHSA-xqc2-xf4c-x3h3 đánh dấu Critical các package `react-server-dom-parcel`, `react-server-dom-turbopack`, `react-server-dom-webpack` ở các dải gồm `19.0.0`–`19.0.8`; bản vá cho nhánh 19.0 là `19.0.9`. Dự án ghim `react`/`react-dom` `19.0.0` nhưng lockfile không khai báo ba package server-dom trên như direct deps. Vì không cài được `node_modules`, chưa xác định runtime package thực tế do framework resolve/bundle.

`npm audit --audit-level=high --offline` trong môi trường disconnected trả về 0 vulnerabilities. Kết quả này **không** được dùng để đánh dấu dependency sạch: lệnh không lấy được advisory feed mới; kết quả phải được xác minh bằng online audit và dependency graph sau clean install. Lần `npm ci` trong workspace gặp `EAI_AGAIN` khi truy cập `registry.npmjs.org`.

### Nguồn chính thức đã đối chiếu

- Next.js release history: https://github.com/vercel/next.js/releases
- NPM Next package tags: https://www.npmjs.com/package/next?activeTab=versions
- GHSA-pc58-hwjq-p385: https://github.com/vercel/next.js/security/advisories/GHSA-pc58-hwjq-p385
- GHSA-f3mh-rxg3-f5g2: https://github.com/advisories/GHSA-f3mh-rxg3-f5g2
- GHSA-mfr8-8qww-v76h: https://github.com/advisories/GHSA-mfr8-8qww-v76h
- GHSA-xqc2-xf4c-x3h3: https://github.com/facebook/react/security/advisories/GHSA-xqc2-xf4c-x3h3

**Release gate không thay đổi:** không deploy public trước khi cập nhật dependency bằng npm, kiểm tra Next documentation tương ứng, xác định RSC runtime, chạy online audit, typecheck, lint, tests và production build.

## Re-audit và thay đổi bổ sung — 2026-11-30

### Kiểm soát mới trong source

- AI provider được cấu hình qua `AI_PROVIDER`; secret chỉ đọc server-side (`OPENROUTER_API_KEY` hoặc `AI_API_KEY`). Endpoint remote yêu cầu HTTPS ở production; redirect bị từ chối. Request có timeout bao gồm response-body reading, bounded retry, response cap 256 KiB và output cap 8.000 ký tự.
- Circuit breaker ngăn tiếp tục gọi sau ba lần lỗi, cooldown 30 giây; đây chỉ là process-local control, không phải shared circuit breaker.
- AI telemetry là aggregate-only, process-local; không lưu prompt, response, IP hoặc session ID. Token counts là estimate. Không có metrics export hoặc dashboard.
- Context manager chỉ giữ user-authored messages, giới hạn số lượt/ký tự, không persist. Prompt đánh dấu user/history/school metadata là untrusted data và loại bỏ free-form escalation text khỏi model instruction.
- Intent router ưu tiên yêu cầu gặp người thật hoặc tài nguyên rõ trong message hơn topic chip cũ.
- RED response không còn thêm `SCHOOL_ESCALATION_INSTRUCTIONS` tự do. Cấu hình dạng free text đó không được coi là protocol được xác minh.
- `rescheduleAppointment()` khóa contact bằng `FOR SHARE` trong transaction trước khi check và reserve slot để giảm race với profile change; chưa có PostgreSQL concurrency test trong sandbox.
- Resource search đã thêm ranking local theo title/summary/topic/content; không tạo embeddings/vector index hoặc citation giả.

### Rủi ro/giới hạn được xác nhận lại

| Mức | Rủi ro | Hành động cần có |
|---|---|---|
| Critical | `next@16.3.8` và `react@19.0.0` còn nằm trong dependency set; online audit/clean install bị `EAI_AGAIN`. | Nâng phiên bản và lockfile trong môi trường có registry, kiểm tra resolved RSC packages, đọc Next docs đúng version, chạy full test/build/audit trước deploy. |
| High | Journal browser storage là `localStorage` JSON plaintext; không có PBKDF2/AES-GCM/IndexedDB vault. | Thiết kế và kiểm thử UX unlock/key derivation/recovery/legacy migration trước khi triển khai encrypted journal; hiện phải cảnh báo không dùng trên thiết bị chung. |
| High | Rate limiter và circuit breaker process-local. | Dùng reverse proxy/WAF/shared limiter và shared health control khi chạy multi-instance; xác minh trusted proxy headers. |
| High | Provider nhận nội dung chat và guardrail text khi configured; telemetry aggregate không kiểm soát provider-side retention. | Thẩm định DPA/terms, retention, data location và consent; chỉ gửi dữ liệu tối thiểu. |
| High | Chưa có MFA/SSO, key rotation tự động, restore drill, expert safety review hoặc DB integration tests. | Hoàn tất trước pilot với dữ liệu thật. |

### Kiểm thử source độc lập mới

- `node research/evaluation/run-ai-core-smoke.cjs`: 12/12 assertions, provider fetch được mock.
- `node research/evaluation/run-policy-smoke.cjs`: 9/9 assertions.
- `node research/evaluation/run-syntax-scan.cjs`: 105 TypeScript/TSX files, 0 syntax diagnostics.
- Vitest, semantic typecheck, ESLint, Next build, online audit và PostgreSQL tests đều chưa chạy được do registry/dependency/runtime blocker; xem `TESTING.md`.

Static review này không phải penetration test, privacy impact assessment hoặc chứng nhận tuân thủ.