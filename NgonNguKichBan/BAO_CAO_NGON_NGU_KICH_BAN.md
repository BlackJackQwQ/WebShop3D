# BÁO CÁO TÍNH NĂNG THEO MÔN NGÔN NGỮ KỊCH BẢN

## Website WebShop3D

| Thông tin | Nội dung |
| --- | --- |
| Môn học | Ngôn ngữ kịch bản |
| Trường | EPU |
| Sinh viên thực hiện | ........................................ |
| Giảng viên hướng dẫn | ........................................ |
| Ngày cập nhật | 14/12/2026 |
| Địa chỉ website | https://webshop3d.io.vn |
| Hình thức báo cáo | Danh mục tính năng gắn với từng ngôn ngữ kịch bản |

> Báo cáo này được trình bày theo dạng **danh mục tính năng**: mỗi mục nêu rõ tính năng, ngôn ngữ/kỹ thuật kịch bản sử dụng, file minh chứng trong code và cách kiểm tra trước giảng viên. Bản mô tả kỹ thuật đầy đủ nằm trong `BAO_CAO_NGON_NGU_KICH_BAN_CHI_TIET.md`.

---

## 0. Mục lục nhanh

1. Tóm tắt đề tài
2. Danh mục tính năng theo môn Ngôn ngữ kịch bản
3. Chi tiết tính năng theo từng tầng kịch bản
4. Kiến trúc hệ thống
5. Cơ sở dữ liệu và API
6. Kiểm thử và kết quả
7. Triển khai và rollback
8. Đánh giá, hạn chế và hướng phát triển
9. Kết luận
10. Lộ trình demo 5–7 phút
11. Tài liệu kèm theo
12. Tài liệu tham khảo

---

## 1. Tóm tắt đề tài

### 1.1. Bài toán

- Xây dựng website bán sản phẩm in 3D cho khách hàng và quản trị viên.
- Dữ liệu sản phẩm, danh mục, đơn hàng lấy từ MariaDB/MySQL thật.
- Có đăng ký, đăng nhập, phân quyền, giỏ hàng, đặt hàng COD và quản trị đơn hàng.
- Có giao diện song ngữ Anh/Việt, theme sáng/tối và responsive.
- Có triển khai thật trên VPS với HTTPS, backup và rollback.

### 1.2. Kết quả nổi bật

| Hạng mục | Kết quả |
| --- | --- |
| Trang giao diện | 16 page component, 17 route |
| API | 39 handler dưới tiền tố `/api` |
| Cơ sở dữ liệu | 10 bảng chính |
| Vai trò | `user`, `admin`, `owner` |
| Kiểm thử mặc định | 18/18 test |
| Kiểm thử đầy đủ | 29/29 test khi bật `RUN_MUTATIONS=1` |
| CI | 3 job: build frontend, lint PHP, test Node API |
| Backend chính | Node.js 20 + Express |
| Backend dự phòng | PHP 8.3 |
| Triển khai | Nginx + systemd trên Ubuntu 24.04 LTS |

### 1.3. Thông tin kỹ thuật nhanh

| Thành phần | Công nghệ | Vai trò |
| --- | --- | --- |
| Frontend | React 18 + Vite | Giao diện SPA |
| Ngôn ngữ frontend | JavaScript/JSX | Xử lý sự kiện, trạng thái, gọi API |
| Backend | Node.js 20 + Express | REST API, xác thực, nghiệp vụ |
| Database | MariaDB/MySQL | Lưu dữ liệu thật |
| DB driver | `mysql2` | Kết nối và truy vấn có tham số |
| Xác thực | `bcryptjs` | Băm và kiểm tra mật khẩu |
| Upload | `multer` | Nhận ảnh sản phẩm |
| Xử lý ảnh | `sharp` | Chuẩn hóa WebP + thumbnail khi upload |
| Thời gian thực | Server-Sent Events | Sự kiện đơn hàng/ưu đãi cập nhật trực tiếp |
| Nén/cache | `compression` + `Cache-Control` | Giảm kích thước và tăng tốc response catalogue |
| Web server | Nginx | Reverse proxy, phục vụ file tĩnh |
| CI/CD | GitHub Actions | Build, test, deploy |
| Tự động hóa | Bash + systemd + cron | Chuyển backend, backup, health check |
| Rollback | PHP 8.3 | Backend dự phòng khi Node gặp sự cố |

