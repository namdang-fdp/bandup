# BAND-50 — Thêm Groq và Cloudflare cho ai-service

Trạng thái: **chờ owner duyệt** · 2026-12-23 · Task: BAND-50 · Phụ thuộc: BAND-39 (xong) · Nên xong trước khi phòng nói dùng AI thật

## Mục đích

Giám khảo nói chuyện và nhân vật 3D cần trả lời nhanh. Việc vặt như bổ sung từ vựng cần rẻ. Cả hai không nên phụ thuộc credit sinh viên của Azure. Task này nối thêm hai nhà cung cấp LLM vào khung gọi AI đã có, và khai báo sẵn thứ tự gọi để các tính năng sau chỉ việc dùng.

Người học chưa thấy gì mới sau task này.

## Phạm vi

1. Gọi được `gpt-oss-120b` trên Groq và Cloudflare Workers AI, có JSON schema, có dòng chi phí.
2. Hai thứ tự gọi dùng chung: nhóm nhanh và nhóm vặt.
3. Thời gian chờ riêng cho từng nhà cung cấp.
4. Mức suy luận chọn theo từng bước.
5. Biến môi trường, dòng giá, test bằng server giả, một lệnh kiểm tra thật.

**Ngoài phạm vi:** prompt, rubric, phòng nói, model chấm chính thức, trả lời dạng stream, tự tạm ngắt một nhà cung cấp đang lỗi, trang chính sách riêng tư, đưa ai-service lên VPS.

**Không được làm:** ghi nội dung lỗi của nhà cung cấp vào log hay sổ (lỗi của Groq có mã tổ chức và phần chữ model đã viết), gọi thật trong CI, để thư viện tự thử lại.

## Đã thử thật (2026-12-23)

Mỗi bên dưới 20 lần gọi. Đo từ máy của owner, `reasoning_effort=low`.

| | Groq | Cloudflare | Foundry `gpt-5.4-mini` |
|---|---|---|---|
| Một câu giám khảo, có schema | 0,44–0,68 giây (5 lần) | 1,35–1,69 giây (5 lần) | 1,44–1,91 giây (5 lần) |
| Một mục từ vựng, schema lồng nhau | 0,88–0,92 giây (3 lần) | 3,3–5,1 giây (5 lần) | chưa đo |
| JSON đúng schema (mục từ vựng) | 3/3 | 5/5 | — |

- Khoá Groq đang ở **gói miễn phí**: header trả về 100 lần gọi/ngày và 8.000 token/phút.
- Cloudflare tính 7,47 neuron cho lần gọi mẫu, khớp công thức giá trong tài liệu. Không đọc được tài khoản đang ở gói Workers nào, vì token không có quyền xem.
- Cloudflare **không liệt kê** `gpt-oss-120b` trong danh sách model hỗ trợ JSON Mode, dù chạy thử đều đúng. Vì vậy kết quả luôn được kiểm lại bằng hàm `parse` của use case, sai thì sang bên kế.
- Mẫu nhỏ: Cloudflare không nhanh hơn Foundry. Nó đứng trước Foundry vì miễn phí, không phải vì nhanh.

## Phương án đã cân nhắc

| Cách | Được | Mất |
|---|---|---|
| **A. Một adapter chung cho ba bên** | Cả ba cùng chuẩn OpenAI, chỉ khác địa chỉ, header khoá và cách hiểu lỗi. Ít mã nhất | Khác biệt mới của một bên phải đưa vào tham số |
| B. Mỗi bên một adapter | Tách rời hoàn toàn | Ba bản gần giống nhau, sửa lỗi ba lần |
| C. LiteLLM, OpenRouter hoặc Cloudflare AI Gateway | Có sẵn nhiều bên | Thêm một nơi giữ dữ liệu hoặc một thư viện lớn, tự thử lại làm sai sổ chi phí |

**Đề xuất A.** `foundry.py` thành `chat.py`, dùng cho cả ba.

## Thiết kế

```mermaid
flowchart LR
    N[Nhanh] --> G[Groq 3s] --> C1[Cloudflare 6s] --> F1[Foundry 10s]
    V[Vặt] --> C2[Cloudflare 12s] --> F2[Foundry 15s]
    K[Kỹ] --> F3[Foundry]
```

### Thứ tự gọi và thời gian chờ

`Route` hiện có một thời gian chờ chung. Đổi thành mỗi model một thời gian chờ:

```python
FAST = {GROQ: 3, CLOUDFLARE: 6, FOUNDRY: 10}
SMALL = {CLOUDFLARE: 12, FOUNDRY: 15}

Route(FAST, max_output_tokens=300, effort="low")
```

- Groq bị treo thì mất 3 giây rồi sang Cloudflare. Tệ nhất cả ba cùng treo: 19 giây ở nhóm nhanh.
- Hết hạn mức (429) thì chuyển ngay, không phải chờ.
- Các con số đặt khoảng 2–5 lần mức chậm nhất đã đo, cho câu trả lời ngắn như mẫu. Bước cần câu trả lời dài phải tự đặt thời gian.
- Nhóm kỹ chỉ có Foundry nên không cần thứ tự sẵn. Mỗi tính năng tự khai báo thời gian chờ.

