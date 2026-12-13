# Hướng dẫn Chỉnh sửa CSS, Bố cục HTML/JSX & Đa ngôn ngữ — Bảo Hân Hotel

Website sử dụng **React + Vite + Tailwind CSS v4** (không dùng tệp HTML tĩnh tách rời hay CSS thuần rải rác). Toàn bộ phần giao diện hiển thị nằm trong thư mục `src/` và tệp gốc `index.html`.

---

## 1. Chỉnh sửa CSS, Font chữ & Bảng màu tổng thể

| Tệp | Vai trò | Những gì chỉnh ở đây |
| --- | --- | --- |
| `index.html` | Khung HTML gốc, SEO & Google Fonts | Tiêu đề `<title>`, thẻ `<meta>`, link tải font Google Fonts (`Familjen Grotesk`, `Lora`, `Philosopher`, `JetBrains Mono`) và màu nền mặc định của `<body>`. |
| `src/index.css` | CSS toàn cục & Tailwind v4 | `@import "tailwindcss";`, biến CSS (`--color-text-primary`, `--font-display`, `--font-accent`, `--font-sans`, `--font-mono`), các class chữ (`.font-display`, `.font-accent`, `.font-sans-ui`, `.font-mono-tech`) và quy tắc ẩn banner mặc định của Google Translate. |
| `src/data/defaultCmsData.ts` | Bộ màu thương hiệu (`THEME_PRESETS`) | 3 bảng màu dựng sẵn (`indochine_gold`, `emerald_heritage`, `obsidian_stone`), mã màu chính/nền/hover cho từng nút và dữ liệu khởi tạo ban đầu. |

> **Mẹo nhanh về Tailwind CSS**: Kiểu dáng từng khối được viết trực tiếp qua `className="..."` trong các tệp JSX (ví dụ: `bg-[#FAF6EE]`, `text-[#583011]`, `pt-16 lg:py-24`, `grid-cols-1 md:grid-cols-3`). Nếu muốn thay đổi khoảng cách, bo góc, kích thước chữ hoặc cột lưới của một khu vực cụ thể, chỉ cần sửa `className` ngay tại tệp component tương ứng bên dưới.

---

## 2. Chỉnh sửa Bố cục HTML / JSX theo từng trang & thành phần

### A. Khung chung, Header, Trang chủ & Footer
- **`src/components/PublicWebsite.tsx`** — Tệp bố cục chính của toàn website công khai:
  - **Thanh điều hướng (Header PC & Mobile Drawer)**: Menu trang, logo (`BrandCrest`), bộ nút chọn ngôn ngữ động và nút *Đặt phòng*.
  - **Hero Banner**: Ảnh nền lớn, tiêu đề PC/Mobile, thanh tìm phòng nhanh và 4 chỉ số thống kê chạy hiệu ứng đếm số (`CountUpStat`).
  - **Section Giới thiệu (`about`)**: Bố cục 2 cột ảnh lớn/nhỏ + đường nét sóng trang trí nền.
  - **Section Hạng phòng (`rooms`)**: Accordion 4–5 cột trên PC và slider trượt ngang trên Mobile (lọc theo các phòng được tick *Hiện ở trang chủ* trong CMS).
  - **Section Dịch vụ & Tiện ích (`services`)**: Lưới thẻ dịch vụ kèm giờ mở cửa, địa điểm.
  - **Section Vị trí & Bản đồ Hạ Long (`location`)**: Bộ lọc điểm tham quan + bản đồ tương tác (`HaLongMap`).
  - **Section Biểu ngữ trích dẫn (`quote`)**: Khối banner trích dẫn giữa trang.
  - **Section Thư viện ảnh & Tin tức (`gallery_news`)**: Lưới ảnh nổi bật (click mở `GallerySliderModal`) và bài viết tin tức.
  - **Footer**: Logo trắng (`/assets/aistudio/Logo-foot_9959440d.png`), thông tin liên hệ, liên kết nhanh và dòng bản quyền.

### B. Các trang con độc lập
| Tệp | Trang hiển thị | Đường dẫn URL |
| --- | --- | --- |
| `src/components/RoomsPage.tsx` | Danh sách & Chi tiết từng hạng phòng | `/phong` |
| `src/components/GalleryPage.tsx` | Thư viện hình ảnh phân theo danh mục | `/thu-vien` |
| `src/components/NewsPage.tsx` | Danh sách & Chi tiết bài viết Tin tức | `/tin-tuc` |
| `src/components/AboutPage.tsx` | Trang Về chúng tôi, tầm nhìn, 08 cơ sở & ưu đãi | `/ve-chung-toi` |

