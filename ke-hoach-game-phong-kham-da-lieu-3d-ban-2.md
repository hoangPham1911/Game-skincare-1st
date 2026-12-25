# Kế hoạch game phòng khám da liễu 3D

Bản 2, ngày 25/12/2026, đổi sang làm game Steam trên PC. Phần nào là đề xuất của mình, chưa kiểm chứng, đều được ghi rõ.

## 1. Tóm tắt

Người chơi là chủ một phòng khám da liễu. Mỗi màn là một khách với một làn da có vấn đề. Người chơi soi da, chọn dịch vụ và mỹ phẩm, tự tay thực hiện trên khuôn mặt 3D, rồi xem da hồi phục qua từng ngày và nhận tối đa 3 sao.

Ba đề xuất quan trọng nhất:

1. **Thêm điều kiện "da phải khỏi" trước khi chấm sao.** Nếu chỉ chấm chi phí, thời gian hồi phục và tốc độ, cách chơi tốt nhất sẽ là làm thật ít và thật nhanh.
2. **Làm bằng Unreal Engine 5, bán một lần trên Steam.** Đồ họa PC cho phép vượt mức chân thực của ảnh tham khảo, vốn là một game chạy trên trình duyệt.
3. **Làm thật đẹp một vùng mũi trước khi làm cả khuôn mặt.** Độ chân thực là rủi ro lớn nhất, nên phải kiểm chứng đầu tiên.

## 2. Game tham khảo và đối thủ

Ảnh khớp với "鼻の角栓除去" (Lấy nhân mụn mũi) của nhà phát triển độc lập Nhật Oichi Konnyaku. Mình nhận ra qua tên tiếng Trung trên màn hình và bộ dụng cụ, chưa tự chơi thử.

| Game | Nền tảng | Có gì | Mình khác ở đâu |
|---|---|---|---|
| Game trong ảnh | Web, miễn phí | 3D rất thật, 8 dụng cụ [1], không thể thua [2] | Có chẩn đoán, phác đồ, mục tiêu |
| Pore Panic | **Steam**, 5,99 USD, ra ngày 5/10/2026 | 2D, căn lực nặn, trả tiền thuê và nâng cấp [3] | 3D chân thực, chữa cả làn da |
| Pimple Popper Pro | iPhone | Phòng khám, 74 bệnh nhân, 33 nâng cấp [4] | PC, 3D, phác đồ có tính toán |

Riêng ý tưởng "nặn mụn cộng phòng khám" đã có người làm. Điểm bán hàng của mình phải là **3D chân thực và bài toán phác đồ**, vì chưa game nào trong ba game này có cả hai. Mình lấy mức chân thực làm chuẩn, không sao chép tên, giao diện hay nhân vật.

## 3. Một màn chơi diễn ra thế nào

| Bước | Người chơi làm gì | Tính giờ? |
|---|---|---|
| 1. Tiếp khách | Nghe khách kể: tuổi, thói quen, dị ứng, ngân sách, ngày cần da đẹp | Không |
| 2. Soi da | Dùng kính lúp, đèn soi, máy đo dầu và độ ẩm để tìm dấu hiệu | Có |
| 3. Lên phác đồ | Kéo dịch vụ và mỹ phẩm vào các ô theo thứ tự, thấy tổng chi phí | Có |
| 4. Thực hiện | Tự tay ủ ấm, nặn, hút, chấm thuốc, đắp mặt nạ | Không |
| 5. Hồi phục | Xem da thay đổi từng ngày, so ảnh trước và sau | Không |
| 6. Chấm sao | Xem 3 sao và lý do mất sao | Không |

Đồng hồ chỉ chạy ở bước 2 và 3, đúng với ý "thời gian đưa ra quy trình" của bạn. Bước nặn không tính giờ, để người chơi thong thả tận hưởng phần thư giãn nhất.

### Điều khiển trên PC