### Mức suy luận

`Route.effort` nhận `low`, `medium`, `high`, hoặc bỏ trống để dùng mặc định của model. Cả ba bên nhận cùng tên trường. Token suy luận tính vào giới hạn đầu ra: khi thử với giới hạn 20 token, cả hai bên đều không trả được chữ nào.

### Phân loại lỗi: thay đổi quan trọng nhất

Hiện nay mọi lỗi 4xx lạ đều **dừng hẳn**, vì BAND-39 chỉ có một nhà cung cấp. Nếu giữ nguyên thì chuỗi dự phòng hỏng trong ba tình huống đã gặp khi thử:

- Groq trả **413** khi yêu cầu vượt 8.000 token/phút.
- Groq trả **400** `json_validate_failed` khi câu trả lời bị cắt vì hết token.
- Cloudflare trả **400** khi không có model đó. Tài liệu ghi thêm 410 khi model bị gỡ, và Groq trả 400 khi chạm trần chi tiêu.

Luật mới: **lỗi của Groq và Cloudflare không bao giờ dừng chuỗi.** Chỉ Foundry được kết luận "yêu cầu này sai".

| Groq, Cloudflare trả | Attempt | Chi phí | Tiếp theo |
|---|---|---|---|
| Không kết nối được, 401, 403, 404, 413, 429 | `FAILED` | 0 | Bên kế |
| 4xx khác, 408, 5xx, mất kết nối, trả lời không đọc được, quá giờ | `UNKNOWN` | Phí trần | Bên kế |
| 200 nhưng bị cắt, bị từ chối, hoặc sai schema | `INVALID_OUTPUT` | Theo usage | Bên kế |

Foundry và Azure Speech giữ nguyên bảng của BAND-39. Groq ghi rằng lỗi 5xx không bị tính tiền, nhưng sổ vẫn tính phí trần cho giống nhau: thà báo dư.

### Chế độ giả

Mặc định vẫn là AI giả. Hiện chế độ này chỉ biết tên `fake`, nên một bước khai báo `FAST` sẽ lỗi ở cả ba bên, và BAND-24 không chạy được. Sửa: ở chế độ giả, mọi tên nhà cung cấp đều trỏ tới bản giả miễn phí. Sổ ở máy dev khi đó ghi tên và giá thật cho lần gọi giả.

### Cấu hình

Thêm `GROQ_API_KEY`, `CLOUDFLARE_ACCOUNT_ID` (đúng 32 ký tự hex, vì nằm trong địa chỉ gọi), `CLOUDFLARE_AI_API_TOKEN` vào `compose.yml` và `.env.example`.

Giá trị `AI_PROVIDER=azure` đổi thành **`real`**, vì nó giờ gửi dữ liệu tới cả Groq và Cloudflare. Chưa môi trường nào dùng `azure` ngoài lần kiểm tra tay, nên đổi lúc này không ảnh hưởng ai.

### Giá

Migration `003_groq_cloudflare.sql`, không sửa file cũ. Tên model ghi đúng tên của từng bên để không cần bảng ánh xạ.

| Target | Miễn phí (đề xuất) | Trả tiền: vào / cache / ra, USD mỗi 1 triệu token |
|---|---|---|
| `groq:openai/gpt-oss-120b` | 0 | 0,33 / 0,17 / 0,71 |
| `cloudflare:@cf/openai/gpt-oss-120b` | 0 | 0,35 / — / 0,75 |

Một số trang tổng hợp ghi Groq 0,15 / 0,60. Bảng trên theo trang tài liệu của Groq đọc ngày 2026-12-23. Cloudflare có trả số token cache nhưng không công bố giá riêng.

**Gói miễn phí đủ cho bao nhiêu?** Giả sử một lượt nói gửi 1.500 token và nhận 150, một buổi 20 lượt:

| | Miễn phí mỗi ngày | Giá nếu trả tiền, mỗi buổi |
|---|---|---|
| Groq | 100 lượt, khoảng 5 buổi | 0,012 USD |
| Cloudflare | 10.000 neuron, khoảng 170 lượt hay 8 buổi | 0,013 USD |
| Foundry | — | 0,036 USD |

8.000 token/phút của Groq cũng chỉ đủ khoảng 5 lượt mỗi phút cho toàn hệ thống. Hết phần miễn phí thì tự chuyển sang bên kế, không hỏng tính năng, chỉ chậm hơn.

### Dữ liệu của người học

Chữ của người học đi thêm qua hai công ty. Giọng nói vẫn chỉ tới Azure. Service không gửi mã người dùng. Prompt cũng không nên chứa tên hay email, việc này thuộc task viết prompt.

