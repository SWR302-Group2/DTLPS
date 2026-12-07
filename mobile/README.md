# DTLPS Mobile

App Flutter cho Android và iOS. Danh mục 5 bài tập, các đoạn và tần số dây lấy từ `backend/DTLPS.Repository/Catalog/PrototypeV1.json`.

App phát âm mẫu ở tốc độ 75% hoặc 100%. Với đàn tranh, chọn **Hiệu chỉnh micro**, gảy một dây theo 8 nhịp trên màn hình, rồi chọn **Tập với micro**. App báo nhịp và cao độ theo từng nốt và lưu kết quả tại mục **Tiến độ** trên điện thoại. Cổ tranh hỗ trợ nghe mẫu theo cấu hình riêng. Âm thanh từ micro được xử lý trong bộ nhớ.

## Chạy và kiểm tra

Cần Flutter 3.50.2 trở lên, Android SDK 36 và JDK 17 trở lên cho Android. Cần macOS và Xcode để chạy iOS.

Thêm thư mục `flutter/bin` vào `PATH`. Nếu Android SDK nằm ngoài vị trí mặc định, đặt `ANDROID_HOME` trỏ đến thư mục SDK.

```powershell
cd mobile
rtk proxy flutter pub get
rtk proxy flutter analyze
rtk proxy flutter test
rtk proxy flutter run
```

`rtk proxy flutter build apk --debug` tạo `build/app/outputs/flutter-apk/app-debug.apk`. Trên macOS, dùng `rtk proxy flutter build ios --no-codesign` để kiểm tra bản build iOS. Chọn thiết bị bằng `flutter devices` và `flutter run -d <device>` nếu có nhiều thiết bị.

Ngưỡng chấm lấy từ bản thử nghiệm DTLPS. Kiểm tra trên đàn, micro và điện thoại thật trước khi công bố độ chính xác. Lịch sử của bản này lưu theo thiết bị.

Ảnh đàn và biểu tượng dây đàn lấy từ frontend DTLPS. Playfair Display dùng SIL Open Font License, kèm `assets/Playfair-OFL.txt`. [Nguồn phông chữ](https://github.com/google/fonts/tree/4662aa00aa3cbe69de11428b65ead922c2ab9683/ofl/playfairdisplay)