---

## 2. Danh mục tính năng theo môn Ngôn ngữ kịch bản

> Đây là bảng chính dùng để trình bày với giảng viên. Mỗi dòng là một tính năng thực tế trong website, gắn với một ngôn ngữ hoặc kỹ thuật kịch bản. Mã **F01–F27** được dùng lại trong báo cáo chi tiết.

| Mã | Tính năng | Ngôn ngữ / kỹ thuật | File minh chứng | Cách kiểm tra / demo |
| --- | --- | --- | --- | --- |
| F01 | SPA, routing, render trang | JavaScript phía client (React) | `frontend/src/App.jsx`, `frontend/src/pages/` | Mở `/`, `/catalog`, `/product/1`; chuyển trang không tải lại |
| F02 | Gọi REST API, xử lý JSON, CSRF retry | JavaScript phía client (`fetch`) | `frontend/src/api/client.js` | Mở DevTools → Network, xem request `/api/products` |
| F03 | Quản lý trạng thái giỏ hàng, quick view | JavaScript phía client (Context) | `frontend/src/cart/CartContext.jsx`, `frontend/src/components/cart/` | Thêm/sửa/xóa sản phẩm trong giỏ |
| F04 | Chuyển ngôn ngữ Anh/Việt | JavaScript phía client (i18n) | `frontend/src/i18n/LanguageContext.jsx`, `translations.js` | Đổi EN/VI trên thanh điều hướng |
| F05 | Theme sáng/tối, responsive | JavaScript phía client + CSS | `frontend/src/theme/ThemeContext.jsx`, `components/` | Bấm nút theme; thu nhỏ cửa sổ |
| F06 | Tìm kiếm, lọc danh mục, sắp xếp phía server | Node.js + SQL | `pages/CatalogPage.jsx`, `hooks/useProductQuery.js`, `routes/products.js` | Gõ từ khóa (có gợi ý trực tiếp), chọn danh mục/giá/on-sale, sắp xếp — mọi thao tác đều là request `/api/products` thật |
| F07 | Đăng ký, đăng nhập, đăng xuất | JavaScript phía server (Node.js) | `routes/auth.js`, `auth.js` | Tạo tài khoản mới, đăng nhập, đăng xuất |
| F08 | Session lưu database + cookie bảo mật | Node.js + SQL | `session.js`, `models/session.js` | Đăng nhập, xem cookie `webshop3d_session`, kiểm tra bảng `node_sessions` |
| F09 | CSRF protection | Node.js | `csrf.js`, `frontend/src/api/client.js` | Gửi request thiếu `X-CSRF-Token` → `403` |
| F10 | Rate limiting đăng nhập/đăng ký | Node.js | `rate-limit.js`, `routes/auth.js` | Gọi login sai nhiều lần → `429` |
| F11 | Phân quyền `user` / `admin` / `owner` | Node.js RBAC | `auth.js`, `routes/accounts.js`, `routes/orders.js` | User gọi API admin → `403` |
| F12 | CRUD sản phẩm và danh mục | Node.js + SQL | `models/product.js`, `models/category.js`, `routes/products-admin.js` | Thêm/sửa/xóa trong `/admin` |
| F13 | Upload ảnh sản phẩm (WebP + thumbnail) | Node.js (`multer` + `sharp`) | `routes/products-admin.js`, `server.js` | Upload JPEG/PNG/WebP/GIF; thử file `.txt` → `422`; ảnh mới được chuẩn hóa WebP kèm thumbnail |
| F14 | Đặt hàng COD, tính tiền + ưu đãi phía server | Node.js + SQL transaction | `routes/orders.js`, `models/order.js`, `discount.js` | Thêm giỏ → `/checkout` → đặt hàng → `/order/:id`; rule ưu đãi đang bật tự trừ trong transaction |
| F15 | Quản trị đơn hàng | Node.js + React | `routes/orders.js`, `components/admin/OrdersPanel.jsx` | Admin đổi trạng thái giao hàng/thanh toán |
| F16 | Truy vấn SQL có tham số, schema chuẩn | SQL | `backend/schema.sql`, `models/*.js`, `db.js` | Mở phpMyAdmin/MySQL CLI; xem câu lệnh `?` trong models |
| F17 | Tự động chuyển backend, backup, health check | Bash | `deploy/switch-api.sh`, `backup.sh`, `health-check.sh` | `bash -n`; `sudo webshop3d-switch-api status` |
| F18 | CI/CD tự động | YAML | `.github/workflows/ci.yml`, `deploy.yml` | Xem 3 job CI; chạy workflow trên GitHub |
| F19 | Backend PHP dự phòng | PHP | `backend/public/index.php`, `backend/src/handlers/*.php` | `sudo webshop3d-switch-api php` rồi quay lại `node` |
| F20 | Kiểm thử tự động | JavaScript (Node test) | `backend/node/test/contract.test.mjs`, `rate-limit.test.mjs` | `npm test`; bật `RUN_MUTATIONS=1` để chạy 29 test |
| F21 | Sự kiện thời gian thực (SSE) | Node.js + JavaScript phía client | `routes/events.js`, `events.js`, `hooks/liveEvents.js` | Admin nhận toast khi có đơn mới; ticker trang chủ cập nhật trực tiếp |
| F22 | Tìm kiếm/gợi ý và truy vấn catalogue phía server | Node.js + SQL | `routes/products.js` (`/products/suggest`, `sort`, `min_price`, `max_price`, `sale`), `hooks/useProductQuery.js` | Gõ tìm kiếm thấy gợi ý ngay; lọc/sắp xếp đều là request thật trong Network |
| F23 | Ưu đãi tự động theo lịch | Node.js + SQL | `discount.js`, `models/discount.js`, `routes/discounts.js`, `components/admin/DiscountsPanel.jsx` | Admin tạo rule 10% → giỏ/checkout tự trừ, Deals có countdown trực tiếp |
| F24 | Phân tích bán hàng (analytics) | Node.js + SQL | `routes/analytics.js`, `models/order.js` (`revenueByDay`, `totals`) | Overview hiển thị doanh thu theo ngày, đơn theo trạng thái, top sản phẩm |
| F25 | Đánh giá sản phẩm của người dùng | Node.js + SQL transaction | `routes/reviews.js`, `models/review.js` | Đăng nhập → gửi đánh giá sao trên trang sản phẩm → rating/danh sách cập nhật |
| F26 | Trang Wishlist và System | JavaScript phía client + Node API | `pages/WishlistPage.jsx`, `pages/SystemPage.jsx`, `wishlist/WishlistContext.jsx` | Nhấn tim lưu sản phẩm; `/system` hiển thị health trực tiếp từ API |
| F27 | Ảnh WebP/thumbnail + nén/cache API | Node.js (`sharp`, `compression`) | `routes/products-admin.js`, `server.js`, `http.js` | Upload ảnh mới thành WebP; DevTools thấy `Content-Encoding: gzip` |

