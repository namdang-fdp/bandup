# BAND-120: MCP sửa được đề đã đăng

**Owner đồng ý làm ngày 29/12/2026** · Kaneo BAND-120 · chặn BAND-119

## Vấn đề

`update_item` từ chối đề đã đăng (`ITEM_NOT_EDITABLE`). Muốn thêm lời giải cho 160 câu Đọc VSTEP đang đăng, owner phải tạo bốn phiên bản mới trên web rồi gõ tay từng câu.

## Kết quả cần có

- Agent sửa đề đã đăng bằng đúng cách đang sửa đề nháp: `get_item`, rồi `update_item`.
- Người học vẫn làm bản đang đăng cho tới khi người duyệt đồng ý.
- Không có đường nào để token tự đăng đề.

**Không làm:** bộ thẻ, bài viết, lưu trữ hay gỡ đề qua MCP, đổi luồng duyệt trên web.

## Phương án

| | Cách | Đánh giá |
|---|---|---|
| **A** | **`update_item` tự tạo phiên bản mới và gửi duyệt** | Chọn. Dùng lại đường tạo phiên bản và duyệt đang có trên web |
| B | Thêm công cụ `revise_item` riêng | Agent phải biết thêm một bước, bước này không có lựa chọn nào |
| C | Sửa thẳng lời giải của đề đã đăng | Nội dung ra trước mắt người học mà không ai duyệt |

## Thiết kế

### Đang có gì

- `TestPublishingServiceImpl.reviseAny` và `createRevision` chép đề đã đăng thành bản nháp. Bản chép giữ `intakeItemId`.
- Khi duyệt bản mới, `publish` tự chuyển bản cũ sang `ARCHIVED`. Bài làm cũ vẫn theo được qua `ContentApi.versions`.
- `TestDraftServiceImpl.findByIntakeItems` luôn ưu tiên bản đang đăng.

### Cách chạy

| Đề đang ở | `get_item` trả | `update_item` làm |
|---|---|---|
| Nháp, chờ duyệt | như cũ | như cũ |
| Đã đăng, chưa có bản mới | nội dung đang đăng, có `version` | tạo phiên bản mới, thay nội dung, gửi duyệt |
| Đã đăng, có bản mới chưa duyệt | nội dung **bản mới** | sửa bản mới. Đang chờ duyệt thì vào hàng chờ lại, như đề chưa đăng |
| Đã đăng, bản mới bị trả về | nội dung bản mới | sửa bản mới rồi gửi duyệt lại |
| Đã lưu trữ | nội dung cũ, `version` là null | từ chối, như cũ |

- Kết quả của `get_item` thêm trường nói rõ nội dung trả về là của bản đang đăng hay bản mới, và bản mới đang ở trạng thái nào. Agent phải báo được cho người dùng.
- Mỗi đề đã đăng có tối đa một phiên bản mới chưa duyệt của người gửi. Bản đó tạo trên web hay qua MCP đều được dùng tiếp. Người khác đang có bản mới của cùng đề thì vẫn tạo bản của mình, như trên web.
- Tạo bản mới và thay nội dung phải cùng thành công hoặc cùng thất bại. Nội dung bị từ chối hoặc gửi duyệt không được thì không để lại bản nháp thừa.
- **File đính kèm:** bản chép có mã file mới, còn dữ liệu từ `get_item` mang mã của bản đang đăng. Phải nối mã cũ sang mã mới, nếu không đề Nghe mất audio. Không chép lại file trong kho lưu trữ.
- Thay nội dung y hệt bản đang đăng thì không tạo gì, trả kết quả như thành công.
- Quyền, giới hạn số bản nháp, giới hạn tần suất và `version` để chống ghi đè giữ như cũ. Chỉ người đã gửi đề mới sửa được.
- Máy kiểm chạy theo luật của đề gửi duyệt. Lỗi chặn thì từ chối và trả danh sách. Bản đang đăng của chính đề này không bị tính là trùng.
- Trang lô (`/admin` phần duyệt lô) vẫn hiện đúng: bản đang đăng còn là `PUBLISHED`, và có đường dẫn tới bản mới đang chờ. Không đếm đề hai lần.
- `delete_draft` trên đề đã đăng: xoá được bản mới chưa gửi duyệt, không bao giờ xoá bản đang đăng.
- Sửa mô tả của `get_item`, `update_item`, `delete_draft` trong `IntakeTools` cho đúng cách chạy mới.
- `SaveTestRequest` qua `check` và `change` của `IntakeItemApi` (AI giải lại đề) không được vô tình tạo bản mới cho đề đã đăng: đường đó vẫn từ chối đề đã đăng.

## Kiểm thử

- Đề đã đăng: sửa một lời giải. Bản đang đăng không đổi, bản mới ở hàng chờ duyệt, duyệt xong bản cũ thành lưu trữ.
- Gọi `update_item` hai lần: chỉ có một bản mới, nội dung là lần sau.
- Hai lần gọi cùng lúc với cùng `version`: một lần thành công, một lần `ITEM_OUTDATED`, không có hai bản mới.
- Đề Nghe có audio và ảnh: bản mới còn đủ file, không có file nào bị chép lại hay bị xoá khỏi bản đang đăng.
- Nội dung sai, hết chỗ bản nháp, lỗi giữa chừng: không để lại bản nháp.
- Người khác, token thiếu quyền, đề đã lưu trữ: từ chối.
- Người học đang làm dở bản cũ vẫn nộp được sau khi bản mới được đăng.
- Đề chưa từng đăng và bộ thẻ: chạy y như trước.

## Việc sau khi release

Claude nạp lời giải của bốn đề VSTEP (BAND-119), owner duyệt trên portal.
