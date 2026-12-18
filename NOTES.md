# Lưu ý & Tiêu chuẩn Triển khai cho Các Dự án Sau (AI Blueprint)

> **Cách sử dụng file này:** Ở bất kỳ dự án web mới nào, bạn chỉ cần đính kèm tệp này vào khung chat và mô tả ngắn ngành nghề/giao diện mong muốn. AI sẽ tự động áp dụng toàn bộ kiến trúc, cấu hình triển khai và các tùy chọn nâng cao dưới đây mà không cần nhắc lại.

---

## 1. Kiến trúc Công nghệ & Cơ sở dữ liệu (Chuẩn CloudPanel)

- **Stack mặc định:** `Node.js` + `Express` (`server.ts`, cổng `3000`) + `React` + `Vite` + `TypeScript` + `Tailwind CSS v4`.
- **Cơ sở dữ liệu khuyến nghị cho CloudPanel:** **MySQL / MariaDB** (tạo trực tiếp trong CloudPanel → *Databases*, quản lý qua *phpMyAdmin*).
- **Chế độ Dual-Storage (Tự động chuyển đổi theo `.env`):**
  - Khi điền `DB_HOST`, `DB_NAME`, `DB_USER` trong `.env`: Kết nối MySQL/MariaDB bằng `mysql2/promise`, server **tự động chạy `CREATE TABLE IF NOT EXISTS`** và **nạp dữ liệu mẫu ban đầu** khi khởi động lần đầu.
  - Khi để trống `DB_*` (chạy thử local hoặc môi trường preview): Tự động lưu ra tệp JSON cục bộ (ví dụ `.data/<project>-db.json`) để chạy ngay không cần cấu hình DB trước.
  - Kèm sẵn tệp `database/schema.sql` để import thủ công nếu muốn.
- **Tách biệt dữ liệu công khai và riêng tư:**
  - `GET /api/cms` chỉ trả nội dung công khai (ẩn hoàn toàn dữ liệu khách hàng như đơn đặt phòng/liên hệ/email khách).
  - Toàn bộ thao tác ghi CMS, xem/cập nhật/xóa đơn hàng, đổi hồ sơ & mật khẩu admin bắt buộc qua middleware kiểm tra `Bearer` token.
- **Cấu hình `README.md` chuẩn CloudPanel:**
  - Hướng dẫn tạo Database + Node.js Site port `3000` trên CloudPanel.
  - Mẫu `.env.example` và câu lệnh deploy/cập nhật chuẩn dùng trên VPS:
    ```bash
    git pull origin main
    npm install --legacy-peer-deps
    npm run build
    pm2 restart <app-name> --update-env
    pm2 save
    ```

---

## 2. Hệ thống Quản trị CMS (`/admin`), Bảo mật & Hồ sơ

- **Ẩn hoàn toàn link Admin khỏi giao diện công khai:**
  - **Không** đặt nút/link *"Quản trị CMS"* hay *"Admin"* ở Footer, Header hoặc Mobile Menu.
  - Người quản trị tự truy cập trực tiếp đường dẫn **`/admin`**.
- **Trang đăng nhập riêng & Mật khẩu mặc định:**
  - Khi vào `/admin` mà chưa đăng nhập, hiển thị trang đăng nhập toàn màn hình riêng (có nút quay lại trang chủ), không hiện dashboard.
  - Mật khẩu mặc định khởi tạo lần đầu là **`abcd@1234`** (hoặc lấy từ `ADMIN_PASSCODE` trong `.env`), tự động băm bằng **`scrypt`** + salt ngẫu nhiên khi seed vào bảng `*_admin_auth`.
  - Token phiên đăng nhập (`HMAC-SHA256`, TTL 12 giờ) chỉ giữ trong **bộ nhớ RAM của React** (không lưu vào `localStorage`/`sessionStorage`).
