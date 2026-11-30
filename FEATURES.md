# FEATURES — MẦM Phase 2

Trạng thái mô tả source code trong ZIP; không đồng nghĩa đã được chạy trên môi trường production. Mọi phần `BLOCKED` được ghi rõ trong `TESTING.md`.

## Giữ lại từ phiên bản trước

| Feature | Status | Ghi chú |
|---|---|---|
| Chat khách và hội thoại nhiều lượt | Implemented in source | History chỉ user turns, tối đa 8 lượt và 400 ký tự/lượt; phiên giữ trong browser memory. |
| Safety deterministic + optional AI guardrail | Implemented in source | Không phải chẩn đoán; urgent path không phụ thuộc provider. |
| Check-in cảm xúc | Implemented in source | Không lưu thành hồ sơ cá nhân. |
| Resource library | Implemented in source | Data bundle tĩnh; operator cần review nội dung và nguồn. |
| Search không phân biệt dấu/bookmarks | Implemented in source | Bookmark lưu localStorage. |
| Help/privacy/about pages | Implemented in source | Nội dung cần cập nhật theo quy trình nhà trường. |

## Chức năng nâng cấp Phase 2

| Feature | Status | Ghi chú |
|---|---|---|
| School Support Center public directory | Implemented in source | DB-backed, chỉ hồ sơ active + verified. Rỗng nếu trường chưa nhập data. |
| Profile with role/department/topics/hours/modes/intake | Implemented in source | Admin CRUD; không gán chuyên môn chưa có căn cứ. |
| Verified phone + consent-gated public field | Implemented in source | Admin attestation; không phải OTP. Mọi sửa đổi thu hồi verification. |
| `tel:` call button and copy phone | Implemented in source | Người dùng chủ động nhấn, không auto call/SMS. |
| Search/filter | Implemented in source | Name/role/department/topics/mode/intake, accent-insensitive. |
| Voluntary support request | Implemented in source | Mỗi trường nhập rõ, consent, no chat/journal auto attach. |
| Encrypted private request fields | Implemented in source | AES-256-GCM; requires `DATA_ENCRYPTION_KEY`. |
| Real slots and manual pending requests | Implemented in source | Slot only if staff opens; manual time is pending, not confirmed booking. |
| Concurrent slot protection | Implemented in source | Advisory lock + overlap check + row lock + partial unique index. DB integration not run. |
| Student cancel/reschedule token | Implemented in source | Raw token shown once; only hash stored; student can later manage using request ID + token on Support Center. |
| Staff personal accounts/RBAC | Implemented in source | scrypt, HMAC cookie, role/contact scope; profile change/deactivation revokes linked counselor/teacher account and sessions. MFA not included. |
| Staff queue / slot management | Implemented in source | Teacher/counselor scoped; admins manage all. |
| Audit list | Implemented in source | Metadata events only; no chat or notes. |
| Retention endpoint | Implemented in source | Needs trusted daily scheduler; not automatic until configured. |
| AI Orchestrator / 8 conversation modes | Implemented in source | Rule-based intent routing; explicit message intent takes priority over a selected topic chip; no student profile. |
| Ephemeral context manager | Implemented in source | Selects only user-authored turns, up to 8; server applies a 600-character per-turn and 2,400-character total cap; no persistence or long-term profile. |
| OpenAI-compatible provider adapter | Implemented in source | OpenRouter default + configurable compatible endpoint; server-side key; timeout, one bounded retry for transient responses/network, 256 KB body limit, no redirects. |
| Provider circuit breaker | Implemented in source | Three failures then 30-second process-local cooldown; not distributed across instances. |
| AI telemetry | Implemented in source | Process-local aggregates only, including latency buckets and estimated token counts; no prompt, response, IP or session ID stored. Token numbers are estimates, not provider billing. |
| Layered prompt safety | Implemented in source | Explicit mode guidance; user/history/metadata treated as untrusted; free-form school escalation text excluded from model prompt and urgent response. |
| Local resource ranking | Implemented in source | Accent-insensitive AND-token ranking by title/summary/topic/content; still a small static corpus, not RAG or source-cited retrieval. |
| Journal local-only | Implemented in source | Search/delete/export in browser `localStorage`; no PBKDF2/AES-GCM/IndexedDB encryption is implemented for journal content. Do not use on shared/untrusted devices. |
| Student tools | Implemented in source | Grounding/task-split/reflection practice. No diagnosis/scoring. |

## Partial / not implemented

| Feature | Status | Reason |
|---|---|---|
| Content CMS | Not implemented | Resource data remains code-managed; no false admin UI was added. |
| RAG / semantic knowledge retrieval with citations | Not implemented | No curated source corpus / embedding store provided. AI knowledge mode is prompt routing only. |
| AI answer ratings/feedback module | Not implemented | No durable feedback backend/privacy specification. |
| Persistent AI conversation summarization | Not implemented | Chat is browser-memory only, max 8 prior student turns. |
| Streaming responses | Not implemented | Current provider returns a complete response. |
| Human support recommendation from AI | Partial | Orchestrator selects a human-support mode for explicit requests; it does not automatically match people or transfer data. Student chooses directory manually. |
| Real-time calendar sync | Not implemented | Staff opens slots manually; no school calendar provider supplied. |
| Notifications/reminders/email/SMS/push | Not implemented | No sender/provider/consent/operational configuration available. |
| PWA/offline install | Not implemented | Not part of tested delivery. |
| Content manager workflow | Not implemented | `content_manager` role exists but no CMS page/API. |
| MFA/SSO | Not implemented | Individual staff credentials exist, but enterprise identity required before production. |
| Shared multi-instance rate limiting | Not implemented | App chat/login limiter and AI circuit breaker are process-local; use WAF/Redis/shared store externally. |
| Automated key rotation | Not implemented | `DATA_ENCRYPTION_KEY` rotation needs an explicit re-encryption process. |
| Independent contact OTP verification | Not implemented | Current verification is documented admin attestation only. |

No demo teacher or telephone record is seeded into the directory.

## Bổ sung kiểm thử Safety — 2026-11-30

| Feature | Status | Ghi chú |
|---|---|---|
| Vietnamese normalization cho safety input | Implemented in source | NFKC/NFD, accent normalization, whitespace, selected teencode map; không autocorrect tổng quát. |
| Context heuristics cho negation/quote/hypothetical/third-party/fiction/recent user turns | Implemented in source | Vẫn là rule-based heuristic; chưa phải contextual NLP model và chưa được expert-reviewed. |
| Output policy checks | Implemented in source | Chặn một số mẫu nguy hiểm/chẩn đoán/secrecy; không phải guarantee. |
| Synthetic Safety benchmark | Implemented | 54 scenarios, unreviewed synthetic labels; 54/54 trên bộ hiện tại. Đây không phải clinical accuracy hoặc real-world validation. |
| Chat history role boundary fix | Implemented in source | Frontend chỉ gửi tối đa 8 user turns, tối đa 400 ký tự/lượt; API rejects forged assistant turns; server context manager applies additional bounds. |
| RED response config boundary | Implemented in source | Free-form `SCHOOL_ESCALATION_INSTRUCTIONS` is not rendered in the RED response; generic nearby-human/local emergency wording remains. |
| AI Core isolated smoke | Implemented | 12/12 assertions using mocked provider responses; not Vitest, not provider integration and not semantic typecheck. |
| Policy isolated smoke | Implemented | 9/9 assertions; not full response-safety validation. |
