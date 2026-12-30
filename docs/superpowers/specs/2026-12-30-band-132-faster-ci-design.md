# BAND-132: CI nhanh hơn

**Owner duyệt hướng ngày 30/12/2026** · Kaneo BAND-132

## Vấn đề, đo ngày 30/12/2026

- Merge #117 lúc 03:31:52, bản release sẵn sàng lúc 03:54:59 (giờ UTC): 23 phút. Job `backend` chiếm 1.238 giây, các job khác dưới 4 phút.
- Trong lần chạy của PR #120, `mvnw verify` mất 18 phút 52 giây: 208 lớp test, 1.792 test, tổng 1.087 giây, chạy một luồng. 14 lớp trên 20 giây chiếm 725 giây.
- Trong log của `TestGenerationTest` có những quãng khoảng 4 giây chỉ hỏi lại trạng thái trong lúc chờ JobRunr. Test đặt `poll-interval-in-seconds=5`.
- Cùng một bộ test chạy ở PR rồi chạy lại trên main.
- Mỗi lần có thay đổi ứng dụng, cả năm image được build với nhãn commit mới nên digest đổi hết. Chỉ sửa giao diện cũng khởi động lại `bandup-ai` và cắt buổi nói đang diễn ra.

## Kết quả cần có

- Từ lúc merge tới lúc PR release mở hoặc cập nhật: dưới 10 phút khi có đổi backend.
- Job backend lâu nhất dưới 7 phút.
- Release chỉ đổi digest của dịch vụ có đổi code.
- Không bỏ test nào, không nới luật nào.

Đây là mục tiêu. Không đạt thì ghi số đo thật và lý do vào PR.

## Thiết kế

### 1. Chia test backend làm 4

- Matrix 4 phần. Lớp test mới tự vào một phần mà không phải sửa danh sách bằng tay.
- Chia theo thời gian, không theo số lớp: bốn lớp nặng nhất (160, 130, 78 và 57 giây) không nằm chung một phần.
- Có một bước kiểm: hợp của bốn phần đúng bằng danh sách lớp test tìm được, không trùng, không thiếu. Sai thì CI đỏ. Phải tính cả lớp test lồng nhau và lớp cơ sở.
- Spotless, Checkstyle và đóng gói chạy một lần.
- `fail-fast: false`, để một lần chạy thấy hết lỗi.
- Job `checks` vẫn là cổng chung và vẫn đòi cả bốn phần thành công. Tên job đang là required check không được đổi.

### 2. Bớt chờ job nền trong test

Tìm cách để test không phải đợi hết một vòng poll của JobRunr, chỉ trong cấu hình test, không đổi hành vi production. Phiên bản JobRunr đang dùng có thể không cho poll dưới 5 giây: kiểm bằng tài liệu và mã nguồn của đúng phiên bản. Không có cách sạch thì bỏ mục này và ghi rõ trong PR.

### 3. Không test lại code đã xanh

- PR chạy trên commit merge thử của GitHub. Khi main chưa đổi từ lúc đó, cây file sau khi merge giống hệt cây đã test.
- Cuối một lần chạy PR thành công, ghi lại mã cây (`git rev-parse HEAD^{tree}`) bằng một artifact. Trên main, tìm artifact có đúng mã cây.
- Chỉ tin artifact của workflow này, từ chính repo này (không phải fork), và cả lần chạy đó đã kết thúc thành công.
- Tìm thấy thì bỏ qua các job test, vẫn chạy gitleaks trên lịch sử, kiểm cấu hình deploy, build và publish. Không tìm thấy, hoặc hỏi API lỗi, thì test đủ như hiện nay.
- `checks` phân biệt được "bỏ qua vì đã test" với "bỏ qua do lỗi".

### 4. Chỉ build dịch vụ có đổi

Với mỗi image trên main:

1. Đi ngược các commit cha đầu tiên tới commit gần nhất đã có tag `sha-<commit>` của image đó.
2. So thư mục build của image giữa commit đó và HEAD. Không đổi thì gắn tag mới vào đúng digest cũ (`docker buildx imagetools create`).
3. Có đổi, hoặc không tìm thấy tag, thì build như hiện nay.

So với commit đã có tag, **không** so với commit ngay trước: nếu lần chạy trước hỏng thì thay đổi của nó vẫn phải được build.

`propose-release.sh` tiếp tục đọc tag `sha-<commit>`, nên không cần đổi cách chọn digest. Nội dung PR release ghi thêm dịch vụ nào thật sự đổi.

Ở PR, bước build thử image cũng chỉ chạy cho image có đổi.

## Cách đã bỏ

| Cách | Vì sao |
|---|---|
| Nhiều luồng trong một máy | Các test dùng chung Postgres và cổng, dễ chập chờn hơn chia máy |
| Merge queue | Thêm bước cho owner, vẫn phải chạy hết test |
| Chỉ chạy test liên quan phần đổi | Dễ sót lỗi giữa các module |

## Kiểm tra

- Test cho script chia lớp, tìm mã cây và chọn image, theo kiểu `deploy/test/*.test.sh`. Gồm: lần chạy trước hỏng, commit chỉ sửa tài liệu ở giữa, chưa có tag nào, artifact từ fork, API lỗi.
- Tổng số test của bốn phần bằng số test chạy một mình trên cùng commit.
- Bảng thời gian trước và sau trong PR, lấy từ lần chạy thật.
- Phần 3 và 4 chỉ thấy đủ sau khi merge vào main. PR ghi rõ phần nào chưa thử được và cách xem ở lần chạy main đầu tiên.
- Quyền token giữ tối thiểu. Quyền mới duy nhất được phép thêm là `actions: read`.

## Không làm

Không đổi cách deploy lên VPS (BAND-133), không đổi công cụ CI, không mua máy chạy riêng, không xoá hay sửa nội dung test cho nhanh.
