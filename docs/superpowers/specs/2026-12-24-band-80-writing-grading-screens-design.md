# BAND-80 — Màn hình chấm bài Viết bằng AI

**Đã duyệt · 24/12/2026** · Kaneo BAND-80 · Phụ thuộc: BAND-24, 52 (đã merge) · Chặn: BAND-84 · [Kế hoạch triển khai](../plans/2026-12-24-band-80-writing-grading-screens.md)

## Task này làm gì

BAND-24 đã có API chấm bài Viết nhưng người học chưa có chỗ nào để dùng. Sau BAND-80:

- Trang kết quả có nút "Chấm bài này" cho từng bài Viết, ghi rõ tốn 1 lượt và còn mấy lượt.
- Trang tự cập nhật khi chấm xong. Tải lại hay rời đi rồi quay lại vẫn đúng trạng thái.
- Trang xem lại hiện điểm, bốn tiêu chí, nhận xét, và đánh dấu chỗ cần sửa ngay trong bài.

![Sáu khung trên máy tính: kết quả chưa chấm, đang chấm, chấm xong, xem lại trước và sau khi chấm, các thông báo](2026-12-24-band-80-screens.jpg)

![Bốn khung trên điện thoại: kết quả, bài viết có chỗ tô, điểm và tiêu chí, danh sách sửa](2026-12-24-band-80-phone.jpg)

Ảnh là bản dựng tĩnh từ token trong `design/system`, chưa phải code. Bài viết, điểm và nhận xét trong ảnh do tôi tự viết, không phải kết quả AI.

## Cần owner quyết

Owner đã chốt cả ba câu theo đề xuất.

| # | Câu hỏi | Đề xuất | Nếu chọn khác |
|---|---|---|---|
| Q1 | BAND-62 chưa có nên chưa có màn nào để nhận lượt hay mua gói. Người chưa có lượt thấy gì? | **Chỉ báo "Bạn chưa có lượt chấm bài", không có nút hay link.** Đúng phạm vi task và không hứa thứ chưa có. BAND-62 thêm link vào chỗ này. Kéo theo: **BAND-62 cần xong trước BAND-84**, nếu không thì AI đã bật mà người học không có cách tự lấy lượt | Đặt nút "Nhận 2 lượt miễn phí" ngay đây: API có sẵn. Phải làm thêm bước liên kết Google và hai lỗi của nó, tức là lấy một phần BAND-62 |
| Q2 | Làm sao biết trước bài nào không chấm được để không hiện nút? | **Thêm một trường vào API kết quả**, cho biết lý do không chấm được: AI đang tắt, dạng đề chưa hỗ trợ, bài trống. Production chưa nối AI, nên **merge task này xong người học chưa thấy gì khác** cho tới BAND-84 | Không sửa backend: frontend chép lại danh sách dạng đề. Nhưng nó không biết AI đang tắt, nên production sẽ hiện nút bấm vào là lỗi |
| Q3 | Bố cục trong ảnh đã ổn chưa? | Dùng như ảnh | Ghi chỗ cần đổi, tôi dựng lại trước khi code |

## Trang kết quả

- Mỗi bài Viết một dòng: tên bài, số từ, trạng thái, nút. Số lượt còn lại nằm dưới danh sách.
- Bấm một lần là chấm, không có hộp hỏi lại, vì giá đã ghi ngay dưới nút.
- Khối hồng có điểm Viết chung khi đã chấm đủ hai bài của đề đủ kỹ năng. Luyện một bài thì chỉ có điểm bài đó.
- Đề có Task 1 Academic: chấm được Task 2, và ghi rõ chưa có điểm Viết chung vì AI chưa chấm được Task 1.
- Bài bỏ trống không có nút. Khi bài kia chấm xong, nó được tính 0 điểm và trang nói rõ điều này.
- Điểm luôn có một chữ số thập phân và chữ "ước tính". Không ghi B1, B2, C1, vì BAND-22 đã chốt không xếp bậc cho từng kỹ năng.

## Trang xem lại

- **Chưa chấm:** giữ bố cục hiện nay, thêm nút chấm dưới bài viết.
- **Chấm xong:** bài viết sang cột trái, đề bài gập lại, nhận xét ở cột phải. Đọc nhận xét mà vẫn thấy bài. Trên điện thoại, nhận xét nằm dưới bài.
- **Thứ tự nhận xét** theo `design/system`, khen trước sửa sau: điểm và tóm tắt, điểm mạnh, bốn tiêu chí, chỗ cần sửa, đoạn viết lại, cụm từ nên học. Phần nào trống thì bỏ.
- **Chỗ cần sửa** có gạch chân đỏ và số. Bấm số trong bài thì tới lời sửa, bấm số ở lời sửa thì về đúng chỗ trong bài. Số là nút thật nên dùng được bằng bàn phím.
- **Đoạn được viết lại** có nền chàm, gạch chấm và mũi tên lên, nên phân biệt được khi không thấy màu.
- Ngôn ngữ nhận xét chốt theo hồ sơ lúc bấm chấm, nên không có nút đổi ngôn ngữ.

