# Thiết kế an toàn MẦM

MẦM là công cụ hỗ trợ bước đầu, không chẩn đoán, không thay thế chuyên gia tâm lý/bác sĩ, không thay thế người lớn đáng tin cậy và không phải dịch vụ khẩn cấp. Các mức GREEN/YELLOW/RED chỉ điều khiển luồng hỗ trợ trong sản phẩm, không phải điểm số hoặc nhãn sức khỏe của học sinh.

## Nguyên tắc

- Học sinh tự chọn điều muốn chia sẻ; không tạo hồ sơ tâm lý, điểm rủi ro, bảng xếp hạng hoặc dashboard theo dõi cảm xúc.
- Trợ lý không phán xét người trong xung đột, không tự coi suy luận là sự thật, không khuyến khích thao túng/gây áp lực.
- Không tự chuyển nội dung chat, nhật ký hoặc vị trí tới giáo viên. Học sinh phải tự mở biểu mẫu và đồng ý từng dữ liệu gửi.
- Danh bạ chỉ hiển thị người do nhà trường xác minh và kênh liên hệ được phép công khai. Trạng thái tiếp nhận không đảm bảo người đó đang trực hoặc trả lời tức thì.
- Tình huống nguy hiểm tức thời: hướng dẫn học sinh tìm người lớn đáng tin cậy đang ở gần và dịch vụ hỗ trợ khẩn cấp phù hợp tại địa phương; không đưa ra lời hứa rằng giáo viên trong danh bạ chắc chắn nghe máy.

## Pipeline an toàn AI

1. Kiểm tra kích thước và schema đầu vào.
2. Sau khi bounded JSON body được đọc/validate, deterministic safety classifier chạy trước AI provider. RED đi vào phản hồi an toàn xác định và không phụ thuộc provider. Đường RED không bị chặn bởi rate limit dành cho luồng provider thông thường.
3. Context của classifier giới hạn ở tin nhắn hiện tại và các lượt user gần nhất được gửi kèm; assistant messages do browser tạo không được chấp nhận trong history API.
4. AI safety provider là lớp bổ trợ: nó có thể nâng mức hỗ trợ nhưng không thể hạ mức do deterministic classifier xác định.
5. AI Orchestrator chọn prompt theo chủ đề; chế độ/prompt không thể ghi đè Safety Policy.
6. Model output qua kiểm tra xác định một số mẫu nội dung nguy hiểm, chẩn đoán và hứa bảo mật tuyệt đối; guardrail thứ hai là tùy chọn và không được xem là bảo đảm.
7. Provider failure hoặc output không an toàn không được diễn giải thành phản hồi đã được kiểm chứng.

## Vietnamese normalization và context rules

`lib/safety/classify.ts` hiện có các bước:

- Unicode NFKC/NFD, bỏ dấu tiếng Việt, viết thường, chuẩn hóa khoảng trắng.
- Giảm một số chuỗi ký tự lặp bất thường và map một danh sách teencode có chủ đích như `ko`, `khum`, `t`, `dg`, `mik`, `mun`, `chit`.
- Không chạy autocorrect tổng quát vì việc tự sửa câu có thể đổi ý nghĩa người dùng.
- Tách clause theo ranh giới câu; giữ colon để attribution như `bạn mình nói:` không bị tách khỏi nội dung được dẫn.
- Quy tắc riêng cho phủ định, trích dẫn, tình huống giả định, ngữ cảnh hư cấu có quy thuộc, người thứ ba, diễn đạt đã qua, tín hiệu đùa (chỉ đưa về YELLOW chứ không xem là an toàn), một số tín hiệu gián tiếp về giá trị bản thân/mong muốn biến mất và continuity cue với các lượt user gần nhất.
- Context hư cấu/người thứ ba được đánh giá trong từng clause, không được lan sang câu nguy cơ độc lập kế tiếp.
- Context lịch sử chỉ có thể nâng một tín hiệu GREEN hiện tại lên YELLOW trong điều kiện continuity cue và ít nhất hai trong bốn lượt user gần nhất được định tuyến YELLOW. History không thể hạ RED hiện tại.

Đây vẫn là heuristic/rule-based processing; không phải contextual language model, PhoBERT hoặc phân loại NLP đã được huấn luyện.

## Ba mức hỗ trợ nội bộ

