# Website Bảo Hân Hotel Hạ Long

Ứng dụng web & hệ thống quản trị nội dung (CMS) cho **Bảo Hân Hotel (Bãi Cháy, Hạ Long)**, xây dựng theo kiến trúc **Full-stack Node.js + Express + React 19 + TypeScript + Tailwind CSS v4**, hỗ trợ kết nối trực tiếp cơ sở dữ liệu **MySQL / MariaDB** (tương thích hoàn hảo với **CloudPanel**).

---

## 1. Khuyến nghị Cơ sở dữ liệu cho CloudPanel

Trên **CloudPanel**, bạn nên dùng **MySQL 8.0 / MariaDB** (được tích hợp sẵn ngay trong giao diện CloudPanel mục **Databases**, tạo DB chỉ mất 1 click, quản lý trực quan qua **phpMyAdmin**, không phải cài đặt thêm PostgreSQL hay dịch vụ ngoài).

Website hỗ trợ sẵn 2 chế độ lưu trữ tự động:
- **Khi cấu hình `DB_HOST`, `DB_NAME`, `DB_USER` trong `.env`** (Khuyến nghị trên CloudPanel / Production): Lưu toàn bộ nội dung CMS, danh sách đơn đặt phòng và tài khoản quản trị vào **MySQL / MariaDB**. Server **tự động khởi tạo 3 bảng dữ liệu (`CREATE TABLE IF NOT EXISTS`) và nạp sẵn dữ liệu mẫu ngay lần chạy đầu tiên**.
- **Khi để trống biến `DB_*` trong `.env`** (Chạy thử nhanh trên máy local): Tự động lưu vào tệp `.data/baohan-cms-db.json` trên máy chủ Node.js mà không cần cài MySQL trước.

---

## 2. Yêu cầu môi trường

- **Node.js**: phiên bản `>= 20.19` hoặc `>= 22.x` (Node 22 hỗ trợ chạy trực tiếp `node server.ts`)
- **npm** (đi kèm Node.js)
- **MySQL 8.0 / MariaDB 10.6+** (có sẵn trên CloudPanel)

---

## 3. Chạy thử trên máy Local

### Bước 1: Cài đặt thư viện
```bash
npm install
```

### Bước 2: Tạo file `.env`
```bash
cp .env.example .env
```
- Nếu chỉ chạy thử nhanh không cần MySQL: giữ nguyên `DB_HOST=` trống.
- Nếu muốn nối với MySQL local: điền `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` và `ADMIN_PASSCODE`.

### Bước 3: Chạy server phát triển
```bash
npm run dev
```
Mở trình duyệt tại: `http://localhost:3000`

---

## 4. Hướng dẫn Deploy lên Host dùng CloudPanel

### Bước 1: Tạo Database MySQL / MariaDB trên CloudPanel
1. Đăng nhập **CloudPanel** → chọn **Databases** → nhấn **Add Database**.
2. Nhập tên Database (ví dụ `baohan_hotel`), User và Password → nhấn **Create**.
3. Ghi lại các thông số: `Database Name`, `Username`, `Password` (Host mặc định trên cùng VPS là `127.0.0.1`, port `3306`).

> *(Tùy chọn)* Website sẽ **tự động tạo bảng & dữ liệu mẫu** khi khởi động lần đầu. Nếu bạn muốn tự chạy SQL trước, có thể mở **phpMyAdmin** trong CloudPanel và import tệp [`database/schema.sql`](database/schema.sql).

### Bước 2: Tạo Node.js Site trên CloudPanel
1. Vào **Sites** → **Add Site** → chọn **Create a Node.js Site**.
2. Nhập tên miền (ví dụ `baohanhotel.com`), chọn **Node.js Version** `22 LTS` (hoặc `20 LTS`), để **App Port** là `3000`.

### Bước 3: Kéo mã nguồn (Git) và cấu hình `.env`
SSH vào user của site trên VPS và kéo code vào thư mục gốc của site (ví dụ `htdocs/<domain>`):

```bash
git clone <url-repo-cua-ban> .
# Hoặc nếu đã clone trước đó:
git pull
```

Tạo tệp `.env` từ `.env.example`:

```bash
cp .env.example .env
nano .env
```

Điền thông tin database vừa tạo ở Bước 1 và mật khẩu quản trị CMS:

```env
PORT=3000

DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=baohan_hotel
DB_USER=baohan_user
DB_PASSWORD=mat_khau_db_cua_ban

ADMIN_PASSCODE=mat_khau_cms_bao_mat
```

> **Lưu ý bảo mật:** Nên đặt `ADMIN_PASSCODE` trong `.env` trước khi đưa website lên môi trường thật. Nếu để trống `ADMIN_PASSCODE`, lần đầu bấm vào **Quản trị CMS**, hệ thống sẽ hiện màn hình yêu cầu tạo mật khẩu quản trị lần đầu và khóa lại sau khi thiết lập.

### Bước 4: Cài gói & Build bản Production
```bash
npm install
npm run build
```

### Bước 5: Chạy ứng dụng Production (khuyến nghị dùng PM2)
Trên server CloudPanel, chạy ứng dụng ở chế độ production (`NODE_ENV=production`) bằng `pm2`:

```bash
NODE_ENV=production pm2 start npm --name "baohan-hotel" -- start
pm2 save
```

*(Nếu không dùng PM2, có thể chạy trực tiếp: `NODE_ENV=production npm start`)*

Khi có cập nhật code mới sau này, chỉ cần chạy:
```bash
git fetch origin main && git reset --hard origin/main && npm install && npm run build && pm2 restart baohan-hotel --update-env
```

---

## 5. Các lệnh (Scripts) chính

| Lệnh | Mô tả |
| :--- | :--- |
| `npm run dev` | Chạy Express + Vite dev server tại cổng `3000` |
| `npm run build` | Đóng gói frontend React vào thư mục `dist/` |
| `npm start` | Chạy máy chủ production (`node server.ts`) phục vụ API + `dist/` |
| `npm run lint` | Kiểm tra kiểu TypeScript (`tsc --noEmit`) |

---

## 6. Cấu trúc API & Bảng dữ liệu MySQL

### Các bảng MySQL (`database/schema.sql`)
- `hotel_cms_documents` — Lưu cấu hình giao diện, hạng phòng (kèm tick chọn hiển thị trang chủ), thư viện ảnh (slider), dịch vụ, tin tức, điểm đến Hạ Long và thông tin liên hệ.
- `hotel_bookings` — Lưu toàn bộ yêu cầu đặt phòng do khách gửi từ website.
- `hotel_admin_auth` — Lưu mã băm (`scrypt`) mật khẩu quản trị khi thiết lập lần đầu (trong trường hợp không cấu hình `ADMIN_PASSCODE` trong `.env`).

### Các Endpoint chính
- `GET /api/cms` — Lấy dữ liệu công khai cho website (ẩn danh sách đặt phòng của khách)
- `POST /api/bookings` — Khách gửi yêu cầu đặt phòng
- `GET /api/auth/status`, `POST /api/auth/setup`, `POST /api/auth/login` — Xác thực quản trị CMS
- `PUT /api/cms`, `POST /api/cms/reset` — Lưu / khôi phục dữ liệu CMS *(yêu cầu Bearer token)*
- `GET /api/bookings`, `PATCH /api/bookings/:id`, `DELETE /api/bookings/:id` — Quản lý đơn đặt phòng *(yêu cầu Bearer token)*
