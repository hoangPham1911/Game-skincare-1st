# Kế hoạch game phòng khám da liễu 3D

Bản 3, ngày 25/12/2026. Bản này bỏ bước lên phác đồ, cho người chơi tự đoán bệnh và chữa tùy ý, và đổi từ Unreal sang Three.js. Bạn đã duyệt hướng này ngày 25/12/2026. Chỗ nào ghi "(đề xuất)" là phần mình tự thêm, đổi lúc nào cũng được. Bản cũ nằm ở [bản 2](ke-hoach-game-phong-kham-da-lieu-3d-ban-2.md).

## 1. Tóm tắt

Bệnh nhân ngồi vào ghế với một làn da có vấn đề. Người chơi tự nhìn, tự đoán bệnh, rồi làm bất cứ gì họ muốn: nặn, bôi, uống, tiêm, lột da, chiếu laser. Sau đó họ bấm từng ngày để xem da lành lại hay hỏng đi, đúng như ngoài đời.

Ba điều làm nên game này:

1. **Không ai mách.** Game không báo đúng sai trong lúc chơi. Hậu quả trên da là câu trả lời.
2. **Hậu quả thật.** Dị ứng, sưng phù, lở loét, hoại tử và sẹo xuất hiện đúng kiểu và đúng thời điểm.
3. **Đoán rồi mới biết.** Hết ca, game chỉ hiện tên bệnh. Không có hướng dẫn chữa.

## 2. Một ca diễn ra thế nào

| Bước | Người chơi làm gì |
|---|---|
| 1. Bệnh nhân vào | Đọc tờ ghi chú trên bàn, nghe bệnh nhân kể vài câu |
| 2. Nhìn và đoán | Xoay mặt, phóng to, dùng kính lúp và đèn soi |
| 3. Chữa | Dùng bất cứ thuốc hay dụng cụ nào, ở bất cứ đâu trên mặt |
| 4. Ghi tên bệnh | Chọn tên bệnh mình đoán vào hồ sơ, trước khi bấm sang ngày đầu tiên (đề xuất) |
| 5. Xem từng ngày | Bấm từng ngày, dừng lại chữa tiếp lúc nào cũng được, hoặc bấm nhảy thẳng tới kết quả |
| 6. Kết ca | Xem số sao và tên bệnh thật |

**Tờ ghi chú luôn hiện đủ** những gì ảnh hưởng tới lựa chọn: tuổi, dị ứng, có thai, thuốc đang dùng, bệnh nền, từng bị sẹo lồi, từng bôi kem trộn. Ví dụ: "Dị ứng penicillin" hoặc "Đang có thai 4 tháng". Game không giấu dị ứng để bẫy người chơi.

**Mỗi món thuốc có nhãn như hộp thật** (đề xuất): hoạt chất, loại thuốc và chất có thể gây dị ứng. Nhãn không ghi liều, cách dùng hay chữa bệnh gì. Ai chịu đọc nhãn sẽ có lợi, còn game thì không nhắc.

### Hai ngôn ngữ

Game có đủ tiếng Việt và tiếng Anh, đổi được bất cứ lúc nào ngay trong game. Áp dụng cho giao diện, lời bệnh nhân, tờ ghi chú, nhãn thuốc và tên bệnh. Chữ để riêng khỏi code, và máy tự kiểm để không câu nào thiếu một trong hai bản.

### Điều khiển trên PC

| Thao tác | Chuột và bàn phím | Tay cầm |
|---|---|---|
| Di chuyển dụng cụ | Di chuột | Cần trái |
| Tăng lực | Giữ chuột trái, thả đúng lúc | Cò phải |
| Nghiêng dụng cụ | Giữ chuột phải và kéo | Cần phải |
| Xoay mặt bệnh nhân | Giữ chuột giữa và kéo | Giữ cò trái và gạt cần phải |
| Phóng to | Lăn chuột | Hai nút vai |
| Đổi dụng cụ | Phím số hoặc khay đồ | Vòng chọn |

## 3. Chữa tùy ý và hậu quả

### Người chơi có gì trong tay

Tất cả mở sẵn từ màn 1. Game khó dần nhờ bệnh, không nhờ khóa đồ (đề xuất).