---

## 3. Chi tiết tính năng theo từng tầng kịch bản

### 3.1. JavaScript phía client — React

**Tính năng:**

1. SPA với React Router: 16 page component, 17 route.
2. Quản lý trạng thái bằng Context: `AuthContext`, `CartContext`, `CategoryContext`, `ThemeContext`, `LanguageContext`.
3. Gọi API bằng `fetch`, gửi cookie session, tự gắn `X-CSRF-Token` và retry một lần khi token hết hạn.
4. Tìm kiếm bằng gợi ý trực tiếp (`/api/products/suggest`) và lọc/sắp xếp catalogue hoàn toàn phía server: `useProductQuery` gọi `/api/products` với `q`, `category`, `sort`, `min_price`, `max_price`, `sale`; số liệu thống kê lấy từ `/catalog/stats`.
5. Giỏ hàng, quick view, tính phí vận chuyển phía client.
6. Đổi ngôn ngữ Anh/Việt và theme sáng/tối.
7. Form đăng ký/đăng nhập có validation và hiển thị lỗi từ API.

**Minh chứng:**

- `frontend/src/App.jsx`
- `frontend/src/api/client.js`
- `frontend/src/pages/CatalogPage.jsx`
- `frontend/src/hooks/useProductQuery.js`, `useCatalogStats.js`, `useApiHealth.js`
- `frontend/src/hooks/liveEvents.js`, `useDeals.js`
- `frontend/src/wishlist/WishlistContext.jsx`
- `frontend/src/cart/CartContext.jsx`
- `frontend/src/i18n/LanguageContext.jsx`
- `frontend/src/theme/ThemeContext.jsx`