**Luật đánh dấu.** API trả các chỗ sửa theo thứ tự trong bài, nên tìm mỗi đoạn trích từ sau chỗ sửa trước. Không thấy thì tìm lại từ đầu bài. Hai chỗ sửa đè nhau thì đánh dấu chỗ đầu, chỗ sau vẫn có trong danh sách nhưng số không bấm được. Chỗ sửa nằm trong đoạn viết lại thì hiện cả hai dấu.

## Chờ kết quả

```mermaid
stateDiagram-v2
  [*] --> ChuaCham
  ChuaCham --> DangCham: bấm chấm
  DangCham --> Xong: có điểm
  DangCham --> Hong: trả lượt
  Hong --> DangCham: chấm lại
  Xong --> [*]
```

- Trạng thái chỉ lấy từ server, không lưu gì trên máy. Vì vậy tải lại, mở hai tab hay đổi máy đều đúng.
- Hỏi lại mỗi 3 giây trong phút đầu, 15 giây tới phút thứ 10, sau đó mỗi phút. AI thường xong trong 10 đến 21 giây, nhưng khi lỗi, bài có thể ở trạng thái chờ tới 2 giờ.
- Quá một phút thì đổi câu chữ: lâu hơn mọi khi, cứ rời trang cũng được.
- Rời trang hoặc chuyển sang tab khác thì ngừng hỏi, quay lại thì hỏi ngay. Mất mạng thì giữ nội dung đang có, báo đang mất mạng, có mạng thì hỏi tiếp.
- Mất mạng đúng lúc bấm: không tự gửi lại. Trang đọc lại kết quả để biết yêu cầu đã tới server chưa. Bấm lại cũng không mất thêm lượt, vì server trả về lần chấm đang có.
- Khi một bài chấm xong hoặc hỏng thì tải lại số lượt và lịch sử. Trình đọc màn hình đọc câu báo kết quả.

## Các thông báo

| Mã hoặc tình huống | Biết trước? | Người học thấy |
|---|---|---|
| `GRADING_UNAVAILABLE` | Có (Q2) | Không có nút và số lượt, trang như hiện nay. Nếu tắt đúng lúc đang mở trang: báo tạm tắt, không bị trừ lượt |
| `GRADING_NOT_SUPPORTED` | Có (Q2) | AI chưa chấm được dạng bài này, bài vẫn được lưu |
| `WRITING_EMPTY` | Có (Q2) | Bạn bỏ trống bài này |
| `FREE_AI_NOT_CLAIMED` | Có, từ API gói | Theo Q1 |
| `FEATURE_LOCKED` | Có, từ API gói | Gói hiện tại chưa có chấm bài Viết |
| `QUOTA_EXCEEDED` | Có, từ API gói | Đã dùng hết lượt, kèm ngày làm mới |
| `FREE_AI_SOLD_OUT` | Không | Hôm nay hết lượt miễn phí, chưa bị trừ lượt, mai thử lại |
| Quá 10 lần mỗi phút hoặc 100 lần mỗi ngày | Không | Thời gian phải chờ. Từ 60 giây trở lên thì ghi bằng phút |
| `ATTEMPT_NOT_SUBMITTED` | Có | Về trang làm bài, như hiện nay |
| Chấm hỏng | Có | Chưa chấm được, lượt được trả lại, nút "Chấm lại" |
| Không tải được số lượt | Không | Vẫn cho bấm chấm, bỏ câu ghi số lượt. Server vẫn là nơi quyết định |

Mã "biết trước" vẫn có thể trả về lúc bấm, ví dụ tab khác vừa dùng lượt cuối. Khi đó trang hiện cùng thông báo và tải lại số lượt.

## Lỗi có sẵn phải sửa cùng

Từ khi có điểm Viết, các chỗ đếm "số câu đúng" sẽ nói sai:

- `totalOf` cộng cả điểm Viết: bài 6/10 thành "đúng 6 trên 10 câu", và nút ghi "Xem lại 4 câu chưa đúng". Phải bỏ kỹ năng Viết khỏi phép đếm.
- Khối điểm ở trang kết quả và dòng điểm trong lịch sử ghi "câu" cho điểm Viết. Đổi thành điểm.
- Dải số câu đọc bài đã chấm là "chưa chấm".

## API

`GET /attempts/{id}/result`, mỗi câu thêm `gradingRefusal`: `GRADING_UNAVAILABLE`, `GRADING_NOT_SUPPORTED`, `WRITING_EMPTY` hoặc trống. Trường này chỉ có nghĩa với câu Viết. Lời gọi `POST …/grading` và trường này dùng chung một hàm kiểm, nên hai bên không lệch nhau. Không thêm bảng hay migration.

Số lượt lấy từ `GET /billing/me` đã có. Lời gọi này đặt ở `src/lib/billing/` để BAND-62 dùng chung, vì README cấm feature này lấy ruột feature khác.

**Cập nhật 25/12 từ BAND-81.** Owner đã chốt: đoạn nói với người chấm bị bỏ, bài vẫn được chấm, không thêm trạng thái. `feedback.ignored` liệt kê các đoạn đó. Trang xem lại hiện một ghi chú trung tính dưới phần tóm tắt. Chưa có trường này thì không hiện gì.

