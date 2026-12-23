# Chặng 1: con hẻm và quán cà phê

Ngày 2026-12-22, task BAND-40. Owner đã duyệt hướng làm, chờ review PR. Nền chung ở [vision](2026-12-22-band-40-town-vision.md).

## 1. Vì sao làm

Spike đã trả lời được: đi lượn trong hẻm thấy thích, và muốn mở lại để nghe Maggie nói. Chặng 1 dựng chỗ thật để các chặng sau gắn vào: nói bằng mic (2), một tối ở quán (3), rủ bạn (4), hẻm riêng của từng người (5).

**Xong chặng 1 là khi:** mở BandUp, vào `/alley`, đi từ đầu hẻm tới sân giếng, rẽ vào ngách, vào quán, đứng sau quầy, ngồi xuống nhìn ra cửa sổ, và thấy đủ đẹp để muốn khoe.

## 2. Phạm vi

**Có**
- Hẻm chính đi bộ khoảng 30 giây (spike: 9 giây), một khúc cua, một ngách nhỏ, một sân giếng.
- Quán cà phê Mây: sân trước, trong nhà, quầy pha đứng được phía sau.
- Maggie và con mèo có mặt: nhìn theo, vẫy tay. Chưa nói chuyện.
- Bốn buổi trong ngày theo giờ thật, âm thanh, điều khiển như spike.
- Chữ giao diện có tiếng Việt và tiếng Anh.

**Không có ở chặng này**
- Mic, AI, lưu dữ liệu người chơi, chơi chung, lượt chơi theo nghề, công cụ tự xây.
- Điều khiển cảm ứng. Máy không có chuột và bàn phím sẽ thấy lời báo "cần máy tính".
- Mascot Bu, vì `design/system/mascot.md` chưa cho tạo hình mới.

**Phải tránh**
- Hẻm dài mà rỗng. Mỗi 5 giây đi bộ phải có một thứ đáng dừng lại.
- Đẹp hơn mà mất nét mực đã được duyệt.
- Làm nặng các trang khác của BandUp.

## 3. Phương án đã cân nhắc

| | Cách | Được | Mất |
|---|---|---|---|
| A | Viết code từng góc như spike | Nhanh lúc đầu | Hình và va chạm lệch nhau, chặng 5 phải làm lại |
| B | Dựng cả hẻm bằng Blender | Tự do hình khối | Thêm bước xuất file, phải gắn lại màu và mã từng món để có nét mực |
| **C** | **Bộ lắp ghép và bản đồ dữ liệu** | Hẻm của mỗi người sau này chỉ là một bản đồ khác | Lâu hơn A lúc đầu |

Owner duyệt **C**. Mỗi món là cả căn nhà, cái bàn hay cái cây, không phải khối vuông kiểu Minecraft. Blender chưa dùng ở chặng 1: chất vẽ tay đến từ cách tô nét khi hiển thị, không đến từ mô hình. Xét lại ở chặng 2 cho nhân vật cần cử chỉ và nét mặt.

## 4. Bản đồ