**Cách demo:**

- Mở `/catalog`, gõ từ khóa và chọn danh mục.
- Thêm sản phẩm vào giỏ, mở drawer giỏ hàng.
- Đổi EN/VI và theme sáng/tối.
- Mở DevTools → Network để chỉ request `/api/products`.

### 3.2. JavaScript phía server — Node.js + Express

**Tính năng:**

1. Khởi động Express app, mount tiền tố `/api`, phục vụ `/uploads` khi chạy local.
2. 39 handler REST: health, auth, sản phẩm (gồm gợi ý tìm kiếm và thống kê catalogue), danh mục, tài khoản, newsletter, đơn hàng, ưu đãi tự động, sự kiện thời gian thực (SSE), phân tích bán hàng và đánh giá sản phẩm.
3. Đăng ký/đăng nhập/đăng xuất, session lưu trong `node_sessions`.
4. Băm mật khẩu bằng `bcryptjs`, tương thích hash `$2y$` của PHP.
5. CSRF double-submit cookie + kiểm tra `Origin`/`Referer`.
6. Rate limiting theo IP và theo tài khoản.
7. Phân quyền `user` / `admin` / `owner`.
8. Upload ảnh bằng `multer`, kiểm tra magic bytes, giới hạn 5 MB.
9. Đặt hàng COD trong transaction, đọc lại giá từ database.
10. Admin cập nhật trạng thái đơn hàng và thanh toán.
11. **SSE thời gian thực:** `GET /api/events/stream` phát sự kiện đơn hàng/ưu đãi/catalogue qua các kênh `public`, `admin`, `user:<id>` (pub/sub trong bộ nhớ, heartbeat 25 giây).
12. **Ưu đãi tự động:** rule %/số tiền theo phạm vi (toàn bộ/danh mục/sản phẩm), ngưỡng tạm tính tối thiểu và lịch bắt đầu–kết thúc; tự bật/tắt theo thời gian, áp dụng khi tạo đơn.
13. **Đánh giá người dùng:** `GET/POST /api/products/:id/reviews`; rating tổng hợp được trộn với rating nền đã lưu trong cùng transaction.
14. **Thống kê/phân tích:** `/catalog/stats` phục vụ trang chủ; `/admin/analytics` tính doanh thu theo ngày, đơn theo trạng thái và top sản phẩm bằng SQL tổng hợp.
15. **Hiệu năng:** upload ảnh chuẩn hóa WebP + thumbnail bằng `sharp`; `compression` (gzip) và `Cache-Control` cho API catalogue công khai.

**Minh chứng:**

- `backend/node/src/server.js`
- `backend/node/src/routes/auth.js`
- `backend/node/src/routes/orders.js`
- `backend/node/src/routes/products-admin.js`
- `backend/node/src/auth.js`
- `backend/node/src/session.js`
- `backend/node/src/csrf.js`
- `backend/node/src/rate-limit.js`

**Cách demo:**

- Đăng nhập bằng tài khoản admin.
- Mở `/admin`, cập nhật trạng thái một đơn hàng.
- Upload một ảnh PNG; thử upload file `.txt` để thấy lỗi `422`.
- Đăng nhập bằng user thường, gọi `/api/admin/orders` để thấy lỗi `403`.

### 3.3. SQL — MariaDB/MySQL

**Tính năng:**

1. 10 bảng chính: `accounts`, `categories`, `products`, `newsletter_subscribers`, `orders`, `order_items`, `node_sessions`, `cart_items`, `reviews`, `discount_rules`. Bảng `orders` có thêm cột `discount_amount`.
2. Truy vấn có tham số (`?`) trong toàn bộ `models/*.js`.
3. Transaction cho tạo đơn hàng, đổi tên danh mục và xóa sản phẩm kèm dữ liệu liên quan.
4. Schema chuẩn cho cài mới: `backend/schema.sql`.
5. Fixture test: `backend/node/test/fixture.sql`.
6. Script seed dữ liệu: `backend/tools/*.sql`.

