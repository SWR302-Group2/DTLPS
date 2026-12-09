# Đặc tả dự án luyen-tranh

Web tự luyện đàn tranh và cổ tranh cho người Việt.

**Bản đề xuất v0.2 để nhóm review · 02/12/2026**

## 1. Mục tiêu sản phẩm

Người mới có đàn thật có thể mở web trên điện thoại hoặc laptop, nghe mẫu, đọc ký hiệu Hò – Xự – Xang – Xê – Cống và tự chơi lại một đoạn. Sau mỗi lần gảy, app báo người học vào sớm, đúng nhịp hay trễ, đồng thời cho biết cao độ đo được so với nốt cần chơi. Cuối lượt, người học xem lại vị trí hay sai và tập lại ngay.

- **Người dùng chính** là người mới học đàn tranh, đã biết cách gảy một dây và cần biết mình đang sai nhịp hay sai nốt khi tự tập.
- **Người dùng tiếp theo** là người có cổ tranh muốn tập cùng thư viện dân ca Việt, với cấu hình dây riêng đã được thử trên đàn thật.
- Nhóm cần chứng minh người mới tự hoàn thành một đoạn ngắn và hiểu phản hồi nhịp, cao độ trên từng nốt.

## 2. Phạm vi MVP

| Hạng mục | Phạm vi đề xuất |
| --- | --- |
| Nhạc cụ | Đàn tranh là ưu tiên đầu. Dùng một cấu hình lên dây đã xác nhận cho đàn tranh. Cổ tranh dùng chung bài với một cấu hình riêng và được mở khi đạt kiểm thử trên cổ tranh thật. |
| Bài học | Phát hành 5 bản dân ca giản lược cho người mới. Mở rộng tối đa 10 bài sau khi 5 bài đầu đạt nghiệm thu. |
| Cách chơi | Một nốt gảy đơn tay phải tại một thời điểm. Chấm thời điểm bắt đầu nốt và cao độ. Cho phép dây ngân tự nhiên. |
| Cách tập | Nghe mẫu theo ký hiệu, luyện cả bài hoặc một đoạn soạn sẵn, chọn tốc độ 75% hoặc 100%, xem phản hồi từng nốt và tập lại. |
| Thiết bị | Web tiếng Việt, giao diện điện thoại và laptop. Chấm bằng mic tích hợp trên các trình duyệt đã nghiệm thu. |
| Tiến độ | Tài khoản email để xem lịch sử tập trên các thiết bị. Lưu hiệu chỉnh mic tại từng trình duyệt. |
| Nghiên cứu | So sánh xử lý tín hiệu với mô hình học từ cổ tranh rồi tinh chỉnh bằng bản thu đàn tranh. Kết quả nghiên cứu có mốc đánh giá riêng. |

### Ngoài phạm vi MVP

- Chấm nhấn, rung, vuốt, vê, gảy nhiều dây, hợp âm, trường độ ngân, lực tay, ngón tay và tư thế.
- Đổi giọng tùy ý, tự nhập bài hoặc phân tích bản thu, thư viện cổ tranh Trung Quốc, bộ lên dây toàn thang âm.
- Chấm khi bài mẫu phát qua loa, chơi cùng nhạc đệm, mic Bluetooth và chấm đa nhạc cụ. Có thể gảy theo ở chế độ nghe mẫu.
- Video call, bảng điều khiển giáo viên, lớp học, bảng xếp hạng, cộng đồng và ứng dụng iOS/Android riêng.
- Chấm khi khóa màn hình hoặc chạy nền. Chế độ học hoàn toàn ngoại tuyến.
- Nhiều gói giá, mã giảm giá, gói gia đình và công cụ biên soạn bài trên web.

## 3. Chức năng và nghiệm thu

