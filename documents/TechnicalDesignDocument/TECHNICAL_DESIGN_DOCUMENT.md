# Thiết kế kỹ thuật luyen-tranh

Tài liệu mô tả kiến trúc đang chạy của Tiếng Tranh. Xem [UC](../UC/USE_CASE_SPECIFICATIONS.md), [BR](../BR/BUSINESS_RULES.md) và [ST](../ST/SYSTEM_TEST.md).

## 1. Kiến trúc

```mermaid
flowchart LR
    Web["Web React / TypeScript"]
    Mobile["Flutter Android / iOS"]
    Auth["GoTrue"]
    API["ASP.NET Core API"]
    Service["Service"]
    Repo["Repository / EF Core"]
    DB[("PostgreSQL")]
    AI["Gemini generateContent"]
    Web -->|"Email, OTP, hồ sơ"| Auth
    Mobile -->|"Email, OTP, hồ sơ"| Auth
    Auth -->|"Dữ liệu xác thực"| DB
    Web -->|"JSON / Bearer JWT"| API
    Mobile -->|"JSON / Bearer JWT"| API
    API --> Service --> Repo --> DB
    Service -->|"Số đếm của lượt tập"| AI
```

| Thành phần | Trách nhiệm |
| --- | --- |
| Web | Vite + React. Route đăng nhập, thư viện, phòng luyện, thiết lập mic, tiến độ, tài khoản và quản trị. Web Audio xử lý thu/phát tại máy. [Router](../../frontend/src/app/router.tsx) · [Audio input](../../frontend/src/features/practice/audio/input.ts) |
| Mobile | Flutter. Dùng luồng PCM để lên dây, hiệu chỉnh và chấm. Dùng kho bảo mật cho phiên và SharedPreferences cho dữ liệu luyện cục bộ. [Mobile README](../../mobile/README.md) · [PracticeSession](../../mobile/lib/practice/practice_session.dart) · [AccountSession](../../mobile/lib/account_session.dart) |
| API | ASP.NET Core trên .NET 10. Controller xử lý JWT, kiểm DTO và ánh xạ lỗi nghiệp vụ sang HTTP. CORS giới hạn origin khai báo, phương thức GET/POST/PUT và các header cần thiết. [Program](../../backend/LuyenTranh.API/Program.cs) |
| Service | Xác nhận cấu hình bài–đàn–đoạn, kiểm kết quả từng ô nhịp, kiểm bản tập nhập từ quản trị và tạo request Gemini. [PracticeSessionService](../../backend/LuyenTranh.Service/PracticeSessions/PracticeSessionService.cs) · [CatalogService](../../backend/LuyenTranh.Service/Catalog/CatalogService.cs) · [CoachingService](../../backend/LuyenTranh.Service/PracticeSessions/CoachingService.cs) |
| Repository | EF Core và Npgsql với PostgreSQL. Truy vấn theo chủ tài khoản, quản lý phiên bản bài tập và các giao dịch ghi điểm. [CatalogRepository](../../backend/LuyenTranh.Repository/CatalogRepository.cs) · [PracticeSessionRepository](../../backend/LuyenTranh.Repository/PracticeSessionRepository.cs) |

## 2. Dữ liệu và phân quyền

```mermaid
erDiagram
    users ||--o{ practice_sessions : owns
    songs ||--o{ song_versions : versions
    song_versions ||--o{ notes : contains
    song_versions ||--o{ segments : defines
    instruments ||--o{ instrument_configs : versions
    instrument_configs ||--o{ string_mappings : maps
    song_versions ||--o{ song_version_configs : supports
    instrument_configs ||--o{ song_version_configs : validates
    segments o|--o{ practice_sessions : selects
    song_version_configs o|--o{ practice_sessions : uses
    practice_sessions ||--o{ practice_measure_results : records
```

