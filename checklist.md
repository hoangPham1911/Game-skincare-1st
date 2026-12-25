# Checklist làm game

Quy tắc: làm xong **và** test đạt mới tích. Cột "Đã test" ghi ngày và kết quả đo được. ⬜ là chưa xong hoặc chưa test đạt, ✅ là đã đạt. Mục nào test trượt thì để ⬜ và ghi lý do. Mục có chữ **(bạn thử)** là thứ máy không tự kiểm được, bạn tích giúp mình.

Chi tiết từng chặng nằm trong [kế hoạch](ke-hoach-game-phong-kham-da-lieu-3d.md).

## Đang ở đâu (25/12/2026)

**Chặng 1 đạt 25/32 mục.** Đã xuất lại [bản web](ban-choi-thu.html) sau khi cập nhật da, ngón tay đeo găng, kính lúp và phòng khám 3D. Cây vòng, máy hút theo vùng, khăn mát và mốc giữ 6 giây vẫn hoạt động. Bệnh nhân đã kêu đau khi nặn mạnh tay, có chữ hiện kèm, chờ bạn nghe thử. Các chặng sau chưa bắt đầu.

- Đưa chuột đến vùng muốn soi rồi bấm **L** để đổi giữa 2×, 4× và góc thường. Giữ chuột giữa để dịch vùng soi. **D** bật hoặc tắt đèn.
- Bấm **R** để xem phòng. Kéo để xoay và lăn chuột để đổi khoảng cách. Bấm đèn, khay dụng cụ hoặc ghế để tương tác. **Esc** quay lại ca đang xem hoặc tắt kính.
- Ảnh từ bản web gồm [cận cảnh găng](game/out/final/pinch.png), [kính 4× khi nặn](game/out/verify/contact.png), [cùng vị trí sau khi hút](game/out/verify/clean.png) và [phòng khám](game/out/final/clinic.png).
- Đã thử trên Edge với Intel UHD 770 ở hai mức đồ họa. Trên bản mặc định, lỗ đã hút sạch vẫn trống khi từ phòng quay về. Thanh công cụ nằm giữa hai cột ở 6 kích thước từ 1024×768 đến 1920×1080, cả tiếng Việt lẫn tiếng Anh. Việc đo tốc độ trong cửa sổ hiện trên màn hình vẫn chờ.

| Phần của chặng 1 | Đạt |
|---|---|
| Nền móng | 4/4 |
| Da | 2/4 |
| Thuốc | 3/4 |
| Nặn mụn | 6/9 |
| Từng ngày | 5/5 |
| Kết ca | 2/2 |
| Bản web chơi thử | 3/3 |
| Duyệt chặng 1 | 0/1 |

Bảy mục còn lại

- **Cần bạn trả lời:** cảm giác tay khi nặn, âm thanh, tiếng kêu có giống thật không.
- **Cần người xem kín:** da hơi trong, so ảnh với game Nhật.
- **Mình làm:** đo tốc độ trong cửa sổ thật. Đưa giọng kêu mới vào game: giọng đang có còn đơn giản, giọng mới đang làm. Cho bệnh nhân kêu cả khi tiêm, bắn laser và lột da.
- **Trước khi bán:** tra sổ đăng ký nhãn hiệu cho tên thuốc.

Đã chỉnh vân da, độ bóng theo vùng, đầu nhân nổi, nếp găng và độ lún dưới hai ngón. Cần người chơi đánh giá lại ở góc phóng to. Vỏ sẹo hơi bóng và mụn nước dị ứng hơi đều nhau vẫn để sau.

## Chặng 1. Mảng da mẫu: mũi và má

### Nền móng

| Xong | Việc | Test đạt khi | Đã test |
|---|---|---|---|
| ✅ | Khung dự án chạy được trong trình duyệt | Mở trang, không có lỗi nào trong console | 25/12/2026: mở bằng Edge, 0 lỗi, 136/136 test đạt |
| ✅ | Trình duyệt thử chạy bằng card đồ họa thật | Tên card đọc được là Intel UHD 770, không phải giả lập | 25/12/2026: đọc được "Intel UHD Graphics 770, Direct3D11" |
| ✅ | Hai ngôn ngữ Việt và Anh | Máy kiểm: không câu nào thiếu một trong hai bản | 25/12/2026: máy soát cả hai bản, không câu nào thiếu |
| ✅ | Đổi ngôn ngữ ngay trong game | Bấm nút, mọi chữ trên màn hình đổi theo, không phải tải lại | 25/12/2026: đổi qua lại giữa ca trên bản web, mọi chữ đổi theo |