Đơn vị xấp xỉ mét. Hẻm chính dài khoảng 58, lòng hẻm rộng 3 đến 4. Đi bộ 1,9 mỗi giây. Kích thước đã chốt nằm ở [BAND-42](2026-12-23-band-42-town-kit-design.md#bản-đồ), sơ đồ dưới đây chỉ là ý ban đầu.

```text
        ▲ bậc thang cuối làng (có cổng khoá, nhìn xuyên qua được)
        │
   ┌────┴─────┐
   │ sân giếng│──── ngách nhỏ: dây phơi, chậu cây, chỗ mèo ngủ
   └────┬─────┘
        │  tường rêu, xe đạp dựng, cửa sổ có tiếng radio
        └───── khúc cua: tiệm hoa Nắng, cột điện
                    │
  quán Mây + sân ── ngã ba ── hiệu sách Dog-Ear (Maggie)
                    │
      góc phủ bạt ──┤── nhà số 24
                    │
        đầu hẻm: bánh mì Cô Ba, biển "Ngõ Bậc Thang"  ◄ bắt đầu
```

- Từ đầu hẻm nhìn thấy quán. Từ quán không thấy sân giếng. Từ sân giếng thấy bậc thang.
- Nhân vật bắt đầu ở đầu hẻm.
- Easter egg: con mèo đổi chỗ ngủ theo buổi, ô lò cò kêu thành nhạc (từ spike), radio trong cửa sổ.
- Góc phủ bạt giữ luật "mai mở" của spike. Chặng 1 chỉ để tấm bạt.

**Quán Mây, khoảng 11 x 8**

```text
  ┌───────────────────────────────┐
  │ kệ ly   máy pha   bồn   tủ lạnh│  ← đứng làm việc ở đây
  │ ═════════ quầy ═════════  lối │
  │  ghế cao                      │
  │ bàn 2   bàn 4      kệ sách    │
  │ [cửa sổ lớn nhìn ra hẻm] [cửa]│
  └───────────────────────────────┘
     sân trước: 3 bàn, giàn hoa giấy
```

- Lối vào sau quầy rộng ít nhất 1, để hai người tránh nhau được ở chặng 4.
- Quầy có bốn chỗ đứng có tên: nhận món, pha, bồn, đưa món. Chặng 1 chỉ đứng được. Chặng 3 gắn việc vào.
- Trong nhà vẫn là một nơi riêng, chuyển cảnh khi qua cửa. Cảnh ngoài cửa sổ dựng từ cùng bộ lắp ghép, nên khớp với hẻm.

## 5. Bộ lắp ghép

Mỗi món khai báo ba thứ ở cùng một chỗ:

1. **Hình:** hàm vẽ bằng bộ công cụ hiện có (hộp, trụ, khối tròn, ống, biển chữ).
2. **Khối chắn:** hình chữ nhật hoặc hình tròn, có chiều cao để camera cũng tránh.
3. **Chỗ dùng:** ghế, cửa, chỗ đứng, chỗ nhân vật đứng.

Bản đồ là danh sách:

```ts
{ piece: 'house', at: [-6, 12], turn: 1, seed: 41, options: { floors: 2, shop: 'cafe' } }
```

- `turn` quay theo góc vuông với món có khối chắn hình chữ nhật, để khối luôn khớp hình. Món nhỏ có khối chắn tròn (xe đẩy, bảng thực đơn, xe đạp) quay góc nào cũng được.
- `seed` riêng từng món. Thêm một chậu cây không làm nhà khác đổi dáng.
- Va chạm, chỗ ngồi, cửa và lời nhắc "E" đều suy ra từ danh sách này. Không gõ tay lần hai.
- Loại món và tuỳ chọn được TypeScript kiểm. Chưa cần kiểm khi chạy vì bản đồ nằm trong code. Chặng 5 đọc từ server thì mới thêm.

## 6. Nằm ở đâu trong BandUp

- Route `/alley`: `src/app/(public)/alley/page.tsx`. Chưa có link từ menu, chặn công cụ tìm kiếm, tới khi owner cho mở.
- Code ở `src/features/town/`: `engine/` (nét mực, trời, gộp hình, va chạm, âm thanh), `kit/` (các món), `maps/` (hẻm, quán), `components/`.
- Three.js và React Three Fiber chỉ tải ở route này.
- Dùng `@react-three/fiber` 9.8.2 trở lên. Bản 9.7.0 của spike không khai hỗ trợ React 19.3 mà BandUp đang dùng.
- Viết lại bằng TypeScript từ mẫu spike. Spike không vào main.
- Chữ giao diện nằm trong `messages/`. Chữ trên biển hiệu là hình vẽ, nằm trong bản đồ.
- Font Baloo 2 nạp qua `next/font`. Biển hiệu vẽ trên canvas nên phải dùng đúng tên font mà Next sinh ra và chờ font tải xong, nếu không chữ có dấu sẽ rơi về font khác.
- Cảnh 3D chỉ chạy ở trình duyệt. Không đọc `window`, `document`, `matchMedia` lúc nạp module, nếu không `build` sẽ lỗi.
- Rời `/alley` phải dọn sạch: bộ vẽ, âm thanh, khoá chuột, các bộ lắng nghe phím. Spike chỉ có một trang nên chưa từng thử việc này.

## 7. Giữ mượt khi hẻm to gấp ba

- Gộp hình theo từng khu, khu ngoài tầm nhìn không vẽ.
- Bóng đổ chỉ phủ quanh người chơi và vẽ lại khi đi sang vùng mới, vì spike chỉ phủ 26.
- Mục tiêu: từ 50 fps ở 1920x1080 trên máy owner, đo ở đầu hẻm, ngã ba, sân giếng, trong quán. Spike đo được 44 đến 58 ở các lần khác nhau, lúc máy đang bận khác nhau. Đo lại spike trong cùng điều kiện trước, lấy đó làm mốc.
- Mã nét: mỗi món có một số riêng để vẽ viền. Spike chỉ dùng được tới khoảng 2.000 và hẻm của nó đã dùng 1.153. BAND-41 nâng trần lên hơn 4 triệu, nên hẻm mới cứ cấp số tăng dần ([thiết kế nền 3D](2026-12-22-band-41-town-engine-design.md)).
- Máy yếu: tự giảm độ phân giải khi khung hình tụt.
- Máy không chạy được WebGL 2: hiện lời báo rõ, không để trang trắng.

## 8. Kiểm tra

- **Unit test trên bản đồ thật:** đi từ điểm bắt đầu tới được mọi ghế, cửa, chỗ đứng; không lọt ra ngoài; không có hai món chắn nhau ở cửa; khối chắn quay đúng theo `turn`.
- Thêm một món vào danh sách không đổi hình các món khác.
- `lint`, `check-types`, `test`, `build`, `test:smoke` có `/alley`.
- So kích thước tải của trang chủ trước và sau: không tăng.
- Xem trên trình duyệt đủ bốn buổi, chuột khoá thật, tab bị ẩn rồi quay lại, rời `/alley` sang trang khác rồi vào lại.
- Owner đi thử ở mỗi mốc.

## 9. Chia việc

Mỗi việc một task Kaneo, một nhánh, một PR.

| | Việc | Owner thử gì |
|---|---|---|
| 1 · BAND-41 | Nền trong Next: route, nét mực, trời, nhân vật, điều khiển, đo fps | Đi trên một mảnh sân trống, nét giống spike |
| 2 · BAND-42 | Bộ lắp ghép, bản đồ, va chạm tự suy ra, cả hẻm ở dạng khối trơn | **Đi hết hẻm khi chưa trang trí**, để chỉnh dài rộng lúc còn rẻ |
| 3 · BAND-43 | Trang trí hẻm | Có muốn dừng lại ngắm không |
| 4 · BAND-44 | Quán Mây trong và ngoài | Đứng sau quầy, ngồi nhìn ra cửa sổ |
| 5 · BAND-45 | Maggie, mèo, âm thanh, máy yếu, đo lại | Đi trọn một vòng |

3 và 4 làm sau 2, không phụ thuộc nhau.

## 10. Claude tự quyết, owner sửa nếu không ưng

- Đường dẫn `/alley`, không cần đăng nhập ở chặng 1 vì chưa có dữ liệu cá nhân.
- Trong quán là cảnh riêng, không liền mạch với hẻm.
- Chưa làm cảm ứng.
- Maggie chưa nói chuyện ở chặng 1. Bản nhớ lời vẫn nằm trong spike, chặng 2 làm lại với mic và lưu trên server.
