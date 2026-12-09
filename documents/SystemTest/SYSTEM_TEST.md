# Kiểm thử hệ thống luyen-tranh

Kịch bản kiểm thử truy vết theo 16 use case trong [UC](../UC/USE_CASE_SPECIFICATIONS.md) và quy tắc tại [BR](../BR/BUSINESS_RULES.md). Mỗi dòng nêu kết quả mong đợi. Ghi kết quả quan sát được sau khi chạy.

## 1. Chuẩn bị

- Dùng DB PostgreSQL 17 kiểm thử đã áp dụng migration và có danh mục mẫu. Chuẩn bị tài khoản người học A, người học B và admin. Tài khoản A và B có UUID khác nhau. Dùng email thử nghiệm có thể đọc mã tại Mailpit hoặc hộp thư thử nghiệm. Xem [README](../../README.md).
- Mở web trên Chromium desktop và viewport hẹp, cùng ứng dụng Flutter trên thiết bị mục tiêu. Chuẩn bị mic tích hợp, nguồn USB nếu có, âm thử tổng hợp và đàn thật cho ca phần cứng.
- Dùng `goi-day-ho:1`, `dan-tranh:1`, `cau-1`, tốc độ 75% cho ca đồng bộ, hoặc bài seed tương đương đã công khai. Dùng mã bài riêng cho từng lần chạy ca quản trị, ví dụ `st-goi-day-121`. Dùng bản hai dòng `Hò Xự` và `Xang Nghỉ` cho bài 2/4.
- Ca tích hợp AI cần key Gemini thử nghiệm ở phía API. Ca lỗi và giới hạn ưu tiên HTTP handler mô phỏng để tái tạo phản hồi ổn định. Không đưa key, mã OTP hoặc token vào bằng chứng kiểm thử.

## 2. Tài khoản và truy cập

| Mã | Truy vết | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| ST01 | UC01 · BR01 | Mở Đăng ký, nhập tên và email thử nghiệm mới, nhập mật khẩu hợp lệ và xác nhận. Nhận mã, xác nhận rồi mở thư viện. | Tên hiển thị đúng. Tài khoản xác nhận được và vào được ứng dụng. |
| ST01-02 | UC01 · BR01 | Nhập mật khẩu xác nhận lệch. Sau khi chỉnh lại, gửi mã sai rồi yêu cầu mã mới. | Biểu mẫu báo nhập lại mật khẩu. Mã sai không mở phiên. Mã mới hợp lệ hoàn thành xác nhận. |
| ST02 | UC02 · BR02 | Mở trực tiếp phòng luyện khi chưa đăng nhập. Thử mật khẩu sai, sau đó đăng nhập đúng. Đăng xuất và mở lại URL. | Phòng luyện yêu cầu phiên. Mật khẩu sai bị từ chối. Sau đăng nhập mở được bài. Sau đăng xuất URL lại yêu cầu xác thực. |
| ST03 | UC03 · BR03 | Đổi tên và giới thiệu, tải lại Tài khoản. Thử đổi mật khẩu với mật khẩu hiện tại sai, sau đó nhập đúng và xác nhận. | Hồ sơ mới còn sau tải lại. Mật khẩu hiện tại sai bị từ chối trong môi trường bật chính sách. Đăng nhập lại bằng mật khẩu mới thành công. |
| ST17 | UC17 · BR17 | Mở đặt lại mật khẩu từ Đăng nhập, gửi email nhận mã. Thử mã sai rồi dùng mã đúng để đặt mật khẩu mới. Đăng nhập lại. | Mã sai không đổi mật khẩu. Mã đúng cho đặt lại. Mật khẩu cũ bị từ chối và mật khẩu mới mở phiên. |

## 3. Thư viện, âm thanh và kết quả

