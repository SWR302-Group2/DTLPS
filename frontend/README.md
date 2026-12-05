# DTLPS Frontend

Chạy từ thư mục repo với Node.js 22.13 trở lên và pnpm.

```powershell
pnpm --dir frontend install --frozen-lockfile
pnpm --dir frontend dev
```

Trang giới thiệu ở `/`. Bấm **Chọn bài tập** để mở thư viện tại `/thu-vien`.

Mục **Việt Nam** có địa cầu xoay và zoom theo cuộn cùng chế độ xem riêng Hoàng Sa, Trường Sa và Phú Quốc. Chế độ giảm chuyển động mở bản đồ khu vực trực tiếp.

Micro hoạt động ở localhost hoặc HTTPS. Chọn bài, bấm **Tập với micro**, hiệu chỉnh micro nếu được yêu cầu rồi quay lại đoạn đang tập. Kết quả lượt tập và thông tin hiệu chỉnh micro được lưu trong trình duyệt.

```powershell
pnpm --dir frontend test
pnpm --dir frontend test:e2e
```

Kiểm thử E2E dùng Edge cài sẵn trên Windows. Trên hệ điều hành khác, cài Chromium bằng `pnpm --dir frontend exec playwright install chromium`. Bài kiểm chạy bản production với tín hiệu gảy tổng hợp đưa qua MediaStream và AudioWorklet, đi qua hiệu chỉnh, chấm, ngắt micro và tải lại lịch sử.

Thư viện hiện có năm bài gảy đơn soạn để thử luồng. Bản ký hiệu dân ca, cấu hình dây và ngưỡng chấm cần được duyệt trên đàn thật. Âm mẫu phát bằng Web Audio. Cổ tranh có cấu hình nghe mẫu, chờ kiểm thử đàn thật trước khi mở chấm.

Landing dùng hình kết xuất từ mô hình đàn tranh và hai cảnh kỹ thuật chạy WebGL. Mô hình bàn tay lấy từ WebXR Input Profiles 1.0.20. [Nguồn mô hình](https://github.com/immersive-web/webxr-input-profiles) · [Giấy phép MIT](public/licenses/webxr-hand-mit.txt)

Kho tư liệu có ảnh diễn tấu của Jean-Pierre Dalbéra tại Musée Guimet năm 2007, chuyển sang WebP. [Ảnh gốc](https://commons.wikimedia.org/wiki/File:Flickr_-_dalbera_-_Huong_Thanh_Trio,_(mus%C3%A9e_Guimet,_Paris).jpg) · [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)

Hai ảnh tư liệu đờn ca tài tử thuộc phạm vi công cộng, chuyển sang WebP. [Marseille 1906](https://commons.wikimedia.org/wiki/File:Ban_nh%E1%BA%A1c_%C4%91%E1%BB%9Dn_ca_t%C3%A0i_t%E1%BB%AD.jpeg) · [Sài Gòn 1911](https://commons.wikimedia.org/wiki/File:Ban_nh%E1%BA%A1c_%C4%91%E1%BB%9Dn_ca_t%C3%A0i_t%E1%BB%AD_S%C3%A0i_G%C3%B2n_(1911).jpeg)

Ảnh cấu tạo, ảnh thư viện và hai ảnh cắt cận tay của Duongdangninh, chuyển sang WebP. [Ảnh cấu tạo](https://commons.wikimedia.org/wiki/File:Ps_1404537182_195.jpg) · [Ảnh cách chơi](https://commons.wikimedia.org/wiki/File:Cach-choi-dan-tranh-150714.jpg) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

Ảnh đàn và micro của Eustaquio Santimano, kèm bản cắt chi tiết dây và hoa văn, chuyển sang WebP. [Ảnh gốc](https://commons.wikimedia.org/wiki/File:%C3%90%C3%A0n_Tranh.jpg) · [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)

Ảnh mặt đàn của Gregory M. Genovese thuộc phạm vi công cộng, cắt khung và chuyển sang WebP. [Ảnh gốc](https://commons.wikimedia.org/wiki/File:Dantranh_top02.jpg)

Ảnh giao diện trong kho tư liệu chụp từ DTLPS khi nghe mẫu, hiệu chỉnh và chấm với tín hiệu gảy mô phỏng.

Phông Inter và Playfair Display dùng SIL Open Font License, kèm giấy phép trong `public/licenses/`.

Dữ liệu địa cầu lấy từ lớp đất liền 1:50m của Natural Earth v5.1.2. Cận cảnh dùng đường bờ, đảo nhỏ, rạn và đường biên 1:10m. Tọa độ tham chiếu của các đảo và rạn trong hai quần đảo lấy từ các danh sách công khai. [Natural Earth v5.1.2](https://github.com/nvkelso/natural-earth-vector/releases/tag/v5.1.2) · [Điều khoản Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) · [Hoàng Sa](https://en.wikipedia.org/wiki/Paracel_Islands) · [Trường Sa](https://en.wikipedia.org/wiki/List_of_maritime_features_in_the_Spratly_Islands)
