# Bã nhờn và khoang chứa của máy hút

Ngày 25/12/2026 · Thuộc phần [Nặn mụn](checklist.md#nặn-mụn) trong chặng 1. Theo dõi riêng, không tính vào 32 mục của chặng.

**Mục tiêu khi chơi** — Nhìn qua kính 2× và 4×, người chơi thấy bã nhú đúng từ miệng lỗ, co lại khi tách ra, đi qua ống và đọng trong khoang trong suốt trên máy. Qua nhiều lượt hút có thể nhận ra lượng bã tăng lên.

**Mốc so sánh** — Trước sửa là các sợi dài, sáng và cong giống nhau kiểu sợi mì; bã đi hết ống thì biến mất, thân máy chưa có khoang chứa. Đã chụp lại trên cùng vùng mũi của Khoa: [khoang trống](game/out/vacuum/empty-before.png), [đang hút 2×](game/out/vacuum/inside.png), [soi sát 4×](game/out/vacuum/macro-4x.png), [sau 1 lượt hút](game/out/vacuum/after-one.png), [sau nhiều lượt hút](game/out/vacuum/after-multi.png), [nặn tay 4×](game/out/vacuum/finger-4x.png) và [cây vòng 4×](game/out/vacuum/extractor-4x.png).

## 1. Hình dạng và chuyển động

- [x] **01 · Dáng bã.** Tạo các mẩu mềm ngắn, có phần phình, eo và đuôi thuôn. Thay đổi độ dài, bề ngang và độ cong theo từng lỗ. Phân biệt nhân có đầu sẫm với bã mềm. *(25/12/2026: `plugShape.js`, test tự động đạt và kiểm ảnh 2×/4×.)*
- [x] **02 · Màu và bề mặt.** Phối màu ngà, vàng nhạt và hổ phách với độ bóng thay đổi từng mảng. Soi ở 2× và 4×, bã vẫn có khối và không thành những vạch trắng đều. *(25/12/2026: `plugShape.js` + shader `plugs.js`, kiểm ảnh [2×](game/out/vacuum/inside.png) và [4×](game/out/vacuum/macro-4x.png).)*
- [x] **03 · Khi nặn.** Bã trồi dần theo lượng đã lấy. Lúc rời lỗ, bã co lại, cong nhẹ hoặc dính lên dụng cụ. Thử bằng tay và cây vòng. *(25/12/2026: test độ co khi rơi đạt; ảnh 4× [nặn tay](game/out/vacuum/finger-4x.png) và [cây vòng](game/out/vacuum/extractor-4x.png) trên ca Khoa.)*
- [x] **04 · Khi hút.** Bã mềm được kéo ở miệng ống, co thành mẩu khi tách và trôi vào máy với tốc độ khác nhau. Thử giữ, kéo, nghiêng và nhấc máy. Không xuyên thành ống hay chảy ngược ra da. *(25/12/2026: `vacuum.test.js` + `tools/vacuum.mjs` đạt, `outside: 0`, `onSkin: 0`, `vertices: 0` sau nhả chuột.)*

## 2. Khoang chứa trên máy

- [x] **05 · Cấu tạo.** Dựng khoang 3D trong suốt ngay sau đầu hút, có gioăng, đường dẫn và lưới lọc. Nhìn rõ được bên trong mà vẫn thấy vùng da đang thao tác. *(25/12/2026: cổ nối vát, 2 gioăng cao su trước/sau, ống dẫn trong, nắp hướng dòng, lưới kim loại dệt và vỏ khoang trong suốt trong `models.js`/`materials.js`, kiểm ảnh [khoang trống](game/out/vacuum/empty-before.png).)*
- [x] **06 · Bã vào khoang.** Theo dõi được đường đi từ miệng hút đến khoang. Bã gom thành mảng trên lưới hoặc thành trong, còn thấy khi đã nhả chuột. *(25/12/2026: `reservoir.js`, bã qua ống dẫn rồi bám thành mảng sáp trên lưới và chấm mỏng áp sát thành trong, còn nguyên sau nhả chuột.)*
- [x] **07 · Lượng tích lại.** Một lượt hút ít để lại ít bã hơn nhiều lượt hút thật. Lướt qua vùng đã sạch hoặc giữ máy trên vùng trống không làm khoang đầy thêm. Bã rơi trên da được hút vào đúng một lần. *(25/12/2026: 1 lượt `6,17` / 13 mảng so với nhiều lượt `20,63–30,66` / 60–74 mảng; vùng trống và vùng sạch tăng `0`; bã rơi hút đúng 1 lần.)*
- [x] **08 · Giữ trạng thái.** Đổi dụng cụ, đổi kính, ra phòng khám rồi quay lại vẫn thấy bã đã hút. Bắt đầu ca mới với khoang sạch. Khi nhiều bã, giới hạn phần hiển thị trong khoang và vẫn cho phép chơi tiếp. *(25/12/2026: kiểm trên Edge khi đổi `1`/`2`/`4`, đổi kính `L`, vào phòng `R`/`Esc`, bắt đầu ca mới sạch khoang; test 500 nhân giữ `maxRadius < 0,42 cm` và `wallCount <= 44`.)*

## 3. Kiểm tra và bàn giao

- [x] **09 · Không làm thay đổi luật chơi.** Giữ mốc 6 giây, mức lực, lượng bã còn lại ở từng lỗ và cơ chế sang ngày. Kiểm tra khi đổi dụng cụ giữa lượt, lau khăn và hút lại. *(25/12/2026: 130/130 test Node đạt; `play.mjs` trên bản HTML: giữ máy hút 6 giây `overshoot: 0`, 23 lỗ sạch giữ nguyên sau khăn mát và đổi dụng cụ; `exam.mjs` đạt.)*
- [x] **10 · Bản chơi thử.** Chạy bộ test tự động, thử bản HTML ngoại tuyến trên Edge ở hai mức đồ họa. Chụp cùng vùng mũi của Khoa khi khoang trống, đang hút và đã có bã. *(25/12/2026: đã xuất lại [ban-choi-thu.html](ban-choi-thu.html) 5,4 MB; chạy `tools/vacuum.mjs` đạt ở cả hai mức `low` và `high` trên Intel UHD 770, 0 lỗi.)*
- [ ] **11 · Bạn thử.** Ở góc thường và khi soi sát, bã còn giống sợi mì không? Có nhìn ra bã đi vào và tích lại trong khoang không?

Chỉ đánh dấu khi đã có kết quả kiểm tra. Phần cảm nhận của người chơi để bạn đánh giá riêng. Đợt này giữ nguyên bố cục giao diện và để việc tổ chức lại code cho sau.