| Mã | Truy vết | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| ST04 | UC04 · BR04 | Mở thư viện, tìm `goi day ho`, chọn bài rồi mở đoạn. Tìm từ không khớp. Chặn API danh mục và mở lại. | Tìm được Gọi dây Hò bằng từ khóa không dấu. Có nhịp, tempo và đoạn. Từ khóa không khớp có trạng thái rỗng. API lỗi vẫn có bài đóng gói. |
| ST08 | UC08 · BR08 | Nghe cùng đoạn ở 100% và 75%, sau đó đổi cấu hình đàn và nghe lại. Bấm dừng mẫu. | Nhịp chậm kéo dài theo tốc độ, tần số mục tiêu của cùng cấu hình giữ nguyên. Đổi đàn đổi cao độ theo cấu hình. Nốt phát được tô sáng và dừng đúng lúc. |
| ST09 | UC09 · BR09 | Bật mic, chọn nguồn USB hoặc mic mặc định. Dùng tín hiệu mô phỏng gảy lệch 60 ms trong 8 nhịp. Mở lại cùng nguồn rồi thử đổi nguồn và hiệu chỉnh bằng mẫu hụt. | Lưu +60 ms với fixture ổn định. Cùng nguồn thấy kết quả đã lưu. Nguồn khác không dùng nhầm hiệu chỉnh. Mẫu thiếu không được lưu. |
| ST09-02 | UC09, UC19 · BR09, BR19 | Từ chối quyền mic rồi cấp lại. Sau khi mic hoạt động, ngắt thiết bị hoặc chuyển ứng dụng sang nền. | Có phản hồi hướng dẫn cấp quyền. Mở lại mic được sau cấp quyền. Luồng thu dừng khi mất nguồn hoặc app rời ngữ cảnh thu. |
| ST07 | UC07 · BR07, BR07.1 | Mở đoạn có chấm, chọn 75%. Sau nhịp đếm, gảy một nốt đúng, một nốt sớm trong cửa sổ, bỏ một nốt và gảy trùng một nốt đã nhận. | Phản hồi nhịp/cao độ độc lập. Lần gảy trùng được đếm thừa. Nốt bỏ lỡ chỉ được chốt sau cửa sổ ghép. Khi hết đoạn mở kết quả. |
| ST07-02 | UC07 · BR07 | Bắt đầu với nguồn chưa hiệu chỉnh. Hiệu chỉnh xong, bắt đầu rồi dừng giữa chừng. Chọn cổ tranh nghe mẫu. | Nguồn mới yêu cầu hiệu chỉnh. Lượt dừng giữa chừng không sinh lượt hoàn thành. Cấu hình chỉ nghe mẫu không mở chấm mic. |
| ST10 | UC10 · BR10, BR10.1 | Dùng đoạn fixture 8 nốt mục tiêu, có 6 đúng nhịp, 5 đúng cao độ, 1 bỏ lỡ, 1 chưa rõ cao độ và 1 nốt thừa. Hoàn thành lượt rồi mở chi tiết lỗi. | Hiện 75% nhịp và 63% cao độ theo cách làm tròn của client. Hiện 1 bỏ lỡ, 1 chưa rõ, 1 thừa. Vị trí lỗi khớp bản tập. |
| ST19 | UC19 · BR19 | Trên web chọn dây giữa Xự, bật mic và phát D4 chuẩn khoảng 293,66 Hz, sau đó dịch cao/thấp. Trên mobile chọn dây và thử các tần số ngay trong/ngoài ±10 cent. | Web báo đúng Xự ở D4 rồi đổi hướng cao/thấp. Mobile đổi trạng thái theo ngưỡng 10 cent. Không dùng kết quả tuner làm điểm lượt tập. |

## 4. Đồng bộ và trợ giảng

| Mã | Truy vết | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| ST18 | UC18 · BR18 | A tập xong với API online ở 75% và xác nhận máy chủ đã lưu. Đăng nhập A trên client thứ hai rồi mở Tiến độ. Đăng nhập B và kiểm lại. | A thấy đúng bài, đoạn, tốc độ, thời điểm và hai điểm trên client thứ hai. B không thấy lượt máy chủ của A. |
| ST18-02 | UC18 · BR18.1 | Để máy chủ cấp mã lượt cho A, sau đó chặn API lưu kết quả. Hoàn thành luyện, bật lại kết nối rồi mở Tiến độ. Tải lại hai lần. | Kết quả cục bộ xuất hiện trước. Khi API hoạt động, client gửi lại cùng mã. Lịch sử hiển thị một lượt. |
| ST18-03 | UC18 · BR18.1 | Chặn API trước khi nhận mã, hoàn thành luyện cục bộ. Trên mobile có thể dùng tốc độ 80%. Mở lại kết nối rồi xem cùng tài khoản trên client thứ hai. | Lượt vẫn có trên thiết bị đã tập. Máy chủ và client thứ hai không có lượt đó. |
| ST18-04 | UC07, UC10, UC18 · BR10.1, BR18 | Tạo lượt qua API, gửi thiếu một ô và gửi kết quả bằng token B. Dùng token A gửi đồng thời nhiều bản giống nhau. Gửi tiếp bản có số liệu khác nhưng vẫn hợp lệ. | Sai ô trả 400. Token B nhận 404. Request giống nhau trả cùng một kết quả đã lưu. Bản khác trả 409. DB chỉ có một kết quả cho mỗi ô của lượt. |
| ST18-05 | UC18 · BR18 | Dùng schema kiểm thử tạo lỗi khi chèn kết quả ô nhịp. Gửi hoàn thành, bỏ cơ chế tạo lỗi rồi gửi lại. | Lượt chưa thành completed và không có điểm một phần sau lỗi. Gửi lại hợp lệ lưu trọn kết quả. |
| ST11 | UC11 · BR11 | Với A đã có kết quả luyện, bật cấu hình Gemini và bấm Xin lời khuyên AI. Đối chiếu dữ liệu gửi bằng môi trường kiểm soát request. | API nhận số đếm của lượt, UI hiện lời khuyên tiếng Việt nếu Gemini trả text thành công. Request không kèm bản thu, email hay token người học gửi tới Gemini. |
| ST11-02 | UC11 · BR11 | Gửi dữ liệu `pitchCorrect > total`. Thử phiên không xác thực, mất cấu hình key, nhà cung cấp trả lỗi và yêu cầu thứ sáu trong cùng cửa sổ bằng môi trường kiểm thử tách biệt. | Thứ tự các ca nhận 400, 401, 503, 502 và 429. UI có phản hồi khi lời khuyên không khả dụng. |
| ST12 | UC12 · BR12 | Mở Tiến độ trống. Sau đó dùng lượt có nhịp thấp hơn cao độ, lượt có cao độ thấp hơn nhịp, rồi lượt đạt 100% cả hai. | Web có gợi ý bắt đầu khi chưa có lượt. Từng kết quả cho gợi ý đúng điểm yếu. Hai điểm tối đa cho bước tập cả bài hoặc chuyển bài phù hợp. |

