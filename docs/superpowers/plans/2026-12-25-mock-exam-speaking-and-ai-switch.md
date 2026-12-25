# Thi thử, phòng nói và bật AI: trạng thái

**Owner chốt · 25/12/2026.** Thi thử (BAND-53) và phòng nói (BAND-76) gộp thành một epic và **đang hoãn**. Việc làm tiếp là bật AI (BAND-84).

## Epic "Phòng nói và thi thử" (hoãn)

Port từ RoleCue (giấy phép MIT, giữ dòng bản quyền). Bản đầu làm nhân vật 3D luôn, không qua bản 2D. Làm ở nhánh và PR riêng.

Nháp chia ticket, chưa duyệt:

1. Nền: giao thức, vé vào phòng, bộ điều khiển phiên, chạy với AI giả.
2. Giao diện phòng: thử micro, nối lại khi rớt mạng, nhân vật 3D và nhép miệng.
3. Giám khảo: kịch bản VSTEP và IELTS, giọng đọc, chép lời, chế độ luyện và thi.
4. Chấm Nói: tiêu chí, màn kết quả, nghe lại.
5. Thi thử Nghe, Đọc, Viết (BAND-53).
6. Ghép thi thử đủ bốn kỹ năng và thẻ trên trang chủ.

Phần 1 và 5 không chờ nhau.

Cần owner quyết trước khi bắt đầu: D7 của [ADR-002](../../adr/README.md) (vé dùng một lần), rubric Nói (ADR-004), role DB của ai-service (ADR-010).

Khi làm thi thử phải chặn: đề đang thi không mở được nghe chép, transcript và đáp án qua bất kỳ API nào cho tới khi nộp.

## BAND-84: bật AI

1. Chữ `/privacy` và nút nhận lượt miễn phí đi cùng PR của lane BAND-78.
2. Khi bản phát hành đó đã chạy trên production, merge PR riêng của nhánh `feature/band-84-enable-backend`. Merge file compose có hiệu lực sau khoảng 1 phút, nên không gộp hai PR.
3. Các bước kiểm trước, bật và tắt: [deploy/README.md](../../../deploy/README.md).