### C. Popup, Bản đồ & Thành phần hỗ trợ
| Tệp | Chức năng |
| --- | --- |
| `src/components/GallerySliderModal.tsx` | Popup xem ảnh toàn màn hình dạng slider (`100dvh`, nút *Đóng*, điều hướng trái/phải). |
| `src/components/BookingModal.tsx` | Popup form gửi yêu cầu đặt phòng của khách. |
| `src/components/HaLongMap.tsx` | Bản đồ SVG/tương tác các điểm đến quanh Hạ Long. |
| `src/components/CountUpStat.tsx` | Hiệu ứng chạy số tăng dần cho 4 chỉ số Hero Banner. |
| `src/components/BrandCrest.tsx` | Biểu trưng SVG / Logo chữ trên thanh Header. |
| `src/components/ResilientImage.tsx` | Thẻ hiển thị ảnh có xử lý dự phòng khi ảnh lỗi. |

### D. Bộ Quản trị CMS (Admin)
| Tệp | Vai trò |
| --- | --- |
| `src/App.tsx` | Điều phối định tuyến trang, đồng bộ API/MySQL và thanh nút quản trị góc phải. |
| `src/components/CMSDashboard.tsx` | Toàn bộ màn hình Quản trị CMS (sửa nội dung, sắp xếp thứ tự section, quản lý phòng, media, đặt phòng, bảng màu và đa ngôn ngữ). |
| `src/components/InlineEditDrawer.tsx` | Thanh trượt sửa nhanh trực tiếp ngay trên website công khai. |
| `src/components/MediaPickerModal.tsx` | Popup chọn/tải ảnh trong Thư viện Media. |
| `src/components/AdminAuthModal.tsx` | Popup đăng nhập mật khẩu Quản trị CMS. |

---

## 3. Quản lý Đa ngôn ngữ (Google Translate) trong Admin

Website tích hợp **Google Website Translator** chạy trực tiếp trên trình duyệt qua thành phần `src/components/GoogleTranslateBridge.tsx` (kèm cơ chế bảo vệ DOM React tại `src/main.tsx` và CSS ẩn thanh banner Google tại `src/index.css`).

### Cách thêm hoặc bớt ngôn ngữ không cần sửa code:
1. Truy cập đường dẫn **`/admin`** (ví dụ: `https://ten-mien-cua-ban/admin`) và đăng nhập mật khẩu quản trị.
2. Chọn tab **Giao diện, Ngôn ngữ & Sao lưu**.
3. Trong khung **Quản lý Đa ngôn ngữ (Google Translate)**:
   - **Bấm chọn nhanh** các ngôn ngữ phổ biến (`EN`, `中文`, `KR`, `JP`, `FR`, `DE`, `TH`, `RU`...) để thêm ngay lên thanh điều hướng.
   - **Hoặc tự nhập** mã ngôn ngữ Google Translate bất kỳ (ví dụ: mã `es`, nhãn `ES`, tên `Español`) rồi bấm **Thêm**.
   - **Bấm biểu tượng thùng rác** bên cạnh ngôn ngữ muốn gỡ (ngôn ngữ gốc `VI` được giữ cố định để làm nguồn dịch).
4. Thay đổi được tự động lưu vào cơ sở dữ liệu và hiển thị ngay trên thanh Header (cả PC và Mobile). Khi khách chọn ngôn ngữ bất kỳ, Google Translate sẽ tự động dịch toàn bộ nội dung trang.

> **Lưu ý khi chỉnh sửa bố cục**: Các khu vực giao diện quản trị (`CMSDashboard`, `InlineEditDrawer`, `AdminAuthModal`, thanh nút chọn ngôn ngữ) đã gắn class `notranslate` để tránh bị dịch tự động làm sai nhãn kỹ thuật. Nếu có phần tử nào (như tên thương hiệu riêng, mã số) bạn muốn giữ nguyên không dịch, hãy thêm class `notranslate` vào thẻ đó.

---

## 4. Quy trình áp dụng thay đổi sau khi chỉnh sửa code

- **Khi đang chạy thử trên máy (Local)**:
  - Chạy `npm run dev` — giao diện cập nhật tự động sau khi lưu tệp (chỉ cần F5 trình duyệt nếu cần).
- **Khi đẩy lên host CloudPanel (Production)**:
  1. Đẩy hoặc cập nhật mã nguồn lên thư mục dự án trên server.
  2. Chạy lệnh build lại bản tĩnh của frontend:
     ```bash
     npm run build
     ```
  3. Khởi động lại tiến trình Node.js (qua CloudPanel hoặc PM2):
     ```bash
     pm2 restart baohan-hotel
     ```