| Mã | Chức năng | Điều kiện nghiệm thu |
| --- | --- | --- |
| F01 | Thư viện bài dân ca | Có ít nhất 5 bài đã duyệt, mỗi bài hiện tên, ô nhịp, tempo gốc và đoạn có thể tập. Đăng nhập để vào thư viện, mở bài và nghe mẫu. |
| F02 | Bản ký hiệu và nghe mẫu | Hiện Hò, Xự, Xang, Xê, Cống, quãng và phách nghỉ. Nốt sáng theo tiếng mẫu. Tốc độ 75% giữ nguyên cao độ. Mẫu phát đúng cấu hình đàn đang chọn. |
| F03 | Chuẩn bị đàn và mic | Có hướng dẫn lên dây theo cấu hình, nghe nốt mốc và kiểm tra tín hiệu gảy. Trình duyệt xin quyền mic khi người học chủ động bắt đầu kiểm tra. App hướng dẫn bật lại quyền hoặc chỉnh khoảng cách nếu tín hiệu quá yếu, quá nhiễu hoặc bị vỡ. |
| F04 | Hiệu chỉnh độ trễ | Người học gảy theo nhịp nhìn trên màn hình. App lưu độ lệch, báo khi mẫu thiếu ổn định và cho làm lại. Mỗi thiết bị có hiệu chỉnh riêng. |
| F05 | Luyện có chấm | Chọn tốc độ, cả bài hoặc đoạn đã soạn. App đếm vào một ô nhịp, chạy con trỏ phách và trả phản hồi nhịp lẫn cao độ theo từng nốt. Có thể dừng và tập lại đoạn. |
| F06 | Kết quả lượt tập | Hiện tỉ lệ đúng nhịp, tỉ lệ đúng cao độ, nốt bỏ lỡ, nốt thừa và nốt chưa rõ cao độ. Tô vị trí lỗi kèm nhãn chữ để người học biết chỗ cần tập lại. |
| F07 | Tài khoản và tiến độ | Đăng nhập bằng email và mật khẩu. Tên người dùng được lưu khi đăng ký. Mã email xác nhận tài khoản mới hoặc cho phép đặt lại mật khẩu. Lịch sử hiển thị bài, đoạn, nhạc cụ, tốc độ, thời điểm và hai tỉ lệ. Mở lại trên thiết bị khác thấy kết quả đã đồng bộ. |

## 4. Luồng người học

1. Đăng nhập bằng email và mật khẩu rồi chọn bài trong thư viện. Chọn cấu hình đàn, xem cách đọc ký hiệu và nghe mẫu. Khi nghe, app làm sáng nốt đang phát.
2. Chọn đoạn và tốc độ. Kiểm mic và hiệu chỉnh ở lần đầu, khi thiết bị thay đổi hoặc khi người học bấm hiệu chỉnh lại. Cần mạng để máy chủ cấp mã lượt khi bắt đầu.
3. App dừng mọi âm mẫu trước khi chấm. Người học theo nhịp đếm trực quan, sau đó gảy theo con trỏ trên bản ký hiệu. Phản hồi ngắn hiện ngay trên nốt.
4. App kết thúc sau khi hết đoạn và đã xử lý nốt cuối. Màn hình kết quả chỉ rõ ô nhịp bị sai và có nút tập lại cùng đoạn, cùng tốc độ. Lượt hoàn thành được lưu.
5. Nếu mic bị ngắt, tab ẩn hoặc màn hình khóa, app dừng lượt chấm, giải phóng mic và báo lý do. Người học bắt đầu lại đoạn với nhịp đếm mới. Lượt dở dang có thể xem kết quả tạm trên màn hình. Client đánh dấu bỏ dở khi kết nối được, lượt này nằm ngoài lịch sử điểm.
6. Nếu mất mạng sau khi bắt đầu, chấm tiếp tại thiết bị. Khi kết thúc, báo **Đang chờ đồng bộ** và gửi lại kết quả theo mã lượt khi có mạng với cùng tài khoản. Lịch sử hiển thị giờ bắt đầu do máy chủ ghi. Mỗi lượt chỉ xuất hiện một lần.

## 5. Bài học và cấu hình đàn

- Bài dự kiến để duyệt gồm **Bắc Kim Thang**, **Lý Cây Bông**, **Lý Con Sáo**, **Lý Kéo Chài** và **Trống Cơm**. Chọn phiên bản cụ thể, giản lược luyến láy và soạn đoạn có thể chơi bằng các dây mở trong cấu hình được hỗ trợ.
- Mỗi bản tập đề xuất dài 8–16 ô nhịp, nhịp 2/4 hoặc 4/4, tempo gốc 60–90 BPM, nhanh nhất hai lần gảy mỗi phách. Có ít nhất một đoạn ngắn 2–4 ô nhịp để tập riêng.
- Mỗi bài có mã và phiên bản, tiêu đề, nguồn, quyền sử dụng, tempo, nhịp, các đoạn và danh sách nốt. Mỗi nốt có mã, ô nhịp, phách bắt đầu, độ dài tính theo phách, ký hiệu và quãng. Độ dài phục vụ hiển thị và phát mẫu.
- Hò, Xự, Xang, Xê, Cống là bậc tương đối. Bảng cấu hình đàn ánh xạ từng cặp **ký hiệu + quãng** sang dây và tần số đích (Hz). Người duyệt âm nhạc xác nhận bảng này, nốt mốc, cách ký hiệu quãng và phiên bản bài.
- Cùng dữ liệu nốt dùng để hiển thị, tạo mẫu và chấm. Có thể phát mẫu bằng tiếng gảy rời thu sẵn được lập lịch theo phách, để đổi tốc độ và cấu hình mà vẫn giữ đúng cao độ theo bảng.
- Duyệt từng cặp phiên bản bài và cấu hình đàn bằng cách nghe mẫu, đối chiếu từng ký hiệu và chơi thử cả bài. Khi bổ sung cấu hình đàn, duyệt cặp mới độc lập. Âm mẫu dùng file tĩnh kèm manifest nguồn và quyền từng file.