| | Theo tài liệu |
|---|---|
| Groq | Mặc định không lưu, trừ khi điều tra lỗi hoặc lạm dụng: tối đa 30 ngày, ở Mỹ. Tắt được bằng **Zero Data Retention** |
| Cloudflare | Không lưu nội dung, không dùng để huấn luyện, trừ nghĩa vụ pháp lý và an toàn. Không bật log của AI Gateway |

Frontend chưa có trang chính sách riêng tư. Đoạn đề xuất cho trang đó, dùng sau khi đã tắt lưu ở Groq:

> Khi bạn luyện nói với giám khảo AI hoặc dùng gợi ý từ vựng, phần chữ được gửi tới Groq, Cloudflare hoặc Microsoft Azure để tạo câu trả lời. Bản ghi âm chỉ gửi tới Microsoft Azure.

## Kiểm thử

| Nghiệm thu trên Kaneo | Cách kiểm |
|---|---|
| Groq lỗi thì sang Cloudflare rồi Foundry, mỗi lần một dòng chi phí | Ba server giả, adapter thật, sổ thật: 429, 5xx, timeout, thêm 413 và 400 |
| JSON đúng schema ở cả hai bên | `tests/live_llm.py` gọi thật |
| Token khớp dòng sổ, đo thời gian nhiều lần | Cùng lệnh đó: 8 lần mỗi bên, in trung vị và chậm nhất, đưa vào PR |
| Key không nằm trong repo hay log | Test đặt chuỗi bí mật vào lỗi giả rồi soi log, và gitleaks |
| AI giả vẫn là mặc định | Smoke test hiện có, và một test chạy `FAST`, `SMALL` ở chế độ giả |

Lệnh kiểm tra thật tốn dưới 0,02 USD và dùng khoảng 8 trong 100 lần gọi Groq mỗi ngày.

## Rủi ro và chưa kiểm được

- **Lọc nội dung.** Foundry có bộ lọc riêng. Chưa thấy bộ lọc tương đương mặc định cho `gpt-oss-120b` ở hai bên kia. Task viết prompt cho giám khảo cần tính tới việc này.
- **Giọng điệu có thể khác** khi một cuộc nói chuyện chuyển từ `gpt-oss-120b` sang `gpt-5.4-mini`.
- Nếu Groq treo lâu, mỗi lượt đều mất 3 giây chờ. Khi có người dùng thật mà gặp thường xuyên thì mới thêm tự tạm ngắt.
- Chưa thử `effort="high"` trên Foundry. Lệnh kiểm tra thật sẽ thử.
- Chưa rõ Groq có tính tiền lỗi 400 `json_validate_failed` không. Sổ tính phí trần.
- Tài liệu Groq không nói rõ có dùng dữ liệu để huấn luyện hay không ở trang đã đọc.

## Cần owner quyết

- **Q1. Groq miễn phí hay trả tiền?** Đề xuất: **miễn phí lúc này**, ghi giá 0. Lên gói Developer khi phòng nói mở cho người học thật: thêm dòng giá trước, đổi gói sau, và đặt trần chi tiêu trên Groq.
- **Q2. Tài khoản Cloudflare đang ở gói Workers Free hay Paid?** Xem ở dashboard. Đề xuất: **Free**, ghi giá 0. Hết 10.000 neuron thì Cloudflare từ chối và chuyển sang Foundry. Nếu là Paid thì ghi giá thật, sổ sẽ báo dư tối đa 0,11 USD/ngày vì không trừ phần miễn phí.
- **Q3. Thiếu khoá thì sao?** Đề xuất: **từ chối chạy** ở chế độ `real`, giống BAND-39, để không âm thầm mất một bên. Khoá sai hoặc hết hạn thì service vẫn chạy và chuyển bên. Phương án khác: bỏ qua bên thiếu khoá, tiện hơn nhưng dễ không nhận ra.
- **Q4. Đồng ý luật lỗi mới?** Đề xuất: **đồng ý**. Nó đổi bảng lỗi đã duyệt ở BAND-39, chỉ cho Groq và Cloudflare.
- **Q5. Bật Zero Data Retention trên Groq.** Chỉ owner bật được, ở [Data Controls](https://console.groq.com/settings/data-controls). Đề xuất: **bật trước khi có bài của người học thật**.

Q3 và Q4 cần trước khi code. Q1 và Q2 chỉ đổi dòng giá, cần trước khi merge.

## Nguồn

- Groq: [model và giá](https://console.groq.com/docs/model/openai/gpt-oss-120b), [hạn mức](https://console.groq.com/docs/rate-limits), [JSON schema](https://console.groq.com/docs/structured-outputs), [mã lỗi](https://console.groq.com/docs/errors), [dữ liệu](https://console.groq.com/docs/your-data), [trần chi tiêu](https://console.groq.com/docs/spend-limits)
- Cloudflare: [giá](https://developers.cloudflare.com/workers-ai/platform/pricing/), [mã lỗi](https://developers.cloudflare.com/workers-ai/platform/errors/), [JSON Mode](https://developers.cloudflare.com/workers-ai/features/json-mode/), [dữ liệu](https://developers.cloudflare.com/workers-ai/platform/data-usage/)