**Minh chứng:**

- `backend/schema.sql`
- `backend/node/src/db.js`
- `backend/node/src/models/order.js`
- `backend/node/src/models/product.js`
- `backend/tools/seed-categories.sql`, `seed-3d-products.sql`

**Cách demo:**

- Mở phpMyAdmin hoặc MySQL CLI, chạy `SHOW TABLES;`.
- Chỉ vào `models/*.js` để thấy câu lệnh dùng `?`, không nối chuỗi từ input.
- Chạy `SELECT` trên `orders` và `order_items` sau khi đặt hàng.

### 3.4. Bash — vận hành và rollback

**Tính năng:**

1. `switch-api.sh`: chuyển Nginx giữa Node và PHP, kiểm tra `nginx -t`, reload và health check.
2. `backup.sh`: sao lưu database và uploads.
3. `health-check.sh`: kiểm tra API và dịch vụ.
4. `apply-edge-hardening.sh`: áp dụng cấu hình Nginx/fail2ban.
5. Tự động khôi phục cấu hình cũ nếu health check thất bại.

**Minh chứng:**

- `deploy/switch-api.sh`
- `deploy/backup.sh`
- `deploy/health-check.sh`
- `deploy/apply-edge-hardening.sh`

**Cách demo:**

- Chạy `bash -n deploy/switch-api.sh` để kiểm tra cú pháp.
- Chạy `sudo webshop3d-switch-api status`.
- Chuyển `php` → kiểm tra `/api/health` → chuyển lại `node`.

### 3.5. YAML — CI/CD

**Tính năng:**

1. `ci.yml` có 3 job: build frontend, lint toàn bộ PHP, chạy Node API test với MariaDB fixture.
2. CI nạp `backend/schema.sql` + `fixture.sql`, bật `RUN_MUTATIONS=1` và chạy 29 test.
3. `deploy.yml` có job `preflight` kiểm tra 4 secrets: `SSH_USER`, `SSH_HOST`, `SSH_KEY`, `DEPLOY_PATH`.
4. Thiếu secrets thì deploy được bỏ qua kèm cảnh báo, không làm đỏ toàn bộ workflow.
5. Deploy dùng `rsync`, `npm ci --omit=dev`, restart systemd và health check.

**Minh chứng:**

- `.github/workflows/ci.yml`
- `.github/workflows/deploy.yml`

**Cách demo:**

- Mở tab Actions trên GitHub, xem 3 job CI.
- Chỉ vào `deploy.yml` và giải thích job `preflight`.

### 3.6. PHP — backend dự phòng

**Tính năng:**

1. PHP 8.3 vẫn chạy song song như backend rollback.
2. Cùng contract `/api`, cùng cookie session `webshop3d_session`.
3. Có script chuyển đổi Node ↔ PHP và health check tự động.
4. Cho thấy quá trình migration giữa hai ngôn ngữ kịch bản.

**Minh chứng:**

- `backend/public/index.php`
- `backend/src/handlers/*.php`
- `deploy/switch-api.sh`

**Cách demo:**

- Chạy local bằng PHP: `node run-dev.js`.
- Chạy local bằng Node: `node run-dev.js --node`.
- Trên server: `sudo webshop3d-switch-api status|php|node`.

### 3.7. Kiểm thử tự động

**Tính năng:**

1. 13 test contract đọc dữ liệu, chạy được với cả Node API và PHP API.
2. 11 test mutation: login/session, CSRF, RBAC, đặt hàng, cập nhật đơn, upload ảnh.
3. 5 test đơn vị cho rate limiter.
4. Tổng: 18 test mặc định, 29 test khi bật `RUN_MUTATIONS=1`.
5. CI chạy đầy đủ 29 test trên database fixture.

**Minh chứng:**

- `backend/node/test/contract.test.mjs`
- `backend/node/test/rate-limit.test.mjs`
- `.github/workflows/ci.yml`

**Cách demo:**

