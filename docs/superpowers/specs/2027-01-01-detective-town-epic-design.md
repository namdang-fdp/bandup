# Thành Phố Thám Tử: hoàn thành cả thế giới, và kịch bản 7 thế giới còn lại

Owner duyệt ngày 01/01/2027, sau khi chơi màn Nam ("Quá hay"). Màn đó là mẫu cho mọi màn chơi.

Nguồn: [lời thoại 14 bài](2026-12-31-band-148-detective-map-levels.md), [màn Nam và khuôn của một map](2026-12-31-band-148-nam-mission-design.md), [bản đầu](2026-12-31-band-148-detective-map-design.md).

## Vì sao và mục đích

Người học chơi một câu chuyện và phải dùng tiếng Anh mới đi tiếp được, rồi học ngắn đúng cái vừa dùng. Xong epic này, một người chơi đi được từ gói hàng mất tới tiệc sinh nhật mà không cần ai giải thích.

## Chín chỗ

| Chỗ | id | Nội dung |
|---|---|---|
| Chơi 1 | `play-1` | Gói hàng mất: săn sóng để nhắn tin, khớp ảnh giao hàng |
| Học 1 | `lesson-1` | Gọi điện, nhắn tin, báo mất hàng, formal và informal |
| Chơi 2 | `play-2` | Ba nghi phạm: Nam (đã xong), tìm cô Hoa và chú Tư theo lời tả, dò đài ba lời khai |
| Học 2 | `lesson-2` | Câu hỏi, câu hỏi lịch sự, câu hỏi đuôi; who, which, that, where, whose |
| Chơi 3 | `play-3` | Cả xóm giấu gì: ba lượt đưa lời, lần ra người tung tin đồn |
| Học 3 | `lesson-3` | Câu tường thuật, tường thuật câu hỏi và yêu cầu, thư khiếu nại |
| Chơi 4 | `play-4` | Lật lời khai: tua về 8:10, nấp nghe cuộc gọi |
| Học 4 | `lesson-4` | must have, can't have, might have + V3 |
| Boss | `boss` | Rượt và đấu Cáo Bẫy trong nhà hát |

Mỗi màn chơi: khoảng hai kiểu chơi đã có và một kiểu mới, có **một thứ gây hồi hộp**, và làm sai thì gỡ được chứ không kẹt.

## Các cách đã cân nhắc

| Cách | Vì sao chọn hoặc bỏ |
|---|---|
| **Tách phần dùng chung trước, rồi làm các chương song song** | Chọn. Mỗi chương một thư mục nên các agent không giẫm chân nhau |
| Chép màn Nam ra năm bản | Nhanh lúc đầu, nhưng sửa một lỗi đi lại phải sửa năm nơi |
| Một agent làm lần lượt năm chương | Không đụng nhau nhưng không dùng được ba session cloud |

## Nhánh và người làm

- Nhánh chung: `epic/detective-town`. Mỗi task một nhánh tách từ đó, PR trỏ **về nhánh chung**, không trỏ vào `main`. Xong cả thành phố mới có một PR vào `main`.

| Đợt | Task | Ai | Chờ gì |
|---|---|---|---|
| 1 | BAND-150 tách phần dùng chung | Local | Không |
| 1 | BAND-151 bản đồ và bốn bài học | Cloud 1 | Không |
| 1 | BAND-152 kịch bản thế giới 1 đến 4 | Cloud 2 | Không |
| 1 | BAND-153 kịch bản thế giới 6 đến 8 | Cloud 3 | Không |
| 2 | Chương 1, chương 3, chương 4 (cloud), phần còn lại của chương 2 (local) | | BAND-150 |
| 3 | Boss | | Chương 2 và 4 |

Đợt 2 và 3 có spec riêng, viết sau khi BAND-150 chốt chỗ nối.

## Luật chung

- Tiếng Anh trên GitHub, commit nhỏ. Không thêm package. Không chạy cả bộ test hay build ở máy owner, để CI chạy; chỉ chạy test của phần đã sửa.
- Chữ trên màn hình rất ít, không đoạn giải thích cách dùng, không hứa tính năng sắp có. Gọi là "Bu", không gọi "AI".
- Không màn nào cần AI trả tiền. Chỉ dùng máy tính ở bản này.
- **Giọng đọc:** agent không gọi Polly và không sửa `data/voices.json`. Câu chưa có giọng thì máy đọc tạm; ghi danh sách câu đó trong PR, điều phối tạo file một lần sau khi duyệt câu.
- File giọng ở trong repo (`frontend/public/journey/voice`). Chỉ `voiceUrl` được biết địa chỉ của chúng, để sau này dời đi chỉ sửa một chỗ.
- Mọi câu tiếng Anh mới phải tự nhiên và đúng ở mức B1. Câu đã có trong kịch bản thì giữ nguyên.
- `frontend/messages/*.json`: mỗi task chỉ thêm khoá trong nhóm của mình, không sắp xếp lại file.

## Chỗ nối chung: `logic/places.ts`

