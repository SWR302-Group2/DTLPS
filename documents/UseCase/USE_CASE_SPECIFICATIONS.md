# Đặc tả use case luyen-tranh

**Tác nhân.** Khách chưa đăng nhập. Người học có phiên đăng nhập. Quản trị viên là tài khoản có vai trò `admin` trong cơ sở dữ liệu ứng dụng. GoTrue cấp phiên và gửi mã qua email. Gemini trả lời yêu cầu trợ giảng.

Các mã đã giao giữ nguyên. Phạm vi gồm 16 use case. UC07 bao gồm chọn bài tập và chấm nhịp, cao độ. UC08 và UC09 có thể mở riêng hoặc thực hiện khi chuẩn bị UC07. UC11 bao gồm phân tích số liệu và sinh lời khuyên. Xem [quy tắc BR](../BR/BUSINESS_RULES.md) và [ma trận ST](../ST/SYSTEM_TEST.md).

## Tài khoản

### UC01 Register Account

- **Tác nhân và điều kiện.** Khách có địa chỉ email nhận được mã và truy cập được Auth.
- **Luồng chính.** Mở Đăng ký, nhập tên, email, mật khẩu và xác nhận mật khẩu. Hệ thống gửi mã. Người dùng nhập mã hợp lệ để xác nhận và vào ứng dụng.
- **Ngoại lệ.** Sai mã hoặc mã hết hạn thì giữ bước xác nhận và cho thử lại hoặc gửi lại mã. Mật khẩu nhập lại sai thì sửa trước khi gửi.
- **Kết quả.** Tài khoản được xác nhận, hồ sơ có tên hiển thị. Khi API nhận phiên hợp lệ và ghi nhận thành công, tài khoản xuất hiện trong danh sách ứng dụng. **BR01, BR14.**

### UC02 Login / Logout

- **Tác nhân và điều kiện.** Khách có tài khoản. Khi đăng xuất, người học hoặc quản trị viên đang có phiên.
- **Luồng chính.** Nhập email và mật khẩu. Xác thực thành công mở thư viện hoặc màn hình được yêu cầu. Để thoát, chọn Đăng xuất trong Tài khoản.
- **Ngoại lệ.** Sai thông tin hoặc dịch vụ không phản hồi thì báo lỗi, cho thử lại. Nếu email chưa xác nhận, hoàn thành bước nhập mã.
- **Kết quả.** Phiên được thiết lập hoặc kết thúc trên client. Màn hình yêu cầu tài khoản kiểm tra lại phiên ở lần truy cập tiếp theo. **BR02.**

### UC03 Edit Profile

- **Tác nhân và điều kiện.** Người học đang đăng nhập.
- **Luồng chính.** Mở Tài khoản, chỉnh tên hoặc giới thiệu rồi bấm lưu. Nếu đổi mật khẩu, nhập mật khẩu hiện tại, mật khẩu mới và xác nhận.
- **Ngoại lệ.** Tên rỗng hoặc mật khẩu xác nhận lệch cần sửa tại biểu mẫu. Khi Auth từ chối mật khẩu hiện tại hoặc mật khẩu mới, hiển thị phản hồi tương ứng.
- **Kết quả.** Hồ sơ hoặc mật khẩu của tài khoản đang dùng được cập nhật khi Auth xác nhận thành công. **BR03.**

### UC17 Reset Password

- **Tác nhân và điều kiện.** Khách có thể nhận email khôi phục.
- **Luồng chính.** Từ Đăng nhập, mở đặt lại mật khẩu, nhập email, nhận mã và nhập mã cùng mật khẩu mới.
- **Ngoại lệ.** Nếu mã sai hoặc hết hạn, thử lại hoặc yêu cầu gửi lại mã.
- **Kết quả.** Mật khẩu đổi thành công. Người dùng quay về đăng nhập bằng mật khẩu mới. **BR17.**

## Thư viện và luyện đàn

### UC04 Browse Lessons

- **Tác nhân và điều kiện.** Người học đã đăng nhập.
- **Luồng chính.** Mở Thư viện, nhập từ khóa nếu cần, chọn bài để xem bản tập, tempo, nhạc cụ và các đoạn.
- **Ngoại lệ.** Không có bài khớp thì hiển thị trạng thái rỗng. Khi API không dùng được, mở danh mục đóng gói nếu có.
- **Kết quả.** Bài được mở và sẵn để nghe mẫu hoặc luyện theo khả năng chấm của bài. **BR02, BR04.**