- **Tài khoản.** GoTrue quản lý email, OTP, mật khẩu, phiên và metadata `display_name`, `bio`. `users` của ứng dụng ghi UUID từ JWT `sub` và vai trò. Quyền quản trị đọc từ bảng này. Client ghi nhận tài khoản sau khi có phiên hợp lệ. Mở lượt tập cũng tạo bản ghi nếu thiếu. [Cấu hình Auth](../../docker/docker-compose.auth.yml) · [CatalogController](../../backend/LuyenTranh.API/Controllers/CatalogController.cs)
- **Danh mục.** `songs.code` duy nhất. `song_versions` duy nhất theo bài và số phiên bản. Nốt và đoạn gắn vào phiên bản. Cặp `song_version_configs` xác định phiên bản bài có thể chấm với cấu hình đã công khai. Migration nạp dữ liệu mẫu từ `PrototypeV1.json`. [CatalogConfiguration](../../backend/LuyenTranh.Repository/Configurations/CatalogConfiguration.cs) · [Snapshot](../../backend/LuyenTranh.Repository/Catalog/PrototypeV1.json)
- **Lượt tập.** `practice_sessions.id` là UUID máy chủ cấp. Các khóa ngoại ghép `(segment_id, song_version_id)` và `(song_version_id, instrument_config_id)` bảo đảm tham chiếu đúng đoạn và cấu hình. Dòng cũ có thể chỉ còn mã chuỗi. `practice_measure_results` dùng khóa chính `(session_id, measure)`. Chỉ mục một phần tối ưu tải lượt hoàn thành theo chủ và giờ bắt đầu. [PracticeSessionConfiguration](../../backend/LuyenTranh.Repository/Configurations/PracticeSessionConfiguration.cs)
- **Trên thiết bị.** Web dùng localStorage cho lượt luyện, nguồn thu và độ trễ. App dùng SharedPreferences cho các dữ liệu này. Mic được xử lý tại thiết bị. Client gửi kết quả dạng số đếm cho API. [Web storage](../../frontend/src/lib/practiceStorage.ts) · [Mobile progress](../../mobile/lib/practice/progress.dart)

## 3. Hợp đồng HTTP

API nhận và trả JSON. Các đường dẫn cần xác thực dùng `Authorization: Bearer <access-token>`. Thiếu JWT hợp lệ trả HTTP 401. JWT hợp lệ nhưng thiếu vai trò quản trị trả HTTP 403 ở các đường dẫn admin. [PracticeSessionsController](../../backend/LuyenTranh.API/Controllers/PracticeSessionsController.cs) · [CatalogController](../../backend/LuyenTranh.API/Controllers/CatalogController.cs) · [CoachingController](../../backend/LuyenTranh.API/Controllers/CoachingController.cs)