Đã có sẵn trên nhánh chung. Màn chơi xong thì gọi `finishPlace('play-2')`; mỗi câu ghép xong thì gọi `keepBuilt({ place, text, misses })`. Bản đồ và bài học đọc bằng `loadPlaces()`. Muốn đổi file này thì hỏi điều phối.

Đường dẫn: màn chơi `/journey/detective-town/play/1` đến `/4` và `/play/boss`; bài học `/journey/detective-town/lesson/1` đến `/4`; bản đồ `/journey/detective-town`. Quyền xem giữ như hai trang hiện có: chỉ admin, không có link dẫn vào.

## BAND-150: tách phần dùng chung

**Kết quả:** một agent khác thêm được một chương mới chỉ bằng thư mục mới và một dòng đăng ký, không sửa phần dùng chung.

- Phần dùng chung: đi lại, va chạm, camera, bút vẽ và vật liệu, thời tiết, bong bóng thoại, mục tiêu, thanh ghép câu, sổ tay, menu dừng, phim mở đầu, âm thanh, chữ nghĩa tiếng Việt, cửa sổ hẹp, lưu và chơi lại.
- Mỗi chương một thư mục riêng: bản đồ, người, lời thoại, luật chơi, mục tiêu, phim, màn kết, và phần lưu có khoá riêng theo chương.
- Màn Nam là chương 2, **chơi y như cũ**: cùng nhịp, lời, hình, tiếng và 60 khung hình. `/journey/detective-town/street` chuyển sang `/play/2`. Lưu cũ của màn Nam vẫn đọc được.
- Kiểu chơi dùng lại được, như nấp nhìn lưng người, rượt và rẽ, ghép câu có giờ, thì để ở phần dùng chung nếu tách được gọn. Không dựng sẵn cho thứ chưa ai cần.
- Gọi `finishPlace` và `keepBuilt` ở đúng chỗ.
- Có **một chương nhỏ làm mẫu chỉ trong test**, chứng minh thêm chương không phải sửa phần chung. Không đưa nó ra màn hình.
- Viết `frontend/src/features/journey/street/README.md`, dưới 120 dòng: cách thêm một chương, từng chỗ nối, và cách chơi thử bằng `[data-street]`.

**Đạt khi:** test cũ của màn Nam vẫn qua mà không đổi điều chúng kiểm; chơi từ phim tới màn kết không lỗi; README đủ để người chưa đọc code làm theo.

## BAND-151: bản đồ và bốn bài học

**Bản đồ**
- Chín chỗ trên ảnh đảo hiện có. Hình, màu, biểu tượng và vị trí lấy từ bản owner đã duyệt: `design/evidence/detective-town/map-places.html`. Nút tròn hồng có tay cầm, trang sách kem viền xanh, hình thoi đỏ sẫm có đầu lâu và quầng sáng.
- Chỗ đang chơi nổi bật nhất. Đã xong, mở được và còn khoá phân biệt được không chỉ bằng màu. Bu đứng ở chỗ hiện tại.
- Chỗ sau mở khi chỗ trước xong. Chương nào chưa có đường dẫn thì vẽ như còn khoá và không chặn chỗ sau. Có một danh sách ở một nơi, mỗi chương chỉ thêm một dòng.
- Trong 30 giây phải thấy: đang ở đâu, còn bao xa, làm gì tiếp. Một nút chính: chơi tiếp.
- Dùng được bằng bàn phím và trình đọc màn hình; giảm chuyển động thì đứng yên. Bản đồ và bài học chạy được cả trên điện thoại.

**Mỗi bài học, 3 đến 5 phút**
1. Một câu từ màn vừa chơi, với nhân vật đã nói nó. Ưu tiên câu người chơi ghép sai (`built` có `misses` lớn hơn 0); chưa chơi thì dùng câu trong kịch bản.
2. Quy tắc trong tối đa hai câu tiếng Việt, kèm một cặp ví dụ đối nhau.
3. Năm đến bảy bài tập, tăng dần, ít nhất ba kiểu, dùng lại `TaskView`. Câu lấy từ kịch bản 14 bài hoặc câu mới trong cùng câu chuyện. Không tiết lộ chuyện của chương sau, không nói thủ phạm.
4. Sáu đến tám từ đã gặp, có nghĩa và nghe được.
5. Kết thúc: gọi `finishPlace`, rồi về bản đồ.

- Sai thì nói ngắn vì sao và làm lại đúng câu đó. Câu ghép phải nhận mọi đáp án đúng.
- Không đụng vào `street/`. Chưa xoá 14 bài cũ: màn Nam còn đọc dữ liệu của bài 3. Chỉ là bản đồ không mở chúng nữa.

**Đạt khi:** có test cho thứ tự mở và cho đáp án của từng bài tập; ảnh chụp bản đồ ở ba trạng thái và một bài học, trên máy tính và điện thoại, nằm trong PR.

## BAND-152 và BAND-153: kịch bản bảy thế giới

Chỉ viết tài liệu, không viết code. Mỗi thế giới một file `docs/journey/b1/<số>-<tên>.md`, tiếng Việt, lời thoại tiếng Anh kèm nghĩa.

