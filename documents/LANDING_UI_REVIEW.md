# Review giao diện landing DTLPS

## Phạm vi

Trang `/` từ màn hình tải, đầu trang, giới thiệu đàn và tư liệu, bản chấm thử, bài tập, địa cầu đến câu hỏi và chân trang. Điểm cuối của luồng là thư viện `/thu-vien`. Trang dùng React, CSS, GSAP và Three.js. Đối chiếu `CODING_CONVENTION.md`, `frontend/README.md` và yêu cầu ưu tiên điện thoại dọc trong `PROJECT_SPEC.md`.

| Nhóm | Dấu vết đã kiểm tra | Kết quả |
| --- | --- | --- |
| Tiếp cận | Mục lục 320 px, phím chọn nốt, `summary`, trạng thái tải và lỗi | Cỡ chữ mục lục và chú giải cần tăng theo thiết lập chữ |
| Bố cục | Hero 1440 px, vùng mô hình, bài tập 390 px | Khoảng trống đầu trang, ảnh chờ và thứ bậc bài tập |
| Nội dung | Nhãn liên kết đến thư viện, chỉ dẫn khi bản đồ lỗi | Hai điểm cần sửa |
| Chữ | Tiêu đề chính, tiêu đề các phần, chữ phụ trong bản chấm | Tách chữ trưng bày khỏi chữ điều khiển |
| Màu | Nền xanh, vàng hành động, nền giấy của bản chấm | Dùng nền và màu nút để phân vai rõ hơn |
| Chi tiết UI | Bảng tên nốt và câu hỏi mở | Thêm phím nghe thử và dấu hiệu mở |
| Chuyển động | Hero, cuộn đến mốc, 3D, địa cầu, chế độ giảm chuyển động | Bỏ dịch chuyển trang trí ở hero |

## Phát hiện trước khi sửa

| Mức | Nhóm | Vị trí trước khi sửa | Quan sát | Nâng cấp | Tác động |
| --- | --- | --- | --- | --- | --- |
| Cao | Nội dung | `frontend/src/features/landing/atlas/GlobeSection.tsx:220` | Lỗi chỉ báo “Chưa mở được bản đồ.” | Ghi cách thử lại ngay trong trạng thái lỗi. | Người xem biết cách phục hồi. |
| Vừa | Bố cục | `frontend/src/features/landing/landing.css:54` | Ở 1440 × 900, nền tối chiếm trọn màn hình đầu. Khoảng trống lớn bao quanh tiêu đề và hình đàn. | Dùng mặt giấy cho lời dẫn, đặt đàn trên một sân khấu riêng và để phần kế tiếp ló vào màn hình đầu. | Mắt thấy ngay lời mời luyện và hình đàn. |
| Vừa | UI | `frontend/src/features/landing/pages/LandingPage.tsx:242` | Hò, Xự, Xang, Xê, Cống chỉ là chữ tĩnh. Người mới chưa nghe được các nốt được nhắc tới. | Biến năm nốt thành phím nghe mẫu dùng được bằng chạm và bàn phím, có báo lỗi phát âm. | Trang cho dùng thử ngay thứ đang giới thiệu. |
| Vừa | Bố cục | `frontend/src/features/landing/components/InstrumentSection.tsx:154` | Khi chờ WebGL, vùng trưng bày giữ nguyên chiều cao nhưng chưa có hình đàn. Ảnh chỉ xuất hiện khi vào trạng thái dự phòng. | Hiện ảnh đàn trong lúc chờ và thay bằng mô hình khi sẵn sàng. | Đọc tiếp được ở mạng chậm hoặc máy tải 3D lâu. |
| Vừa | Tiếp cận | `frontend/src/features/landing/landing.css:313`, `:390`, `:606` | Mục lục mobile 11–13 px, chú giải nốt và phản hồi 10–11 px. Cỡ chữ khai báo bằng pixel. | Dùng `rem`, cho mục lục cuộn trong hàng của nó và tăng cỡ chữ đọc kết quả. | Tên mục, đúng nhịp và sai cao độ dễ đọc khi tăng cỡ chữ. |
| Vừa | Nội dung | `frontend/src/features/landing/pages/LandingPage.tsx:225`, `:236`, `:328` | “Vào luyện”, “Bắt đầu luyện” và “Chọn bài tập” cùng mở `/thu-vien`. | Dùng “Chọn bài tập”. Phân biệt lối vào trong mục lục với nút chính ở hero. | Đọc hành động là biết sẽ thấy gì tiếp theo. |
| Vừa | Chữ | `frontend/src/features/landing/landing.css:69`, `:97`, `:185`, `:550` | Các tiêu đề đều dùng Inter đậm. Tiêu đề 3D, lời dẫn và giao diện chấm có nhịp thị giác gần nhau. | Dùng Playfair Display cho các tiêu đề trưng bày và Inter cho mô tả, nút, điểm chấm. | Các phần tư liệu, luyện tập và địa cầu có trật tự rõ hơn. |
| Vừa | Bố cục | `frontend/src/features/landing/landing.css:481`, `:629` | Trên điện thoại, cả ba bài dùng cùng một kiểu thẻ lớn. Ở 390 px, bài thứ ba nằm ngoài khung khi mở mục Bài tập. | Bài đầu có ảnh lớn, hai bài tiếp theo dùng hàng ngang gọn có ảnh và nhịp. | Thấy nhiều lựa chọn sớm hơn và biết nên thử bài nào trước. |
| Thấp | UI | `frontend/src/features/landing/landing.css:524` | Mũi tên FAQ chỉ xuống ở cả hai trạng thái. | Đổi hướng mũi tên và làm rõ hàng đang mở bằng CSS. | Có thêm dấu hiệu nhận biết câu trả lời đang mở. |
| Thấp | Chuyển động | `frontend/src/features/landing/pages/LandingPage.tsx:64`, `:102` | Cuộn trên desktop đẩy riêng ảnh đàn đến 54 px, còn bảng nốt đứng yên. | Đặt ảnh và phím thử thành một cụm tĩnh sau lần vào trang. | Ảnh và vùng tương tác đứng cùng bố cục khi cuộn. |