## 6. Hiệu chỉnh và nguyên tắc chấm

### 6.1. Hiệu chỉnh trên thiết bị

1. Dùng cùng mic, đồng hồ audio và cách hiển thị nhịp như khi luyện. Người học gảy một dây đã lên đúng theo 8 nhịp nhìn ở 60 BPM.
2. Bỏ 2 nhịp đầu. Thu ít nhất 5 trên 6 lần gảy rõ trong cửa sổ ±300 ms quanh nhịp. Lấy trung vị của `tGảyQuanSát − tNhịpMụcTiêu` làm độ lệch có dấu `D`.
3. Thông số ban đầu để thử trên máy thật là trung vị độ lệch tuyệt đối quanh `D` tối đa 40 ms và `|D| ≤ 250 ms`. Nếu mẫu hụt hoặc dao động lớn, hướng dẫn làm lại. `D` là độ lệch quan sát của quy trình tập theo nhịp nhìn, có thể chứa sai lệch của người gảy.
4. Lưu `D` theo trình duyệt và mic nếu trình duyệt nhận dạng được. Mời hiệu chỉnh lại khi đổi thiết bị đầu vào, khi quyền mic thay đổi hoặc khi app liên tục ghi nhận sai lệch lớn. Khi chưa có hiệu chỉnh hợp lệ, người học vẫn nghe mẫu được.

### 6.2. Ghép nốt và phản hồi

| Quy tắc | Hành vi đề xuất |
| --- | --- |
| Mốc thời gian | Chuyển phách sang thời điểm bằng tempo của lượt tập. Đóng dấu nốt ở thời điểm bắt đầu tiếng gảy trong luồng audio. Tính `saiLệchMs = tGảyQuanSát − D − tNốtMụcTiêu`. |
| Cửa sổ ghép | Với mỗi nốt, lấy giá trị nhỏ hơn giữa 180 ms và 45% khoảng cách đến nốt kề gần nhất. Với đoạn chỉ có một nốt, dùng 180 ms. Tính khoảng cách theo tốc độ đang chơi. Các cửa sổ của nốt liền kề tách nhau. |
| Một nốt mỗi lần gảy | Sự kiện gảy rõ đầu tiên trong cửa sổ chiếm vị trí nốt. Lần gảy rõ trong đoạn rơi ngoài các cửa sổ hoặc vào cửa sổ đã chiếm thì ghi là **Nốt thừa**. Bắt đầu thu từ nhịp đếm để nhận nốt đầu gảy sớm trong cửa sổ. Hết cửa sổ và bộ phát hiện đã xử lý hết vùng đó mà chưa có nốt thì báo **Bỏ lỡ**. Các nốt sau tiếp tục theo lưới nhịp. |
| Nhịp | Sai lệch tuyệt đối tối đa 100 ms là **Đúng nhịp**. Ngoài ngưỡng nhưng còn trong cửa sổ ghép thì báo **Sớm** hoặc **Trễ** và số ms. |
| Cao độ | Lấy tần số cơ bản ở phần ổn định ngay sau cú gảy. `cent = 1200 × log₂(Hz đo / Hz đích)`. Sai lệch tuyệt đối tối đa 45 cent là **Đúng nốt**. Vượt ngưỡng thì báo **Cao** hoặc **Thấp**. Kiểm tra đúng quãng. Nếu nhận ra thời điểm gảy nhưng cao độ thiếu ổn định, vẫn trả kết quả nhịp và báo **Chưa rõ cao độ**. |
| Nhiễu và dư âm | Kiểm tra mức nhiễu, vỡ tiếng và độ tin cậy. Tìm xung đầu của cú gảy mới, vì một dây có thể ngân sang nốt sau. Tín hiệu hỏng kéo dài thì dừng lượt với hướng dẫn kiểm tra mic. |

