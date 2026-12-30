# BAND-133: Deploy không gián đoạn

**Chờ owner duyệt** · 30/12/2026 · Kaneo BAND-133

## Vấn đề, đo ngày 30/12/2026

Lần deploy lúc 11:12 (giờ Việt Nam), nginx trả 502 cho API từ 11:12:45 tới ít nhất 11:13:46; backend khoẻ lúc 11:13:52, giao diện lúc 11:13:59. Compose dừng mọi container cũ trước, rồi mới bật bản mới theo thứ tự. Ai đang thi nói thì mất buổi, vì buổi nói nằm trong bộ nhớ của `bandup-ai`.

Owner ship code gần như cả ngày, nên việc này lặp lại nhiều lần mỗi ngày.

## Owner đã chốt

- Hai bên A và B. Bình thường chỉ một bên chạy. Deploy bật bên kia, khoẻ rồi nginx mới chuyển.
- Chuyển xong thì **ở lại** bên mới. Lần sau chuyển ngược lại.
- Chấp nhận RAM tăng trong lúc deploy.

## Kết quả cần có

- Request thường: không có lỗi do deploy.
- Buổi nói đang diễn ra đi tới hết ở bên cũ, kể cả khi rớt mạng rồi nối lại.
- Phòng học, con hẻm và hàng chờ tự nối lại sau vài giây, không mất dữ liệu đã lưu.
- Bản mới không khoẻ thì người dùng không bao giờ chạm tới nó.
- Cách release không đổi: merge PR release là deploy.

## Thiết kế

### Hai bên

Mỗi bên là một Compose project (`bandup-a`, `bandup-b`) gồm auth, backend, frontend, ai và avatar, với tên mạng riêng như `bandup-a-backend`. Trong một bên, các dịch vụ gọi nhau bằng tên của chính bên đó. Postgres và MinIO dùng chung.

**Ngoại lệ:** `bandup-ai` gọi backend **đang phục vụ**, vì backend cũ tắt trước khi buổi nói cuối kết thúc.

Bên đang phục vụ được ghi trong database (schema `platform`), để backend, ai và công cụ deploy cùng đọc một nguồn. Mỗi backend biết mình là bên nào qua biến môi trường.

### Công cụ deploy

doco-cd không có rolling update cho Compose, nhưng chạy được dịch vụ một lần và chờ nó xong. `compose.prod.yaml` còn đúng một dịch vụ như vậy, `bandup-deployer`: image do CI build, ghim digest, nhận digest của năm ứng dụng và các biến bí mật như hiện nay.

1. Lấy khoá để hai lần deploy không chồng nhau. Digest không đổi thì dừng, không làm gì.
2. Bên kia còn buổi nói thì chờ, có thời hạn. Hết hạn thì báo lỗi và **không** cắt buổi nói.
3. Pull image, chạy migration auth và ai, bật bên mới ở chế độ chờ.
4. Đợi cả bên mới khoẻ, rồi gọi thử vài đường thật qua tên nội bộ.
5. Ghi bên mới là bên phục vụ, đổi file cấu hình nginx, `nginx -t`, rồi reload.
6. Kiểm lại từ ngoài vào. Hỏng thì trả nginx và database về bên cũ.
7. Bên cũ: đóng kết nối phòng học và con hẻm, tắt backend, frontend, auth và avatar êm.
8. Để lại một container nhỏ chờ buổi nói cuối, rồi tắt `bandup-ai` của bên cũ. Bước deploy kết thúc ở đây, không giữ doco-cd.

Lỗi ở bước 1 tới 4: xoá bên mới, bên cũ không bị đụng tới. Mọi lần deploy hỏng đều báo Discord.

Công cụ cần `docker.sock`, tức quyền ngang root trên máy, như doco-cd đang có. `check.sh` chỉ cho phép đúng dịch vụ này. Không in biến bí mật ra log.

### nginx

Cấu hình `core_nginx` dùng chung với các web khác và không nằm trong repo. Thêm một volume nhỏ: công cụ deploy ghi, nginx chỉ đọc. File trong đó chỉ đặt bốn tên đích. File phải có sẵn trước khi nginx nạp cấu hình mới, vì cấu hình hỏng làm sập cả các web khác.

nginx giữ kết nối cũ khi reload, vì không đặt `worker_shutdown_timeout`. Không được thêm cài đặt này.

### Buổi nói

- Lúc vào phòng lần đầu, backend ghi buổi đó thuộc bên đang phục vụ.
- Vé trả thêm đường dẫn: `/ws/speaking/a` hoặc `/ws/speaking/b`. Nối lại thì vé vẫn chỉ về bên cũ. Đó là toàn bộ phần "sticky".
- `/ws/speaking` cũ trỏ về bên đang phục vụ, cho tab còn chạy giao diện cũ. Rớt mạng ở tab như vậy: vé đi kèm phải bị bên kia từ chối mà **không** kết thúc buổi, rồi thử lại đúng chỗ khi có thể.
- Số phòng đang mở vẫn đếm từ database, nên tổng hai bên không quá 5.
- Khoá Azure miễn phí chỉ nghe một người một lúc và đang được đếm trong bộ nhớ từng bên. Backend phải biết buổi nào đang giữ khoá này để không giao nó cho bên kia.
- Buổi đang xếp hàng hoặc vừa được gọi phải vào được phòng ở bên mới.
- Bên cũ tắt khi database không còn buổi `LIVE` nào của nó và chính nó báo không còn phòng. Có thời hạn, dài hơn buổi nói dài nhất cộng thời gian nối lại.

