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

```bash
cd backend
dotnet test DTLPS.slnx
dotnet run --project DTLPS.API
```

Kiểm tra nhanh: `GET /health`.

## Frontend

```bash
cd frontend
cp .env.example .env
pnpm install
pnpm dev
pnpm build
```

`VITE_API_URL` trỏ đến ASP.NET Core API.