| Thao tác | Chuột và bàn phím | Tay cầm |
|---|---|---|
| Di chuyển dụng cụ | Di chuột | Cần trái |
| Tăng lực nặn | Giữ chuột trái, lực tăng dần, thả đúng lúc | Cò phải, bóp sâu là mạnh |
| Nghiêng dụng cụ | Giữ chuột phải và kéo | Cần phải |
| Phóng to | Lăn chuột | Hai nút vai |
| Đổi dụng cụ | Phím số hoặc khay đồ trên bàn | Vòng chọn |

Chuột không đo được lực, nên cần có dấu hiệu nhìn thấy được: da trắng dần, căng lên, rồi đỏ khi quá tay. Tay cầm có thêm rung theo lực.

## 4. Cách chấm 3 sao

**Điều kiện qua màn:** da đạt mức mục tiêu và không phạm lỗi an toàn. Chưa đạt thì 0 sao, khách phải tái khám.

Khi đã qua màn, mỗi tiêu chí của bạn tương ứng một sao:

| Sao | Đạt khi | Điều gì ảnh hưởng |
|---|---|---|
| Chi phí | Tổng chi phí không vượt mức chuẩn của màn | Chọn thừa dịch vụ, dùng máy đắt khi không cần |
| Hồi phục | Số ngày hồi phục không vượt mức chuẩn | Phác đồ, thứ tự các bước và **độ khéo tay khi nặn** |
| Quy trình | Chốt phác đồ trong thời gian chuẩn | Đọc dấu hiệu da nhanh và đúng |

Điểm hay là sao chi phí và sao hồi phục kéo ngược nhau: phác đồ rẻ thường để lại da đỏ lâu, phác đồ dịu da thì tốn hơn. Người chơi được chơi lại để gom đủ sao.

### Ví dụ: Màn 4, bạn Minh, 19 tuổi

Mũi nhiều đầu đen, vài mụn viêm, da hơi đỏ. Mức chuẩn: **180 xu, 6 ngày**.

| Phác đồ | Chi phí | Hồi phục | Kết quả |
|---|---|---|---|
| Rửa mặt, nặn, chấm BPO | 80 xu | 10 ngày | Có sao chi phí, mất sao hồi phục |
| Rửa mặt, ủ khăn ấm, nặn, chích mụn, mặt nạ lạnh, kem phục hồi | 175 xu | 5 ngày | **Có cả hai sao** |
| Như trên nhưng nặn quá mạnh tay | 175 xu | 8 ngày | Có sao chi phí, mất sao hồi phục |
| Như trên nhưng quên ủ khăn ấm | 170 xu | 6 ngày | **Chưa sạch nhân mụn, không qua màn** |
| Rửa mặt, peel, hút, đèn LED, mặt nạ lạnh, kem phục hồi | 410 xu | 5 ngày | Có sao hồi phục, mất sao chi phí |

Mình đã chạy thử công thức này bằng máy với 12 món, tối đa 6 bước. Có 267 tổ hợp chữa khỏi da, nhưng chỉ 4 tổ hợp đạt cả hai mức chuẩn. Màn chơi có nhiều cách qua, còn 3 sao thì phải suy nghĩ. Các con số là số game do mình đặt để cân bằng, không phải số liệu y khoa. Mỗi màn sau này nên được kiểm tra tự động kiểu này để chắc chắn luôn có cách đạt 3 sao.

## 5. Tình trạng da, dụng cụ và mỹ phẩm

### Mỗi vùng da có 5 chỉ số

Nhân mụn, mụn viêm, độ dầu, độ đỏ và độ khỏe của hàng rào da. Mỗi dịch vụ làm tăng hoặc giảm các chỉ số này, và hình ảnh trên mặt thay đổi theo.

### Loại mụn và cách xử lý trong game

| Tình trạng | Nhìn thấy gì | Hướng xử lý |
|---|---|---|
| Đầu đen, sợi bã nhờn | Chấm đen hoặc vàng, đầu phẳng | Ủ ấm, nặn bằng cây nặn, hút |
| Mụn ẩn | Nốt nhỏ cùng màu da | BHA hoặc retinoid, lấy nhân nhẹ |
| Mụn mủ | Đầu trắng, viền đỏ | Sát khuẩn, chích, lấy mủ, BPO |
| Nang, cục viêm sâu | Sưng to, không có đầu | **Không được nặn.** Tiêm giảm viêm hoặc thuốc kê đơn |
| Da kích ứng | Đỏ, bong tróc | Ngưng hoạt chất mạnh, phục hồi trước |
| Thâm và sẹo sau mụn | Vết nâu, vết lõm | Chống nắng, azelaic acid, dịch vụ nhiều buổi |

