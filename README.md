# DTLPS

Web tự luyện đàn tranh và cổ tranh cho người Việt. Đặc tả: [documents/PROJECT_SPEC.md](documents/PROJECT_SPEC.md). Báo cáo rà soát: [documents/PROJECT_REVIEW.md](documents/PROJECT_REVIEW.md).

## Yêu cầu

- .NET 10 SDK (phiên bản được ghim trong `backend/global.json`)
- Docker (chạy PostgreSQL cho môi trường phát triển)
- Node.js 22 và pnpm (`packageManager` trong `frontend/package.json`)

## Cơ sở dữ liệu (PostgreSQL)

Cần Docker. Compose nằm trong thư mục `docker/`.

```bash
docker compose -f docker/docker-compose.yml up -d
```

Chuỗi kết nối phát triển nằm trong `backend/DTLPS.API/appsettings.Development.json`.

Áp dụng migration trên cơ sở dữ liệu mới hoặc đã có dữ liệu:

```bash
cd backend
dotnet tool restore
dotnet ef database update --project DTLPS.Repository
```

Migration `VersionPracticeCatalog` giữ lượt cũ, đối chiếu UUID cho mã bài và đoạn đã biết, rồi nạp 5 bài thử nghiệm từ `backend/DTLPS.Repository/Catalog/PrototypeV1.json`. Khi cần quay lại schema cũ, phục hồi từ bản sao lưu. Schema cũ thiếu dữ liệu kết quả ô nhịp và phiên bản thư viện.

## Backend

```powershell
cd backend
dotnet test DTLPS.slnx
$env:ASPNETCORE_ENVIRONMENT = "Development"
dotnet run --project DTLPS.API
```

Kiểm tra nhanh: `GET /health`.

### API tiến độ luyện tập

Dùng access token `Authorization: Bearer <token>` của dịch vụ OIDC đăng nhập bằng liên kết email. Cấu hình `Auth__Authority` (URL HTTPS của dịch vụ), `Auth__Audience` (audience của API) và `Cors__AllowedOrigins__0` (origin FE khi triển khai). Token cần `sub` là UUID. BE tạo dòng `users` từ `sub` lúc cấp lượt đầu tiên.

| API | Dữ liệu |
| --- | --- |
| `POST /api/practice-sessions` | Gửi `songVersion` (ví dụ `goi-day-ho:1`), `instrumentConfigVersion` (`dan-tranh:1`), `segment` (`ca-bai`, `cau-1` hoặc `cau-2`), `tempoPercent` (`75` hoặc `100`) và `scorerVersion` (mặc định `dsp-v1`). HTTP 201 trả `id`, `targetNoteCount`, `startedAt`. |
| `PUT /api/practice-sessions/{id}/result` | Gửi `measures` với đủ các ô nhịp của đoạn. BE tính tổng và ghi `completedAt` theo giờ nhận. Gửi lại cùng kết quả trả HTTP 200, kết quả khác trả HTTP 409. |
| `POST /api/practice-sessions/{id}/abandon` | Đánh dấu lượt dở dang. Gọi lại trên lượt đã bỏ dở trả HTTP 204. |
| `GET /api/practice-sessions?offset=0&limit=20` | Trả lượt hoàn thành của tài khoản, sắp theo `startedAt` mới nhất trước, kèm hai tỉ lệ và kết quả ô nhịp. |

Mỗi phần tử `measures` cần `measure`, `targetNoteCount`, `onTimeNoteCount`, `earlyNoteCount`, `lateNoteCount`, `inPitchNoteCount`, `highNoteCount`, `lowNoteCount`, `missedNoteCount`, `unclearPitchNoteCount` và `extraNoteCount`. Ô nhịp toàn phách nghỉ có `targetNoteCount` bằng 0. Lượt đã cấp trước migration vẫn nhận payload tổng kết cũ để đồng bộ hàng đợi.

Đặt `DTLPS_TEST_CONNECTION_STRING` tới DB PostgreSQL kiểm thử để chạy ca tích hợp nâng schema, lưu đồng thời và phân quyền. Test tạo schema riêng rồi dọn sau khi chạy.

## Frontend

```bash
cd frontend
cp .env.example .env
pnpm install
pnpm dev
pnpm build
```

`VITE_API_URL` trỏ đến ASP.NET Core API.

## App Android và iOS

App Flutter nằm trong `mobile/`, gồm thư viện, nghe mẫu, luyện với micro và tiến độ trên thiết bị. [Cách chạy và kiểm thử](mobile/README.md)
