# Thêm lượt nói cho người Free

**Owner duyệt các con số ngày 29/12/2026** · làm sau hàng đợi, dùng chung `BillingApi.grant` · chưa có số Kaneo

## Mục đích

Free hiện có 1 lượt nói 4 phút cho cả đời tài khoản, và cả web chỉ có 3 lượt mỗi ngày. Người mới cần đủ lượt để thấy phòng nói có ích, rồi quay lại nhờ việc học. Owner chấp nhận lỗ một ít lúc đầu.

## Lượt

| Khi | Lượt 4 phút |
|---|---|
| Liên kết Google | 2 (nay là 1) |
| Lần đầu đạt chuỗi 7 ngày, xong 10 đề, đạt 500 XP | 1 mỗi mốc, một lần duy nhất |
| Sau mốc chuỗi 7 ngày đầu tiên, cứ thêm 7 ngày liên tục | 1, tối đa 2 mỗi tháng theo giờ Việt Nam |

- Lượt kiếm được là `bonus_use` của `AI_SPEAKING_TRIAL`, tặng qua `grant` với `source` theo mốc (`BADGE:STREAK_7`, `STREAK:<ngày>:14`), nên tính lại không tặng hai lần.
- **Vẫn cần liên kết Google** mới kiếm và dùng được, để một người không lập nhiều tài khoản. Hiện `takeBonus` bỏ qua điều kiện này vì lượt do admin tặng; giữ như vậy cho admin, và chỉ gọi `grant` cho người đã liên kết. Liên kết sau khi đã đạt mốc thì được tặng bù.
- Chỉ người đang ở gói Free kiếm. Mua gói rồi thì lượt cũ vẫn còn khi quay về Free.
- **Lượt kiếm được cũng tính vào trần ngày.** Hiện `hold` chỉ tính lượt của gói Free vào `free_ai_day`. Lượt admin tặng vẫn không tính.
- Người đã có tài khoản được thêm lượt thứ hai, và được tặng các mốc đã đạt.

## Trần

| Trần | Nay | Mới |
|---|---|---|
| `FREE_SPEAKING_DAY`, cả web | 3 | 30 |
| `SPEECH_PAID_USD` | 12 | 25 |
| `SPEECH_PAID_FREE_USD`, **mới** | | 15 |

Owner tự đổi hai số đầu ở trang admin; code chỉ đổi giá trị mặc định cho máy mới.

`SPEECH_PAID_FREE_USD` giữ phần cho người mua gói, cùng cách với `SPEECH_PAID_SHADOWING_USD`: khi tổng tiền trên key trả phí trong tháng tới số này, phiên `AI_SPEAKING_TRIAL` **mới** không dùng key trả phí nữa. Còn giờ miễn phí thì vẫn nói được. Hàng đợi tính số chỗ cho người Free theo đúng luật này: người Free không đủ điều kiện không được chặn người mua gói đứng sau.

## Màn hình

- Chỗ hiện số lượt còn lại (`uses-note`) ghi tổng lượt và mốc gần nhất: "Còn 1 lượt · thêm 1 lượt khi học đủ 7 ngày · đã 5/7".
- Trang thành tựu: ba huy hiệu có lượt tặng hiện nhãn "+1 lượt nói".
- Được tặng thì có một thông báo trong chuông. Không gửi email.
- Hết trần ngày: "Hôm nay đã hết lượt nói miễn phí, mai mở lại lúc 0 giờ". Không trừ lượt.
- Trang admin có ô cho trần mới, kèm mức đã dùng như ô shadowing.

## Kiểm chứng

- Mỗi mốc tặng đúng một lần khi tính lại, khi chạy song song, khi chuỗi đứt rồi học lại.
- Lần tặng thứ ba trong tháng bị từ chối, sang tháng thì được.
- Chưa liên kết Google thì không có lượt; liên kết sau thì được bù.
- Lượt thứ 31 trong ngày bị từ chối và không mất lượt. Trả lượt không làm sai số đếm ngày.
- Tổng chạm 15 USD: Free dừng, người mua gói vẫn vào. Chạm 25 USD: mọi người dừng.
- Lượt admin tặng cư xử y như trước.

## Giới hạn

30 lượt mỗi ngày cho 15 người dùng hết 2 lượt trong một ngày. Dùng đủ 30 lượt suốt tháng thì tiền chạm mốc 15 USD trước, nên trần tiền mới là thứ quyết định.