## Hướng thiết kế

- Dùng giấy ngà `#f8f5ea`, xanh mực `#17392c`, xanh sân khấu `#142019`, vàng dây `#e4c086` và chữ phụ `#4b5e50`. Playfair Display dành cho tiêu đề lớn, Inter cho chữ cần thao tác và đọc nhanh.
- Desktop đặt lời dẫn bên trái và mô hình bên phải. Mobile xếp lời dẫn, hai hành động và đàn thành một trình tự dọc. Cụm phím nghe là điểm tương tác đầu tiên. Danh sách bài tập và bảng câu hỏi dùng ít lớp trang trí hơn để nhường chỗ cho đàn.
- Tham khảo cách đặt một hiện vật lớn của Neo Museum, màu sân khấu của Digital Experiences và cách Vinyl đặt vật thể âm nhạc vào trung tâm. Áp dụng với mô hình đàn và nội dung tiếng Việt của DTLPS. [MotionSites](https://www.motionsites.ai/)

## Kiểm tra trước khi sửa

- Mở Vite preview trên Edge tại 1440 × 900, 390 × 844 và 320 × 700. Chụp đầu trang và các phần chính ở chế độ giảm chuyển động để đọc bố cục tĩnh.
- Đối chiếu ảnh với DOM, CSS và các đường dẫn thực. Kiểm tra các trạng thái tải và dự phòng trong mã. Trình đọc màn hình thực tế chưa kiểm tra.

**Kết luận bản hiện tại** · Ưu tiên bổ sung cách phục hồi khi bản đồ lỗi, sau đó nâng cấp theo các hàng trên.

## Đối chiếu sau nâng cấp

![Ảnh trước và sau của đầu trang trên desktop](landing-ui/desktop.webp)

![Ảnh trước và sau của đầu trang và danh sách bài tập trên mobile](landing-ui/mobile.webp)

- Ở 1440 × 900, phần đầu chuyển sang nền giấy với hình đàn trong sân khấu xanh. Tiêu đề phần Đàn tranh bắt đầu ở khoảng 803 px. Các tiêu đề lớn tải được cả hai bộ ký tự Playfair Display.
- Năm phím Hò, Xự, Xang, Xê, Cống phát âm mẫu của phòng luyện. Playwright bấm Enter ở phím Hò và xác nhận Web Audio phát nốt C4, khoảng 261,626 Hz.
- Ở 320 px, năm mục điều hướng và hai hành động đầu trang đều vừa theo hàng của chúng. Khi tăng cỡ chữ lên 200%, dùng bàn phím mở mục Câu hỏi và tiêu đề vẫn nằm dưới thanh điều hướng. Ở 390 px, cả ba bài tập nằm trong khung khi đến mục Bài tập.
- Khi giữ lại gói WebGL, vùng giới thiệu vẫn hiện bản dựng đàn. Khi gói tải xong, mô hình thay thế ảnh. Khi chặn dữ liệu địa cầu, trạng thái lỗi chỉ rõ cách thử lại.
- Chữ phụ của mục lục đạt 6,61:1 trên nền thanh điều hướng. Chữ trên phím nghe đạt 9,36:1 ở trạng thái thường. Chữ nút chính đạt 6,80:1 ở màu hover sáng nhất.

## Kiểm tra sau nâng cấp

- `pnpm --dir frontend test` đạt 5/5. `pnpm --dir frontend test:e2e` đạt 8/8 trên bản production, gồm điều hướng, nghe mẫu, 3D, địa cầu và luồng luyện với micro mô phỏng.
- Chụp ảnh và kiểm tra chiều rộng ở 320, 390 và 1440 px bằng Edge. Ảnh so sánh dùng cùng kích thước khung và chế độ giảm chuyển động cho hai phiên bản.
- Safari và trình đọc màn hình độc lập chưa kiểm tra.

**Kết luận sau nâng cấp** · Đã xử lý 10 điểm trong lượt review của landing.