```powershell
cd backend/node
$env:API_URL="http://127.0.0.1:3000/api"
npm test
```

```powershell
$env:RUN_MUTATIONS="1"
$env:TEST_USERNAME="admin"; $env:TEST_PASSWORD="TestPass123!"
$env:TEST_USER_USERNAME="buyer"; $env:TEST_USER_PASSWORD="TestPass123!"
npm test
```

> Không bật `RUN_MUTATIONS` khi trỏ `API_URL` vào production.

---

## 4. Kiến trúc hệ thống

### 4.1. Sơ đồ tổng quát

```text
Trình duyệt
    -> HTTPS
    -> Nginx
        -> React static (frontend/dist)
        -> Node.js API (127.0.0.1:3000)
        -> MariaDB (webshop3d)
        -> Uploads (/uploads)
```

### 4.2. Luồng xử lý một request

1. Người dùng thao tác trên React.
2. `frontend/src/api/client.js` gửi request JSON đến `/api/...`.
3. Nginx chuyển request đến Node API.
4. Express chạy middleware: CORS → session → CSRF → route.
5. Route gọi model để truy vấn MariaDB.
6. API trả JSON; React cập nhật giao diện.
7. Lỗi được trả theo cấu trúc thống nhất `{ error: { message, fields? } }`.

### 4.3. Điểm khác biệt chính giữa Node và PHP

| Nội dung | Node.js | PHP |
| --- | --- | --- |
| Runtime | Node 20 + Express | PHP 8.3 |
| Session | Bảng `node_sessions` | Session file của PHP |
| Cookie | `webshop3d_session` | `webshop3d_session` |
| Contract API | Chuẩn chính | Tương thích để rollback |
| Vai trò hiện tại | Backend chính | Backend dự phòng |

---

## 5. Cơ sở dữ liệu và API

### 5.1. Các bảng dữ liệu

| Bảng | Nội dung |
| --- | --- |
| `accounts` | Tài khoản `user`, `admin`, `owner` |
| `categories` | Danh mục song ngữ Anh/Việt |
| `products` | Sản phẩm, giá, ảnh, danh mục |
| `newsletter_subscribers` | Email đăng ký nhận tin |
| `node_sessions` | Session của Node API |
| `orders` | Đơn hàng, địa chỉ, COD, trạng thái |
| `order_items` | Chi tiết sản phẩm trong đơn |
| `cart_items` | Dữ liệu giỏ hàng phía server |
| `reviews` | Đánh giá sao/bình luận của người dùng (`rating`, `comment`, `account_id`) |
| `discount_rules` | Quy tắc ưu đãi tự động (`type`, `scope_type`, `scope_value`, `value`, `min_subtotal`, `starts_at`, `ends_at`, `is_active`) |

### 5.2. Nhóm API chính

