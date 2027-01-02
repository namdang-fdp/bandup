# Kiến trúc đích và thứ tự chuyển đổi BandUp v2

BAND-4 · 2026-12-21 · Hướng B đã chọn. Các [ADR đề xuất](../adr/README.md) cần owner duyệt trước khi triển khai. Đây là thiết kế đích. Kaneo giữ trạng thái và tiêu chí nghiệm thu.

## Đường đi của yêu cầu

```text
Web / Android → Cloudflare Tunnel → core_nginx
                                    ├─ /              → Next.js
                                    ├─ /api/auth/*    → Better Auth → auth
                                    ├─ /api/v1/*      → Spring      → 9 schema nghiệp vụ
                                    ├─ /api/v1/socket → Spring (WebSocket: phòng học và các phần cần báo ngay)
                                    ├─ /ws/speaking   → ai-service  → ai_cost
                                    └─ host media     → MinIO (URL ký)

Spring → Better Auth (xác minh phiên, thao tác bảo mật của admin)
Spring → Cloudflare Realtime (thương lượng video của phòng học)
Trình duyệt ↔ Cloudflare Realtime (hình và tiếng, không qua VPS)
Spring → ai-service (REST nội bộ) → Foundry / Groq / Cloudflare / Amazon Transcribe / Azure Speech (F0, S0)
ai-service → Spring (đổi vé, kiểm lại phiên và gói, gửi câu trả lời)
Spring → avatar-service (REST nội bộ) → Blender
```

Chỉ proxy các route công khai. Hai API nội bộ dùng danh tính service riêng và không đi qua route công khai. App Android (`mobile/`) gọi đúng các route này và tự giữ cookie phiên. [ADR-018](../adr/018-android.md).

1. **Đăng nhập** — Better Auth đặt cookie. BAND-13 xác minh từng request, tạo app_user tối thiểu trong identity, kiểm trạng thái và trả GET /api/v1/auth/me. BAND-19 bổ sung hồ sơ, role và permission. Next đồng bộ ngôn ngữ hồ sơ. [ADR-002](../adr/002-session.md) và [ADR-007](../adr/007-locale.md).
2. **Làm bài** — Practice lấy đề bất biến từ ContentApi, ghi bài và đáp án trong schema riêng. Khi nộp, kiểm chủ bài và trạng thái, lấy khoá chấm nội bộ rồi ghi kết quả và phát event. Analytics nhận lô hành vi riêng. Engagement và analytics cập nhật sau commit, không giữ người học chờ. [ADR-004](../adr/004-exams.md) và [ADR-008](../adr/008-events.md).
3. **Chấm bất đồng bộ** — Practice kiểm điều kiện, ghi việc chờ và giữ lượt ở billing trong cùng một transaction, vì hai module chung một Postgres. Hỏng một bên thì huỷ cả hai, không cần bù. ID của việc chờ cũng là khoá yêu cầu cho billing và ai-service. Listener tạo job gọi AI ngoài transaction. AI ghi chi phí từng lần thử. Practice lưu kết quả, phát event trong cùng transaction. Listener của practice nghe event đó và gọi billing chốt hoặc trả lượt, vì billing ở tầng dưới, không biết practice. Việc chờ quá 2 giờ bị đánh hỏng và trả lượt. [ADR-003](../adr/003-jobs.md) và [ADR-005](../adr/005-ai.md).
4. **Luyện từng câu** — Practice đối chiếu với ContentApi mỗi 5 phút, cắt câu, rồi job nhờ ai-service tìm mốc câu, dịch và tra phiên âm. Chấm một câu nói là lời gọi trực tiếp, ngoài transaction, tối đa 12 giây, không lưu bản ghi. [ADR-005](../adr/005-ai.md) và [ADR-006](../adr/006-storage.md).
5. **Nói live** (BAND-76) — Spring giữ lượt, tạo phiên và cấp vé một lần, sống 30 giây, chỉ lưu mã băm trong Postgres. Trình duyệt gửi vé trong frame đầu của `/ws/speaking`. ai-service đổi vé lấy kịch bản, điều khiển cả buổi nói, hỏi lại quyền mỗi 60 giây. Bản ghi đi thẳng vào MinIO bằng link ký, không qua Spring. Câu trả lời và lúc kết thúc gửi về `/internal/v1/speaking`, gửi hai lần vẫn đúng. Practice chốt hoặc trả lượt rồi tạo job chấm. Phiên không ai kết thúc thì job mỗi phút tự đóng. Cách gắn vào tính năng khác: [phòng nói](../integration/speaking-room.md). [ADR-002](../adr/002-session.md) và [ADR-006](../adr/006-storage.md).
6. **Giám khảo 3D** (BAND-76) — Người học tạo gương mặt trong khung Avaturn, file GLB lên thẳng MinIO, job nhờ avatar-service đổi sang VRM bằng Blender. Phòng dựng sẵn bằng code ở [tools/rooms](../../tools/rooms/README.md), ánh sáng tính trước nên trình duyệt chỉ phải vẽ.
7. **Phòng học** — Mọi thao tác ghi đi qua HTTP, socket chỉ đẩy thay đổi xuống. Đồng hồ nằm trong Postgres. Hình và tiếng đi thẳng giữa trình duyệt và Cloudflare, backend cấp chỗ và kiểm quyền từng luồng. Hẻm nhiều người dùng chung phần này; riêng vị trí và cử chỉ đi lên bằng socket và chỉ nằm trong bộ nhớ. [ADR-014](../adr/014-study-rooms.md).