| API | Quyền | Request và kết quả |
| --- | --- | --- |
| `GET /health` | Công khai | HTTP 200 khi endpoint health trả khỏe. |
| `GET /api/catalog/songs` | Công khai | HTTP 200, phiên bản công khai mới nhất theo mã bài, gồm nốt, đoạn, tempo và cờ `graded`. Giao diện Thư viện yêu cầu phiên. |
| `PUT /api/catalog/account` | Có JWT | HTTP 204, ghi nhận UUID của phiên vào `users` nếu chưa có. |
| `POST /api/practice-sessions` | Có JWT | Gửi `songVersion` dạng `goi-day-ho:1`, `instrumentConfigVersion` dạng `dan-tranh:1`, `segment`, `tempoPercent` và tùy chọn `scorerVersion` mặc định `dsp-v1`. HTTP 201 trả `id`, `targetNoteCount`, `startedAt`. |
| `PUT /api/practice-sessions/{id}/result` | Chính chủ | Gửi mảng `measures` đủ các ô của đoạn. HTTP 200 trả kết quả đã lưu. Dữ liệu sai trả 400, ngoài chủ hoặc không tồn tại trả 404, khác kết quả đã lưu hoặc lượt bỏ dở trả 409. |
| `POST /api/practice-sessions/{id}/abandon` | Chính chủ | HTTP 204 nếu đánh dấu được hoặc đã bỏ dở. Lượt hoàn thành trả 409. |
| `GET /api/practice-sessions` | Có JWT | `offset` mặc định 0, `limit` mặc định 20, tối đa 100. Trả lượt hoàn thành của UUID trong token. |
| `POST /api/coaching` | Có JWT | Gửi `total`, `rhythmCorrect`, `pitchCorrect`, `missed`, `extras`. HTTP 200 trả `{ advice }`. Lỗi dữ liệu 400, vượt giới hạn 429, lỗi Gemini 502, thiếu key 503. |
| `GET /api/catalog/admin` | Admin | HTTP 204 nếu có quyền. |
| `GET /api/catalog/admin/statistics` | Admin | Trả `practiceAccounts`, `publishedSongs`, `completedSessions`. |
| `GET /api/catalog/admin/accounts?offset=0` | Admin | Trả trang tối đa 50 cặp `id` và `role`. |
| `PUT /api/catalog/admin/accounts/{id}/{role}` | Admin | Đổi `learner` hoặc `reviewer`, HTTP 204. Vai trò sai trả 400, đích không có hoặc là quản trị viên trả 404. |
| `GET /api/catalog/admin/songs` | Admin | Trả phiên bản gần nhất trong các trạng thái công khai và đã ẩn. |
| `POST /api/catalog/songs` | Admin | `code`, `title`, `source`, `bpm`, `beatsPerBar`, `chart`. Có thể gửi `sections`, `currentVersion`, `restore`. HTTP 201, 400 sai dữ liệu, 409 mã trùng hoặc phiên bản xung đột. |
| `POST /api/catalog/songs/{code}/retire` | Admin | HTTP 204 nếu có phiên bản công khai được ẩn, 404 nếu không còn phiên bản công khai. |

Mỗi phần tử `measures` gồm `measure`, `targetNoteCount`, `onTimeNoteCount`, `earlyNoteCount`, `lateNoteCount`, `inPitchNoteCount`, `highNoteCount`, `lowNoteCount`, `unclearPitchNoteCount`, `missedNoteCount` và `extraNoteCount`. API xác thực số nốt theo dữ liệu bài, cộng các ô và gán `completedAt` từ đồng hồ máy chủ. [Hợp đồng DTO](../../backend/LuyenTranh.Service/PracticeSessions/PracticeSessionContracts.cs)

## 4. Luyện tập, đồng bộ và xử lý lỗi

```mermaid
sequenceDiagram
    actor Learner as Người học
    participant Client as Web / Mobile
    participant API
    participant DB as PostgreSQL
    Learner->>Client: Chọn đoạn, tốc độ và bật mic
    par Chấm tại thiết bị
        Client->>Client: Đếm nhịp, bù độ trễ, chấm từng nốt
    and Cấp mã lượt khi đủ điều kiện
        Client->>API: POST /api/practice-sessions
        API->>DB: Lưu lượt started
        API-->>Client: ID và giờ bắt đầu
    end
    Client->>Client: Lưu kết quả cục bộ
    opt Đã có mã server
        Client->>API: PUT /api/practice-sessions/{id}/result
        API->>DB: Chuyển completed và ghi các ô trong một giao dịch
        API-->>Client: Kết quả đã lưu
    end
    Learner->>Client: Mở Tiến độ
    Client->>API: Thử gửi lượt chờ và tải các lượt hoàn thành
```

