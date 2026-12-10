# luyen-tranh Mobile

App Flutter cho Android và iOS. Danh mục 5 bài tập, các đoạn và tần số dây lấy từ `backend/LuyenTranh.Repository/Catalog/PrototypeV1.json`.

Lần đầu mở thư viện và bài tập, app làm nổi các nút cần dùng. Bấm **Hướng dẫn** để xem lại. App phát âm mẫu ở tốc độ 75% hoặc 100%.

Với đàn tranh, chọn **Hiệu chỉnh micro**, bấm **Bật và kiểm tra micro** rồi gảy thử một dây. Khi app nhận tiếng đàn, bấm **Hiệu chỉnh 8 nhịp**, chờ nhịp 1 và gảy một lần mỗi khi số đổi. Sau khi lưu hiệu chỉnh, bấm **Tập với micro**. App báo nhịp và cao độ từng nốt, rồi lưu kết quả tại **Tiến độ** trên điện thoại. Cổ tranh hỗ trợ nghe mẫu theo cấu hình riêng. Âm thanh thu từ micro được xử lý trong bộ nhớ.

## Chạy và kiểm tra

Cần Flutter 3.50.2 trở lên, Android SDK 36 và JDK 17 trở lên cho Android. Cần macOS và Xcode để chạy iOS.

Thêm thư mục `flutter/bin` vào `PATH`. Nếu Android SDK nằm ngoài vị trí mặc định, đặt `ANDROID_HOME` trỏ đến thư mục SDK.

Khởi động [dịch vụ xác thực cục bộ](../README.md#đăng-nhập-trước-khi-luyện) để đăng nhập khi mở app. Sau khi đăng nhập, app mở thư viện bài tập. Chạy `adb reverse tcp:9999 tcp:9999` trên thiết bị Android đã kết nối.

```powershell
cd mobile
rtk proxy flutter pub get
rtk proxy flutter analyze
rtk proxy flutter test
rtk proxy flutter run --dart-define=LUYEN_TRANH_AUTH_URL=http://127.0.0.1:9999
```

`rtk proxy flutter build apk --debug --dart-define=LUYEN_TRANH_AUTH_URL=http://127.0.0.1:9999` tạo `build/app/outputs/flutter-apk/app-debug.apk`. Trên macOS, dùng `rtk proxy flutter build ios --no-codesign` để kiểm tra bản build iOS. Chọn thiết bị bằng `flutter devices` và `flutter run -d <device>` nếu có nhiều thiết bị.

Android cài `vn.luyentranh.mobile` song song với bản cũ. Đăng nhập bằng tài khoản hiện có. Lịch sử luyện và hiệu chỉnh lưu trên thiết bị vẫn xem được trong bản cũ.

App đọc bài mới đã xuất bản khi có `--dart-define=LUYEN_TRANH_API_URL=<địa-chỉ-API>`. Máy ảo Android dùng `http://10.0.2.2:5180` để gọi API trên máy tính. Khi cần đóng gói bài mới để học ngoại tuyến, truyền mảng JSON từ `GET /api/catalog/songs` qua tùy chọn `LUYEN_TRANH_CATALOG_JSON` trong file dùng với `--dart-define-from-file`.

Ngưỡng chấm lấy từ bản thử nghiệm luyen-tranh. Kiểm tra trên đàn, micro và điện thoại thật trước khi công bố độ chính xác. Lịch sử của bản này lưu theo thiết bị.

Ảnh đàn và biểu tượng dây đàn lấy từ frontend luyen-tranh. Playfair Display dùng SIL Open Font License, kèm `assets/Playfair-OFL.txt`. [Nguồn phông chữ](https://github.com/google/fonts/tree/4662aa00aa3cbe69de11428b65ead922c2ab9683/ofl/playfairdisplay)

Ảnh tư liệu trong tab **Giới thiệu** dùng bản WebP của frontend. [Marseille năm 1906](https://commons.wikimedia.org/wiki/File:Ban_nh%E1%BA%A1c_%C4%91%E1%BB%9Dn_ca_t%C3%A0i_t%E1%BB%AD.jpeg) · [Sài Gòn năm 1911](https://commons.wikimedia.org/wiki/File:Ban_nh%E1%BA%A1c_%C4%91%E1%BB%9Dn_ca_t%C3%A0i_t%E1%BB%AD_S%C3%A0i_G%C3%B2n_(1911).jpeg) · [Hồ sơ UNESCO về Đờn ca tài tử Nam Bộ](https://ich.unesco.org/en/RL/art-of-don-ca-tai-tu-music-and-song-in-southern-viet-nam-00733)
