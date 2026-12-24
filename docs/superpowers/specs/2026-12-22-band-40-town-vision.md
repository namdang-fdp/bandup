# Hẻm Bậc Thang: vision

Ngày 2026-12-22, task BAND-40. Owner đã chốt vision. Đây chưa phải thiết kế chi tiết.

**Một câu:** bạn sống trong một con hẻm mà cả thế giới ghé qua, và quen dần từng người bằng tiếng Anh.

**Cảm giác phải giữ (lời owner):** yên bình, một thế giới được làm chính mình, giao tiếp thoải mái, đi lượn, khám phá ngõ hẻm, easter egg.

## Đã chốt

- **Bối cảnh Việt Nam.** Bắt đầu từ một con hẻm trong một làng nhỏ, rồi mở rộng map dần.
- **Tiếng Anh đến từ người ghé qua:** khách homestay, chủ hiệu sách người nước ngoài, dân làm việc từ xa. Người trong hẻm nói tiếng Việt và nhờ bạn dịch giúp với khách.
- **Thế giới mở, nhỏ và đặc.** Đi đâu cũng được.
- **Thế giới tự sáng tạo.** Không dựng theo bản đồ hay khu phố có thật, không dùng hình từ Google Maps hay Google Earth.
- **Tình huống chơi đầu tiên là quán cà phê** phục vụ khách nước ngoài. Yên bình, không đếm giờ, cái vui đến từ khách oái oăm.
- **Không có truyện chính.** Mỗi nhân vật có chuyện riêng, kể dần khi thân hơn, và nhớ điều bạn từng nói.
- **Lúc đang nói không ai sửa lỗi.** Về mở sổ tay mới xem câu hay hơn và từ còn thiếu.
- **Trời đổi theo giờ thật.**
- **Nhân vật đầu tiên là Maggie**, chủ Dog-Ear Books. Bản thử chưa dùng AI: Maggie hỏi, giữ lời bạn gõ và nhắc lại vào hôm sau.
- **Không có** xu, điểm, đếm giờ, thua cuộc.
- **Kỹ thuật:** React Three Fiber ngay trong web. Nét mực và màu phẳng, bảng màu của BandUp.

## Các chặng

Chặng 1 đã xong ([thiết kế](2026-12-22-band-40-town-stage-1-design.md)). Chặng 2 đã duyệt phần chơi, phần AI chờ owner chơi thử ([thiết kế](2026-12-24-band-70-town-talk-design.md)). Các chặng sau là thứ tự dự kiến, mỗi chặng có thiết kế riêng.

1. Hẻm và quán. 2. Khách biết nói, dùng mic. 3. Một tối ở quán. 4. Rủ bạn vào. 5. Hẻm của riêng mình, cá nhân hoá.

## Ý của owner, chưa thiết kế

- **Mỗi người một thành phố tự xây, mời bạn vào cùng làm gì đó.** Owner còn phân vân chuyện người thật vì khó kiểm soát hành vi, nên hướng đang nghĩ là chỉ người được mời mới vào.
- **Có cơ chế khuyến khích nói tiếng Anh.**
- **Túi mù theo lượt:** mỗi lượt xé một túi, nhận một nghề và một chuỗi việc phải nói chuyện để làm xong. Thiết kế ở chặng 3.
- Các tình huống khác: nấu ăn cho nhà hàng, đi chợ trả giá.

## Đề xuất của Claude, owner chưa duyệt

- Khu mới mở ra vì tò mò (theo con mèo, nghe tiếng nhạc, có người rủ), không vì đủ điểm hay đủ bậc.
- Thứ tự mở: hẻm, chợ sáng, bến sông, cánh đồng, rồi bậc thang cuối làng dẫn ra ngoài.
- Nhân vật tiếp theo: Tom (khách mới tới), Kenji (làm việc ở quán cà phê), cô Ba (bánh mì, nói tiếng Việt).
- Lý do quay lại mỗi ngày: nhân vật nhớ và hỏi tiếp chuyện hôm trước; mỗi ngày hẻm có một chuyện nhỏ; từ đến hạn ôn quay lại trong lời nhân vật. Không phạt khi nghỉ.
- Mỗi thứ mới xây hiện ra trong hẻm như một công trường phủ bạt rồi mới mở. Bản thử có một cái để owner cảm nhận.

## Kết quả spike

Owner thấy ổn, chưa thấy giật, và "hơi hơi muốn tự mở lại xem Maggie nói gì". Spike dừng sau vòng 4.

## Còn mở

- Người chơi nói với AI thì xin phép, lưu và xoá dữ liệu thế nào: đề xuất ở [thiết kế chặng 2, mục 9](2026-12-24-band-70-town-talk-design.md#9-riêng-tư).