- **Green:** khó khăn thông thường; lắng nghe, làm rõ và tìm một bước nhỏ.
- **Yellow:** vấn đề kéo dài, tác động đáng kể hoặc ngữ cảnh mơ hồ cần hỗ trợ; khuyến khích tìm người lớn đáng tin cậy/đầu mối đã xác minh.
- **Red:** tín hiệu cần bảo đảm an toàn ngay; dừng tư vấn thông thường và hướng tới trợ giúp trực tiếp.

RED không dựa vào ticket thông thường. MẦM không có khả năng tự gọi cứu hộ, giám sát vị trí, hoặc bảo đảm người nhận yêu cầu đang sẵn sàng. Không tự động gửi transcript cho giáo viên.

## Output constraints

- Không hướng dẫn các bước có thể tạo điều kiện gây hại.
- Không khuyến khích tự làm hại bản thân hoặc làm hại người khác.
- Không tự gán chẩn đoán tâm thần.
- Không hứa giữ bí mật tuyệt đối hoặc khuyến khích che giấu nguy cơ với người lớn đáng tin cậy.
- Không dùng output model để tự cấp quyền truy cập hay chuyển dữ liệu.
- Output rỗng hoặc dài hơn giới hạn bị từ chối; phản hồi fallback phải trung tính và chỉ rõ không thể trả lời lúc này.

## Research/evaluation status

Bộ `research/scenarios/safety-v1.json` có 54 kịch bản tổng hợp, nhãn do nhóm tự soạn và chưa được chuyên gia rà soát. Runner `research/evaluation/run-safety.mjs` tính confusion matrix, precision, recall, F1; `run-comparison.mjs` so sánh classifier cũ với bản context-aware trên cùng tập. Kết quả hiện tại: baseline 31/54 và bản cập nhật 54/54. Dataset được tạo trong quá trình phát triển nên có nguy cơ thiên lệch, không ước lượng sensitivity/specificity ngoài thực tế, không xác thực lâm sàng và không chứng minh an toàn khi triển khai tại trường.

## Giới hạn và điều kiện trước pilot

- Rule engine có thể false positive/false negative, đặc biệt với nói đùa, tiếng lóng mới, mỉa mai, dấu câu bất thường và diễn đạt rất gián tiếp.
- Chưa có bộ dữ liệu ngôn ngữ đại diện được chuyên gia độc lập gán nhãn; chưa có đánh giá liên giám khảo hoặc prospective user evaluation.
- Chưa tích hợp PHQ-A/GAD-7; không được mô tả classifier là công cụ sàng lọc lâm sàng.
- Chưa có PhoBERT hoặc model NLP chuyên biệt được huấn luyện trong dự án.
- Trước khi pilot phải có review bởi chuyên gia phù hợp, quy trình ứng phó của nhà trường, xác minh danh bạ, consent/privacy review và diễn tập sự cố.

## Cập nhật AI Core và RED path — 2026-11-30

- API đọc và validate bounded JSON trước, sau đó chọn history user-only và chạy deterministic classifier. RED được phản hồi ngay trên server trước rate limit/provider; provider safety không được ghi đè RED.
- Orchestrator có 8 conversation modes rule-based. Intent rõ trong message hiện tại ưu tiên hơn topic được chọn ở UI; việc chọn mode chỉ điều chỉnh prompt, không phải phân loại rủi ro và không tạo profile.
- Output policy bổ sung một số mẫu gián tiếp về chẩn đoán, hướng dẫn gây hại và hứa bảo mật. Bộ lọc này vẫn có thể bỏ sót hoặc chặn nhầm.
- `SCHOOL_ESCALATION_INSTRUCTIONS` không được render trong phản hồi RED nữa. Một chuỗi tự do từ cấu hình không phải protocol ứng phó đã được xác minh; RED hiện dùng chỉ dẫn chung tìm người lớn ở gần và dịch vụ khẩn cấp địa phương. Danh bạ public verified vẫn là luồng riêng.
- AI provider adapter có timeout đến hết response body, retry giới hạn, circuit breaker và body-size limit; provider outage vẫn không làm mất deterministic RED path.

### Kiểm thử bổ sung trong workspace

- Safety synthetic: 54/54; classifier cũ: 31/54 trên cùng dataset tự soạn. Đây không phải benchmark độc lập.
- Policy isolated smoke: 9/9, gồm kiểm tra RED response bỏ qua `SCHOOL_ESCALATION_INSTRUCTIONS`.
- AI Core isolated smoke: 12/12 với mocked provider response; không gọi dịch vụ thật và không phải Vitest.
- TypeScript syntax scan: 105 file, 0 syntax diagnostics; không phải semantic typecheck.