## Dữ liệu và migration

Giữ [ranh giới module](modules.md) và [thiết kế 71 bảng](database.md). DDL trong [db/](db/) là đầu vào thiết kế, chưa chạy thẳng trên production.

- Khởi tạo DB sạch. Tạo role và schema trước khi chạy migration. Mỗi module có location Flyway riêng, default schema tương ứng, history riêng và V1 riêng. Chạy đủ các bộ trước khi Hibernate validate. Lỗi ở bất kỳ schema nào thì dừng khởi động, kiểm tra history từng schema trước khi tiếp tục.
- Hoàn thiện CHECK, UNIQUE phục vụ idempotency và index FK nội bộ. Không thêm FK xuyên module. Seed dev qua location riêng. Better Auth tự migrate auth, loại auth.sql khỏi Flyway. AI quản lý ai_cost. Tách bảng kỹ thuật của Modulith và JobRunr khỏi 71 bảng và kiểm phiên bản khi nâng thư viện.
- CI chạy từ DB rỗng, chạy lại, kiểm checksum, số bảng và ràng buộc. Sau V1 chỉ thêm migration mới. Bản trước vẫn chạy trên schema mới trong lúc deploy và sau khi revert ([ADR-009](../adr/009-delivery.md)). Thay đổi phá tương thích phải qua bước thêm cột, chuyển dữ liệu và đổi ứng dụng trước khi bỏ cột. Sao lưu và thử restore trước thay đổi không đảo được. Không nhập DB AWS cũ hoặc seed crawl.
- Đối chiếu [audit backend](../audit/backend.md), [frontend](../audit/frontend.md) và [AI/hạ tầng](../audit/ai-and-infra.md) bằng fixture hợp lệ. Không coi hành vi lộ đáp án, truy cập chéo hoặc HTML chưa lọc là chức năng phải giữ.

## Khung còn thiếu và trình tự thực hiện

BAND-8 dọn repo trước BAND-9 dựng CI. Sau khi owner duyệt BAND-4 và CI nền sẵn sàng, chạy các nhánh dưới đây theo quan hệ chặn trên Kaneo. Mỗi task có PR riêng và bằng chứng nghiệm thu.

| Chặng | Task | Kết quả cần đạt |
|---|---|---|
| 2 | BAND-10 → 11, 12 | Tách legacy, dựng Spring, kiểm module/API và baseline song song |
| 2 | BAND-13, 14, 15, 16 | Auth, event/job, MinIO và AI có test độc lập |
| 2 | BAND-17 → 18 | Next 16, bảo vệ tạm, proxy, kiểu sinh và i18n |
| 3 | BAND-19 → 20 → 21 → 22 | Identity → catalog → quản trị content → bài làm và điểm khách quan |
| 3 | BAND-23 → 24 | Billing trước khi bật chấm AI và phiên nói |
| 3 | BAND-25 đến 29 | Vocabulary, analytics, engagement, room và community sau luồng làm bài |
| 3 | BAND-31 → 32 → 30 | Dựng GHCR và GitOps, kiểm identity trên VPS thật, sau đó mới đối chiếu legacy |

Chỉ chuyển route đã đạt kiểm thử. Giữ chức năng mới ngoài phạm vi port. Xem [điều kiện nghỉ legacy](../adr/012-port.md), [GitOps](../adr/009-delivery.md) và [ngân sách VPS](../adr/010-vps.md). Link Claude Design, rubric chưa xác thực, kho lưu dữ liệu riêng và quyền deploy cần được bổ sung ở task tương ứng.