Các ngưỡng trên là giá trị khởi đầu để nhóm thử trên đàn thật. Hai trục chấm độc lập. Ví dụ gảy trễ 80 ms và thấp 30 cent vẫn được tính đúng nhịp, đúng nốt. Gảy sớm 130 ms và cao 90 cent sẽ báo **Sớm** và **Cao** nếu nằm trong cửa sổ ghép.

### 6.3. Tổng kết lượt tập

- **Tỉ lệ đúng nhịp** = số nốt mục tiêu đúng nhịp / tổng số nốt mục tiêu trong đoạn.
- **Tỉ lệ đúng cao độ** = số nốt mục tiêu đúng cao độ / tổng số nốt mục tiêu trong đoạn.
- Nốt bỏ lỡ tính vào mẫu số của cả hai tỉ lệ. Nốt chưa rõ cao độ vẫn xuất hiện riêng trong kết quả. Hiện số nốt thừa cạnh hai tỉ lệ. Phách nghỉ có thể phát sinh nốt thừa và được loại khỏi mẫu số.
- Hai lượt tương đương khi có cùng phiên bản bài, đoạn, cấu hình đàn, tốc độ và phiên bản bộ chấm.
- Lưu số đếm theo từng ô nhịp, gồm hướng sớm, trễ, cao và thấp. Tổng nhóm nhịp và tổng nhóm cao độ, mỗi nhóm tính cả số nốt bỏ lỡ, phải bằng số nốt mục tiêu của ô. Ô toàn phách nghỉ có số nốt mục tiêu bằng 0 và vẫn có thể có nốt thừa.

## 7. Thiết kế kỹ thuật