| Nhóm | Endpoint tiêu biểu | Quyền |
| --- | --- | --- |
| Health | `GET /api/health` | Công khai |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` | Công khai / đã đăng nhập |
| CSRF | `GET /api/auth/csrf` | Công khai |
| Sản phẩm | `GET /api/products`, `GET /api/products/:id` | Công khai |
| Quản trị sản phẩm | `POST /api/products/create`, `POST /api/products/update`, `POST /api/products/delete`, `POST /api/products/upload-image` | Admin/Owner |
| Danh mục | `GET /api/categories`, CRUD danh mục | Công khai / Admin |
| Tài khoản | `GET /api/accounts`, cập nhật role/trạng thái | Owner |
| Đơn hàng | `POST /api/orders`, `GET /api/orders`, `GET /api/orders/:id` | Đã đăng nhập |
| Quản trị đơn hàng | `GET /api/admin/orders`, `PATCH /api/admin/orders/:id` | Admin/Owner |
| Newsletter | `POST /api/newsletter` | Công khai |
| Gợi ý tìm kiếm / Thống kê | `GET /api/products/suggest`, `GET /api/catalog/stats` | Công khai |
| Ưu đãi tự động | `GET /api/deals/active`, `GET /api/deals/products`, CRUD `/api/admin/discounts` | Công khai / Admin |
| Sự kiện trực tiếp | `GET /api/events/stream` (SSE) | Theo kênh public/admin/user |
| Phân tích bán hàng | `GET /api/admin/analytics` | Admin/Owner |
| Đánh giá sản phẩm | `GET/POST /api/products/:id/reviews` | Công khai / Đã đăng nhập |

---

## 6. Kiểm thử và kết quả

### 6.1. Bảng kiểm thử

| Loại test | Số lượng | Nội dung |
| --- | ---: | --- |
| Contract đọc dữ liệu | 13 | Health, sản phẩm, danh mục, 404, JSON lỗi, CORS, CSRF, Google |
| Mutation | 11 | Login/session, CSRF, RBAC, đặt hàng COD, cập nhật đơn, upload |
| Rate limit | 5 | Sliding window, reset, disable, chuẩn hóa khóa |
| **Mặc định** | **18** | 13 contract + 5 rate-limit |
| **Đầy đủ** | **29** | Bật `RUN_MUTATIONS=1` |

### 6.2. Kết quả

- Bộ mặc định: **18/18 test pass**.
- Bộ đầy đủ: **29/29 test pass** trên database fixture.
- 13 test contract chạy được với cả Node API và PHP API.
- CI đã chạy mutation test trên MariaDB fixture.
- Upload ảnh, cập nhật đơn và RBAC đã có test tự động.

### 6.3. Kiểm tra trên môi trường live

- `GET /api/health` trả `ok: true`.
- `GET /api/products` trả dữ liệu thật.
- `/catalog` và `/product/1` trả HTTP 200.
- Đăng nhập admin thành công; `/api/auth/me` trả đúng tài khoản.
- Upload ảnh trả URL và ảnh truy cập được.
- Phân quyền owner-only trả đúng lỗi.
- Rollback PHP → Node hoạt động.

---

## 7. Triển khai và rollback

### 7.1. Môi trường production

| Thành phần | Giá trị |
| --- | --- |
| Tên miền | `webshop3d.io.vn` |
| OS | Ubuntu 24.04 LTS |
| Web server | Nginx 1.24 |
| Node | 20.20.2 |
| PHP dự phòng | 8.3.6 |
| Database | MariaDB/MySQL |
| Node service | `webshop3d-api` |
| API nội bộ | `127.0.0.1:3000` |
| Uploads | `/var/www/webshop3d/backend/public/uploads/products` |
| Backup | `/var/backups/webshop3d` |

### 7.2. Quy trình triển khai

```text
git push origin main
  -> GitHub Actions
  -> kiểm tra secrets (preflight)
  -> build frontend
  -> lint PHP rollback
  -> rsync lên VPS
  -> npm ci --omit=dev
  -> restart webshop3d-api
  -> health check