### Da

| Xong | Việc | Test đạt khi | Đã test |
|---|---|---|---|
| ✅ | Khối mũi và má nhìn ra mũi người thật | Ảnh chụp ba góc, không gãy, không méo vân da | 25/12/2026: 3 bệnh nhân, 3 khuôn mặt, đã xem ảnh ba góc. Máy đo cả 3 lưới: không gãy, độ giãn vân da giữa 1,1 lần |
| ✅ | Lỗ chân lông sinh từ bảng dữ liệu | Mỗi lỗ có vị trí, kích thước, nhân riêng; nét ở khoảng cách 5 cm | 25/12/2026: 3.705 lỗ mỗi mặt, test đạt, ảnh ở khoảng cách 3,4 cm vẫn rõ |
| ⬜ | Da hơi trong, có lớp dầu bóng | Người kiểm xem ảnh không ghi nguồn và không gọi là nhựa | |
| ⬜ | Tốc độ | 95% khung hình kịp 60 Hz ở 720p, đo 60 giây trong cửa sổ thật | 25/12/2026: chưa đạt vì chưa đo được: cửa sổ thật bị cửa sổ khác che. Đo ẩn: 99% khung kịp ở 1366x768 và 1920x1080. Đã thêm phần tự hạ độ nét khi máy đuối |

### Thuốc

| Xong | Việc | Test đạt khi | Đã test |
|---|---|---|---|
| ✅ | Ảnh hộp, tuýp, lọ, vỉ thuốc giống ngoài đời | Đủ ảnh cho mọi thuốc bôi và thuốc uống, tổng dưới 2 MB | 25/12/2026: 22 ảnh thuốc, đã xem từng ảnh. Đã thêm ảnh khăn mát, tổng 30 ảnh, 0,6 MB |
| ✅ | Tên trên hộp khớp tên trong game, không in liều | Máy so từng hộp với cả hai ngôn ngữ | 25/12/2026: 3/3 test đạt |
| ✅ | Ảnh thuốc hiện trong khay đồ của game | Mở khay, mọi thuốc có ảnh, không giật | 25/12/2026: Bản trước có 29 món, tổng 0,6 MB, đổi khay khung lâu nhất 16,9 ms |
| ⬜ | Tên thuốc tự đặt không trùng thương hiệu có thật | Tra web, rồi nhờ người chuyên nhãn hiệu tra trước khi bán | 25/12/2026: đã tra web từng tên, đổi 3 tên bị trùng hoặc quá giống. Chưa tra sổ đăng ký nhãn hiệu |

### Nặn mụn

Theo dõi riêng trong [checklist bã nhờn và khoang chứa máy hút](checklist-ba-nhon-va-khoang-chua.md).