- **Dụng cụ:** khăn ấm, cây nặn, nhíp, kim chích, máy hút, dung dịch sát khuẩn, bông gạc.
- **Bôi:** sữa rửa mặt, BHA, BPO, retinoid, azelaic acid, kháng sinh, kháng nấm, kháng virus, corticoid, hydroquinone, kem trộn không nhãn, dưỡng ẩm, chống nắng.
- **Uống:** kháng sinh, kháng nấm, kháng virus, isotretinoin, thuốc dị ứng.
- **Thủ thuật:** tiêm corticoid, tiêm filler, lột da nhẹ đến sâu, laser, đèn LED.
- **Chuyển bệnh viện:** luôn có sẵn, và là lựa chọn đúng ở vài ca khó.

Mỗi loại thuốc chọn được "dùng một lần" hoặc "cho về dùng mỗi ngày" (đề xuất), vì nhiều thuốc bôi phải dùng vài tuần mới có tác dụng. Game dùng tên hoạt chất và thương hiệu tự nghĩ ra.

### Giới hạn duy nhất (đề xuất)

- Bệnh nhân là nhân vật hư cấu từ 18 tuổi trở lên. Không có nội dung tình dục.
- Ca nguy kịch thì xe cấp cứu tới và ca kết thúc. Không có cảnh chết.
- Không tặng thành tựu cho việc phá mặt bệnh nhân. Vẫn làm được, chỉ là game không cổ vũ.
- Game không hiện liều tiêm, độ sâu kim hay cách pha acid mạnh. Chỉ cho thấy hậu quả.

### Làm sai thì chuyện gì xảy ra

Các mốc là ngày thật. "Nguồn không nêu" nghĩa là chưa tìm được số đáng tin, lúc làm mình sẽ tự ước lượng và đánh dấu lại.

