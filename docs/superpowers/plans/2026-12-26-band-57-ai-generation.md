# BAND-57: sinh đề bằng AI

Theo [spec chung](../specs/2026-12-25-epic-exam-sources-design.md), mục "Sinh đề (BAND-57)", "Chi phí và quyền riêng tư", Q1, Q2, Q3, Q5, Q7. Nhánh `feature/band-57-exam-sources-ai`. Chưa gọi AI thật lần nào, kể cả giọng nói.

## Đường đi

`form → chọn đề mẫu → viết phần → kiểm (luật thi, số câu, trùng đề mẫu) → xáo phương án → giải lại → (Nghe: đọc từng đoạn → ghép) → bản nháp`

Một lần sinh là **một phần** của đề (`kind = PART`). Backend điều khiển, ai-service không giữ trạng thái.

| Bước | Route của ai-service | Tính năng trong sổ | Tốn tiền |
|---|---|---|---|
| Ước tính | `POST /internal/v1/generation-estimates` | không vào sổ | Không |
| Viết phần | `POST /internal/v1/generated-parts` | `test-generation-part` | Có |
| Giải lại | `POST /internal/v1/part-solutions` | `test-generation-solution` | Có |
| Đọc một đoạn | `POST /internal/v1/speech-pieces` | `test-generation-speech` | Có, giá F0 là 0 |
| Ghép | `POST /internal/v1/joined-speech` | không vào sổ | Không |

## Quyết định tự đưa ra

1. **`AiWorkService` lên tầng chung của module** (`content/service`, `service/impl`, `repository`, `entity`, `policy`, `exception`). Luật kiến trúc cho mọi slice dùng gói không thuộc slice nào.
2. **Đề mẫu chốt lúc bấm** và ghi id vào `generation_job.spec`. Chạy lại phải gửi đúng nội dung cũ, nếu không ai-service từ chối vì cùng `requestId` mà khác đầu vào. Lấy ngẫu nhiên thì bỏ qua đề `AI_GENERATED`, để AI không học lại chính nó; người dùng tự chọn thì vẫn được.
3. **`requestId` = `JobIds.stable("content.generation:<bước>:<lượt thử>:<lần viết>", id việc)`.** Thử lại sau khi hỏng giữ nguyên dòng, tăng lượt thử; phần đã đạt và đoạn đã đọc được giữ, nên chỉ trả tiền cho thứ còn thiếu.
4. **10 lượt mỗi ngày** đếm bằng bảng `content.generation_try`, ghi cùng transaction với `running_ai_work`. Xoá việc hay thử lại không trả lượt. Lượt hỏng cũng tính. Thử lại tính một lượt. Admin không bị đếm.
5. **Kiểm bằng luật của đề đầy đủ**, không phải của `PART`: số câu và số nhóm phải đúng như trong kỳ thi. Phần không có số câu cố định (Đọc IELTS, Nói) do `GenerationPolicy` chốt khoảng.
6. **Trùng 12 từ liền nhau** với đề mẫu thì viết lại. Không so phần hướng dẫn làm bài, vì câu đó giống nhau ở mọi đề.
7. **Lời giải nhắc phương án bằng dấu `[[B]]`.** Code đổi dấu thành chữ cái sau khi xáo. Không dò chữ cái trần, vì "A" còn là mạo từ. "Option B", "đáp án B" cũng được đổi, phòng khi model quên dấu.
8. Chỉ xáo `MCQ_SINGLE` và `MULTI_RESPONSE`. Nối đoạn văn, tiêu đề, tên người thì thứ tự có nghĩa hoặc không lộ đáp án. Xáo theo id việc nên chạy lại ra cùng thứ tự.
9. **Giải lại sau khi xáo**, nên chữ trong dấu khớp với đề trên màn hình. Đầu vào của lời gọi này không có đáp án và lời giải.
10. **Không nhận dạng đề cần hình.** Bài Viết 1 IELTS Academic dùng bảng số liệu viết bằng Markdown.
11. **Nguồn `AI_GENERATED`**: tạo, nhập, dán mà tự ghi nguồn này thì nhận 400. Lưu một đề đang là `AI_GENERATED` thì server giữ nguyên, bỏ qua giá trị gửi lên.
12. Dấu của đề sinh đọc qua `GET /my/tests/{id}/generation-check`, cùng kiểu trả về với `/source`. Không để slice `importing` gọi ngược `generation`.
13. **Không báo khi xong bằng thông báo.** Cần event mới, loại mới, migration `engagement` và chữ ở giao diện, tức nhiều hơn một listener.

### Nghe

14. **Mỗi đoạn tối đa 200 ký tự là một operation.** Một operation chỉ được 6 lời gọi tốn tiền nên không gộp cả phần. Đoạn ngắn thì người luyện nói chờ ít.
15. **Audio về MinIO bằng URL ghi ký sẵn** do backend cấp cho một key đã chốt trong bảng `content.generation_audio`. ai-service chỉ báo thành công khi file đã nằm trong kho. URL không tính vào dấu vân tay của yêu cầu, vì mỗi lần chạy một khác. Không có byte nào của audio nằm trong sổ.
16. **Người luyện nói đi trước**: việc sinh đến lượt mà thấy có người chờ thì nhường và xếp lại cuối hàng. Một đoạn bị cắt sau 3,5 giây, ngắn hơn 4 giây người học chờ.
17. **Giãn 3,2 giây giữa hai đoạn**, vì F0 chỉ cho 20 lần đọc trong 60 giây và không xin tăng được ([quota của Microsoft](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/speech-services-quotas-and-limits)). Một phần Nghe 8.000 ký tự mất khoảng 2 đến 3 phút.
18. **Transcript do code ghép** từ đúng những chuỗi đã gửi đi đọc, để ở mức phần, nên dùng được cho chép chính tả.
19. **Dọn**: xoá object trước, xoá dòng sau. Chờ 15 phút sau khi việc kết thúc, vì URL ghi còn sống 10 phút và một lời gọi đến muộn sẽ để lại object mồ côi.
20. **Giá F0 là 0 USD**, nên hôm nay giọng nói có vào sổ nhưng chưa làm đầy trần 2 USD. Lên S0 thì thêm một dòng giá là trần tự tính.

## Tiến độ

- [ ] 1. Dời `AiWorkService`, sửa chữ ba lỗi dùng chung
- [ ] 2. Nguồn do server giữ, nhãn cho người học
- [ ] 3. ai-service: viết phần, giải lại, ước tính (Đọc, Viết), provider giả, test
- [ ] 4. Backend: V9, slice `generation`, test
- [ ] 5. Giao diện, `/privacy`, Bruno, OpenAPI, tài liệu. **Commit cụm 1**
- [ ] 6. ai-service: nhường lượt, đọc đoạn, ghép, đo bộ nhớ
- [ ] 7. Backend: V10, đọc và ghép, dọn; Nói
- [ ] 8. Giao diện và tài liệu cụm 2. **Commit cụm 2**
- [ ] 9. `tests/live_generation.py`, mọi lệnh kiểm tra, trình duyệt, dọn, báo cáo

## Số đo

Điền sau khi đo.