- **Bộ chấm.** Lưới phách đổi sang thời gian theo BPM và tốc độ. Client trừ độ trễ đã hiệu chỉnh, ghép sự kiện vào cửa sổ gần nốt, sau đó phân loại nhịp và cao độ độc lập. Âm mẫu được tạo từ dữ liệu nốt. Khi mic bị ngắt hoặc app rời ngữ cảnh thu, code giải phóng tài nguyên và người học có thể thực hiện lại. [Web scorer](../../frontend/src/features/practice/scoring.ts) · [Mobile scorer](../../mobile/lib/practice/scoring.dart) · [Web Audio](../../frontend/src/features/practice/audio/input.ts)
- **Ghi đồng thời.** Repository cập nhật có điều kiện theo chủ, mã lượt và trạng thái còn mở. Giao dịch thắng mới ghi các ô nhịp. Nếu ghi ô thất bại, giao dịch rollback. Service trả bản đã ghi khi request gửi lại trùng, trả 409 nếu số liệu thay đổi. DTO tổng kết cũ vẫn dùng cho lượt không có `scorerVersion`. [Repository lượt tập](../../backend/LuyenTranh.Repository/PracticeSessionRepository.cs) · [Service lượt tập](../../backend/LuyenTranh.Service/PracticeSessions/PracticeSessionService.cs)
- **Mất mạng.** Khi đã có mã server, hàng đợi dùng lại mã đó. Web gửi lại khi mở Tiến độ hoặc có sự kiện online tại trang, mobile thử lại khi tải lịch sử. Nếu chưa có mã hoặc bài/tốc độ không thuộc phạm vi API, kết quả chỉ lưu cục bộ. Mobile đọc một trang tối đa 100 lượt server. API có endpoint đánh dấu bỏ dở. Luồng luyện hiện tại dừng thiết bị và chưa gọi endpoint này. [Web sync](../../frontend/src/features/progress/practiceSync.ts) · [Mobile sync](../../mobile/lib/practice/progress.dart)
- **Xuất bản.** Sửa bài hoặc xuất bản lại tạo phiên bản mới. Repository dùng giao dịch và đồng bộ thao tác trên cùng dòng bài khi sửa hoặc ẩn. Lịch sử giữ khóa ngoại tới phiên bản cũ. `currentVersion` giúp phát hiện chỉnh sửa dựa trên phiên bản lỗi thời. [CatalogRepository](../../backend/LuyenTranh.Repository/CatalogRepository.cs)
- **Gemini.** Backend gọi `generateContent` qua HTTPS với `x-goog-api-key`, model mặc định `gemini-flash-latest` và thời hạn 20 giây. API trả phần text của candidate, bỏ phần có `thought=true`. Lộ trình là quy tắc trên client và dùng được khi chưa bật Gemini. [CoachingService](../../backend/LuyenTranh.Service/PracticeSessions/CoachingService.cs) · [LearningPlan](../../frontend/src/features/progress/components/LearningPlan.tsx)

## 5. Cấu hình và vận hành

| Môi trường | Cấu hình cần có |
| --- | --- |
| PostgreSQL và GoTrue | Dùng Docker Compose trong `docker/`. Áp dụng migration EF theo [README](../../README.md). Với Auth cục bộ, dùng Mailpit để đọc mã. |
| ASP.NET API | Đặt `ConnectionStrings:Default`, cấu hình JWT từ issuer hoặc signing key cục bộ và khai báo các origin web trong `Cors:AllowedOrigins`. |
| Gemini | Đặt `Coaching:ApiKey` trong `backend/LuyenTranh.API/appsettings.json` cục bộ hoặc cấu hình môi trường triển khai. `Coaching:Model` là tùy chọn. Key chỉ ở phía server. |
| Web | `VITE_API_URL` trỏ API và `VITE_AUTH_URL` trỏ GoTrue. `VITE_AUTH_PUBLIC_KEY` dùng nếu gateway yêu cầu. Mic chạy trên HTTPS hoặc localhost với Web Audio. |
| Mobile | Cấp URL qua `LUYEN_TRANH_API_URL`, `LUYEN_TRANH_AUTH_URL` và public key nếu cần. Quyền mic và lựa chọn nguồn thu phụ thuộc thiết bị. |
