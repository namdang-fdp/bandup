# Hẻm nhiều người

**Owner chốt hướng ngày 29/12/2026** · chưa có số Kaneo, thêm vào khi có · nối tiếp BAND-41 đến 45, 70, 71

## Mục đích

Vào hẻm là gặp người thật: thấy nhau đi lại, vẫy tay, đứng gần thì nói chuyện được. Hẻm là chỗ chơi, vào lúc nào cũng được, và cũng là chỗ ở khi chờ phòng nói.

**Không làm ở đây:** trò chơi với Tom, bàn khởi động, nối từ, Tom nghe nói bằng AI, nút cảm ứng, nhà riêng, chọn quần áo.

## Owner đã chốt

- Mọi gói chung một hẻm, tối đa 12 người. Đầy thì mở hẻm khác.
- **Giọng nói là chính, chữ là dự phòng.** Chỉ nghe người đứng gần.
- Bảng tên có huy hiệu, bảng gọi tên phòng nói.
- Nâng được trần 150.000 tam giác.
- Khách chưa đăng nhập đi dạo một mình như hiện nay.

## Phương án đã cân nhắc

| | Cách | Vì sao |
|---|---|---|
| **A** | **Mỗi hẻm là một phòng loại `ALLEY` trong module `room`** | Chọn. Dùng lại chat, chỗ trong cuộc gọi, trần GB, chặn, báo cáo, khoá mic, xoá tài khoản |
| B | Module `town` riêng | Làm lại tất cả những thứ trên, và hai nơi cùng tính tiền thoại |
| C | Dịch vụ game có sẵn | Thêm chi phí và một nơi giữ dữ liệu người học |

## Vào và ra

`POST /alleys/enter` trả về hẻm để vào, xét theo thứ tự: hẻm còn chỗ có bạn bè; hẻm đông nhất còn chỗ; mở hẻm mới. Bỏ qua hẻm có người đã chặn nhau với mình.

- Vào là thành viên, ra thì hết. Mất kết nối quá thời gian chờ của `RealtimeHub` cũng là ra.
- Hai người cùng vào chỗ cuối thì một người sang hẻm khác, không báo lỗi.
- Hẻm trống 10 phút thì đóng.
- Hẻm **không** hiện trong danh sách phòng học, không tính vào số phòng được mở hay tham gia, không có đồng hồ, việc chung, chủ phòng, giờ học hay xếp hạng. Rà mọi truy vấn của `room` để lọc theo loại, và có test cho từng danh sách.
- Mỗi người chỉ ở một hẻm. Mở tab thứ hai thì tab mới giữ nhân vật.
- Công tắc mới `ALLEY`, cha là `ROOMS`, mở được cho người được chọn. Tắt thì `/alley` trở về đi một mình.

## Vị trí

Kênh `alley:{roomId}` trên `/api/v1/socket`.

```text
lên  { type: "move", topic, place, x, z, face, pace, air, seat }     tối đa 5 lần mỗi giây
xuống { type: "people", topic, data: [ { id, place, x, z, ... } ] }  5 lần mỗi giây, chỉ người có thay đổi
```

- **Máy chủ gom lại gửi một khung cho mỗi hẻm mỗi nhịp**, không chuyển tiếp từng khung. 12 người là 60 khung mỗi giây thay vì hơn 600.
- Đứng yên thì không gửi. Vào kênh thì nhận vị trí của tất cả.
- Danh tính do máy chủ điền. Từ chối toạ độ ngoài bản đồ, số không hợp lệ, và đi nhanh hơn 1,5 lần tốc độ chạy.
- Vị trí chỉ nằm trong bộ nhớ, không vào database hay log.
- Trần khung hiện nay là 120 mỗi phút cho mọi loại. Cho `move` trần riêng 360 mỗi phút, giữ 120 cho phần còn lại. Quá trần thì bỏ khung `move`, không ngắt kết nối.
- Trình duyệt vẽ trễ 250 ms và nội suy. Thiếu dữ liệu quá 1 giây thì đứng yên, không trôi.
- Người chơi đi xuyên qua nhau, để không ai chặn đường ai.

