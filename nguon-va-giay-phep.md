# Sổ nguồn và giấy phép

Ghi mọi thứ lấy từ bên ngoài đưa vào game. Trước khi phát hành phải có trang "Giấy phép" trong game, chép theo sổ này.

## Đưa vào bản bán

| Thứ | Nguồn | Giấy phép | Phải làm gì |
|---|---|---|---|
| Khối khuôn mặt GNM Head 4.0, file `gnm_head.npz` | [Google, Hugging Face](https://huggingface.co/google/gnm-v4), tải ngày 25/12/2026 | [Apache 2.0](tai-nguyen/gnm-head-v4/LICENSE-APACHE-2.0.txt) | Kèm bản giấy phép và ghi rõ đã sửa gì |
| Three.js 0.187.0 | [npm](https://www.npmjs.com/package/three/v/0.187.0) | MIT | Kèm thông báo bản quyền |

**GNM đã sửa:** cắt lấy vùng mũi và má, làm mịn hai lần, trải phẳng thành bản đồ da mới, tính sẵn độ tối trong khe. Công cụ sửa là [build_patch.py](game/tools/face/build_patch.py), kết quả là ba khuôn mặt trong [public/face](game/public/face/). Google không cấp màu da hay vân da, phần đó do code của mình sinh ra.

**Mã kiểm của file gốc (SHA-256):** `89bfb586614cf9baf7afbbe552877d6e96ea9d1877117fb8d01ebca0b0a2fc44`, khớp với mã Google công bố.

## Chỉ dùng lúc làm, không đưa vào bản bán

| Thứ | Giấy phép |
|---|---|
| Vite 8.4.6 | MIT |
| Playwright Core 1.66.1 | Apache 2.0 |

## Tự làm bằng code

Lỗ chân lông, vân da, màu da, vết thương, dụng cụ, khăn phủ, ánh sáng, âm thanh, biểu tượng, và ảnh hộp thuốc cùng dụng cụ (dựng 3D rồi chụp bằng [tools/products](game/tools/products/), tên và nhãn đều tự đặt).

## Không dùng

- Mã, hình hay shader của game Nhật trong ảnh tham khảo.
- Ảnh bệnh nhân thật từ các trang y khoa.