| Xong | Việc | Test đạt khi | Đã test |
|---|---|---|---|
| ✅ | Da lõm khi ấn, trắng đi rồi đỏ lại | Ảnh trước, trong và sau khi ấn khác nhau đúng thứ tự | 25/12/2026: 5 ảnh trong một lần ấn, đúng thứ tự |
| ✅ | Nhân mụn trồi ra khi ấn đúng lực và đúng góc | Lực vừa thì ra nhân, lực nhẹ thì không | 25/12/2026: test đạt, và chơi bằng chuột trên bản web: ấn nhẹ ra 0%, ấn đủ ra 95 tới 100% |
| ✅ | Ấn quá mạnh làm hỏng da | Lực quá mức tạo vết thương, ngày sau sưng viêm | 25/12/2026: test đạt, ảnh có bầm tím, sưng, mủ, rồi sẹo lõm |
| ✅ | Giữ lâu không chảy máu oan *(bạn góp ý)* | Giữ yên 6 giây với ngón tay, cây nặn và máy hút: 0 giọt máu. Đè rất lâu hoặc giật mạnh thì vẫn rách da | 25/12/2026: giữ yên 6 giây không chảy máu. Đè yên khoảng 9 tới 10 giây hoặc giật mạnh thì tay và cây nặn mới làm rách da, máy hút để lại vết bầm. Kim chích thì vẫn ra máu sau khoảng 0,8 giây |
| ✅ | Cây nặn vòng: vừa ấn vừa kéo *(bạn góp ý)* | Ấn yên thì nhân chỉ nhú lên, kéo vòng qua thì nhân ra. Chơi thử bằng chuột thật trên bản web | 25/12/2026 trên Edge, ấn yên lấy ra 0%, cả 5 lượt kéo đều lấy trọn ít nhất một nhân |
| ✅ | Mạnh tay quá thì bệnh nhân kêu đau *(bạn góp ý)* | Kêu trước khi chảy máu, càng mạnh kêu càng to, mỗi bệnh nhân một giọng, có chữ hiện kèm bằng hai ngôn ngữ | 25/12/2026: đo trên bản web, lần nào cũng kêu trước khi ra máu. Kêu đau to gấp khoảng 1,7 tới 2,5 lần kêu nhẹ, ba bệnh nhân ba độ cao giọng. Chữ hiện đúng ở cả tiếng Việt và tiếng Anh. Mới có khi nặn, hút và chích; tiêm, laser và lột da chưa kêu |
| ⬜ | Tiếng kêu nghe như người thật **(bạn thử)** | Bạn nghe và thấy giống ngoài đời | Giọng trong game còn đơn giản. Giọng mới đang làm, chưa đưa vào |
| ⬜ | Cảm giác tay khi nặn **(bạn thử)** | Bạn thấy đã tay | 25/12/2026: bạn báo ấn hơi lâu là chảy máu. Đã sửa, chờ bạn thử lại |
| ⬜ | Âm thanh **(bạn thử)** | Bạn thấy nghe thật | |

Máy hút và khăn mát đã thử trên Edge ngày 25/12/2026. Đã làm lại dáng bã ngắn có phình/eo/đuôi thuôn, độ bóng theo mảng, và dựng khoang chứa 3D trong suốt có gioăng, đường dẫn và lưới lọc. Thử lại trên ca Khoa ở cả hai mức đồ họa (`low` và `high`): [khoang trống](game/out/vacuum/empty-before.png), [đang hút](game/out/vacuum/inside.png), [sau 1 lượt](game/out/vacuum/after-one.png) và [sau nhiều lượt](game/out/vacuum/after-multi.png). Bã đi qua ống dẫn vào lưới và thành trong, giữ nguyên khi đổi dụng cụ, đổi kính hoặc vào phòng khám, và sạch lại khi bắt đầu ca mới. Trong lượt thử tiếng Việt (`play.mjs`), 23 lỗ đã hút sạch vẫn sạch sau khi lau và đổi dụng cụ. Khi sang ngày, bã có thể tích lại dần. Chờ bạn thử mục 11 trong [checklist bã nhờn và khoang chứa](checklist-ba-nhon-va-khoang-chua.md).

### Từng ngày

| Xong | Việc | Test đạt khi | Đã test |
|---|---|---|---|
| ✅ | Nút "Ngày tiếp theo" | Bấm một lần, da và số ngày đổi đúng một ngày | 25/12/2026: test đạt, đã bấm thử trên bản web |
| ✅ | Nút "Một tuần" | Kết quả giống hệt bấm bảy lần "Ngày tiếp theo" | 25/12/2026: test đạt |
| ✅ | Nút "Xem kết quả" | Tua tới lúc da ổn định hoặc phải cấp cứu, xem lại được mọi ngày bị tua | 25/12/2026: test đạt, đã bấm thử trên bản web |
| ✅ | Chữa tiếp ở giữa chừng | Dừng ngày bất kỳ, làm thêm một việc, các ngày sau thay đổi theo | 25/12/2026: test đạt |
| ✅ | Vết hỏng đi hết đường: sưng, tím, đen, loét, đóng vảy, sẹo | Ảnh từng ngày đúng thứ tự và đúng mốc trong dữ liệu y khoa | 25/12/2026: test đạt, đã xem ảnh 9 mốc từ ngày 0 tới ngày 200. Chưa có bác sĩ da liễu duyệt |