## Nhân vật và hiệu năng

- Người khác dùng `buildBody` bản ít nét, dùng chung hình cho mọi người. Có 6 bộ màu lấy từ `palette`, chọn theo id nên ai cũng thấy giống nhau. Bạn giữ hình như hiện nay.
- **Tối đa 1.800 tam giác mỗi người.** Bản `plain` của Maggie còn gần 3.800, nên phải giảm thêm ở đầu và bàn tay.
- Trần mới trong test: bản đồ giữ 145.200, bản đồ cộng người quen vẫn dưới 150.000, và **cả hẻm với 11 người khác dưới 172.000**.
- Bóng người khác chỉ là đĩa tròn sẵn có, không vẽ lại bóng nắng.
- Đo bản build thật với 11 người giả đang đi: từ 50 fps trên máy owner. Đo thêm một máy card đồ hoạ tích hợp và ghi kết quả vào PR. Máy đó dưới 30 fps thì vẽ tối đa 6 người gần nhất; giọng nói và bảng tên không đổi.

## Bảng tên

```text
        ┌───────────────────────────┐
        │ Lan  🔥12   Vàng          │   viền theo gói
        │ Chờ phòng nói · thứ 2     │
        └───────────────────────────┘
```

- Tên, chuỗi ngày, hạng giải đấu, viền theo gói. Gói và hạng có chữ, không chỉ dùng màu.
- Nhãn: "Chờ phòng nói · thứ N", "Tới lượt", "Vừa thi xong" trong 10 phút.
- Là phần tử HTML đặt theo vị trí trên màn hình. Xa quá 12 m chỉ còn tên, xa quá 25 m thì ẩn.
- Mỗi người có công tắc **"Chỉ hiện tên"** trong hẻm. Hồ sơ đang ẩn (`LearnerCard.visible` là false) thì luôn như vậy, hiện tên theo đúng cách phòng học đang làm, và không có liên kết tới trang cá nhân.
- Bấm vào bảng tên: xem trang cá nhân, kết bạn, tắt tiếng, chặn, báo cáo.
- `room` là tầng trên cùng nên lấy dữ liệu qua API công khai: thêm chuỗi và hạng vào `EngagementApi`, vị trí trong hàng vào API của `practice`.

## Giọng nói

Dùng `CallService` và `CallSession` sẵn có, chỉ có tiếng: hẻm từ chối `CAMERA` và `SCREEN`.

- **Mic tắt sẵn.** Giữ `V` để nói, nhấn đúp `V` để mở liên tục. Xin quyền mic ở lần nói đầu tiên. Không cho quyền thì vẫn nghe và chat được.
- **Nghe người trong 10 m**, tối đa 5 người gần nhất. Ra quá 13 m mới ngắt, để không bật tắt liên tục. Âm lượng giảm dần theo khoảng cách và lệch trái phải theo hướng, theo cách của `hearing.ts`.
- Trong quán chỉ nghe người trong quán.
- **Máy chủ kiểm khoảng cách khi `subscribe`**, tối đa 15 m, và cắt luồng khi hai người đi xa nhau. Sửa trình duyệt cũng không nghe lén được.
- Đang nói thì bảng tên có sóng âm. Tiếng nền nhỏ lại khi có người nói.
- Chung trần GB với phòng học: tới trần thoại thì hẻm còn chat.
- Vào phòng nói hoặc rời hẻm thì nhả mic ngay. Đang trong cuộc gọi phòng học thì vào hẻm sẽ rời cuộc gọi đó, như luật một chỗ hiện nay.
- **Không ghi âm.**

## Chat và cử chỉ

- `Enter` mở ô chữ, tối đa 200 ký tự. Tin hiện trong bong bóng trên đầu 6 giây và trong khung chat của hẻm. Đang gõ thì phím không điều khiển nhân vật.
- Giữ tin 7 ngày thay vì 90.
- `F` mở bốn cử chỉ: vẫy tay, vỗ tay, cười, thả tim. Có giới hạn tần suất.