**Với BAND-81 lúc viết spec.** Đã đọc task và comment lúc viết spec: BAND-81 chưa chốt cảnh báo hay từ chối, và chưa có thay đổi API nào. Nếu cảnh báo, BAND-81 thêm một trường cho phép trống. Nếu từ chối, nên dùng `FAILED` kèm lý do. Trang này gặp trạng thái lạ thì báo chưa hiện được kết quả, không trắng trang và không mời chấm lại.

## Hướng làm

| Cách cập nhật | Đánh giá |
|---|---|
| **A. Hỏi lại `result`** (đề xuất) | API có sẵn. Tải lại cả kết quả mỗi lần, nhưng thường chỉ khoảng 4 đến 7 lần |
| B. Thêm API trạng thái riêng | Phản hồi nhỏ hơn, nhưng thêm một đường phải giữ khớp |
| C. Server đẩy về (SSE) | Nhanh nhất, nhưng phải giữ kết nối qua proxy cho một việc 20 giây |

| Chỗ hiện nhận xét | Đánh giá |
|---|---|
| **A. Trang xem lại** (đề xuất) | Có sẵn hai cột, bài và nhận xét nằm cạnh nhau. Trang kết quả vẫn ngắn |
| B. Trang kết quả, như `WritingResult` trong design | Hai bài thì trang rất dài, và phải hiện bài viết ở hai nơi |

## Chỗ design lệch với API

| `WritingResult.dc.html` vẽ | Làm ở đây | Lý do |
|---|---|---|
| Huy hiệu B1, B2 | Bỏ | BAND-22 không xếp bậc cho từng kỹ năng |
| Tô xanh câu viết tốt, tô vàng chỗ nên thêm | Bỏ | API không trích câu cho điểm mạnh |
| Bản sửa chen trong bài | Số trong bài, lời sửa ở danh sách | Bài đọc được liền mạch, và có chỗ cho lời giải thích |
| Bản dịch của đoạn viết lại | Bỏ | API không có |
| Nút "+ Lưu" cụm từ | Bỏ | Ngoài phạm vi task |

## Tham chiếu giao diện

| Mặt | Học từ | Áp dụng |
|---|---|---|
| Trình bày bài và nhận xét | Pentagram | Bài 17px, dòng thoáng, ít khung |
| Kết quả | Notion | Mỗi bài một dòng, điểm căn phải |
| Tối giản | Muji | Mỗi dòng một nút chính, một Bu ở khối hồng |
| Khích lệ | Duolingo | Khen trước, câu báo lỗi nói luôn bước tiếp theo |
| Chuyển động | Apple, Framer | `MorphButton` khi bấm, đổi trạng thái 150 đến 250 ms, tắt khi bật giảm chuyển động |

Airbnb, Aesop, Stripe không áp dụng: màn này không có tìm kiếm và không phải trang giới thiệu. Khi dựng màn dùng `impeccable`, `design-taste-frontend` (chế độ app), `ui-ux-pro-max` và `transitions-dev`. Skill nào trái với `design/system` thì theo `design/system`. Không thêm thư viện hay file CSS.

## An toàn

- Mọi chữ từ AI và bài viết hiện dạng chữ thuần, không qua Markdown, không có link hay HTML.
- Không ghi bài viết hay nhận xét vào log của trình duyệt.

## Nghiệm thu

| Tiêu chí | Cách kiểm |
|---|---|
| Bấm hai lần, hai tab: một lượt | Unit test nút bị khoá khi đang gửi. Chạy thật hai tab, so số lượt ở API |
| Mọi trạng thái và mã lỗi ở bảng trên | Unit test từng dòng |
| Rời trang thì ngừng hỏi, mất mạng không treo | Unit test với đồng hồ giả. Chạy thật: ngắt mạng lúc đang chờ rồi nối lại |
| Đánh dấu đúng chỗ | Unit test: đoạn lặp lại, đè nhau, xuống dòng, không tìm thấy, đoạn viết lại trùng chỗ sửa |
| Không còn "câu" cho điểm Viết | Unit test bài chỉ có Viết và bài gồm Đọc và Viết |
| `gradingRefusal` khớp với `POST` | Test backend cho từng lý do |
| Bàn phím, điện thoại, không chỉ dựa vào màu | Chạy thật ở 360 và 1440 px, chỉ dùng bàn phím, chụp thêm bản thang xám |
| Vi và en, lint, check-types, test, build, test:smoke | Chạy hết, ghi kết quả vào PR |

Chạy thật qua proxy với `AI_PROVIDER=fake`, không gọi AI thật và không tạo đơn thanh toán. Bản giả luôn trả một nhận xét ngắn, nên các trường hợp dài hoặc đè nhau chỉ kiểm bằng unit test.

## Ngoài phạm vi

- Nhận lượt miễn phí, bảng gói, mua gói: BAND-62.
- Bật AI trên production và sửa `/privacy`: BAND-84.
- Báo cho người học khi chấm xong lúc đã rời trang.
- Chấm lại bài đã chấm thành công: BAND-24 đã chốt là làm bài mới.
