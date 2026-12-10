# Quy ước phát triển luyen-tranh

## 1. Nhánh 
tên nhánh đặt tiếng anh
| Nhánh | Quy ước |
| --- | --- |
| `dev` | Nhánh tích hợp của nhóm. Mọi thay đổi, kể cả tài liệu, đi vào `dev` qua pull request. |
| `main` | Nhánh chỉ đọc trong luồng phát triển. Từ chối merge mọi PR có base `main`. |
| `<loại>/<mô-tả>` | Mỗi công việc có một nhánh riêng, tạo từ `origin/dev`. |

Mô tả nhánh dùng chữ thường, không dấu, phân cách bằng dấu gạch ngang. Có mã công việc thì đặt ngay sau dấu `/`, ví dụ `feat/42-fe-luu-tien-do`.

| Tiền tố | Dùng cho | Ví dụ |
| --- | --- | --- |
| `feat/` | Chức năng mới | `feat/fe-luu-tien-do` |
| `fix/` | Sửa lỗi | `fix/be-luu-luot-luyen` |
| `refactor/` | Chỉnh cấu trúc code | `refactor/fe-cham-nhip` |
| `docs/` | Tài liệu | `docs/coding-convention` |
| `test/` | Kiểm thử | `test/be-luot-luyen` |
| `chore/` | Công cụ, cấu hình và phụ thuộc | `chore/cap-nhat-pnpm` |

## 2. Tạo nhánh và commit

Ví dụ cho công việc viết quy ước. Chạy các lệnh từ thư mục gốc của repo.

```powershell
git status --short
git fetch origin
git switch -c docs/coding-convention origin/dev
```

Xem diff, stage đúng file thuộc công việc rồi commit và đẩy nhánh của mình.

```powershell
git add CODING_CONVENTION.md
git diff --cached
git commit -m "docs: add team coding convention"
git push -u origin docs/coding-convention
```

Commit theo dạng `type(scope): mô tả ngắn`. Có thể bỏ `scope` khi mô tả đã rõ. Mỗi commit giải quyết một thay đổi có thể review riêng.

```text
feat(fe): show progress by song
fix(be): preserve completed practice sessions
test(be): cover invalid practice results
```

## 3. Mở PR và merge vào dev

1. Trên GitHub, chọn **base `dev`**, **compare nhánh công việc**. Nếu GitHub chọn sẵn `main`, đổi base sang `dev` trước khi mở PR.
2. Đặt tiêu đề mô tả kết quả. Ghi rõ thay đổi, cách kiểm tra và kết quả. Đính kèm ảnh với thay đổi giao diện, hướng dẫn migration hoặc cấu hình với thay đổi cần thiết lập.
3. Mời ít nhất một thành viên review. Giải quyết nhận xét, xung đột và kiểm tra lại khi có commit mới.
4. Sau khi PR được duyệt và các kiểm tra đạt, kiểm tra lại **base `dev`** rồi merge trên GitHub.

Khi cần cập nhật với `dev`, chạy trên nhánh công việc rồi kiểm thử lại.

```powershell
git fetch origin
git merge origin/dev
git push
```

Mẫu nội dung PR

```markdown
## Thay đổi
- Mô tả kết quả và lý do thay đổi.

## Kiểm tra
- Ghi lệnh hoặc bước kiểm tra cùng kết quả.

## Thông tin review
- Đính kèm issue, ảnh giao diện hoặc hướng dẫn migration nếu có.
```

## 4. Quy ước code

### Backend ASP.NET Core

- Giữ luồng phụ thuộc `LuyenTranh.API → LuyenTranh.Service → LuyenTranh.Repository`. API nhận request, xác thực dữ liệu đầu vào và trả HTTP response. Service xử lý nghiệp vụ. Repository quản lý truy cập dữ liệu, cấu hình EF Core và migration.
- Dùng `PascalCase` cho kiểu, thành viên công khai và phương thức. Dùng `camelCase` cho biến cục bộ, tham số và `I` làm tiền tố tên interface. Đặt hậu tố `Async` cho phương thức bất đồng bộ.
- Khi thêm hoặc đổi hành vi API, dùng DTO rõ ràng, giữ hợp đồng phù hợp với FE và ghi trong PR nếu cần cập nhật đồng thời.
- Đặt test xUnit trong `backend/LuyenTranh.Test`. Đặt tên theo hành vi và kết quả mong đợi, ví dụ `GetHealth_WhenAvailable_ReturnsOk`.

### Frontend React và TypeScript

- Đặt chức năng trong `frontend/src/features/<tính-năng>`, route trong `app`, phần dùng chung trong `shared`. Tận dụng component và CSS hiện có.
- Dùng `PascalCase` cho component và file component, `camelCase` cho hàm và biến, `use...` cho hook, `kebab-case` cho CSS class.
- Khai báo kiểu cho props và dữ liệu API. Với màn hình tải dữ liệu, xử lý trạng thái tải, lỗi và danh sách rỗng phù hợp.
- Với thay đổi giao diện, kiểm tra thao tác trên điện thoại và laptop, gồm điều hướng bằng bàn phím khi có nút hoặc biểu mẫu.

Giữ thay đổi theo phạm vi PR. Dùng biến môi trường hoặc user-secrets cho thông tin xác thực thực tế. Ghi rõ thay đổi cấu hình và cách chạy migration trong PR nếu có.

## 5. Kiểm tra trước khi gửi review

Chạy kiểm tra tương ứng với phần đã sửa từ thư mục gốc.

| Phạm vi | Lệnh |
| --- | --- |
| Backend | `dotnet test backend/LuyenTranh.slnx` |
| Frontend | `pnpm --dir frontend test` |
| Luồng hoặc giao diện trên trình duyệt | `pnpm --dir frontend test:e2e` |
| Kiểm tra diff | `git diff --check` và `git diff --cached --check` nếu đã stage |

Chạy kiểm tra cả hai phía khi PR thay đổi hợp đồng API giữa FE và BE. Lệnh E2E của FE chạy cả bản build production.