"Không nặn mới là đáp án đúng" sẽ là bất ngờ thú vị ở giữa game.

### Kho đồ

- **Soi da:** kính lúp, đèn soi, máy đo dầu và ẩm.
- **Dụng cụ:** khăn ấm, cây nặn, nhíp, kim chích, máy hút nhiều đầu, miếng lột mũi, bông và khăn lau.
- **Mỹ phẩm và thuốc:** sữa rửa mặt, BHA, BPO, retinoid, azelaic acid, mặt nạ lạnh, kem phục hồi, kem chống nắng.
- **Máy mở khóa sau:** đèn LED, peel, laser, tiêm giảm viêm.

Dùng tên hoạt chất và thương hiệu tự nghĩ ra, không dùng nhãn hàng thật.

### Luật dựa trên kiến thức thật

- Hội Da liễu Mỹ (AAD) khuyến nghị mạnh BPO và retinoid, đồng thời khuyên kết hợp nhiều cơ chế và luôn dùng BPO kèm kháng sinh [5]. Trong game, dùng kháng sinh một mình sẽ bị trừ điểm.
- AAD cho rằng chưa đủ bằng chứng để khuyến nghị peel, laser hay lăn kim trị mụn [5]. Vì vậy máy đắt tiền không nên là đáp án luôn thắng.
- Peel nhẹ cần 1 đến 7 ngày để lành, peel trung bình 7 đến 14 ngày, peel sâu 14 đến 21 ngày [6]. Đây là khung tốt cho sao hồi phục.
- Thuốc bôi thường cần 4 đến 6 tuần mới thấy cải thiện [16]. Game sẽ nén thời gian và ghi rõ là "ngày trong game".

Nên nhờ một bác sĩ da liễu đọc lại toàn bộ luật trước khi phát hành.

## 6. Những phần bổ sung để chơi được lâu

- **Nâng cấp phòng khám:** tiền công dùng để mua máy, mở phòng mới, trang trí.
- **Phòng khám 3D đi lại được:** quầy lễ tân, phòng soi da, phòng điều trị, kho đồ. Làm sau khi phần nặn đã hay.
- **Khách quen có câu chuyện:** cô dâu còn 7 ngày là cưới, học sinh ít tiền, người từng nặn sai để lại thâm. Mỗi hoàn cảnh đẩy một tiêu chí lên cao.
- **Sổ tay da liễu:** mỗi loại da đã gặp sẽ mở một trang kiến thức.
- **Chế độ thư giãn:** nặn tự do, không tính giờ, không chấm sao, chỉnh được mật độ mụn.
- **Album trước và sau:** ảnh hoặc clip ngắn để đăng TikTok, Threads và YouTube. Đây là kênh kéo người về trang Steam.
- **Mức chân thực:** thanh trượt từ nhẹ nhàng đến chân thực, có thể tắt máu và mủ.

### 10 màn đầu tiên

| Màn | Nội dung mới |
|---|---|
| 1 | Đầu đen ít, học ủ ấm và cây nặn |
| 2 | Đầu đen dày, học máy hút |
| 3 | Khách ít tiền, học cân chi phí |
| 4 | Thêm mụn mủ, học sát khuẩn và chích |
| 5 | Da nhạy cảm, học hàng rào da |
| 6 | Mụn ẩn vùng trán, học BHA và retinoid |
| 7 | Da đang kích ứng, phục hồi trước khi trị mụn |
| 8 | Nang viêm sâu, học rằng không nên nặn |
| 9 | Cô dâu cần da đẹp gấp, ưu tiên hồi phục |
| 10 | Ca tổng hợp nhiều vùng da |

## 7. Làm sao cho thật chân thực

Thứ tự dưới đây xếp theo mức đóng góp, theo nhận định của mình:

1. **Da có ánh sáng xuyên qua.** Da thật hơi trong và ửng đỏ ở vùng mỏng. Unreal có sẵn chế độ Subsurface Profile với hai lớp bóng và ánh sáng xuyên qua vùng mỏng [10].
2. **Chi tiết cực gần.** Lỗ chân lông, vân da, lông tơ và lớp dầu bóng không đều. Có một lớp chi tiết riêng cho lúc phóng to.
3. **Da biến dạng khi chạm.** Da lõm khi ấn, phồng khi hút, trắng đi rồi đỏ lại.
4. **Nhân mụn có vật lý riêng.** Mỗi nhân có độ dài, độ cứng và độ sâu khác nhau. Nó trồi lên từ từ, cong, đứt hoặc bật ra theo lực tay.
5. **Dấu vết để lại.** Lỗ chân lông hở, vệt ướt, vùng đỏ lan rồi mờ dần. Các vết này được vẽ trực tiếp lên da và cũng là dữ liệu tính ngày hồi phục.
6. **Âm thanh.** Tiếng ép, tiếng bật và tiếng hút thu ở cự ly gần, vì người chơi PC hay đeo tai nghe.

**Khuôn mặt:** có thể dùng MetaHuman. MetaHuman nằm trong giấy phép Unreal, miễn phí khi doanh thu dưới 1 triệu USD [7]. Da vùng mũi và mụn vẫn phải tự làm thêm vì mẫu có sẵn không đủ chi tiết ở cự ly này. Không dùng ảnh người thật khi chưa có đồng ý bằng văn bản.

**Mục tiêu hiệu năng đề xuất:** 60 khung hình/giây ở 1080p trên máy có card RTX 3060, có mức thấp cho card cũ hơn. Steam Deck là mục tiêu phụ: muốn đạt Verified thì cần 30 khung hình/giây ở 800p và chơi được hoàn toàn bằng tay cầm [11].

## 8. Chọn công nghệ

| | Unreal Engine 5 (chọn) | Unity 6 HDRP |
|---|---|---|
| Da và khuôn mặt | Shader da và MetaHuman có sẵn, dùng chung một hệ | Có shader da, phải tự đưa mặt vào |
| Độ khó | Nặng máy, học lâu hơn | Dễ học hơn, viết bằng C# |
| Phí | 5% phần doanh thu vượt 1 triệu USD của mỗi game [8] | Miễn phí ban đầu, cần gói Pro khi doanh thu hoặc vốn trên 200.000 USD/năm [9] |

Mình chọn Unreal vì độ chân thực là yêu cầu số một của bạn. Nên đổi sang Unity nếu bạn đã quen C# hoặc máy làm game yếu.

Phần luật chơi, gồm chỉ số da, giá, phác đồ và chấm sao, nên để trong bảng dữ liệu riêng. Như vậy có thể cân bằng và kiểm tra tự động mà không cần mở Unreal.

## 9. Lộ trình

Mình chưa ghi ngày hoàn thành vì chưa biết ai cùng làm và làm bao nhiêu giờ mỗi tuần. Mỗi chặng chỉ đi tiếp khi đạt điều kiện.

| Chặng | Làm ra | Đi tiếp khi |
|---|---|---|
| 1. Vùng mũi mẫu | Một mảng da mũi trong Unreal, cây nặn, máy hút, âm thanh | Đặt cạnh ảnh tham khảo thấy đẹp hơn rõ, chạy mượt trên máy bạn |
| 2. Một màn đầy đủ | Màn 4 từ tiếp khách đến chấm sao | 5 đến 10 người chơi thử tự hiểu cách lấy sao và muốn chơi lại |
| 3. Trang Steam | Trang "Sắp ra mắt", đoạn phim ngắn, ảnh | Có người thêm vào danh sách mong muốn, clip có người xem |
| 4. Bản demo | 3 đến 4 màn đầu, một khuôn mặt hoàn chỉnh | Phần lớn người thử chơi hết demo |
| 5. Steam Next Fest | Demo ổn định, có tay cầm | Danh sách mong muốn tăng rõ |
| 6. Phát hành | 25 đến 30 màn, 8 khách, phòng khám, chế độ thư giãn | |

