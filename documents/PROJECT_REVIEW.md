# Báo cáo rà soát dự án luyen-tranh

Ngày rà soát: 02/12/2026 · Nhánh `main` · Commit mới nhất: `e89f55a`

Phạm vi: đọc toàn bộ 32 file đang được git theo dõi, chạy thử build phía frontend và thử build/test phía backend. Mọi nhận định dưới đây đều dựa trên nội dung file hoặc kết quả lệnh đã chạy. Chỗ nào không kiểm chứng được thì ghi rõ.

## 1. Tóm tắt

- luyen-tranh là web tự luyện đàn tranh/cổ tranh cho người Việt (chi tiết ở `documents/PROJECT_SPEC.md`, bản đề xuất v0.2).
- Hiện trạng: **mới ở mức khung dự án (scaffold)**. Chưa có chức năng nghiệp vụ nào trong F01–F08.
- Frontend build thành công. Backend build và test qua (1/1) sau khi cài .NET SDK 10.0.404.
- Sau lần rà soát đầu, đã bổ sung `backend/global.json`, `frontend/.env.example`, `.github/workflows/ci.yml` và viết lại `README.md`. CI chưa chạy vì chưa push lên GitHub.

## 2. Cấu trúc dự án

```
luyen-tranh/
├── README.md                  (yêu cầu môi trường, lệnh chạy/test/build)
├── .github/workflows/ci.yml   (CI: dotnet test + pnpm build)
├── .gitignore
├── documents/PROJECT_SPEC.md  (đặc tả 221 dòng, tiếng Việt)
├── backend/                   (.NET, giải pháp LuyenTranh.slnx)
│   ├── Directory.Build.props  (net10.0, ImplicitUsings, Nullable)
│   ├── global.json            (ghim .NET SDK 10.0.100, rollForward latestFeature)
│   ├── LuyenTranh.API/             (Program.cs, Controllers/.gitkeep)
│   ├── LuyenTranh.Service/         (chỉ có .csproj)
│   ├── LuyenTranh.Repository/      (.csproj, Configurations/ và Entities/ chỉ có .gitkeep)
│   └── LuyenTranh.Test/            (1 test: HealthEndpointTests)
└── frontend/                  (React + Vite + TypeScript, pnpm)
    └── src/ app/, features/, shared/, lib/, main.tsx
```

Lịch sử git có 3 commit: `Initial commit`, thêm đặc tả và `.gitkeep`, rồi khởi tạo frontend.

## 3. Backend

| Mục | Hiện trạng |
| --- | --- |
| Framework | `net10.0` đặt tại `Directory.Build.props` (áp dụng cho cả 4 project) |
| Tham chiếu | API → Service → Repository; Test → API. Đúng mô hình ba tầng trong spec mục 7.1 |
| `Program.cs` | `AddControllers`, `AddHealthChecks`, `MapControllers`, `MapHealthChecks("/health")`. Có `public partial class Program` để dùng với `WebApplicationFactory` |
| Controller | Chưa có (chỉ `.gitkeep`) |
| Service / Repository | Chưa có mã nguồn, chưa có Entity, chưa có DbContext hay kết nối CSDL (nhóm đã chốt dùng PostgreSQL, chưa cài đặt) |
| Test | Một test xUnit: `GET /health` kỳ vọng HTTP 200. Gói: `Microsoft.AspNetCore.Mvc.Testing 10.0.11`, `xunit 2.9.3`, `Microsoft.NET.Test.Sdk 18.11.0`, `xunit.runner.visualstudio 3.1.5` |

### Kết quả chạy thực tế

Lệnh: `dotnet test backend/LuyenTranh.slnx`

- Lần chạy đầu (SDK 8.0.411 và 9.0.305): thất bại ở bước restore với `NETSDK1045` vì không hỗ trợ `net10.0`. Đây là vấn đề môi trường.
- Sau khi cài .NET SDK 10.0.404 (winget, `Microsoft.DotNet.SDK.10`): build cả 4 project thành công, test `Health_ReturnsOk` **qua (1/1, 0 lỗi)**. Các gói NuGet khai báo trong `LuyenTranh.Test.csproj` đều restore được.

## 4. Frontend

| Mục | Hiện trạng |
| --- | --- |
| Công nghệ | React 19.2.8, react-router-dom 7.18.4, TypeScript 6.0.2, Vite 8.3.0, `@vitejs/plugin-react` 6.1.1. Phiên bản đều được ghim cố định (không dùng `^`) |
| Trình quản lý gói | pnpm (`packageManager: pnpm@11.8.0`) |
| Alias | `@/*` → `./src/*` (khai báo trong `tsconfig.json`, bật trong Vite bằng `resolve.tsconfigPaths`) |
| Router | `createBrowserRouter` với một route `/` → `SongsPage` |
| Trang | `SongsPage` chỉ hiển thị tiêu đề "Luyện đàn tranh và cổ tranh" |
| Thư mục rỗng | `features/auth`, `billing`, `practice/audio`, `progress`, `app/providers`, `lib`, `shared/*` (chỉ `.gitkeep`) |
| Script | `dev`, `build` (`tsc --noEmit && vite build`), `preview`. **Không có** script test hay lint |

### Kết quả chạy thực tế