```

Workflow không ghi đè:

- `public/uploads/`
- `config.local.php`
- `backend/node/node_modules/`
- `backend/node/.env`

### 7.3. Rollback

```bash
sudo webshop3d-switch-api status
sudo webshop3d-switch-api php
sudo webshop3d-switch-api node
```

Script sẽ:

1. Lưu cấu hình hiện tại.
2. Tạo cấu hình đích.
3. Chạy `nginx -t`.
4. Reload Nginx.
5. Kiểm tra `/api/health`.
6. Tự động khôi phục nếu lỗi.

---

## 8. Đánh giá, hạn chế và hướng phát triển

### 8.1. Điểm mạnh

- Dùng JavaScript xuyên suốt frontend và backend.
- API Node tương thích PHP cũ, có thể rollback.
- Có phân quyền, session, CSRF, rate limit và upload an toàn cơ bản.
- Có dữ liệu thật, đặt hàng COD và quản trị đơn hàng.
- Có CI, test tự động và schema chuẩn.
- Có sự kiện trực tiếp (SSE), ưu đãi tự động theo lịch, đánh giá người dùng thật và phân tích bán hàng bằng SQL tổng hợp.
- Catalogue, trang chủ và thống kê đều truy vấn dữ liệu trực tiếp từ Node API — không còn dữ liệu mẫu phía client.
- Có HTTPS, backup và quy trình rollback.

### 8.2. Hạn chế

- Chạy trên một VPS duy nhất.
- Danh sách đơn trong Profile/History vẫn là dữ liệu demo; API `GET /api/orders` đã có.
- Nút đăng nhập Google trên form chưa được nối; endpoint `/api/auth/google` và trang Google Setup đã có.
- Chưa tích hợp cổng thanh toán online.
- Deploy tự động cần cấu hình đủ 4 secrets.
- Chưa có monitoring/cảnh báo tự động.
- PHP vẫn trong thời gian soak để rollback.

### 8.3. Hướng phát triển

- Nối nút Google sign-in với endpoint có sẵn.
- Hiển thị danh sách đơn thật trong Profile/History.
- Bổ sung thanh toán online và theo dõi vận chuyển; mở rộng discount rules (flash sale theo giờ).
- Thêm monitoring, cảnh báo và kiểm thử end-to-end.
- Đưa uploads lên CDN; chuyển pub/sub SSE sang Redis khi mở rộng nhiều instance.

---

## 9. Kết luận

WebShop3D đã vận dụng các nội dung chính của môn Ngôn ngữ kịch bản vào một sản phẩm thực tế:

- **JavaScript phía client:** SPA, state, sự kiện, gọi API, i18n, theme.
- **JavaScript phía server:** Node.js/Express, REST API, session, bảo mật.
- **SQL:** thiết kế bảng, truy vấn có tham số, transaction.
- **Bash:** tự động chuyển backend, backup, health check.
- **YAML:** CI/CD.
- **PHP:** backend dự phòng và rollback.
- **Kiểm thử:** 18 test mặc định, 29 test đầy đủ.

Hệ thống đã được triển khai trên tên miền thật, có HTTPS, phân quyền, backup và rollback. Đây là minh chứng cụ thể cho việc dùng nhiều ngôn ngữ kịch bản trong cùng một website.

---

## 10. Lộ trình demo 5–7 phút

| Thời lượng | Thao tác | Nội dung trình bày |
| --- | --- | --- |
| 0:00–0:45 | Mở trang chủ, `/catalog` | Giới thiệu website, dữ liệu thật từ MariaDB |
| 0:45–1:30 | Tìm kiếm, lọc danh mục | JavaScript client + REST API + JSON |
| 1:30–2:15 | Đổi EN/VI, theme sáng/tối | State, Context, i18n |
| 2:15–3:15 | Đăng nhập, thêm giỏ, checkout COD | Session, CSRF, transaction, tính tiền server-side (tự trừ ưu đãi nếu có rule đang bật) |
| 3:15–4:15 | Mở `/order/:id`, `/admin` | RBAC, quản trị đơn hàng |
| 4:15–5:00 | Upload ảnh, thử file sai | `multer`, magic bytes, lỗi `422` |
| 5:00–5:45 | Mở DevTools/Network, source code | Chỉ request API, model SQL, middleware |
| 5:45–6:30 | Chạy test hoặc mở CI | 18 test mặc định / 29 test đầy đủ, 3 job CI |
| 6:30–7:00 | Mở `deploy/switch-api.sh` | Bash rollback và YAML deploy |

Kịch bản chi tiết hơn nằm trong `KICH_BAN_DEMO.md`.

---

## 11. Tài liệu kèm theo

| Tài liệu | Nội dung |
| --- | --- |
| `BAO_CAO_NGON_NGU_KICH_BAN_CHI_TIET.md` | Báo cáo kỹ thuật chi tiết (13 mục), cùng bảng 27 tính năng F01–F27, đi sâu file, luồng xử lý, CSDL và cách kiểm chứng |
| `DOI_CHIEU_MON_HOC.md` | Bảng đối chiếu yêu cầu môn học với code |
| `KICH_BAN_DEMO.md` | Kịch bản demo 5–7 phút và câu hỏi thường gặp |
| `README.md` | Mục lục thư mục môn học |
| `screenshots/` | 30 ảnh giao diện (chụp từ production 14/12/2026) dùng khi demo |

---

## 12. Tài liệu tham khảo

- Node.js: https://nodejs.org/
- Express: https://expressjs.com/
- React: https://react.dev/
- Vite: https://vite.dev/
- MariaDB: https://mariadb.org/
- Nginx: https://nginx.org/
- GitHub Actions: https://docs.github.com/actions
- Let's Encrypt: https://letsencrypt.org/