- **Tab Hồ sơ Admin & Đổi mật khẩu:**
  - Bảng riêng `*_admin_profile` lưu: Họ tên, Chức danh, Email, Số điện thoại, Ảnh đại diện (chọn từ Thư viện Media hoặc tải ảnh từ máy) và Giới thiệu ngắn.
  - Chức năng **Đổi mật khẩu** yêu cầu nhập mật khẩu hiện tại, xác thực trên server, cập nhật hash mới trong DB và tự động cấp lại token phiên mới.
- **Chế độ Sửa trực tiếp (Inline Edit):**
  - Thanh công cụ nổi *"Sửa trực tiếp / Quản trị CMS"* ở góc màn hình **chỉ hiển thị khi admin đã đăng nhập**.

---

## 3. Đa ngôn ngữ Động (Google Translate không cần API Key)

- **Quản lý ngay trong Admin (Tab Cài đặt):**
  - Cho phép **thêm/bớt nút ngôn ngữ** hiển thị trên Header PC & Mobile (gợi ý nhanh `EN`, `中文`, `繁體`, `KR`, `JP`, `FR`, `DE`, `TH`, `RU` hoặc tự nhập mã Google Translate bất kỳ).
  - Ngôn ngữ gốc (mặc định `vi`) luôn được giữ cố định để làm nguồn dịch và khôi phục nguyên bản.
- **Các quy tắc kỹ thuật bắt buộc để không lỗi khi chạy live site & React SPA:**
  1. **Bảo vệ DOM React (`src/main.tsx`):** Vá an toàn `Node.prototype.removeChild` và `Node.prototype.insertBefore` để React không bị crash khi Google Translate bọc chữ bằng thẻ `<font>`.
  2. **Khởi tạo Singleton (`GoogleTranslateBridge.tsx`):** Tạo container `#google_translate_element` gắn trực tiếp trên `document.body` (ngoài cây React chính), khởi tạo `TranslateElement` **chỉ 1 lần duy nhất**, kích thước khác 0 (nằm ngoài màn hình `left: -9999px`, tuyệt đối không dùng `display: none`).
  3. **Ẩn thanh banner Google đúng cách (`src/index.css`):** Tuyệt đối **không** đặt `display: none !important` lên `.VIpgJd-ZVi9od-ORHb-OEVmcd` hay `.goog-te-banner-frame` (vì sẽ chặn sự kiện `onload` của iframe banner làm Google Translate kẹt hàng đợi không chịu dịch). Thay vào đó ẩn bằng `position: fixed; top: -9999px; left: -9999px; width: 1px; height: 1px; opacity: 0; pointer-events: none;`. Chỉ dùng `display: none` cho tooltip (`#goog-gt-tt`, `.goog-tooltip`).
  4. **Cookie tương thích HTTPS & Iframe:** Ghi/xóa `googtrans` kèm `; SameSite=None; Secure` khi chạy HTTPS và xử lý đầy đủ domain gốc/subdomain khi chuyển về ngôn ngữ gốc.
  5. **Tự dịch lại khi chuyển trang SPA & Cơ chế Fallback:** Khi đổi route (`/` → `/phong` → `/ve-chung-toi`) trong lúc đang chọn ngôn ngữ phụ, tự động kích hoạt dịch lại các node mới mount; đồng thời có lớp fallback phía trình duyệt qua endpoint công khai `translate.googleapis.com/translate_a/single?client=gtx` (không cần API key) nếu script widget bị chặn bởi CSP/trình chặn quảng cáo.
  6. **Bảo toàn nhãn kỹ thuật:** Mọi giao diện Admin, trình sửa nhanh, thanh nút chuyển ngôn ngữ (`VI / EN / 中文`), biểu tượng SVG đều phải gắn class `notranslate`.

---

## 4. Cài đặt Search Index / SEO (`allowSearchIndex`)

- **Mặc định khi mới bàn giao / site chưa public:**
  - Trường `settings.allowSearchIndex` mặc định là **`false`** để tránh Google thu thập nhầm nội dung thử nghiệm hoặc dữ liệu mẫu.