### Kết ca

| Xong | Việc | Test đạt khi | Đã test |
|---|---|---|---|
| ✅ | Màn kết ca chỉ ghi tên bệnh, tên đã đoán và số sao | Máy quét chữ: không có câu nào hướng dẫn chữa, không có liều | 25/12/2026: máy quét chữ cả hai ngôn ngữ, đã xem màn thật |
| ✅ | Câu miễn trừ | Hiện khi mở game lần đầu và ở màn kết ca, đủ hai ngôn ngữ | 25/12/2026: hiện ở lần mở đầu và ở màn kết ca, đủ hai ngôn ngữ |

### Bản web chơi thử

| Xong | Việc | Test đạt khi | Đã test |
|---|---|---|---|
| ✅ | Bản web mở được bằng một lần bấm | Bấm đúp một file, game mở trong trình duyệt | 25/12/2026: một file `ban-choi-thu.html` 5,4 MB, mở thẳng từ ổ đĩa bằng Edge, không cần mạng |
| ✅ | Chơi trọn một ca trên bản web | Từ ghi chú, nặn, bấm ngày, tới màn kết ca, không lỗi | 25/12/2026: máy chơi bằng chuột trọn một ca rồi sang bệnh nhân thứ hai, tiếng Việt và tiếng Anh, 0 lỗi. Chạy lại lúc 15:42 trên bản mới nhất, vẫn đạt |
| ✅ | Bạn chơi thử **(bạn thử)** | Bạn chơi hết một ca và cho ý kiến | 25/12/2026: bạn mở bản web và nhận xét "oke ổn đấy". Chưa nói riêng về độ giật, cảm giác nặn và âm thanh |

### Duyệt chặng 1

| Xong | Việc | Test đạt khi | Đã test |
|---|---|---|---|
| ⬜ | So ảnh với game Nhật **(bạn thử)** | Trong 5 người xem kín, đa số thấy da của mình thật ngang hoặc hơn | |

## Chặng 1b. Thử đóng gói

- [ ] Bản cài chạy riêng trên Windows, không cần trình duyệt
- [ ] Chơi trọn bằng tay cầm Xbox có rung **(bạn thử)**
- [ ] Mở được từ Steam, đo tốc độ lúc bật và tắt lớp phủ
- [ ] Thay ffmpeg mặc định và có trang ghi giấy phép các thư viện

## Chặng 2. Hai ca trọn vẹn

- [ ] Màn 1, mụn đầu đen: chơi từ ghi chú tới kết ca
- [ ] Màn 8, mụn nang: chơi từ ghi chú tới kết ca, tính cả lựa chọn chuyển bệnh viện
- [ ] Cả khuôn mặt, không chỉ mũi và má
- [ ] Đủ kho thuốc và dụng cụ trong kế hoạch
- [ ] Máy tự thử hàng loạt cách chữa để chắc chắn luôn có đường lấy 3 sao
- [ ] 10 người chơi thử, ít nhất 7 người hiểu vì sao da hỏng **(bạn thử)**

## Chặng 3. Trang Steam

- [ ] Hỏi luật sư về giấy phép phát hành và câu miễn trừ **(bạn làm)**
- [ ] Tài khoản Steamworks và phí 100 USD **(bạn làm)**
- [ ] Ít nhất 5 ảnh sạch và một trailer sạch
- [ ] Khai báo nội dung và phần AI làm

## Chặng 4. Demo

- [ ] Ba ca đầu, nút giảm mức độ máu và loét
- [ ] 30 người thử, phần lớn chơi hết **(bạn thử)**

## Chặng 5. Next Fest

- [ ] Đăng ký kỳ tháng 10/2027
- [ ] Demo ổn định, không văng

## Chặng 6. Phát hành

- [ ] Đủ 15 màn và chế độ tự do
- [ ] Soát lại toàn bộ chữ của hai ngôn ngữ
- [ ] Valve duyệt trang và bản game
