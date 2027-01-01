# Thành Phố Thám Tử: màn Boss, Cáo Bẫy

Bổ sung cho [kế hoạch của epic](2027-01-01-detective-town-epic-design.md) và [spec bốn chương](2027-01-01-detective-town-chapters-design.md). "Luật chung" của epic và phần "Chung cho cả bốn chương" vẫn áp dụng. Lời gốc: màn 14 trong [lời thoại](2026-12-31-band-148-detective-map-levels.md).

**Trạng thái: owner đã duyệt ý chính ngày 01/01/2027.** Chi tiết là của điều phối, owner xem khi chơi. Nhà hát là bản đồ riêng nên làm được ngay khi có agent rảnh, không phải chờ chương 2 và 4; gộp sau cùng.

`boss` · 8 đến 10 phút · đổi theo thủ phạm

**Hồi hộp:** nhà hát là một cái bẫy lớn, và Cáo luôn đi trước một bước.
**Lấy lại:** nấp khỏi ánh đèn, rượt và rẽ, ghép câu có giờ. **Kiểu mới:** né đồ rơi trên sân khấu trong lúc bắt lỗi lời Cáo.

## Vì sao và mục đích

Đây là chỗ người chơi dùng lại mọi thứ của cả thế giới: nghe, đọc bằng chứng, câu tường thuật, *must have* và *can't have*. Thắng là nhờ tiếng Anh, tay nhanh chỉ giúp thêm.

## Các cách đã cân nhắc

| Cách | Vì sao chọn hoặc bỏ |
|---|---|
| **Đột nhập, đấu ba hiệp trên sân khấu, rượt, rồi tiệc** | Chọn. Có lúc rón rén, lúc đấu, lúc chạy |
| Phiên xử đứng yên, bốn câu hỏi (bản cũ) | Giống bài kiểm tra, không đi lại |
| Chỉ rượt đuổi | Vui nhưng tiếng Anh thành phụ |

## Nơi chốn

Trong nhà hát, một khu kín nối nhau: cửa sau → hậu trường → sân khấu → khán phòng → cầu thang lên gác đèn. Không mưa; nghe mưa gõ mái. Cỡ không quá 60 x 30 mét.

**Phim:** hai khung đã có, `hall` và `stage`. Bu đẩy cửa, đèn sau lưng tắt phụt.

## 1. Cửa sau (khoảng 1,5 phút)

- Cửa có chuông và ba tờ giấy của Cáo. Ghép câu kể lại cuộc gọi để nhớ dặn dò: "The caller said that everything **had to** be ready by nine." (nhận *has to*). Cửa mở.
- Hậu trường tối. Hai đèn rọi quét qua lại. Nấp sau phông màn và thùng để sang sân khấu.
- Bị rọi trúng: còi hề kêu, Cáo cười vọng ra, Bu lùi về chỗ nấp gần nhất.
- Thấy thoáng qua trong tối: nến, bóng bay, hộp lớn. Bu: "Candles... balloons... What is this place?"

## 2. Ba lá bài (khoảng 4 phút)

Đèn bật. Ba người đứng dưới ba đèn rọi. Cáo ngồi trên xà: "Welcome, detective! I have three cards. Nobody has ever got past the third one."

Cáo có ba lá bài, Bu có ba lá chắn. Xong một hiệp thì cháy một lá bài.

**Luật chung của ba hiệp**
- Bu luôn chạy được trên sân khấu. Cáo thả đồ rơi: bao cát, mây giấy, mặt trăng. Bóng đồ hiện trên sàn trước ít nhất một giây.
- Trúng đồ rơi: Bu choáng một giây, **không mất lá chắn**. Chỉ sai tiếng Anh mới mất.
- Hết lá chắn: Cáo cười, màn kéo lại, **bắt đầu lại đúng hiệp đó** với đủ ba lá chắn và sổ tay mở đúng trang. Không mất hiệp đã xong.
- Lúc đang ghép câu thì không có đồ rơi.

**Lá 1. Bắt lỗi lời khai.** Cáo đọc lại lời khai của thủ phạm nhưng đổi một chi tiết (`FOX_READS`). Mỗi mẩu câu là một tấm biển hạ xuống sân khấu. Nghe chỗ bị đổi thì chạy tới tấm đó và giật dây.
- Đúng: biển lật ra câu thật, rơi trúng chỗ Cáo ngồi.
- Giật nhầm: Cáo: "That part is true! Listen again." Đọc lại từ đầu, chậm hơn.