- **Công tắc Bật / Tắt trong Admin:**
  - Nằm trong tab Cài đặt với trạng thái trực quan: *Chưa Public · Đang chặn Index* vs *Đã Public · Cho phép Google Index*.
- **Thực thi đồng bộ cả Frontend lẫn Backend (`server.ts` + `App.tsx`):**
  - Động bộ thẻ `<meta name="robots">` (`noindex, nofollow` khi tắt; `index, follow` khi bật).
  - Phục vụ **`GET /robots.txt`** động theo trạng thái trong DB (`Disallow: /` khi tắt; `Allow: /`, `Disallow: /admin`, `Disallow: /api/` khi bật).
  - Gắn HTTP Header **`X-Robots-Tag`** trên server và thay trực tiếp `<meta name="robots">` vào HTML trả về ở chế độ production để bot không chạy JS vẫn tuân thủ.
  - Đường dẫn **`/admin`** và **`/api/*`** **luôn luôn** bị khóa `noindex, nofollow` dù site đã public.

---

## 5. Quy chuẩn Giao diện, Media & Trải nghiệm Người dùng (UX/UI)

- **Con trỏ chuột (`cursor: pointer`):** Bắt buộc áp dụng `cursor: pointer` toàn cục trong `src/index.css` cho tất cả `a[href]`, `button`, `[role="button"]`, `select`, `checkbox`, `radio`, thẻ/ảnh có click mở popup/slider, và `cursor: not-allowed` cho trạng thái disabled.
- **Quản lý hình ảnh nội bộ (Local Assets):**
  - Ảnh thương hiệu, logo, ảnh minh họa/nhận diện mặc định lưu trực tiếp tại `public/assets/...` thay vì dẫn link ngoài dễ chết hoặc bị chặn hotlink khi lên host.
  - Thư viện Media trong CMS hỗ trợ tải ảnh từ máy (tự nén tối ưu trước khi lưu), thêm từ URL và xem vị trí ảnh đang được sử dụng trước khi xóa.
- **Popup / Modal / Lightbox chuẩn Mobile & Desktop:**
  - Popup xem ảnh/đặt lịch sử dụng `100dvh`, thanh điều hướng và nút *Đóng* rõ ràng, khóa cuộn nền gọn gàng, hỗ trợ vuốt/chuyển ảnh mượt mà.
- **Sắp xếp & ẩn/hiện nội dung linh hoạt:**
  - Các section trên trang chủ cho phép bật/tắt hiển thị và đổi thứ tự lên/xuống ngay trong CMS; các hạng mục chính (như phòng nghỉ, sản phẩm, dự án) có nút tick chọn *"Hiện ở trang chủ"*.

---

## 6. Tùy biến tối đa Giao diện, Hình nền, Màu nền & Icon theo từng Section / Page trong CMS

Để quản trị viên có thể chỉnh tối đa cả **nội dung lẫn phong cách hiển thị (style)** mà không cần đụng code, mọi dự án mới phải thiết kế cấu trúc dữ liệu CMS hỗ trợ tùy biến chi tiết theo cấp **từng Page** và **từng Section**:

- **Tùy biến theo từng Section cụ thể (`sectionStyles` / thuộc tính style riêng trong từng khối):**
  - **Hình nền (Background Image):** Cho phép chọn từ Thư viện Media hoặc tải ảnh mới làm nền cho bất kỳ section nào (Hero, Banner trích dẫn, Khối giới thiệu, Khối dịch vụ, CTA đặt lịch...), kèm tùy chọn **lớp phủ tối/mờ (Overlay color & opacity %)** và chế độ hiển thị (`cover`, `center/top/bottom`, bật/tắt nền ảnh để dùng nền màu thuần).
  - **Màu nền & Màu chữ riêng (Background Color / Text Color / Accent Color):** Mỗi section có bảng chọn màu nhanh (theo bộ màu thương hiệu hoặc mã HEX tùy chỉnh `backgroundColor`, `textColor`, `headingColor`, `accentColor`) để tạo nhịp điệu sáng/tối xen kẽ giữa các khối trên cùng một trang.
  - **Khoảng cách & Khung hiển thị (Layout Style):** Hỗ trợ chỉnh căn lề (trái/giữa), đảo vị trí cột ảnh–chữ, bo góc, viền/đổ bóng, bật/tắt họa tiết trang trí nền (sóng, khung viền, đường kẻ) và bật/tắt hoặc sắp xếp thứ tự lên/xuống cho từng section.