## 5. Quản trị thư viện và người dùng

| Mã | Truy vết | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| ST13 | UC13 · BR13 | Dùng admin xem thống kê, ghi số nền. Tạo thêm bản ghi tài khoản ứng dụng, xuất bản một bài mới và lưu một lượt hoàn thành. Tải lại. Gọi endpoint khi thiếu token và bằng learner. | Mỗi số tăng đúng một trong DB kiểm thử cô lập. Thiếu token nhận 401, learner nhận 403. |
| ST14 | UC14 · BR14 | Admin mở danh sách theo trang, đổi A sang `reviewer`, tải lại rồi đổi về `learner`. Thử đổi vai trò của admin, truyền vai trò sai và gọi bằng learner. | Vai trò của A được lưu, mỗi trang tối đa 50 dòng. Sửa admin trả 404. Vai trò sai trả 400. Learner nhận 403. |
| ST15 | UC15 · BR15, BR15.1 | Xuất bản bài 2/4 với mã mới và đoạn `mo-dau\|Mở đầu\|1\|1`. A tập bản v1. Sửa bài bằng admin, ẩn, sau đó xuất bản lại và tải lại lịch sử A. | Xuất bản v1 và tạo v2 khi sửa. Bài bị ẩn ở danh mục API, quản trị vẫn thấy bản đã ẩn. Xuất bản lại tạo v3. Lịch sử A giữ kết quả v1. |
| ST15-02 | UC15 · BR15, BR15.1 | Gửi bản thiếu phách, đoạn chỉ có phách nghỉ, mã đã tồn tại và `currentVersion` lỗi thời. Gọi lệnh xuất bản bằng learner. | Các ca dữ liệu sai trả 400. Mã trùng và phiên bản lỗi thời trả 409. Learner nhận 403. Không xuất hiện phiên bản thừa. |

## 6. Bộ test và bằng chứng

Chạy từ gốc repo, ngoại trừ lệnh Flutter chạy trong `mobile/`.

```powershell
rtk proxy dotnet test backend/LuyenTranh.slnx
rtk proxy pnpm --dir frontend test
rtk proxy pnpm --dir frontend run test:e2e
# Trong mobile/
rtk proxy flutter test
```

| Bộ test | Phạm vi có sẵn |
| --- | --- |
| xUnit API và PostgreSQL | JWT, xác thực bản tập, vòng đời bài, phân quyền quản trị, cô lập chủ lượt, gửi đồng thời và rollback. Đặt `LUYEN_TRANH_TEST_CONNECTION_STRING` tới DB kiểm thử để chạy các ca PostgreSQL. [Endpoint tests](../../backend/LuyenTranh.Test/Api/PracticeSessionEndpointTests.cs) |
| xUnit Gemini | Kiểm request `generateContent`, header và ghép text phản hồi bằng HTTP handler mô phỏng. [CoachingServiceTests](../../backend/LuyenTranh.Test/Service/CoachingServiceTests.cs) |
| Web unit và Playwright | Danh mục, ký hiệu, xác thực mô phỏng, cập nhật tài khoản, tín hiệu mic mô phỏng, lên dây, hiệu chỉnh, chấm, lịch sử cục bộ và gợi ý. [Core tests](../../frontend/tests/core.test.ts) · [Playwright](../../frontend/e2e/browser.spec.mjs) |
| Flutter | Đăng ký/khôi phục mô phỏng, màn hình hẹp, hiệu chỉnh, quản trị xuất bản, tín hiệu PCM, lên dây và chấm. [Flutter tests](../../mobile/test/) |

Ghi mã ca, ngày chạy, commit hoặc bản build, cấu hình/môi trường, thiết bị, kết quả thực tế, trạng thái `Pass`, `Fail` hoặc `Blocked`, và liên kết ảnh/log nếu có. Kết quả bộ test tự động chỉ xác nhận phạm vi fixture của bộ đó. Chạy ST11 với Gemini thật, ST18 trên hai client và các ca mic bằng phần cứng trước khi xác nhận tích hợp tương ứng.