Bản web dùng **React, TypeScript và Vite**. Backend dùng **ASP.NET Core Web API (C#)**, đề xuất **.NET 10 LTS**. Kiểm thử backend dùng **xUnit**.

### 7.1. Backend ba tầng

```text
backend/
├── LuyenTranh.slnx
├── LuyenTranh.API/
├── LuyenTranh.Service/
├── LuyenTranh.Repository/
└── LuyenTranh.Test/
```

| Project | Trách nhiệm |
| --- | --- |
| `LuyenTranh.API` | Controller, xác thực HTTP, DTO request/response và đăng ký dependency. Gọi Service để mở lượt tập, lưu kết quả và xem tiến độ. |
| `LuyenTranh.Service` | Quy tắc nghiệp vụ về quyền tập, kiểm kết quả theo phiên bản bài, đoạn và tempo, lưu theo mã lượt và tính tiến độ. |
| `LuyenTranh.Repository` | Đọc và ghi dữ liệu, truy vấn lịch sử theo tài khoản, thực thi giao dịch và ràng buộc mã lượt duy nhất. Hệ quản trị cơ sở dữ liệu là PostgreSQL. |
| `LuyenTranh.Test` | Project xUnit riêng trong solution. Kiểm thử quy tắc Service và tích hợp API, Repository cho các luồng cần kiểm tra quyền hoặc tính toàn vẹn dữ liệu. |

Controller gọi Service. Service dùng Repository để truy cập dữ liệu. `LuyenTranh.Test` tham chiếu các project cần kiểm thử.

### 7.2. Frontend theo cấu trúc Pegaxus FE

Áp dụng cách tổ chức `src/app`, `src/features`, `src/shared` và `src/lib` cùng React Router, pnpm và alias `@/` trỏ vào `src/`.

```text
frontend/
└── src/
    ├── main.tsx
    ├── app/
    │   ├── App.tsx
    │   ├── router.tsx
    │   └── providers/
    ├── features/
    │   ├── auth/
    │   ├── songs/
    │   ├── practice/
    │   │   └── audio/
    │   └── progress/
    ├── shared/
    └── lib/
```

- `app/` lắp router và provider dùng chung. Mỗi feature đặt trang, component, hook, kiểu dữ liệu và lời gọi API của mình trong `pages/`, `components/`, `hooks/`, `types.ts` và `services.ts` theo nhu cầu. Route của feature có thể khai báo trong `routes.tsx`.
- `songs/` quản lý thư viện, ký hiệu và nghe mẫu. `practice/audio/` xử lý mic, hiệu chỉnh, phát hiện cú gảy và cao độ. `progress/` hiển thị lịch sử.
- `shared/` chứa layout, UI và hook dùng lại giữa các feature. `lib/` chứa HTTP client và cấu hình, với `VITE_API_URL` trỏ đến ASP.NET Core API.

### 7.3. Luồng chấm và đồng bộ

- **Trình duyệt** lấy mic qua `getUserMedia` trên HTTPS và xử lý mẫu âm thanh bằng Web Audio với `AudioWorklet`. Lấy mốc cú gảy theo vị trí mẫu âm thanh và quy đổi đồng hồ audio sang thời gian hiển thị. Thử tắt lọc tiếng ồn, triệt vọng và tự tăng âm khi trình duyệt hỗ trợ, rồi kiểm tra cấu hình thực tế của track. Phản hồi nhịp và cao độ tính tại thiết bị. [MDN getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia) · [MDN AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet) · [W3C Web Audio](https://www.w3.org/TR/webaudio/)
- **Bộ chấm ban đầu** dò thời điểm gảy từ mức tín hiệu và biến thiên phổ. Ước lượng tần số cơ bản bằng YIN, sau đó áp dụng quy tắc ghép và ngưỡng theo cấu hình đàn. Thử với hai đoạn ngắn và mic thật để phát hiện lỗi nhầm quãng, dư âm và trễ phản hồi trước khi soạn đủ thư viện.
- **Thư viện** nạp dữ liệu phiên bản bài và cấu hình đàn từ JSON trong repo vào PostgreSQL. Backend dùng mã bài và đoạn ở API, UUID ở khóa ngoại. Khóa nội dung phiên bản và nốt, đoạn, ánh xạ dây sau khi hết nháp. `song_version_configs` có trạng thái duyệt riêng để thêm cấu hình trên bài đã phát hành.
- **Xác thực** dùng email và mật khẩu. Mã email dùng khi xác nhận đăng ký và đặt lại mật khẩu. GoTrue quản lý tài khoản, mật khẩu và phiên trong schema `auth` của PostgreSQL. API xác minh JWT và dùng `sub` là UUID tài khoản. Bảng `public.users` lưu vai trò nội bộ.
- **Khi mất mạng**, client lưu kết quả từng ô nhịp theo tài khoản và mã lượt đã cấp. Máy chủ kiểm chủ sở hữu, số nốt theo catalog và độ đầy đủ của các ô, tính tổng rồi ghi lượt cùng chi tiết trong một giao dịch. Gửi lại cùng kết quả trả bản đã lưu. Kết quả khác cho cùng mã trả HTTP 409. Lượt `expired` vẫn nhận kết quả đến muộn, lượt `abandoned` trả HTTP 409.
- **Mic** chỉ bật lúc kiểm tra, hiệu chỉnh hoặc luyện. Dừng track khi rời các chế độ này. Âm thanh của lượt tập được xử lý trong bộ nhớ thiết bị. Máy chủ nhận số đếm theo ô nhịp. Bản thu nghiên cứu dùng quy trình xin đồng ý riêng.
- **Giao diện** ưu tiên điện thoại dọc. Nút nghe, luyện, dừng và tập lại dễ bấm. Phản hồi có chữ và màu, đọc được khi âm thanh tắt. Nếu trình duyệt thiếu quyền hoặc API, cung cấp hướng dẫn và giữ chế độ nghe mẫu.

### 7.4. Dữ liệu cần lưu

| Dữ liệu | Trường cốt lõi | Nơi lưu |
| --- | --- | --- |
| Bài tập | Phiên bản, tên, nguồn, tempo, nhịp, đoạn, nốt, quyền nội dung | JSON và PostgreSQL (`songs`, `song_versions`, `segments`, `notes`) |
| Cấu hình đàn | Phiên bản, loại đàn, dây, ký hiệu và quãng, tần số đích, nốt mốc | JSON và PostgreSQL (`instruments`, `instrument_configs`, `string_mappings`, `song_version_configs`) |
| Âm mẫu | File tiếng gảy, nguồn và quyền sử dụng | File tĩnh và manifest trong repo |
| Hiệu chỉnh | Độ lệch có dấu, thời điểm đo và mic nếu nhận diện được | Trình duyệt |
| Tài khoản | UUID `sub` và vai trò trong app. Email và phiên đăng nhập do OIDC quản lý. | PostgreSQL (`users`) và dịch vụ OIDC |
| Lượt tập | Mã lượt, tài khoản, phiên bản bài và cấu hình đàn, đoạn, tốc độ, phiên bản bộ chấm, trạng thái, giờ bắt đầu, giờ nhận và các số đếm | PostgreSQL (`practice_sessions`, `practice_measure_results`). Hàng đợi gửi ở trình duyệt khi cần. |

### 7.5. Quan hệ PostgreSQL

```mermaid
erDiagram
    songs ||--o{ song_versions : "phiên bản"
    song_versions ||--o{ segments : "đoạn"
    song_versions ||--o{ notes : "nốt"
    instruments ||--o{ instrument_configs : "cấu hình"
    instrument_configs ||--o{ string_mappings : "ánh xạ"
    song_versions ||--o{ song_version_configs : "cặp được duyệt"
    instrument_configs ||--o{ song_version_configs : "cặp được duyệt"
    users ||--o{ practice_sessions : "lượt tập"
    segments o|--o{ practice_sessions : "đoạn và phiên bản bài"
    song_version_configs o|--o{ practice_sessions : "phiên bản bài và cấu hình"
    practice_sessions ||--o{ practice_measure_results : "ô nhịp"
```

- Lượt mới bắt buộc có hai khóa ngoại ghép `(segment_id, song_version_id)` và `(song_version_id, instrument_config_id)`. Lượt đã có được điền khóa khi đối chiếu được mã cũ. Giữ tổng kết và mã gốc của những lượt chưa đối chiếu được.
- Giữ hai migration đã tích hợp. `VersionPracticeCatalog` nối tiếp và nạp snapshot 5 bài để chạy thử. Bản phối và cấu hình đàn dùng để phát hành cần được nhóm duyệt trên đàn thật.

## 8. Đặc tả use case

| Mã | Use case | Tác nhân | Luồng chính và kết quả |
| --- | --- | --- | --- |
| UC01 | Register Account | Khách | Nhập tên, email, mật khẩu và xác nhận mã email để tạo tài khoản. |
| UC02 | Login / Logout | Khách, người học, quản trị viên | Đăng nhập bằng email và mật khẩu. Khi đăng xuất, phiên hiện tại kết thúc. |
| UC03 | Edit Profile | Người học | Sửa tên hoặc giới thiệu bản thân rồi lưu. Đổi mật khẩu khi đã đăng nhập yêu cầu mật khẩu hiện tại. |
| UC04 | Browse Lessons | Người học | Mở thư viện, xem bài và chọn đoạn có thể tập. Có thể mở UC08 từ bài. |
| UC07 | Practice Dan Tranh | Người học | Bao gồm Select Exercise và Evaluate Pitch and Rhythm. Chọn bài hoặc đoạn, tốc độ và bắt đầu lượt tập bằng mic. Hệ thống phản hồi theo từng nốt. |
| UC08 | Listen to Reference Recording | Người học | Mở bài hoặc chọn nghe mẫu trong UC07. Hệ thống phát âm mẫu và làm sáng nốt tương ứng. |
| UC09 | Calibrate Microphone Latency | Người học | Mở hiệu chỉnh riêng hoặc thực hiện khi chuẩn bị cho UC07. Gảy theo nhịp để đo và lưu độ lệch trên thiết bị. Mẫu thiếu ổn định thì thực hiện lại. |
| UC10 | View Practice Results | Người học | Kết thúc lượt tập để xem điểm nhịp, điểm cao độ và vị trí sai. |
| UC11 | Request AI Coaching | Người học | Gửi số liệu lượt gần nhất để nhận lời khuyên luyện tập. Bao gồm Analyze Performance Data và Generate AI Advice. Cần cấu hình nhà cung cấp AI trên API. |
| UC12 | View Personalized Learning Path | Người học | Mở Tiến độ để nhận gợi ý luyện nhịp hoặc cao độ dựa trên kết quả gần nhất. |
| UC13 | View System Statistics | Quản trị viên | Mở Quản trị trên web để xem số tài khoản ứng dụng, bài công khai và lượt tập đã lưu trên máy chủ. |
| UC14 | Manage Users | Quản trị viên | Xem danh sách tài khoản đã ghi nhận trong ứng dụng. Đổi vai trò giữa người học và người duyệt. |
| UC15 | Manage Lessons, Songs and Exercises | Quản trị viên | Tạo bài và đoạn luyện, sửa bằng phiên bản mới, ẩn bài hoặc xuất bản lại. Kết quả cũ giữ liên kết với phiên bản đã tập. |
| UC17 | Reset Password | Khách | Từ màn hình đăng nhập, yêu cầu mã qua email rồi nhập mã và mật khẩu mới. Có thể gửi lại mã hoặc thử lại khi xác nhận thất bại. |
| UC18 | View Practice History / Progress | Người học | Đăng nhập, mở Tiến độ để xem các lượt đã lưu theo bài, đoạn, tốc độ, thời gian và điểm. Khi chưa có lượt tập, màn hình hiển thị trạng thái rỗng. |
| UC19 | Tune Dan Tranh / Check Microphone | Người học | Mở Lên dây trên mobile hoặc Thiết lập micro trên web, cấp quyền mic và gảy dây để xem cao độ so với nốt mục tiêu. Nếu tín hiệu chưa đủ rõ, điều chỉnh rồi thử lại. |

Trong sơ đồ use case, UC08 và UC09 mở rộng UC07 bằng quan hệ `«extend»`. UC07 và UC11 dùng `«include»` cho các bước bắt buộc nêu trong bảng.

## 9. Nhánh nghiên cứu

Huấn luyện trước bằng dữ liệu cổ tranh rồi tinh chỉnh bằng dữ liệu đàn tranh có cải thiện phát hiện nốt gảy và cao độ khi thu bằng mic điện thoại không?

1. **Nguồn.** Guzheng_Tech99 gồm 99 bản solo cổ tranh thu trong studio, có nhãn onset, offset, cao độ và kỹ thuật từng nốt, trong đó có nhóm `Plucks`. Dùng nhãn gảy, onset và cao độ cho thí nghiệm MVP. [Dataset card](https://huggingface.co/datasets/ccmusic-database/Guzheng_Tech99) · [Bài báo ICASSP 2023](https://arxiv.org/abs/2303.13272)
2. **Dữ liệu đích.** Đề xuất thu 300–500 lần gảy đơn và ít nhất 20 lượt chơi đoạn từ 3–5 người, trên ít nhất hai đàn tranh và ba thiết bị đại diện. Có nốt lặp, gảy nhẹ/mạnh, đổi dây và âm nền. Ghi nhãn điểm bắt đầu tiếng gảy, cao độ tham chiếu, cấu hình đàn và thiết bị. Chia tập theo người trước khi tách clip để tránh trùng dữ liệu khi đánh giá.
3. **So sánh.** Chạy cùng tập kiểm thử đàn tranh giữ riêng trên ba phương án gồm bộ chấm xử lý tín hiệu, mô hình chỉ học từ đàn tranh và cùng mô hình được huấn luyện trước bằng cổ tranh rồi tinh chỉnh. Đo F1 phát hiện nốt, độ chính xác cao độ, lỗi nhầm quãng và độ trễ trên thiết bị thật. Ghi kết quả theo thiết bị và điều kiện thu.
4. **Điều kiện đưa vào web.** Chỉ cân nhắc thay bộ chấm khi mô hình cải thiện lỗi người học gặp, đạt ngưỡng phản hồi trên điện thoại và có quyền sử dụng phù hợp. Dataset card ghi **CC BY-NC-ND 4.0**. Xác nhận với bên cấp phép trước khi dùng dữ liệu hoặc trọng số huấn luyện từ nguồn này cho sản phẩm thu phí. Lộ trình phát hành dùng bộ chấm xử lý tín hiệu hoặc dữ liệu có quyền thương mại. [Dataset card](https://huggingface.co/datasets/ccmusic-database/Guzheng_Tech99) · [Creative Commons BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/)

## 10. Nghiệm thu MVP

### Chấm trên thiết bị thật

Ma trận đề xuất gồm **Android Chrome**, **iPhone Safari** và **laptop Windows Chrome** với mic tích hợp. Ghi mẫu máy, trình duyệt, cấu hình đàn và điều kiện phòng. Kiểm thử mỗi cấu hình đàn sẽ công bố. Với mỗi tổ hợp công bố, dùng tối thiểu 50 sự kiện đã đối chiếu thủ công trên âm thanh thu từ thiết bị đó.

| Chỉ tiêu | Ngưỡng đề xuất và cách đo |
| --- | --- |
| Phát hiện thời điểm gảy | F1 ≥ 90% khi ghép mỗi sự kiện nhận diện với tối đa một onset được gán nhãn trong ±75 ms, gồm nốt lặp, đổi dây và phách nghỉ. Báo riêng bỏ sót và phát hiện thừa. |
| Sai số chấm nhịp | Sau hiệu chỉnh, sai số tuyệt đối P90 ≤ 60 ms giữa độ lệch app báo và độ lệch đo độc lập từ video ghi nhịp trên màn hình cùng tiếng đàn. Thử cả cú gảy sớm và trễ trong cửa sổ ghép. |
| Nhận cao độ | ≥ 90% onset ghép được có cao độ trong ±45 cent so với tần số tham chiếu của nốt đã gảy. Tính trường hợp chưa rõ và sai quãng là lỗi. |
| Phản hồi tức thời | Với các nốt ghép được, P95 ≤ 200 ms từ cú gảy thật đến khi cả hai trạng thái của nốt được hiển thị. Đo xuyên suốt từ mic đến màn hình, ví dụ bằng video thu đồng thời tiếng đàn và màn hình. |
| Hành vi khi có nhiễu | Có bài thử với phòng yên, tiếng động ngắn, dây ngân và mic bị vỡ tiếng. Mic tắt trong chế độ nghe mẫu. Dừng đúng khi mất quyền hoặc tín hiệu hỏng kéo dài. |

### Luồng người dùng và phát hành

- Chạy xUnit bằng `dotnet test backend/LuyenTranh.slnx` với PostgreSQL thật. Kiểm tra nâng schema có dữ liệu, quyền theo tài khoản, số nốt từng ô, gửi đồng thời cùng lượt, HTTP 409 khi đổi điểm và lịch sử theo giờ bắt đầu.
- Kiểm trường hợp đúng/sớm/trễ, cao/thấp, sai quãng, bỏ một nốt rồi bắt đúng nốt sau, gảy thừa, hai nốt giống nhau liền nhau, đổi tempo và chơi theo từng đoạn.
- Kiểm từ chối mic, hiệu chỉnh không đủ mẫu, đổi thiết bị, ẩn tab, mất mạng khi kết thúc, đồng bộ lại và xem kết quả ở máy thứ hai. Mỗi lượt hoàn thành có đúng một bản ghi.
- Thử với tối thiểu 5 người mới. Đề xuất ít nhất 4 người tự mở bài, hoàn thành đoạn đầu và giải thích được một lỗi nhịp hoặc cao độ mà không cần người hướng dẫn.
- Đủ 5 bài đã duyệt và các chức năng F01–F07 mới chốt bản học tập. Chỉ công bố hỗ trợ cổ tranh sau khi cấu hình cổ tranh đạt ma trận riêng.

## 11. Thứ tự triển khai

Các thay đổi backend và schema đi vào `dev` qua pull request theo quy ước repo.

1. **Thử lõi:** Chốt một cấu hình đàn tranh và hai đoạn ngắn. Làm nghe mẫu, thu mic, đo độ trễ, phát hiện nốt, cao độ và chấm trực tiếp trên Android, iPhone và laptop. Dùng số đo để chốt ngưỡng chấm.
2. **Hoàn thiện bản học tập:** Mở tới 5 bài, hoàn thiện hướng dẫn và khả năng tập lại, thêm đăng nhập, lưu tiến độ và chạy thử với người mới.
3. **Kiểm thử cổ tranh:** Lập bảng dây và tần số riêng, kiểm thử cùng bài và ngưỡng công bố. Mở tùy chọn trên web khi đạt.
5. **Nghiên cứu song song:** Thu bộ dữ liệu đàn tranh sau khi chốt cách gán nhãn. So sánh ba phương án trên tập giữ riêng và đối chiếu với ngưỡng thiết bị.

## 12. Điểm cần nhóm chốt khi review

- Cấu hình lên dây, giọng, quãng, ký hiệu và người duyệt nội dung. Xác nhận đàn và thiết bị thật có thể mượn để kiểm thử, nhất là cổ tranh và iPhone.
- Chọn 5 phiên bản bài đầu và nguồn âm mẫu. Chốt ai soạn đoạn, ai chơi đối chiếu và quyền sử dụng từng bản.
- Chốt mốc mở cổ tranh dựa trên thiết bị và kết quả kiểm thử. Chốt ngưỡng chấm sau khi thử hai đoạn đầu với người mới.
- Chốt quyền và phương thức thu dữ liệu nghiên cứu, tập giữ riêng và cách đánh giá khi nhóm cân nhắc đưa mô hình vào web.