- **Tùy biến theo từng Page cụ thể (`pages.<pageId>`):**
  - Mỗi trang con (`/`, `/phong`, `/thu-vien`, `/tin-tuc`, `/ve-chung-toi` hoặc trang tương ứng của ngành hàng) có cấu hình **Header/Hero Banner riêng** gồm: ảnh nền riêng, màu nền fallback, lớp phủ, tiêu đề, phụ đề, nhãn breadcrumb và nút CTA riêng.
  - Cho phép chỉnh **màu nền tổng thể của trang** và cấu hình SEO riêng cho từng page (`title`, `description`) ngay trong CMS.
- **Tùy biến Icon, Logo & Biểu trưng linh hoạt:**
  - Với mọi mục có biểu tượng (điểm khác biệt, tiện ích, tính năng nổi bật, mạng xã hội, nút liên hệ nổi): CMS phải hỗ trợ **chọn icon từ thư viện icon dựng sẵn** (Lucide icon picker trực quan) **HOẶC tải/chọn ảnh icon SVG/PNG riêng** từ Thư viện Media (kèm chỉnh màu icon / màu nền khung icon).
  - Không fix cứng icon hay hình minh họa dạng SVG cố định trong JSX nếu người dùng có khả năng cần thay — ưu tiên gắn qua dữ liệu CMS hoặc media để thay thế được bằng 1 click.
- **Sửa trực tiếp (Inline Edit) cả Nội dung + Style:**
  - Khi bật chế độ *Sửa trực tiếp* trên website công khai, click vào nút sửa của section nào sẽ mở ngay drawer chỉnh đồng thời **Chữ + Ảnh/Hình nền + Màu nền/Màu chữ + Icon** của đúng section/page đó và xem kết quả tức thì (Live Preview).

---

## 7. Tổ chức Trang Cài đặt Admin theo 7 Tab con (Chuẩn quản trị gọn gàng)

Thay vì gom tất cả cấu hình vào một trang cuộn dài, mục **Cài đặt (Giao diện, Ngôn ngữ & Sao lưu)** trong Admin phải được chia thành **7 tab con** ngay phía trên cùng (có icon và badge đếm trạng thái):

1. **Màu sắc & Thương hiệu:**
   - Chọn bộ màu mẫu (Theme Presets) và chỉnh **3 biến màu chính toàn trang** (*Màu chủ đạo*, *Màu nền sáng chính*, *Màu nền phụ xen kẽ*) để mọi vùng để chế độ *"Mặc định Admin"* tự động đồng bộ.
   - Chỉnh tên thương hiệu, dòng phụ logo và dòng bản quyền Footer.
2. **Nền từng Section *(hiển thị badge số vùng đang tùy biến)*:**
   - Lọc theo nhóm (*Tất cả*, *Trang chủ*, *Header & Footer*, *Các trang con*, kể cả từng khối trong trang chi tiết).
   - Mỗi vùng hỗ trợ đủ 4 chế độ: *Mặc định Admin*, *Màu đơn sắc `#Hex`*, *Chuyển sắc Gradient* (Linear / Radial / Conic, nhiều điểm màu, góc xoay, độ trong suốt), và *Hình nền* (chọn từ Thư viện Media/URL, chỉnh repeat, size, position, màu lớp phủ overlay và độ trong suốt `0%–100%`).