**Các mốc của Steam:**

- Phí đăng ký 100 USD mỗi game, được hoàn khi doanh thu đạt 1.000 USD [12].
- Trang "Sắp ra mắt" phải mở ít nhất 2 tuần trước ngày bán. Duyệt trang thường mất 3 đến 5 ngày làm việc [13]. Nên mở sớm hơn nhiều để gom danh sách mong muốn.
- Next Fest gần nhất còn kịp chuẩn bị là 14 đến 21/6/2027, hạn đăng ký 25/4/2027 [14]. Mỗi game chỉ được tham gia một lần, nên nếu demo chưa thật tốt vào tháng 4 thì chờ kỳ tháng 10/2027.
- Phải khai báo nội dung do AI tạo, kể cả hình ảnh, âm thanh và code [15].

**Chưa làm trong bản đầu:** chơi nhiều người, quét mặt người chơi, toàn thân, nhiều chi nhánh, bản điện thoại, VR.

## 10. Kiếm tiền

Đề xuất: **bán một lần, khoảng 9,99 USD**, demo miễn phí, không quảng cáo, không bán xu. Mức này cao hơn Pore Panic (5,99 USD) vì có 3D và nhiều nội dung hơn. Nếu bản phát hành ngắn hơn dự kiến thì nên hạ giá theo.

Steam giữ 30% ở mức doanh thu thông thường. Ví dụ bán 5.000 bản đủ giá là khoảng 50.000 USD, còn khoảng 35.000 USD trước thuế, hoàn tiền và giảm giá theo vùng. Đây là phép tính minh họa, không phải dự báo.

Sau phát hành có thể bán thêm gói khách mới và loại da mới.

## 11. Rủi ro chính

| Rủi ro | Cách giảm |
|---|---|
| Da trông giả ở cự ly gần | Làm chặng 1 trước, chưa làm gì khác |
| Unreal quá nặng cho người làm ít kinh nghiệm | Giữ phạm vi nhỏ, chưa làm phòng khám đi lại được cho tới sau chặng 2 |
| Đối thủ đã có mặt trên Steam | Đoạn phim đầu tiên phải cho thấy ngay 3D chân thực và cảnh da hồi phục |
| Người xem thấy ghê | Có mức nhẹ nhàng, nút tắt máu và mủ, khai báo nội dung đúng với Steam |
| Người chơi bắt chước nặn ở nhà | Ghi rõ đây là game, nhắc gặp bác sĩ, có màn dạy khi nào không được nặn |

## Nguồn

1. NOWnews, 12/12/2026: https://www.nownews.com/news/6900302
2. VibeGamer: https://vibegamer.io/blog/nose-blackhead-removal-game
3. Steam, Pore Panic: https://store.steampowered.com/app/5240380/Pore_Panic/
4. Pimple Popper Pro: https://www.pimplepoppergame.com/
5. AAD, hướng dẫn điều trị mụn: https://www.aad.org/news/updated-guidelines-acne-management
6. AAD, hỏi đáp về peel: https://www.aad.org/public/cosmetic/younger-looking/chemical-peels-faqs
7. MetaHuman License: https://www.metahuman.com/license
8. Unreal Engine License: https://www.unrealengine.com/license
9. Unity pricing: https://unity.com/products/pricing-updates
10. Unreal, Subsurface Profile: https://dev.epicgames.com/documentation/en-us/unreal-engine/subsurface-profile-shading-model-in-unreal-engine
11. Steam Deck, tiêu chí tương thích: https://partner.steamgames.com/doc/steamhardware/compat
12. Steam, phí đăng ký game: https://partner.steamgames.com/doc/gettingstarted/appfee
13. Steam, quy trình phát hành: https://partner.steamgames.com/doc/store/releasing
14. Steam Next Fest tháng 6/2027: https://partner.steamgames.com/doc/marketing/upcoming_events/nextfest/june_2027
15. Steam, khai báo nội dung: https://partner.steamgames.com/doc/gettingstarted/contentsurvey
16. AAD, cách làm sạch mụn: https://www.aad.org/public/diseases/acne/skin-care/clearer-skin/acne-how-to-clear