| Hậu quả | Do đâu | Diễn biến trên mặt | Để lại gì |
|---|---|---|---|
| Kích ứng ([DermNet](https://dermnetnz.org/topics/irritant-contact-dermatitis)) | Bôi quá nhiều retinoid, acid, BPO | Đỏ rát đúng chỗ bôi, khô nứt, bong; nặng thì phồng rộp. Số ngày: nguồn không nêu | Thâm, rõ hơn ở da sẫm màu |
| Dị ứng tiếp xúc ([DermNet](https://dermnetnz.org/topics/allergic-contact-dermatitis)) | Hương liệu, chất bảo quản, kháng sinh bôi, thuốc nhuộm | Sau 24 đến 72 giờ: đỏ, rất ngứa, sưng, mụn nước rỉ dịch, có thể sưng mí mắt. Lắng dần sau vài ngày nếu ngừng | Thường dị ứng chất đó suốt đời |
| Sốc phản vệ ([NHS](https://www.nhs.uk/conditions/anaphylaxis/)) | Dùng thuốc bệnh nhân đã ghi là dị ứng | Rất nhanh: sưng môi, lưỡi, họng, khó thở, choáng. Phải cấp cứu ngay | Nguy hiểm tính mạng |
| Da hỏng vì corticoid bôi ([DermNet](https://dermnetnz.org/topics/topical-corticosteroid-withdrawal)) | Bôi lâu lên mặt, kem trộn | Lúc bôi nhìn vẫn ổn. Ngừng thì đỏ rực, nóng rát, sưng, rỉ dịch, thường sau vài ngày | 77% hồi phục sau 3 tháng, số ít kéo tới 5 năm |
| Lõm da sau tiêm corticoid ([DermNet](https://dermnetnz.org/topics/intralesional-steroid-injection)) | Tiêm vào nốt mụn, kể cả một lần | Nốt xẹp trong 48 đến 72 giờ, nhưng vài tuần sau da lõm xuống, có mảng trắng | Có thể vĩnh viễn |
| Hoại tử do filler ([FDA](https://www.fda.gov/medical-devices/aesthetic-cosmetic-devices/dermal-fillers-soft-tissue-fillers)) | Filler lọt vào mạch máu, nhất là ở mũi và giữa hai lông mày | Ngay lúc tiêm: đau, da trắng bệch. 1 đến 3 ngày: vân tím. Khoảng ngày 3: mụn mủ nhỏ. Ngày 5 đến 10: da đen, loét (*) | Sẹo, mất mô, có thể mù hoặc đột quỵ |
| Lột da quá tay ([DermNet](https://dermnetnz.org/topics/chemical-peels)) | Acid quá mạnh, cạy vảy sau lột | Lột nông: hết đỏ trong 48 giờ. Lột trung bình: sưng, đóng vảy khoảng 1 tuần. Quá tay: nhiễm trùng, da loang màu | Sẹo có thể vĩnh viễn |
| Bỏng laser ([StatPearls](https://www.ncbi.nlm.nih.gov/books/NBK532248/)) | Năng lượng quá cao, da sẫm màu | Phồng rộp, đóng vảy, rồi sạm hoặc trắng loang trong vài tháng (*) | Có thể mất sắc tố vĩnh viễn |
| Nhiễm trùng lan rộng ([NHS](https://www.nhs.uk/conditions/cellulitis/)) | Nặn, dụng cụ bẩn | Đỏ, nóng, đau lan ra, sốt. Có kháng sinh thì đỡ từ ngày 2 đến 3, ca nhẹ khỏi sau 7 đến 10 ngày | Áp xe, sẹo |
| Nhiễm trùng lan ra sau mắt ([Cleveland Clinic](https://my.clevelandclinic.org/health/diseases/23520-cavernous-sinus-thrombosis)) | Nhiễm trùng ở mặt không được chữa. Rất hiếm | Sau 5 đến 10 ngày: đau đầu dữ, sốt, mắt sưng và lồi ra. Phải cấp cứu | Hại mắt, có thể tử vong |
| Herpes lan rộng ([DermNet](https://dermnetnz.org/topics/eczema-herpeticum)) | Virus herpes trên nền chàm hoặc da đang tổn thương | Từng chùm mụn nước giống nhau, mọc thêm trong 7 đến 10 ngày, vỡ và đóng vảy. Phải khám ngay | Lành sau 2 đến 6 tuần, có thể để sẹo |
| Nấm bị corticoid che ([DermNet](https://dermnetnz.org/topics/tinea-incognito)) | Bôi corticoid lên nấm da | Bớt ngứa nên tưởng khỏi, nhưng mảng lan rộng và nổi mụn mủ | Da mỏng, giãn mạch |
| Phản ứng thuốc nặng SJS/TEN ([DermNet](https://dermnetnz.org/topics/stevens-johnson-syndrome-toxic-epidermal-necrolysis)) | Một số thuốc uống. Rất hiếm | Vài ngày đến 1 tháng sau khi uống: sốt như cúm, rồi ban đau, phồng rộp, tuột da từng mảng. Phải cấp cứu | Sẹo, hại mắt, có thể tử vong |
| Thâm và sẹo ([DermNet](https://dermnetnz.org/topics/keloid-and-hypertrophic-scar)) | Mọi tổn thương sâu | Thâm phẳng mờ dần. Sẹo gồ nổi sau vài tuần. Sẹo lồi sau nhiều tháng, lan khỏi vết cũ | Sẹo lồi và sẹo rỗ thường không tự hết |

(*) Các mốc này mới đọc qua phần tóm tắt của bài nghiên cứu, chưa mở được bài gốc để kiểm lại.

### Máy tính theo dõi gì trên da

- **Từng nốt:** loại, độ sâu, mức viêm, mủ, còn nhân hay không.
- **Từng vùng mặt:** dầu, đỏ, sưng phù, hàng rào da, nhiễm trùng, vết loét, sắc tố, sẹo.
- **Toàn thân:** dị ứng, sốt, thuốc đang uống.

Hình trên mặt được vẽ từ các số này, nên cùng một lỗi ở hai bệnh nhân khác nhau sẽ ra kết quả khác nhau.

## 4. 15 màn, khó dần

Độ khó tăng vì bệnh càng lúc càng giống bệnh khác, và cách xử lý theo bản năng càng lúc càng sai.

Bảng này là tài liệu nội bộ để lập trình da phản ứng cho đúng. Người chơi không thấy cột "Cách xử lý đúng" ở bất cứ đâu trong game.

| Màn | Bệnh | Nhìn thấy gì | Dễ nhầm với | Làm theo bản năng thì sao | Cách xử lý đúng |
|---|---|---|---|---|---|
| 1 | [Mụn đầu đen](https://dermnetnz.org/topics/comedonal-acne) | Nốt hơi gồ, chấm đen ở giữa | Sợi bã nhờn | Nặn mạnh: vỡ nang lông, thành nốt viêm, có thể để sẹo | BHA, BPO hoặc retinoid; lấy nhân bằng dụng cụ vô khuẩn |
| 2 | [Mụn viêm](https://dermnetnz.org/topics/acne-vulgaris) | Nốt đỏ, nốt có mủ, to nhỏ lẫn lộn | Mụn nấm, trứng cá đỏ | Nặn: viêm sâu hơn, thâm, sẹo | BPO, retinoid; nặng thì đi khám |
| 3 | [Sợi bã nhờn](https://my.clevelandclinic.org/health/body/24571-sebaceous-filaments) | Rất nhiều chấm phẳng, xám hoặc vàng nhạt ở mũi | Mụn đầu đen | Nặn: đầy lại trong vòng 30 ngày, da bị tổn thương | Để yên, đây là da bình thường; BHA cho bớt lộ |
| 4 | [Mụn ẩn](https://dermnetnz.org/topics/comedonal-acne) | Nốt nhỏ cùng màu da ở trán, cằm | Mụn nấm | Nặn: thành nốt viêm. Bôi thêm kem dày: thêm nhân | Retinoid, BHA, kiên trì vài tuần đến vài tháng |
| 5 | [Viêm da tiết bã](https://dermnetnz.org/topics/seborrhoeic-dermatitis) | Mảng hồng có vảy ở lông mày, rãnh mũi | Nấm da, trứng cá đỏ | Bôi corticoid mạnh lâu ngày: da mỏng, giãn mạch | Kem kháng nấm 2 đến 4 tuần |
| 6 | [Chốc](https://dermnetnz.org/topics/impetigo) | Vảy vàng như mật ong | Herpes môi | Cạy vảy: lan sang chỗ khác và lây người khác | Sát khuẩn hoặc kháng sinh; coi như còn lây tới khi chữa đủ 48 giờ |
| 7 | [Herpes môi](https://dermnetnz.org/topics/herpes-simplex) | Chùm mụn nước nhỏ sát môi, rát | Mụn, chốc | Nặn như mụn: vỡ ra, dễ lây (*) | Thuốc kháng virus sớm; thường lành sau 7 đến 10 ngày |
| 8 | [Mụn nang](https://dermnetnz.org/topics/nodulocystic-acne) | Cục to, đỏ, đau, nằm sâu | Nhọt | Nặn: viêm bị đẩy sâu, sẹo. Tiêm: xẹp nhanh nhưng có thể lõm da | Đi khám sớm, thường cần thuốc kê đơn |
| 9 | [Trứng cá đỏ](https://dermnetnz.org/topics/rosacea) | Đỏ dai dẳng giữa mặt, mạch máu nhỏ | Mụn viêm, lupus | Bôi corticoid: bệnh nặng hơn, ngừng thì bùng lên | Chống nắng, tránh thứ làm bừng đỏ, thuốc bôi kê đơn |
| 10 | [Mụn nấm](https://dermnetnz.org/topics/malassezia-folliculitis) | Nốt nhỏ giống hệt nhau, ngứa, ở trán | Mụn viêm | Dùng kháng sinh: không đỡ, có thể lan thêm | Thuốc kháng nấm; bệnh hay tái phát |
| 11 | [Viêm da quanh miệng](https://dermnetnz.org/topics/periorificial-dermatitis) | Nốt rất nhỏ quanh miệng, chừa viền sát môi | Mụn viêm, trứng cá đỏ | Bôi corticoid: tưởng đỡ nhưng kéo dài | Ngừng mỹ phẩm, khám để ngừng corticoid; thường 4 đến 8 tuần |
| 12 | [Nấm da đã bôi corticoid](https://dermnetnz.org/topics/tinea-faciei) | Mảng lệch một bên, bờ mờ, có mụn mủ | Chàm | Bôi thêm corticoid: lan rộng, mất hình tròn | Ngừng corticoid, cạo vảy soi nấm, thuốc kháng nấm |
| 13 | [Da hỏng vì kem trộn](https://dermnetnz.org/topics/topical-corticosteroid-withdrawal) | Đỏ khắp mặt, chừa mũi và quanh miệng | Dị ứng, trứng cá đỏ | Bôi lại kem cũ: dịu nhanh rồi lại bùng | Ngừng dưới sự theo dõi của bác sĩ |
| 14 | [Viêm quầng](https://dermnetnz.org/topics/erysipelas) | Mảng đỏ tươi, nóng, đau, bờ rõ, kèm sốt | Dị ứng, mụn nang | Chờ xem hoặc nặn: nhiễm trùng có thể vào máu | Đi khám ngay, kháng sinh |
| 15 | [Ung thư da tế bào đáy](https://dermnetnz.org/topics/basal-cell-carcinoma) | Nốt bóng như ngọc trai, chảy máu rồi loét lại | Mụn lì | Nặn hoặc đốt: chảy máu, khối u vẫn còn | Khám, sinh thiết, phẫu thuật |

(*) Phần hậu quả ở dòng này là kiến thức chung, chưa có nguồn.

Kích ứng, dị ứng và thâm đã xuất hiện như hậu quả nên chưa cần làm màn riêng. Nám để lại cho bản cập nhật.

**Chơi lại không bị nhàm:** mỗi màn có 2 đến 3 bệnh nhân khác nhau về mức độ, màu da và ghi chú. Mức khác nhau đủ để cách chữa đúng cũng phải đổi theo.

**Chế độ tự do:** chọn bất kỳ bệnh nhân nào và làm gì tùy thích, không chấm sao.

## 5. Xem từng ngày

- Ba nút: "Ngày tiếp theo", "Một tuần" và "Xem kết quả". Ngày trong game là ngày thật, để da diễn biến giống ngoài đời.
- "Xem kết quả" tua nhanh tới lúc da ổn định hẳn, hoặc tới lúc phải đi cấp cứu. Các ngày bị tua qua vẫn được tính đủ và xem lại được trên thanh thời gian, nên không ai mất đoạn nào vì bấm tua.
- Thanh thời gian cho xem lại các ngày cũ và so với ngày đầu.
- Dừng ở ngày nào cũng chữa tiếp được. Các ngày sau tính lại theo việc vừa làm.
- Mỗi ngày bệnh nhân nói một câu: ngứa, rát, đau, sốt. Đây là manh mối, không phải lời khuyên.

## 6. Chấm sao

**Qua màn khi** da đạt mức mục tiêu, hoặc chuyển viện đúng ở những ca cần chuyển. Gây ca cấp cứu thì 0 sao.

| Sao | Đạt khi |
|---|---|
| Chi phí | Tổng tiền bệnh nhân trả không vượt mức chuẩn của màn |
| Hồi phục | Số ngày hồi phục không vượt mức chuẩn |
| Đoán đúng | Ghi đúng tên bệnh trước khi bấm sang ngày đầu tiên (đề xuất, thay cho sao "lên phác đồ nhanh") |

Ba sao phải đạt trong cùng một lượt, không gom từ nhiều lượt. Mức chuẩn của từng màn do máy tự tính bằng cách thử hàng loạt cách chữa, để chắc chắn luôn có đường lấy đủ 3 sao.

## 7. Kết ca chỉ ghi tên bệnh

Màn kết ca hiện đúng ba thứ: tên bệnh thật, tên bệnh người chơi đã đoán, và số sao. Game không giải thích cách chữa, không nói nên dùng hay tránh thuốc gì, và không có trang kiến thức nào trong menu. Lý do: tránh việc người chơi tin game, làm theo rồi kiện.

- **Câu miễn trừ** hiện khi mở game lần đầu và ở màn kết ca, bằng cả hai ngôn ngữ: "Đây là game giải trí, bệnh nhân là hư cấu. Game không phải lời khuyên y tế. Da bạn có vấn đề thì hãy gặp bác sĩ." (đề xuất)
- **Trang Steam và trailer** không được nói game giúp chữa da, học skincare hay tự chẩn đoán.
- **Câu miễn trừ không chặn được hết rủi ro.** Nhờ luật sư đọc lại câu này và trang Steam trước khi bán, cùng lúc hỏi về giấy phép.

Dữ liệu y khoa vẫn dùng ở bên trong để da phản ứng cho giống thật. Nó lấy từ DermNet, NHS, AAD, FDA và vài nguồn khác, nằm ở [benh-da-va-bien-chung.json](nghien-cuu/benh-da-va-bien-chung.json), kèm danh sách chỗ cần sửa.

## 8. Đối thủ

| Game | Nền tảng và giá | Có gì |
|---|---|---|
| [Game Nhật trong ảnh tham khảo](https://oichikonnyaku.com/hanakakusen/) | Web, miễn phí. Tác giả báo ngày 20/12/2026 là đang làm bản Steam | 3D rất thật, 14 dụng cụ, có tiếng Việt |
| [Pimple Pop](https://store.steampowered.com/app/5502130/Pimple_Pop/) | Steam, 0,99 USD, ra 14/12/2026 | 3D, 21 màn, chấm 3 sao theo độ khéo tay |
| [Pore Cleaning Simulator](https://store.steampowered.com/app/4876150/Pore_Cleaning_Simulator/) | Steam, 0,99 USD, ra 12/7/2026 | 3D, gắp nhân mụn bằng nhíp |
| [Pore Panic](https://store.steampowered.com/app/5240380/Pore_Panic/) | Steam, 5,99 USD, ra 5/10/2026 | 2D, căn lực nặn |

Nặn mụn 3D đã có người làm, nên đừng bán game bằng cảnh nặn. Mình chưa tìm thấy game nào trên Steam cho tự đoán bệnh da, chữa sai và xem hậu quả từng ngày. Đó là thứ phải có trong trailer đầu tiên.

Không sao chép tên, giao diện, hình ảnh hay mã nguồn của game Nhật. Mã của họ ai cũng đọc được trên trình duyệt, nên shader da phải tự viết từ tài liệu công khai.

## 9. Công nghệ

**Chọn Three.js, đóng gói thành game PC bằng Electron.** Lý do:

- **Chạy được trên máy của bạn.** Máy chỉ có đồ họa tích hợp Intel UHD 770 và 16 GB RAM. Muốn đạt 60 khung hình/giây thì mỗi khung phải vẽ xong trong 16,7 ms. Game Nhật tham khảo, đo trên chính máy này ở gần 1080p, cần 12 đến 13 ms khi phóng sát và 16 đến 17 ms khi nhìn cả mặt. Đây là thời gian card đồ họa vẽ, chưa phải tốc độ thật hiện trên màn hình.
- **Mình làm được trọn vẹn.** Toàn bộ dự án là file chữ. Mình tự viết, tự chụp ảnh màn hình và tự đo tốc độ.
- **Đã có game làm da cận cảnh bằng nó.** Game Nhật trong ảnh tham khảo cũng dùng Three.js. Phóng thật sát thì da của họ vẫn hơi giống nhựa, nên game đó chưa chứng minh được là da sẽ giống hệt thật.

| | Three.js (chọn) | Godot 4.8 (dự phòng) | Unity 6.7 | Unreal 5.9 |
|---|---|---|---|---|
| Trên máy này | Đã đo, đủ nhanh nếu tiết kiệm | Nhẹ, chưa đo với da thật | Chưa đo | Quá nặng: Epic khuyến nghị 32 GB RAM và card 8 GB |
| Da thật | Tự viết shader | Có sẵn một phần | Tự viết shader | Có sẵn, đẹp nhất |
| Lên Steam | Được, nhưng ít tiền lệ | Tốt | Tốt nhất | Tốt |
| Phí bản quyền | Không | Không | Miễn phí dưới 200.000 USD/năm | 5% phần trên 1 triệu USD |

Điểm yếu là khâu lên Steam. Chưa thấy game 3D trả phí nào làm theo cách này mà bán chạy. Lớp phủ Steam (bảng hiện ra khi bấm Shift+Tab) trong Electron còn lỗi: [một thư viện](https://github.com/ArtyProf/steamworks-ffi-node/issues/64) có thể ghìm game ở khoảng 30 khung hình/giây, [thư viện kia](https://github.com/ceifa/steamworks.js/issues/95) để lại cửa sổ ma khi Alt+Tab. Mình định phát hành không gắn lớp phủ, chỉ bật khi đo thấy ổn. Đổi lại, tay cầm không phải Xbox có thể không chạy.

Vì vậy chặng 1b thử riêng khâu này. Luật chơi và dữ liệu da để tách khỏi phần hình, nên nếu hỏng vẫn chuyển sang Godot được, miễn là đổi trước chặng 2. Toàn bộ số đo và phản biện nằm ở [so-sanh-engine.json](nghien-cuu/so-sanh-engine.json).

**Làm da cho thật:**

1. Lỗ chân lông sinh từ một bảng dữ liệu, mỗi dòng là một lỗ có nhân bên trong, nên lỗ nào cũng nặn được.
2. Da hơi trong, ửng đỏ ở vùng mỏng, có lớp dầu bóng không đều.
3. Da lõm khi ấn, trắng đi rồi đỏ lại.
4. Sưng phù làm biến dạng khuôn mặt. Loét, vảy và sẹo là các lớp riêng, đậm nhạt theo ngày.
5. Âm thanh nghe sát tai. Mình không thu âm được nên phải dùng thư viện có giấy phép, chưa tra nguồn.

**Khuôn mặt:** lấy hình khối từ [Google GNM Head](https://huggingface.co/google/gnm-v4), giấy phép Apache 2.0, dùng được trong game bán ra. Lưới này khá thưa nên phải chia nhỏ vùng mũi, còn màu da và chi tiết phải tự làm. Nếu da tự làm trông như nhựa thì tính tới một [bộ texture khoảng 169 USD](https://sites.google.com/view/universalhuman/products/shaders-textures/head-textures). Phải hỏi người bán bằng văn bản trước khi mua, vì giấy phép đòi chống người chơi lấy file ra, mà game Electron rất dễ bị mở ra xem. Không dùng ảnh bệnh nhân thật lấy từ web y khoa.

**Mục tiêu tốc độ:** 60 khung hình/giây khi dựng 720p trên máy của bạn, không giữ được thì khóa 30. Để 95% khung hình kịp nhịp, thời gian vẽ một khung bình thường chỉ nên khoảng 10 đến 11 ms. Cảnh phóng sát thử thêm mức 900p. Bản đẹp hơn dành cho máy có card rời, phải mượn máy khác để đo.

**Quy tắc kỹ thuật, ghi lại cho lúc làm:**

- Khóa một phiên bản Three.js, không tự nâng. Dùng r187, vì r188 đã bỏ nhiều hiệu ứng có sẵn, gồm cả shader da mẫu.
- Ảnh trung gian dùng định dạng R11F_G11F_B10F, tránh RGBA16F vì chậm gấp 2 đến 3 lần trên máy này. Nhờ vậy ánh sáng loang dưới da bật được cả ở mức thấp.
- Khử răng cưa bằng MSAA 4x để lỗ chân lông không lấp lánh khi camera di chuyển.
- Vết trên da chỉ vẽ lại vùng nhỏ quanh dụng cụ.
- Đo tốc độ trong cửa sổ đang hiện, và kiểm tra đúng là card đồ họa đang vẽ.
- Bản bán ra thay ffmpeg mặc định của Electron bằng gói không có codec độc quyền, và có trang ghi giấy phép các thư viện.

Mình không tự kiểm được cảm giác tay, độ rung và âm thanh. Bạn phải thử ba thứ này ở mỗi chặng.

## 10. Lộ trình

Mình viết code, làm hình và tự kiểm tra. Bạn chơi thử, duyệt hướng đi, lo tài khoản và tiền. Chưa ghi ngày hoàn thành; sau chặng 1 mới biết da cần bao nhiêu vòng sửa. Các con số trong cột cuối là đề xuất.

| Chặng | Làm ra | Đi tiếp khi |
|---|---|---|
| 1. Mảng da mẫu | Mũi và má: nặn được, và một vết hỏng chạy theo ngày từ sưng, loét tới sẹo | Trong 5 người xem ảnh không ghi nguồn, đa số thấy da của mình thật ngang hoặc hơn game Nhật (so kín, không đăng ảnh). 95% khung hình kịp 60 Hz ở 720p trên máy bạn |
| 1b. Thử đóng gói | Bản cài chạy riêng, có tay cầm, nối thử Steam | Mở từ Steam, chơi trọn mảng mẫu bằng tay cầm Xbox có rung khi tắt lớp phủ. Đo tốc độ lúc bật và tắt lớp phủ |
| 2. Hai ca trọn vẹn | Màn 1 và màn 8, đủ từ ghi chú tới màn kết ca, bằng cả hai ngôn ngữ | 10 người chơi thử, ít nhất 7 người hiểu vì sao da hỏng, ít nhất 5 người tự chơi lại |
| 3. Trang Steam | Trang "Sắp ra mắt", trailer, ảnh | Dưới khoảng 100 lượt wishlist sau 2 tuần thì làm lại ảnh và trailer |
| 4. Demo | 3 ca đầu, nút giảm mức độ máu và loét | 30 người thử, phần lớn chơi hết |
| 5. Next Fest | Demo ổn định | Nhắm 2.000 wishlist, dưới 1.000 thì rút và chờ kỳ sau |
| 6. Phát hành | Đủ 15 màn và chế độ tự do | Luật sư đã đọc câu miễn trừ, Valve đã duyệt, không còn lỗi chặn |

**Để sau khi phát hành:** nâng cấp và trang trí phòng khám, phòng khám đi lại được, thêm bệnh, xuất clip, bản điện thoại, VR.

### Mốc của Steam

- Thủ tục đăng ký (ngân hàng, thuế, giấy tờ) thường mất [15 đến 30 ngày](https://partner.steamgames.com/steamdirect), cuối năm 2026 có thể lâu hơn, nên bắt đầu trước chặng 3. Tên trên tài khoản ngân hàng phải trùng tên pháp lý.
- [Phí 100 USD mỗi game](https://partner.steamgames.com/doc/gettingstarted/appfee), không hoàn lại, chỉ được bù khi game thu đủ 1.000 USD. Trả phí xong phải chờ 21 ngày mới được phát hành.
- Trang "Sắp ra mắt" phải mở [ít nhất 2 tuần](https://partner.steamgames.com/doc/store/releasing) trước ngày bán.
- [Next Fest tháng 6/2027](https://partner.steamgames.com/doc/marketing/upcoming_events/nextfest/june_2027): đăng ký trước 25/4, nộp demo trước 10/5, muộn nhất 24/5. Kỳ tháng 2/2027 đã bị hủy. Mỗi game chỉ dự một lần, nên mình lấy kỳ tháng 10/2027 làm kế hoạch chính, kỳ tháng 6 chỉ dùng nếu đi nhanh.

## 11. Luật Steam ảnh hưởng tới game này

- Steam [không nhận](https://partner.steamgames.com/doc/gettingstarted/onboarding) nội dung làm ra chỉ để gây sốc hoặc ghê tởm. Không thấy quy định nào cấm chữa sai bệnh nhân hư cấu, nhưng Valve là bên quyết định. Vì vậy vết thương phải là hậu quả y khoa có giải thích, không phải trò hành hạ.
- Phải [khai đủ](https://partner.steamgames.com/doc/gettingstarted/contentsurvey) máu, vết loét, hoại tử, kim tiêm và sẹo, kể cả khi có nút tắt.
- Ảnh bìa, biểu tượng thành tựu và trailer đầu tiên phải sạch hoàn toàn. Cần ít nhất 5 ảnh chơi game hợp mọi lứa tuổi.
- Phải khai hình ảnh, âm thanh, lời thoại và chữ do AI tạo. Game này mình làm gần hết nên phần khai sẽ nhiều. Trang khai báo hiện không nhắc tới code.

## 12. Giá bán

Dự kiến 9,99 USD, bán một lần, có demo miễn phí, không quảng cáo. Đây là giả thuyết, chốt sau khi có số liệu từ demo. Game nặn mụn nhỏ trên Steam chỉ bán 0,99 đến 5,99 USD, nên giá này chỉ đứng được nếu phần đoán bệnh và hậu quả đủ hay. Phương án lùi là 5,99 đến 6,99 USD.

## 13. Rủi ro chính

| Rủi ro | Cách giảm |
|---|---|
| Người chơi tin game, làm theo rồi kiện | Kết ca chỉ ghi tên bệnh, không hướng dẫn, không liều. Có câu miễn trừ, và không quảng cáo là giúp chữa da |
| Da trông như nhựa | Chặng 1 chỉ kiểm đúng điều này trước khi làm gì khác |
| Steam từ chối vì quá ghê | Bối cảnh y khoa, nút giảm mức độ, ảnh bán hàng sạch, khai báo đầy đủ |
| Game Nhật lên Steam trước | Bán bằng phần đoán bệnh và hậu quả, không bằng cảnh nặn |
| Công nghệ web gặp lỗi trên Steam | Chặng 1b thử sớm, có đường lui là Godot |
| Máy này không mở được trang cửa hàng và cộng đồng Steam (trang đối tác và đăng nhập vẫn vào được) | Bước trả phí có thể kẹt, nên thử từ một mạng khác trước |
| Luật Việt Nam: [Nghị định 147/2024](https://baochinhphu.vn/dieu-kien-cung-cap-dich-vu-tro-choi-dien-tu-tren-mang-102260928095040248.htm) đòi giấy chứng nhận và thông báo phát hành với game tải về một người chơi (loại G4) | Chưa rõ có áp dụng cho cá nhân bán qua Steam không. Hỏi luật sư hoặc cơ quan quản lý trước khi mở trang Steam |
| Quy định về thông tin y tế trong game | Chưa tra, hỏi cùng lúc với mục trên |
| Hình và chữ chỉ do AI tạo [có thể không được bảo hộ bản quyền ở Mỹ](https://www.copyright.gov/newsnet/2025/1060.html) | Ghi lại những chỗ bạn quyết định và chỉnh sửa. Vẫn bán được, chỉ khó kiện người sao chép |

## 14. Việc cần bạn lo

1. Nếu quen bác sĩ da liễu, nhờ họ xem da diễn biến có giống thật không. Nên có, không còn bắt buộc như trước.
2. Thử vào trang cửa hàng Steam từ mạng khác, rồi mở tài khoản Steamworks trước chặng 3.
3. Hỏi luật sư về giấy phép phát hành game ở Việt Nam và câu miễn trừ y tế, trước khi mở trang Steam.
4. Chuẩn bị một tay cầm Xbox trước chặng 1b.
5. Mượn được một máy có card rời thì càng tốt, để đo bản hình đẹp.
6. Tùy bạn: bật XMP trong BIOS. RAM của bạn là loại 3200 nhưng đang chạy 2133. Bật lên miễn phí và có thể giúp card tích hợp nhanh hơn. Máy mà chập chờn thì tắt lại.