3. **Phân trang & Load More:**
   - Cấu hình riêng cho từng danh sách công khai trên website (ví dụ: Phòng/Sản phẩm, Thư viện ảnh, Tin tức, Đánh giá khách hàng).
   - Cho phép chọn chế độ cho từng danh sách: **Phân trang số**, **Tải thêm (Load More)** hoặc **Hiện tất cả (Tắt)**, kèm số mục hiển thị mỗi lần.
   - Tùy biến toàn bộ chữ hiển thị (*Trang trước*, *Trang sau*, *Xem thêm*, *Thu gọn*, mẫu thống kê với biến `{shown}`, `{total}`, `{page}`, `{totalPages}`, `{remaining}`).
   - Tùy biến bảng **5 màu** (nền nút, chữ nút, viền nút, nền nút đang chọn, chữ nút đang chọn) ở mức mặc định chung và cho phép ghi đè riêng từng danh sách, kèm khung xem trước trực tiếp trong Admin.
4. **SEO & Bot Index:**
   - Chỉnh riêng `<title>`, `<meta name="description">`, `og:title`, `og:description`, `og:image` (chọn từ Media Library hoặc URL), Twitter Card và JSON-LD cho từng trang chính và từng trang chi tiết (phòng/sản phẩm/bài viết), có bộ đếm độ dài ký tự khuyến nghị và khung xem trước Google/Mạng xã hội.
   - Đồng bộ cả phía trình duyệt lẫn **SSR HTML injection trong `server.ts`** (ở chế độ production) để Google/Facebook/Zalo crawler đọc được ngay thẻ meta gốc mà không cần chạy JavaScript.
   - Công tắc **Bật / Tắt Bot Index** đồng bộ `/robots.txt`, header `X-Robots-Tag` và thẻ `<meta name="robots">`.
5. **Đa ngôn ngữ *(hiển thị badge số ngôn ngữ đang bật)*:**
   - Quản lý danh sách ngôn ngữ Google Translate không cần API key (theo đầy đủ quy tắc kỹ thuật ở Mục 3).
6. **Email & SMTP *(hỗ trợ Gmail OAuth 2.0 giống WP Mail SMTP + SMTP truyền thống)*:**
   - **Chế độ 1 — Google / Gmail OAuth 2.0 (Khuyên dùng, giống WP Mail SMTP):**
     - Hiển thị sẵn đường dẫn **Authorized Redirect URI** (`/auth/gmail/callback`) kèm nút sao chép 1 click.
     - Admin chỉ cần nhập **Client ID (App Key)** và **Client Secret (Secret Key)** từ Google Cloud rồi bấm nút **Lưu & Kết nối Gmail (Xin quyền gửi mail)** (mở popup Google OAuth với `state` dùng 1 lần gắn cookie `HttpOnly` chống CSRF).
     - Gửi mail trực tiếp qua **Gmail REST API (HTTPS cổng 443)** — không cần tạo Gmail App Password và không bao giờ bị nhà cung cấp VPS chặn cổng SMTP (25/465/587).
     - Có trạng thái hiển thị Gmail đang kết nối, nút đổi tài khoản và nút **Ngắt kết nối**.
   - **Chế độ 2 — SMTP truyền thống (`nodemailer`):**
     - Có cấu hình nhanh Gmail SSL 465 / TLS 587 hoặc máy chủ SMTP tên miền riêng (Host, Port, SSL/STARTTLS, Username, Password/App Password).
   - **Bảo mật & Tích hợp thông báo đơn hàng/đặt phòng:**
     - Lưu cấu hình email, mật khẩu SMTP, Client Secret và Refresh Token trong bảng riêng phía server (`*_smtp_config`, tách hoàn toàn khỏi `GET /api/cms`), tuyệt đối không trả mật khẩu/secret về trình duyệt.
     - Gắn sẵn khung **Email nhận thông báo** ngay đầu tab quản lý đơn đặt phòng/liên hệ (nhập nhiều email cách nhau bởi dấu phẩy, công tắc bật/tắt nhận mail, công tắc gửi thêm email xác nhận tự động cho khách, nút chuyển nhanh sang tab cài đặt Gmail/SMTP) và nút **Gửi thử** để kiểm tra kết nối ngay.
     - Mọi đơn đặt phòng gửi từ website luôn được lưu DB trước, sau đó gửi email thông báo bất đồng bộ (không làm lỗi/chậm trải nghiệm đặt phòng của khách nếu mạng/SMTP gặp sự cố) và escape toàn bộ dữ liệu khách trong HTML email.