### UC07 Practice Dan Tranh

- **Tác nhân và điều kiện.** Người học có đàn, mic được cấp quyền, cấu hình hỗ trợ chấm và độ trễ nguồn thu đã lưu.
- **Luồng chính.** Chọn cả bài hoặc đoạn và tốc độ. Bấm Tập với micro. Chờ nhịp đếm rồi gảy theo con trỏ. Hệ thống ghép từng cú gảy và cập nhật nhịp, cao độ. Hoàn thành sẽ mở UC10.
- **Ngoại lệ.** Thiếu hiệu chỉnh thì thực hiện UC09. Nếu thiếu quyền, mic bị ngắt hoặc tín hiệu hỏng kéo dài, client báo lỗi và cho tập lại. Người học có thể chủ động dừng.
- **Kết quả.** Lượt hoàn thành có điểm. Lượt đã được cấp mã trên server có thể gửi kết quả đi đồng bộ. **BR07, BR07.1, BR10, BR18.1.**

### UC08 Listen to Reference Recording

- **Tác nhân và điều kiện.** Người học đang mở bài có bản ký hiệu.
- **Luồng chính.** Chọn đoạn, tốc độ và cấu hình đàn, bấm Nghe mẫu. Client phát âm mẫu theo bản ký hiệu và làm sáng nốt đang phát. Có thể dừng mẫu giữa đoạn.
- **Ngoại lệ.** Nếu thiết bị không phát được âm thanh, hiển thị lỗi để người học thử lại.
- **Kết quả.** Nghe được cao độ và nhịp mẫu ở tốc độ đã chọn. Bản hiện tại tạo âm mẫu từ dữ liệu nốt. **BR08.**

### UC09 Calibrate Microphone Latency

- **Tác nhân và điều kiện.** Người học mở Thiết lập micro hoặc chức năng hiệu chỉnh trong phòng luyện. Có mic khả dụng trên thiết bị.
- **Luồng chính.** Chọn nguồn, bật mic theo hướng dẫn, gảy thử, sau đó gảy mỗi lần chỉ báo nhịp sáng trong chu kỳ 8 nhịp. Hệ thống tính và lưu độ lệch theo nguồn đã chọn.
- **Ngoại lệ.** Thiếu quyền hoặc mẫu thiếu ổn định thì báo lý do, giữ trạng thái cần hiệu chỉnh và cho thực hiện lại.
- **Kết quả.** Lượt tập sau dùng độ lệch đã lưu khi mở cùng nguồn thu. **BR09.**

### UC10 View Practice Results

- **Tác nhân và điều kiện.** Người học vừa hoàn thành một lượt chấm.
- **Luồng chính.** Xem tỉ lệ đúng nhịp, đúng cao độ, số nốt bỏ lỡ, nốt thừa và nốt chưa rõ. Mở vị trí cần tập lại để xem ô nhịp và lỗi. Có thể tập lại hoặc mở Tiến độ.
- **Ngoại lệ.** Khi không lưu được kết quả, client báo lỗi lưu. Lượt hoàn thành đã có mã server và còn chờ gửi nằm trong luồng đồng bộ UC18.
- **Kết quả.** Người học xác định được lỗi cần sửa và có thể quay lại đoạn tập. **BR10, BR10.1.**

### UC18 View Practice History / Progress

- **Tác nhân và điều kiện.** Người học có phiên để đọc dữ liệu máy chủ. Web có thể mở trang Tiến độ để xem dữ liệu cục bộ còn khả dụng.
- **Luồng chính.** Mở Tiến độ. Client tải các lượt đã lưu, gộp lượt trùng mã và hiển thị bài, đoạn, nhạc cụ, thời điểm, tốc độ và hai điểm. Web có liên kết tập lại.
- **Ngoại lệ.** Chưa có lượt thì hiện trạng thái rỗng. API không truy cập được thì vẫn xem phần cục bộ. Khi có mã lượt đã cấp, dữ liệu chờ có thể được gửi lại; nếu không có mã, lượt giữ trên thiết bị.
- **Kết quả.** Xem được lịch sử theo tài khoản cùng dữ liệu cục bộ của thiết bị. **BR18, BR18.1.**

### UC19 Tune Dan Tranh / Check Microphone