| Thế giới | Chuyện | Trò chính | Ngữ pháp | Từ vựng | Trọng tâm | Boss |
|---|---|---|---|---|---|---|
| 1. Con Dốc Của Bu | Xe chuyển nhà giao nhầm đồ của cả xóm | Nghe, đọc chỉ dẫn rồi đặt đúng chỗ, đúng nhà | Hiện tại đơn và tiếp diễn, giới từ, đại từ, hai tân ngữ | Đời sống, bạn bè | Nói | Vẹt Học Thuộc: hỏi bất ngờ, trả lời thuộc lòng là thua |
| 2. Đảo Ngược Thời Gian | Chuyến tàu kẹt trong một ngày lặp lại | Tìm việc gì xảy ra trước, xếp lại dòng thời gian | Quá khứ đơn và tiếp diễn, hiện tại hoàn thành, quá khứ hoàn thành | Đi lại | Đọc | Đồng Hồ Cát: đọc có giờ |
| 3. Chợ Khổng Lồ và Tí Hon | Cây đũa hỏng làm mọi món sai cỡ | Nói đúng cỡ thì món đồ đổi cỡ | Đếm được và không, mạo từ, so sánh, too và enough | Mua bán | Viết | Trang Giấy Trắng: viết thư phàn nàn |
| 4. Đảo Luật Lạ | Mỗi sáng đảo có một luật mới | Nghe luật rồi làm theo | Động từ khuyết thiếu, -ing và to, both, either, neither | Trò chơi, cảm xúc, sức khoẻ | Nghe | Ông Ồn: nghe luật giữa tiếng ồn |
| 6. Rừng Nếu Như | Mỗi lựa chọn làm khu rừng đổi khác | Truyện rẽ nhánh, *I wish* cho sửa lại một lựa chọn | Câu điều kiện 0, 1, 2, 3, wish | Thiên nhiên | Nói | Cây Chần Chừ: nói liền một phút |
| 7. Nhà Máy Lạ | Máy làm ra toàn đồ sai | Đọc sơ đồ, xếp lại dây chuyền | Bị động, have something done | Phát minh, xây dựng | Đọc | Máy Đổi Lời: cùng ý nhưng khác từ |
| 8. Đài Tương Lai | Đài phát tin của ngày mai, tin bị đảo lộn | Dự đoán, ghép tin thành bài | Các cách nói tương lai, từ nối | Học hành, công việc | Viết | Quái Lạc Đề: viết đúng câu hỏi |

Mỗi file có, theo thứ tự:
1. **Câu chuyện trong năm câu**, và sự thật phía sau. Mỗi thế giới kết bằng một mảnh vé tàu và một móc sang thế giới sau. Thế giới 4 dẫn vào Thành Phố Thám Tử; thế giới 6 bắt đầu từ hình cái cây sau mảnh vé thứ năm; thế giới 8 dẫn tới Nhà ga.
2. **Chín chỗ:** bốn chơi, bốn học, một boss, đúng khuôn ở trên.
3. **Mỗi màn chơi, 8 đến 12 phút:** nơi chốn đi lại được; mục tiêu từng đoạn; người chơi bấm gì và tiếng Anh làm thay đổi gì trong cảnh; thứ gây hồi hộp; làm sai thì sao và gỡ thế nào; mọi câu thoại; đáp án và các đáp án khác cũng đúng; câu móc cuối màn. Viết rõ kiểu chơi nào lấy lại từ màn Nam, kiểu nào mới.
4. **Mỗi bài học:** quy tắc, 5 đến 7 bài tập có đáp án, 6 đến 8 từ.
5. **Boss:** ba hoặc bốn hiệp, có rượt hoặc né, thua thì luyện lại đúng chỗ sai. Không cần AI.
6. **Nhân vật, nơi chốn, đồ vật**, và lời nhắc tạo ảnh bằng tiếng Anh cho owner: đảo, nhân vật có 3 nét mặt, bốn khung truyện mở đầu, boss. Trong ảnh không có chữ và không có Bu.

**Luật viết**
- Tiếng Anh là thứ làm câu chuyện đi tiếp. Nếu bỏ tiếng Anh mà màn vẫn chơi được thì viết lại màn đó.
- Hai màn liền nhau không cùng một kiểu hồi hộp. Mỗi thế giới có ít nhất một đoạn rượt, đua hoặc trốn.
- Trò phải dựng được bằng khối đơn giản trong Three.js, trong một khu cỡ 60 x 30 mét, tối đa năm nhân vật nói chuyện.
- Chuyện, ví dụ và bài tập tự viết, không lấy từ sách nào. Chuyện của bây giờ, người Việt thấy gần.
- Không ai là người xấu thật. Hài nhẹ.
- Thiếu thông tin thì chọn một cách và ghi vào mục "Cần điều phối xem" ở cuối file.

**Đạt khi:** tự đọc lại từng câu tiếng Anh; mỗi bài tập chỉ có đúng những đáp án đã ghi; mọi ngữ pháp trong bảng đều được dùng trong một màn chơi trước khi được dạy.

## Không làm trong đợt này

Lưu tiến độ trên máy chủ, mở cho người học, điện thoại cho màn 3D, dời file giọng ra ngoài repo, code của bảy thế giới kia.