7. **Sao lưu & Khôi phục:**
   - Xuất toàn bộ dữ liệu CMS ra tệp JSON, nhập lại tệp JSON, và khôi phục dữ liệu mặc định (có bước xác nhận tránh bấm nhầm).

---

## 8. Tối ưu Tốc độ Ảnh (`srcset` + WebP), Kéo-thả Sắp xếp & An toàn Deploy VPS

- **Tự động tối ưu ảnh `srcset` cho Mobile (`sharp` + `/api/img`):**
  - Tạo endpoint server `GET /api/img?src=<path>&w=<width>` có **disk cache** (`.data/img-cache/`) tự thu nhỏ ảnh theo các mốc chiều rộng cố định (`320, 480, 640, 800, 1024, 1280, 1600`) và tự chuyển sang **WebP** khi trình duyệt hỗ trợ (`Vary: Accept`, `Cache-Control: public, max-age=31536000, immutable`).
  - Bảo mật endpoint ảnh: chỉ đọc đúng thư mục ảnh cục bộ cho phép (`/uploads/`, `/assets/`), kiểm tra `path.resolve` chống Path Traversal, không nhận URL ngoài để tránh SSRF.
  - Component hiển thị ảnh chung (`ResilientImage`) tự động gắn `srcSet`, `sizes` theo bố cục, `decoding="async"`, `priority` (`loading="eager"` + `fetchPriority="high"`) cho ảnh Hero đầu trang, hỗ trợ cả ảnh nội bộ lẫn Unsplash/Pexels, và tự động fallback về ảnh gốc nếu URL tối ưu gặp lỗi.
- **Kéo-thả sắp xếp thứ tự hiển thị (Drag & Drop):**
  - Trong Admin (danh sách phòng/sản phẩm), hỗ trợ kéo-thả trực tiếp để đổi thứ tự hiển thị đồng bộ ngoài trang chủ và trang danh sách, kèm nút mũi tên lên/xuống nhanh và bộ lọc *Tất cả / Trang chủ*.
- **An toàn khởi động & Deploy VPS (tránh lỗi 502 & `ERESOLVE`):**
  - Các thư viện phía server không bắt buộc ngay lúc boot (`nodemailer`, `sharp`) nên dùng **nạp động (`await import(...)`)** để server không bao giờ bị sập 502 lúc khởi động kể cả khi trên host chưa kịp chạy `npm install`.
  - Giữ phiên bản `esbuild` trong `package.json` khớp với `vite`/`tsx` để `npm install` chạy thẳng không báo xung đột peer dependency.
  - Câu lệnh cập nhật chuẩn trên VPS luôn bao gồm `npm install`:
    ```bash
    git fetch origin main && git reset --hard origin/main && npm install && npm run build && pm2 restart <app-name> --update-env
    ```

---

## 9. Tài liệu Bàn giao đi kèm mọi Dự án

Mỗi dự án hoàn thiện cần xuất sẵn 3 tệp tài liệu ở thư mục gốc:
1. **`README.md`** — Hướng dẫn cài đặt local, tạo Database MySQL trên CloudPanel, cấu hình `.env`, build & chạy PM2.
2. **`HUONG_DAN_CHINH_SUA.md`** — Bản đồ chi tiết vị trí sửa CSS, font, màu sắc, bố cục JSX từng trang/component và hướng dẫn sử dụng đa ngôn ngữ/SEO trong CMS.
3. **`NOTES.md`** — Tệp chuẩn mực kỹ thuật này để tái sử dụng cho các dự án kế tiếp.