- `pnpm install --frozen-lockfile`: thành công (lockfile khớp `package.json`).
- `pnpm build`: **thành công** (24 module, tạo `dist/index.html` và một bundle JS 281.52 kB, gzip 89.61 kB). Kiểm tra kiểu TypeScript qua.
- Lưu ý: máy đang dùng pnpm 10.33.0 trong khi `packageManager` ghi 11.8.0; vẫn chạy được, không có lỗi.
- `node_modules/` và `dist/` nằm trong `.gitignore` nên không làm bẩn repo.

## 5. Đối chiếu với đặc tả

| Hạng mục trong spec | Trạng thái |
| --- | --- |
| Cấu trúc backend ba tầng + `LuyenTranh.Test` (mục 7.1) | Có khung, khớp spec |
| Cấu trúc frontend `app/features/shared/lib` (mục 7.2) | Có khung, khớp spec; chưa có `routes.tsx`, `services.ts`, `types.ts` (spec nói "theo nhu cầu") |
| F01 Thư viện bài | Chưa làm (mới có trang tiêu đề) |
| F02–F06 Ký hiệu, nghe mẫu, mic, hiệu chỉnh, chấm, kết quả | Chưa làm |
| F07 Tài khoản/tiến độ | Chưa làm (backend chưa có xác thực, chưa có CSDL) |
| F08 Dùng thử/đăng ký | Chưa làm (đúng kế hoạch: chỉ cho bản thu phí) |
| `VITE_API_URL` cho HTTP client (mục 7.2) | Chưa dùng; `lib/` rỗng |
| `/health` endpoint | Có (không nằm trong spec, hợp lý cho kiểm thử khởi đầu) |
| Bước 1 "Thử lõi" (mục 11) | Chưa bắt đầu về mã nguồn |

## 6. Vấn đề và rủi ro đã xác định

Xếp theo mức ưu tiên giảm dần.

1. ~~Không build được backend (thiếu .NET 10 SDK)~~ **Đã xử lý:** đã cài SDK 10.0.404 và thêm `backend/global.json`. Thành viên khác vẫn cần tự cài SDK 10.
2. ~~Backend chưa được kiểm chứng~~ **Đã xử lý:** `dotnet test` qua 1/1.
3. **CI đã được thêm** (`.github/workflows/ci.yml`) nhưng **chưa chạy thực tế** vì chưa push. Cần xem kết quả lần chạy đầu trên GitHub.
4. **Frontend chưa có test và lint.** `package.json` không có script tương ứng; spec không nêu rõ framework test frontend, nhóm nên chốt (đặc biệt cho logic chấm nhịp/cao độ vốn rất cần test đơn vị).
5. ~~Chưa có cấu hình môi trường mẫu~~ **Đã xử lý:** thêm `frontend/.env.example` (`VITE_API_URL`). Frontend chưa đọc biến này vì `lib/` còn rỗng.
6. **Chưa có CORS và cấu hình API cho frontend.** Backend chưa bật CORS; frontend chạy ở origin khác (Vite dev) sẽ bị chặn khi bắt đầu gọi API.
7. ~~README gần như trống~~ **Đã xử lý:** README có yêu cầu môi trường và lệnh chạy/test/build.
8. **`LuyenTranh.Test` chỉ tham chiếu `LuyenTranh.API`.** Hiện đủ dùng vì tham chiếu bắc cầu, nhưng spec nói test sẽ kiểm thử cả Service và Repository; khi có mã ở hai tầng đó nên thêm tham chiếu trực tiếp.
9. **Chênh lệch nhỏ về công cụ:** pnpm cục bộ (10.33.0) khác `packageManager` (11.8.0). Không gây lỗi hiện tại, chỉ cần lưu ý để đồng nhất.

## 7. Về chính đặc tả (`PROJECT_SPEC.md`)

- Tài liệu rõ ràng, nhất quán về phạm vi MVP, chức năng, tiêu chí nghiệm thu và thứ tự triển khai; mục 12 liệt kê các điểm nhóm còn phải chốt.
- Các quyết định còn mở theo chính spec: cấu hình lên dây và người duyệt nội dung, 5 bài và nguồn âm mẫu, giá và cổng thanh toán, quyền dùng dữ liệu nghiên cứu.
- Rủi ro pháp lý đã được spec nêu: bộ dữ liệu Guzheng_Tech99 ghi giấy phép **CC BY-NC-ND 4.0**, cần xác nhận trước khi dùng cho sản phẩm thu phí. (Nội dung này lấy từ spec, tôi không truy cập nguồn bên ngoài để xác minh.)

## 8. Đề xuất bước tiếp theo

1. Push nhánh và xem kết quả CI lần đầu.
2. Các thành viên khác cài .NET 10 SDK (README đã hướng dẫn).
3. Chốt framework test frontend (ví dụ để test thuật toán chấm), rồi bắt đầu bước 1 "Thử lõi" trong spec mục 11.
4. Bật CORS và thêm kết nối PostgreSQL (chọn thư viện truy cập dữ liệu, ví dụ EF Core + Npgsql) khi bắt đầu làm API đầu tiên.

## 9. Giới hạn của báo cáo

- CI GitHub Actions chưa được chạy thực tế; kết quả build/test ở trên là từ máy cục bộ.
- Không chạy dev server hay mở giao diện trên trình duyệt; chỉ kiểm tra bằng build và đọc mã.
- Không đánh giá nội dung âm nhạc, thuật toán chấm hay các nguồn ngoài trong spec vì chưa có mã triển khai tương ứng.