## An toàn

- Chặn thì hai bên không thấy, không nghe, không đọc được nhau, kể cả khi đang chung hẻm.
- Báo cáo dùng `RoomReport`. **3 người khác nhau từng ở chung hẻm báo cùng một người trong 24 giờ** thì khoá mic và chat trong hẻm của người đó tới khi admin xử lý. Người bị khoá thấy lý do. `CallLock` hiện luôn do một admin đặt, nên cần ghi được là khoá tự động.
- Admin thấy số hẻm đang mở, số người, và mời ra được.

## Khi đang chờ phòng nói

- Màn chờ có thêm nút **"Ra hẻm chơi"**, chỉ khi hẻm đang mở cho người đó.
- Trong hẻm có thanh nhỏ của hàng đợi. Tới lượt: chuông, đếm ngược 60 giây và nút "Vào phòng".
- **Bảng gọi tên ở sân giếng** ghi người đang được gọi và ba người kế tiếp, chỉ gồm người đang ở hẻm đó. Bấm một nút để cổ vũ.
- Trang kết quả buổi nói có nút "Về hẻm".

## Điện thoại và máy không vẽ được 3D

Chỗ đang báo cần chuột hoặc WebGL đổi thành **ghế đá cạnh giếng**: trang 2D có danh sách người trong hẻm, giọng nói, chat, cử chỉ và bảng gọi tên. Máy chủ đặt nhân vật ngồi ở ghế trong hẻm, nên người chơi 3D tới gần nói chuyện được. Không cần 3D, chạy ở 390 px.

## Kiểm chứng

- **Xếp hẻm:** bạn bè, đông nhất, đầy, chặn nhau, 20 người vào cùng lúc với Postgres thật thì không hẻm nào quá 12.
- **Vị trí:** gom khung, từ chối toạ độ sai và chạy quá nhanh, người ngoài hẻm không nhận được, vượt trần không ngắt kết nối.
- **Giọng nói:** vào và ra tầm nghe, tối đa 5 người, máy chủ từ chối người ở xa, chặn, hết trần GB, không có mic. Provider giả.
- **Phòng học không đổi:** mọi test cũ vẫn xanh, hẻm không lọt vào danh sách hay thống kê nào.
- **Ba báo cáo:** đúng 3 người khác nhau mới khoá; một người báo 3 lần thì không.
- **Trình duyệt:** 2 tài khoản thấy nhau đi, nói, chat; một 3D và một 390 px. Ngắt mạng 10 giây rồi quay lại.
- **Tải:** 5 hẻm đầy người giả trong 10 phút, ghi RAM và CPU của backend vào PR.
- `lint`, `check-types`, `test`, `build`, `test:smoke`, và toàn bộ test backend trên CI.

## Giới hạn đã biết

- Danh sách kết nối và vị trí nằm trong bộ nhớ: chỉ một backend (ADR-014). Deploy thì mọi người vào lại sau vài giây, đứng ở chỗ cũ.
- Máy chủ không biết tường, nên người sửa trình duyệt có thể đi xuyên tường.

## Giao việc

Mỗi phần commit riêng: loại phòng `ALLEY` và xếp hẻm → vị trí → nhân vật và đo hiệu năng → bảng tên → giọng nói → chat, cử chỉ, an toàn → hàng đợi và bảng gọi tên → ghế đá.

Nhánh `feature/speaking-queue` đã có kết nối dùng chung, nên bắt đầu từ nhánh đó. Phần hàng đợi làm sau cùng, khi nhánh đó xong. Cập nhật ADR-014, `docs/architecture/database.md`, `personal-data.md` và phần xoá tài khoản, trang `/privacy` (vi, en: vị trí không lưu, giọng nói đi qua Cloudflare và không ghi âm, chat giữ 7 ngày), `openapi.json`, `schema.d.ts`.