- **Tác nhân và điều kiện.** Người học có đàn và mic khả dụng.
- **Luồng chính.** Mở Lên dây trên mobile hoặc Thiết lập micro trên web. Chọn dây mục tiêu, bật mic, gảy dây và đọc độ lệch cent để tăng hoặc giảm dây. Web có thể nghe nốt mốc trước khi bật mic.
- **Ngoại lệ.** Tín hiệu yếu, nhiễu, vỡ tiếng hoặc mic chưa được cấp quyền thì điều chỉnh nguồn thu hay vị trí mic, rồi thử lại.
- **Kết quả.** Người học biết dây đang đúng, cao hay thấp so với mục tiêu. **BR19.**

## Trợ giảng và lộ trình

### UC11 Request AI Coaching

- **Tác nhân và điều kiện.** Người học có phiên hợp lệ, kết quả luyện có số đếm và máy chủ có cấu hình Gemini.
- **Luồng chính.** Mở Tiến độ, chọn Xin lời khuyên AI. Client gửi tổng nốt mục tiêu, đúng nhịp, đúng cao độ, bỏ lỡ và thừa. Máy chủ kiểm dữ liệu, yêu cầu Gemini phân tích và trả lời khuyên tiếng Việt.
- **Ngoại lệ.** Khi máy chủ thiếu cấu hình, nhà cung cấp lỗi hoặc vượt giới hạn, hiển thị phản hồi để người dùng thử lại khi phù hợp.
- **Kết quả.** Lời khuyên hiện trên màn hình, dựa trên lượt gần nhất được chọn gửi. **BR11.**

### UC12 View Personalized Learning Path

- **Tác nhân và điều kiện.** Người học mở Tiến độ.
- **Luồng chính.** Xem gợi ý theo điểm gần nhất. Cải thiện nhịp hoặc cao độ bằng đoạn ở tốc độ chậm. Khi cả hai điểm tối đa, chuyển sang cả bài ở tốc độ gốc hoặc bài khác phù hợp trên web.
- **Ngoại lệ.** Web gợi ý bài bắt đầu nếu chưa có kết quả phù hợp. Mobile ưu tiên trạng thái chưa có lượt và điều hướng tới thư viện.
- **Kết quả.** Có một bước luyện tiếp theo phù hợp với kết quả đã lưu. **BR12.**

## Quản trị

### UC13 View System Statistics

- **Tác nhân và điều kiện.** Quản trị viên có phiên hoặc access token hợp lệ và truy cập trang Quản trị web.
- **Luồng chính.** Mở quản trị, kiểm tra quyền và xem số tài khoản ứng dụng, bài công khai, lượt tập hoàn thành trên máy chủ.
- **Ngoại lệ.** Thiếu xác thực nhận HTTP 401. Tài khoản thiếu vai trò admin nhận HTTP 403.
- **Kết quả.** Quản trị viên đọc được số liệu tại thời điểm tải. **BR13.**

### UC14 Manage Users

- **Tác nhân và điều kiện.** Quản trị viên đang ở trang Quản trị web.
- **Luồng chính.** Tải danh sách tài khoản theo trang, chọn tài khoản thường và chuyển vai trò giữa người học với người duyệt. Giao diện tải lại danh sách sau khi lưu.
- **Ngoại lệ.** Vai trò không hỗ trợ trả HTTP 400. Tài khoản không tồn tại hoặc thuộc vai trò admin trả HTTP 404. Tài khoản thiếu quyền nhận HTTP 403.
- **Kết quả.** Vai trò mới được lưu trong dữ liệu ứng dụng. **BR14.**

### UC15 Manage Lessons, Songs and Exercises

- **Tác nhân và điều kiện.** Quản trị viên truy cập thư viện quản trị. Mobile hỗ trợ luồng xuất bản mới, còn sửa, ẩn và xuất bản lại thao tác trên web.
- **Luồng chính.** Nhập mã, tên, nguồn, nhịp, tốc độ, bản tập và các đoạn nếu có. Xuất bản để người học mở được bài. Khi sửa, tạo phiên bản mới. Khi ẩn, bài biến mất khỏi danh mục API. Khi xuất bản lại, tạo phiên bản từ bản đã ẩn.
- **Ngoại lệ.** Dữ liệu sai trả HTTP 400. Trùng mã hoặc phiên bản đã thay đổi trả HTTP 409. Giữ thông tin để quản trị viên sửa hoặc tải lại.
- **Kết quả.** Danh mục phản ánh phiên bản hiện hành. Lịch sử của những lượt trước vẫn tham chiếu đúng phiên bản đã tập. **BR15, BR15.1.**