### Phòng học, con hẻm, hàng chờ

Danh sách người, vị trí và đồng hồ nằm trong bộ nhớ backend. Bên cũ đóng socket bằng mã "đang khởi động lại", trình duyệt nối lại bằng code sẵn có sau 0,5–1,5 giây, ngẫu nhiên để không dồn cùng lúc. Bên mới dựng lại từ database như sau một lần khởi động. Cuộc gọi đi qua Cloudflare: kiểm xem tiếng có ngắt không và ghi kết quả.

**Không dùng Redis pub/sub.** Nó chỉ chuyển tin, còn trạng thái vẫn ở bộ nhớ từng bên. Cần nó khi hai bên cùng phục vụ lâu dài. Buổi nói thì không đưa vào Redis được, vì nó gồm kết nối đang mở tới trình duyệt và Azure.

### Việc nền

JobRunr và các đồng hồ trong backend chỉ chạy ở bên đang phục vụ. Bên ở chế độ chờ không nhận việc, không đăng ký hay xoá việc định kỳ. Nếu không, bản cũ có thể nhặt một việc mà chỉ bản mới biết làm. Việc đang chạy ở bên cũ được làm xong hoặc chạy lại an toàn.

### Hai bản cùng dùng một database

Trong lúc chuyển, bản cũ chạy trên schema mới. Luật mới trong `AGENTS.md` và `backend/AGENTS.md`:

- Chỉ thêm. Muốn xoá hoặc đổi tên cột: bản này ngừng dùng, bản sau mới xoá.
- Không khoá bảng lớn lâu. Migration có `lock_timeout`.
- API nội bộ giữa backend và ai tương thích lùi một bản.
- Nếu sau này dùng Redis cache (BAND-134), khoá cache có số phiên bản, để hai bản không đọc nhầm dữ liệu của nhau.

Có kiểm tra trong CI cho lệnh `DROP` và `RENAME` trong migration mới, có cách ghi ngoại lệ kèm lý do.

### Tab đang mở giao diện cũ

File JS của bản cũ biến mất sau khi chuyển. Người đang làm bài không được mất chữ đã gõ. Tìm cách mà Next.js của phiên bản đang dùng hỗ trợ và thử thật: mở bài Viết, gõ, chuyển bên, gõ tiếp, nộp.

## Cách đã bỏ

| Cách | Vì sao |
|---|---|
| Chuyển sang B rồi quay về A | Phòng học và hẻm bị nối lại hai lần, và mất bản cũ để quay lại |
| Docker Swarm | Phải đổi cách chạy và mạng chung với Kaneo và các web khác |
| Hai backend chạy thường trực | Cần đưa phòng học và hẻm ra khỏi bộ nhớ trước, tốn RAM cả ngày |

## Kiểm tra

Dựng ở máy local với nginx cùng phiên bản và cùng cấu hình, rồi đo trong lúc deploy:

- Gọi liên tục giao diện, API và đăng nhập: 0 lỗi, qua ít nhất 5 lần chuyển, cả hai chiều.
- Buổi nói giả đang chạy khi chuyển: đi tới hết, có đủ câu trả lời và điểm. Thêm một lần rớt mạng sau khi đã chuyển.
- Bản mới không khoẻ, migration hỏng, nginx từ chối cấu hình, công cụ deploy bị giết ở từng bước: người dùng không thấy lỗi, lần deploy sau tự chạy được.
- Deploy hai lần liền, và deploy khi bên cũ còn buổi nói.
- Job được giao đúng lúc chuyển: chạy đúng một lần.
- RAM lúc cao nhất. VPS còn trống 4,6 GB ngày 30/12/2026.

## Đưa lên VPS

Agent **không** tự đổi gì trên VPS, chỉ được đọc. PR có hướng dẫn từng bước, lệnh quay lại, và giờ nên làm. Lần đầu vẫn gián đoạn một lần: thêm volume thì phải tạo lại `core_nginx`, tức là các web khác cũng ngắt vài giây. Owner chạy hoặc cho phép từng bước.

Cập nhật `deploy/README.md`, ADR-009 và ADR-010.

## Giới hạn còn lại

- Bên cũ hỏng hẳn giữa buổi nói thì buổi đó vẫn mất, như hiện nay.
- Release nào cũng chuyển cả năm dịch vụ, nên sửa giao diện cũng làm phòng học và hẻm nối lại.
- VPS, Postgres, MinIO hoặc nginx hỏng thì web vẫn ngừng.
