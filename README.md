# DTLPS

Web tự luyện đàn tranh và cổ tranh cho người Việt. Đặc tả: [documents/PROJECT_SPEC.md](documents/PROJECT_SPEC.md). Báo cáo rà soát: [documents/PROJECT_REVIEW.md](documents/PROJECT_REVIEW.md).

## Yêu cầu

- .NET 10 SDK (phiên bản được ghim trong `backend/global.json`)
- Node.js 22 và pnpm (`packageManager` trong `frontend/package.json`)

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