**Lá 2. Người và bằng chứng.** Cáo: "Who took it? Show me, don't tell me!" Bu đẩy đèn rọi tới đúng người, rồi ném hai bằng chứng vào vùng sáng: giấy tờ của người đó và hình camera 8:12.
- Bằng chứng nhiễu: tờ giấy không ký tên, đôi giày ướt.
- Tờ giấy không ký: Cáo: "Who wrote it? Nobody knows... hee hee."
- Giày ướt: Cáo: "All three have wet shoes!"
- Chọn nhầm người: người đó đưa giấy tờ của mình ra, đọc được là khớp.

**Lá 3. Bác lời Cáo.** Cáo giơ tờ giấy: "The note says it was **[người bị vu]**!" Ghép câu thứ ba trong `DEDUCTIONS`, có giờ.
- Ghép thành *must have been*: Cáo vỗ tay, "Thank you! You agree with me!"
- Ghép thành *can't be*: Cáo: "Now? Of course not. They're standing here now! I said 8:12!"
- Đúng: lá bài cuối cháy. Cáo `fox-lose`: "Impossible! Nobody has ever got past my third card!" rồi chụp chiếc hộp và chạy.

## 3. Rượt (khoảng 1,5 phút)

Cáo ôm hộp chạy qua khán phòng, lên gác đèn. Ba ngã rẽ. Ở mỗi ngã, một người trong xóm gọi với theo, đường đúng nằm trong câu họ nói:
1. Hoa: "He went through the door that has a red curtain!"
2. Tu: "He can't have gone upstairs. The stairs are broken!"
3. Nam: "He must have gone behind the piano. I can hear the keys!"

Rẽ sai thì gặp ngõ cụt có hình nộm Cáo, quay ra và Cáo đợi sẵn để trêu. Không thua.

Tới nơi, Cáo giơ tay chịu thua: "All right, detective. Tell them what happened." Ghép câu kết luận: "**[Tên]** must have taken the parcel." Người đó bước ra, nói lời trong `CONFESSION`. Bu: "You could have just told me!"

## 4. Tiệc (khoảng 1 phút, bỏ qua được)

Đèn tắt hết một nhịp. Đèn bật, cả xóm: "SURPRISE! Happy birthday, Bu!" Phông màn kéo ra: nến, bóng bay, bánh. Cả xóm đứng đó, kể cả người bị gõ cửa nhầm.

- Cáo cúi chào: "The theatre is mine. The note was mine too. A party needs a little mystery."
- Người chơi tự đi tới hộp và giữ E để mở: chiếc mũ thám tử. **Bu đội mũ.**
- Dưới đáy có hộp thiếc cũ, bên trong là mảnh vé tàu (`item-ticket`), mặt sau vẽ một cái cây.
- Bu: "I didn't order this." Nam: "I didn't put it there." Bu: "Then who did?"

**Kết:** Đã biết: ai mang gói hàng đi và vì sao, tiếng nhạc là gì, ai dán giấy. Chưa biết: ai bỏ mảnh vé vào hộp. Nút về bản đồ; bản đồ hiện mảnh vé đã có. Không viết gì về thế giới chưa làm.

Chơi lại từ đầu thành phố thì `logic/progress.ts` chọn thủ phạm khác.

## Ràng buộc

- Cáo và người trong xóm: dùng `Person` và `buildBody`. Cáo cần đầu cáo, đuôi dài khớp với cái bóng ở chương 3.
- Giảm chuyển động: không rung, không chớp; đồ rơi vẫn có bóng báo trước.
- Đọc thẳng dữ liệu trong `data/culprit.ts`, không viết lại.
- Vào boss khi chưa có `culprit` trong phần lưu thì vẫn chơi được.

## Kiểm thử

- Hàm thuần: luật lá chắn, làm lại đúng hiệp, mọi đáp án được nhận và bị từ chối, ba thủ phạm, không trạng thái nào kẹt.
- Trình duyệt, phím thật: mỗi thủ phạm một lần thắng; một lần thua ở từng hiệp; một lần rẽ sai hết.
- PR ghi thời gian từng đoạn, khung hình, danh sách câu cần giọng, và chỗ nào chơi thấy chán nhất.

## Không làm

Mic, AI, điện thoại, ảnh mới, gọi Polly, thế giới 6.
