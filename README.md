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

Áp dụng migration (lần đầu hoặc khi có migration mới):

```bash
cd backend
dotnet tool restore
dotnet ef database update --project DTLPS.Repository
```

## Backend

```powershell
cd backend
dotnet test DTLPS.slnx
$env:ASPNETCORE_ENVIRONMENT = "Development"
dotnet run --project DTLPS.API
```

Kiểm tra nhanh: `GET /health`.

### API tiến độ luyện tập

Dùng access token `Authorization: Bearer <token>` của dịch vụ OIDC đăng nhập bằng liên kết email. Cấu hình `Auth__Authority` (URL HTTPS của dịch vụ), `Auth__Audience` (audience của API) và `Cors__AllowedOrigins__0` (origin FE khi triển khai). Token cần `sub` là UUID của tài khoản.

| API | Dữ liệu |
| --- | --- |
| `POST /api/practice-sessions` | Gửi `songVersion` (ví dụ `goi-day-ho:1`), `instrumentConfigVersion` (`dan-tranh:1`), `segment` (`ca-bai`, `cau-1` hoặc `cau-2`) và `tempoPercent` (`75` hoặc `100`). HTTP 201 trả `id`, `targetNoteCount`, `startedAt`. |
| `PUT /api/practice-sessions/{id}/result` | Gửi `targetNoteCount`, `onTimeNoteCount`, `inPitchNoteCount`, `missedNoteCount`, `unclearPitchNoteCount`, `extraNoteCount` và `completedAt` (ISO 8601). Gửi lại cùng mã lượt và tài khoản sẽ nhận kết quả đã lưu. |
| `GET /api/practice-sessions?offset=0&limit=20` | Trả lượt hoàn thành của tài khoản, mới nhất trước, kèm `onTimePercent` và `inPitchPercent`. |

Đặt `DTLPS_TEST_CONNECTION_STRING` tới DB PostgreSQL kiểm thử để chạy ca tích hợp lưu đồng thời và phân quyền. Ca này tạo schema riêng rồi dọn sau khi chạy.

## Frontend

```bash
cd frontend
cp .env.example .env
pnpm install
pnpm dev
pnpm build
```

`VITE_API_URL` trỏ đến ASP.NET Core API.
