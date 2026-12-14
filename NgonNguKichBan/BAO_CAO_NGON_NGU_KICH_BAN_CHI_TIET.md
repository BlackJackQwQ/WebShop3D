# BÁO CÁO CHI TIẾT TÍNH NĂNG — WEBSHOP3D

## Môn Ngôn ngữ kịch bản — EPU

| Thông tin | Nội dung |
| --- | --- |
| Môn học | Ngôn ngữ kịch bản |
| Trường | EPU |
| Sinh viên thực hiện | ........................................ |
| Giảng viên hướng dẫn | ........................................ |
| Ngày cập nhật | 14/12/2026 |
| Địa chỉ website | https://webshop3d.io.vn |
| Hình thức báo cáo | Danh mục tính năng (F01–F27) kèm chi tiết kỹ thuật |

> Đây là **bản kỹ thuật chi tiết** của báo cáo. Bản trình bày ngắn gọn để nộp/trình bày với giảng viên là `BAO_CAO_NGON_NGU_KICH_BAN.md`. Cả hai bản dùng chung **bảng 27 tính năng F01–F27**, nhưng bản này đi sâu vào file, luồng xử lý, câu lệnh và cách kiểm chứng.

---

## 0. Mục lục

1. Tóm tắt và phạm vi
2. Danh mục 27 tính năng theo môn Ngôn ngữ kịch bản
3. Chi tiết tính năng theo từng tầng kịch bản
4. Kiến trúc hệ thống và luồng request
5. Cơ sở dữ liệu và API chi tiết
6. Các luồng xử lý chính
7. Xác thực, phân quyền và bảo mật
8. Giao diện, ngôn ngữ và theme
9. Kiểm thử và kết quả
10. Triển khai, vận hành và rollback
11. Hạn chế và hướng phát triển
12. Kết luận
13. Phụ lục: lệnh thường dùng, tài liệu, tham khảo

---

## 1. Tóm tắt và phạm vi

### 1.1. Bài toán

WebShop3D là website thương mại điện tử chuyên về sản phẩm in 3D, triển khai thật trên một tên miền duy nhất tại **https://webshop3d.io.vn**. Website phục vụ hai nhóm người dùng:

- **Khách hàng:** xem danh mục, tìm kiếm, lọc sản phẩm, xem chi tiết, thêm vào giỏ, đặt hàng COD, xem lại chi tiết đơn, cập nhật hồ sơ, đăng ký nhận tin, chuyển Anh/Việt và sáng/tối.
- **Quản trị viên (`admin`/`owner`):** quản lý sản phẩm, danh mục, hình ảnh, đơn hàng và tài khoản.

Dữ liệu sản phẩm, danh mục, đơn hàng lấy từ MariaDB/MySQL thật; production không dùng sản phẩm demo. Mục tiêu của báo cáo là chứng minh từng tính năng đang chạy được gắn với một ngôn ngữ/kỹ thuật kịch bản cụ thể.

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

### 1.3. Phạm vi tài liệu

Tài liệu mô tả kiến trúc, công nghệ, chức năng, cơ sở dữ liệu, API, các luồng xử lý, bảo mật, kiểm thử, triển khai và rollback. Luồng đặt hàng COD được trình bày ở mức tổng quan gồm tạo đơn, xem chi tiết đơn và quản trị đơn. API `GET /api/orders` đã sẵn sàng cho danh sách đơn nhưng giao diện Profile/History chưa nối và vẫn dùng dữ liệu demo. Cổng thanh toán online chưa được tích hợp trong phạm vi hiện tại.

---

## 2. Danh mục 27 tính năng theo môn Ngôn ngữ kịch bản

> Đây là bảng xương sống của cả hai báo cáo. Mỗi dòng là một tính năng thực tế trong website, gắn với một ngôn ngữ/kỹ thuật kịch bản, có file minh chứng và cách kiểm tra trước giảng viên. Mã **F01–F27** được dùng lại ở Mục 3 và Mục 9.

| Mã | Tính năng | Nhóm ngôn ngữ | Kỹ thuật chính | File minh chứng | Cách kiểm tra / demo |
| --- | --- | --- | --- | --- | --- |
| F01 | SPA, routing, render trang | JavaScript phía client | React 18, React Router, component state | `frontend/src/App.jsx`, `frontend/src/pages/` | Mở `/`, `/catalog`, `/product/1`; chuyển trang không tải lại |
| F02 | Gọi REST API, xử lý JSON, CSRF retry | JavaScript phía client | `fetch`, `async/await`, cookie, `X-CSRF-Token` | `frontend/src/api/client.js` | DevTools → Network, xem request `/api/products` |
| F03 | Giỏ hàng, quick view, tính phí phía client | JavaScript phía client | React Context, state, event handler | `frontend/src/cart/CartContext.jsx`, `frontend/src/components/cart/` | Thêm/sửa/xóa sản phẩm trong giỏ, mở drawer |
| F04 | Chuyển ngôn ngữ Anh/Việt | JavaScript phía client | Context + từ điển `translations.js` | `frontend/src/i18n/LanguageContext.jsx`, `translations.js` | Đổi EN/VI trên thanh điều hướng |
| F05 | Theme sáng/tối, responsive | JavaScript phía client + CSS | `data-theme`, CSS media query, `auto-fit/minmax` | `frontend/src/theme/ThemeContext.jsx`, `components/` | Bấm nút theme; thu nhỏ cửa sổ |
| F06 | Tìm kiếm, lọc danh mục, sắp xếp phía server | Node.js + SQL | Query string, `sort`, `min_price`/`max_price`, `sale`, debounce | `pages/CatalogPage.jsx`, `hooks/useProductQuery.js`, `routes/products.js` | Gõ từ khóa (có gợi ý `/products/suggest`), chọn danh mục/giá/on-sale, sắp xếp — kiểm tra trong Network |
| F07 | Đăng ký, đăng nhập, đăng xuất | JavaScript phía server (Node.js) | Express route, bcrypt, validate | `backend/node/src/routes/auth.js`, `auth.js` | Tạo tài khoản, đăng nhập, đăng xuất |
| F08 | Session lưu database + cookie bảo mật | Node.js + SQL | Bảng `node_sessions`, cookie `HttpOnly` | `session.js`, `models/session.js` | Xem cookie `webshop3d_session`, kiểm tra bảng `node_sessions` |
| F09 | CSRF protection | Node.js | Double-submit cookie + kiểm tra Origin/Referer | `csrf.js`, `frontend/src/api/client.js` | Gửi request thiếu `X-CSRF-Token` → `403` |
| F10 | Rate limiting đăng nhập/đăng ký | Node.js | Sliding window, `Map`, `Retry-After` | `rate-limit.js`, `routes/auth.js` | Gọi login sai nhiều lần → `429` |
| F11 | Phân quyền `user`/`admin`/`owner` | Node.js RBAC | `requireAdmin`, `requireOwner` | `auth.js`, `routes/accounts.js`, `routes/orders.js` | User gọi API admin → `403` |
| F12 | CRUD sản phẩm và danh mục | Node.js + SQL | Validate, transaction, parameterized query | `models/product.js`, `models/category.js`, `routes/products-admin.js` | Thêm/sửa/xóa trong `/admin` |
| F13 | Upload ảnh sản phẩm (WebP + thumbnail) | Node.js + `sharp` | `multer`, magic bytes, giới hạn 5 MB, resize/WebP | `routes/products-admin.js`, `server.js` | Upload JPEG/PNG/WebP/GIF; thử `.txt` → `422`; ảnh mới là WebP kèm `thumb_url` |
| F14 | Đặt hàng COD, tính tiền + ưu đãi tự động phía server | Node.js + SQL transaction | Đọc lại giá từ DB, áp discount rules, transaction `orders` + `order_items` | `routes/orders.js`, `models/order.js`, `discount.js` | Thêm giỏ → `/checkout` (thấy dòng giảm giá) → đặt hàng → `/order/:id` |
| F15 | Quản trị đơn hàng | Node.js + React | `GET/PATCH /api/admin/orders`, RBAC | `routes/orders.js`, `components/admin/OrdersPanel.jsx` | Admin đổi trạng thái giao hàng/thanh toán |
| F16 | Truy vấn SQL có tham số, schema chuẩn | SQL | `?` placeholder, InnoDB, `utf8mb4`, transaction | `backend/schema.sql`, `models/*.js`, `db.js` | Mở phpMyAdmin/MySQL CLI; xem câu lệnh `?` trong models |
| F17 | Tự động chuyển backend, backup, health check | Bash | `nginx -t`, systemd, `mysqldump`, `rsync` | `deploy/switch-api.sh`, `backup.sh`, `health-check.sh` | `bash -n`; `sudo webshop3d-switch-api status` |
| F18 | CI/CD tự động | YAML | GitHub Actions, service MariaDB, `rsync`, `systemd` | `.github/workflows/ci.yml`, `deploy.yml` | Xem 3 job CI; chạy workflow trên GitHub |
| F19 | Backend PHP dự phòng | PHP | Cùng contract `/api`, cùng cookie session | `backend/public/index.php`, `backend/src/handlers/*.php` | `sudo webshop3d-switch-api php` rồi quay lại `node` |
| F20 | Kiểm thử tự động | JavaScript (Node test) | `node:test`, `assert/strict`, `fetch`, `FormData` | `backend/node/test/contract.test.mjs`, `rate-limit.test.mjs` | `npm test`; bật `RUN_MUTATIONS=1` để chạy 29 test |
| F21 | Sự kiện thời gian thực (SSE) | Node.js + JavaScript phía client | `routes/events.js`, `events.js`, `hooks/liveEvents.js` | Admin nhận toast khi có đơn mới; ticker trang chủ cập nhật trực tiếp |
| F22 | Tìm kiếm/gợi ý và truy vấn catalogue phía server | Node.js + SQL | `routes/products.js` (`/products/suggest`, `sort`, `min_price`, `max_price`, `sale`), `hooks/useProductQuery.js` | Gõ tìm kiếm thấy gợi ý ngay; lọc/sắp xếp đều là request thật trong Network |
| F23 | Ưu đãi tự động theo lịch | Node.js + SQL | `discount.js`, `models/discount.js`, `routes/discounts.js`, `components/admin/DiscountsPanel.jsx` | Admin tạo rule 10% → giỏ/checkout tự trừ, Deals có countdown trực tiếp |
| F24 | Phân tích bán hàng (analytics) | Node.js + SQL | `routes/analytics.js`, `models/order.js` (`revenueByDay`, `totals`) | Overview hiển thị doanh thu theo ngày, đơn theo trạng thái, top sản phẩm |
| F25 | Đánh giá sản phẩm của người dùng | Node.js + SQL transaction | `routes/reviews.js`, `models/review.js` | Đăng nhập → gửi đánh giá sao trên trang sản phẩm → rating/danh sách cập nhật |
| F26 | Trang Wishlist và System | JavaScript phía client + Node API | `pages/WishlistPage.jsx`, `pages/SystemPage.jsx`, `wishlist/WishlistContext.jsx` | Nhấn tim lưu sản phẩm; `/system` hiển thị health trực tiếp từ API |
| F27 | Ảnh WebP/thumbnail + nén/cache API | Node.js (`sharp`, `compression`) | `routes/products-admin.js`, `server.js`, `http.js` | Upload ảnh mới thành WebP; DevTools thấy `Content-Encoding: gzip` |

### 2.1. Phân bố theo nhóm ngôn ngữ

| Nhóm | Mã tính năng | Số lượng |
| --- | --- | ---: |
| JavaScript phía client | F01–F06, F26 | 7 |
| JavaScript phía server (Node.js) | F07–F15, F21–F25, F27 | 15 |
| SQL | F16 | 1 |
| Bash | F17 | 1 |
| YAML | F18 | 1 |
| PHP (rollback) | F19 | 1 |
| Kiểm thử JavaScript | F20 | 1 |
| **Tổng** | **F01–F27** | **27** |

---

## 3. Chi tiết tính năng theo từng tầng kịch bản

### 3.1. JavaScript phía client — React (F01–F06)

**Tính năng:**

1. **F01 — SPA và routing:** 16 page component, 17 route; chuyển trang bằng React Router, không tải lại toàn bộ.
2. **F02 — Gọi API:** `fetch` gửi cookie session, tự gắn `X-CSRF-Token`, retry một lần khi token hết hạn, chuẩn hóa lỗi API thành thông báo hiển thị được.
3. **F03 — Giỏ hàng:** `CartContext` quản lý danh sách sản phẩm, số lượng, tổng tiền; drawer giỏ hàng và quick view dùng chung state.
4. **F04 — Song ngữ:** `LanguageContext` + `translations.js`; lỗi API được ánh xạ sang khóa dịch để hiển thị đúng ngôn ngữ.
5. **F05 — Theme và responsive:** `ThemeContext` đổi `data-theme`; CSS dùng grid `auto-fit/minmax`, `max-width`, media query cho desktop/tablet/mobile.
6. **F06 — Tìm kiếm/lọc/sắp xếp phía server:** `CatalogPage` gọi `/api/products` (qua `useProductQuery`, debounce 200ms) với `q`, `category`, `sort`, `min_price`, `max_price`, `sale`, `limit`, `offset`; API trả `items`, `total`, `limit`, `offset`. Ô tìm kiếm ở thanh điều hướng dùng thêm `/api/products/suggest` để gợi ý trực tiếp, còn số đếm trên chip lấy từ `/catalog/stats` và `product_count` của `/api/categories`.

**Minh chứng:**

- `frontend/src/App.jsx`
- `frontend/src/api/client.js`
- `frontend/src/pages/CatalogPage.jsx`
- `frontend/src/hooks/useCatalog.js`
- `frontend/src/cart/CartContext.jsx`
- `frontend/src/i18n/LanguageContext.jsx`
- `frontend/src/theme/ThemeContext.jsx`

**Cách demo:**

- Mở `/catalog`, gõ từ khóa và chọn danh mục; quan sát Network có request `/api/products`.
- Thêm sản phẩm vào giỏ, mở drawer và sửa số lượng.
- Đổi EN/VI và theme sáng/tối; thu nhỏ cửa sổ để thấy bố cục responsive.
- Chuyển `/` → `/catalog` → `/product/1` để thấy SPA không reload.

### 3.2. JavaScript phía server — Node.js + Express (F07–F15)

**Tính năng:**

1. **F07 — Xác thực:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`; mật khẩu băm bằng `bcryptjs`, tương thích hash `$2y$` của PHP.
2. **F08 — Session:** session lưu trong bảng `node_sessions`, cookie `webshop3d_session` có `HttpOnly`, `SameSite=Lax`, `Secure` khi HTTPS; hỗ trợ "remember me" 30 ngày.
3. **F09 — CSRF:** double-submit cookie `webshop3d_csrf` + header `x-csrf-token`; kiểm tra thêm `Origin`/`Referer`; so sánh token bằng `timingSafeEqual`.
4. **F10 — Rate limit:** cửa sổ trượt theo IP và theo identifier cho login/register/profile/newsletter; trả `429` kèm `Retry-After`.
5. **F11 — RBAC:** middleware `requireAdmin` (admin/owner) và `requireOwner` (owner); API tài khoản chỉ dành cho owner.
6. **F12 — CRUD:** sản phẩm và danh mục có validate, kiểm tra danh mục tồn tại, transaction khi đổi tên danh mục hoặc xóa sản phẩm kèm dữ liệu liên quan.
7. **F13 — Upload:** `multer` nhận file vào bộ nhớ, giới hạn 5 MB, kiểm tra magic bytes thay vì tin `Content-Type`; trả URL `/uploads/products/<filename>`.
8. **F14 — Đặt hàng COD:** server đọc lại giá từ database, tính tạm tính/phí vận chuyển/tổng tiền, ghi `orders` + `order_items` trong một transaction; trả mã `ORD-00001`.
9. **F15 — Quản trị đơn:** `GET /api/admin/orders` lọc/tìm kiếm; `PATCH /api/admin/orders/:id` validate trạng thái giao hàng và thanh toán.
10. **F21 — SSE:** `GET /api/events/stream` phát sự kiện `order.created`, `order.status`, `product.updated`, `deal.changed` qua pub/sub trong bộ nhớ (`events.js`), heartbeat 25 giây; frontend dùng một `EventSource` dùng chung (`hooks/liveEvents.js`).
11. **F23 — Ưu đãi tự động:** bảng `discount_rules`; `computeDiscount()` dùng chung cho hiển thị (frontend mirror) và tính tiền trong transaction tạo đơn; thay đổi rule được broadcast qua SSE.
12. **F25 — Đánh giá:** `reviews` lưu đánh giá của tài khoản thật; lần đánh giá đầu tiên chụp rating nền vào `base_rating`/`base_review_count`, sau đó rating hiển thị = trung bình trộn giữa nền và đánh giá mới.
13. **F24 — Thống kê/phân tích:** `GET /catalog/stats` cho trang chủ; `GET /admin/analytics` (revenue theo ngày, đơn theo trạng thái, top sản phẩm, totals tổng hợp) cho Overview.
14. **F27 — Hiệu năng:** `sharp` chuẩn hóa ảnh upload (xoay đúng hướng, tối đa 1000px, WebP + thumbnail 320px; GIF giữ nguyên); `compression` gzip và `Cache-Control` cho API catalogue công khai.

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

- Đăng nhập bằng tài khoản admin; mở `/admin`, cập nhật trạng thái một đơn hàng.
- Upload một ảnh PNG; thử upload file `.txt` để thấy lỗi `422`.
- Đăng nhập bằng user thường, gọi `/api/admin/orders` để thấy lỗi `403`.
- Gửi request thiếu `X-CSRF-Token` để thấy lỗi `403`.
- Gọi login sai nhiều lần để thấy `429`.

### 3.3. SQL — MariaDB/MySQL (F16)

**Tính năng:**

1. 10 bảng chính: `accounts`, `categories`, `products`, `newsletter_subscribers`, `orders`, `order_items`, `node_sessions`, `cart_items`, `reviews`, `discount_rules`.
2. Toàn bộ `models/*.js` dùng parameterized query (`?`), không nối chuỗi từ input.
3. Transaction cho tạo đơn hàng, đổi tên danh mục và xóa sản phẩm kèm dữ liệu liên quan.
4. Schema chuẩn cho cài mới: `backend/schema.sql`; fixture test: `backend/node/test/fixture.sql`.
5. Script seed dữ liệu: `backend/tools/*.sql`.
6. Engine InnoDB, charset `utf8mb4`, quan hệ 1–n giữa accounts/orders, orders/order_items, products/order_items.

**Minh chứng:**

- `backend/schema.sql`
- `backend/node/src/db.js`
- `backend/node/src/models/order.js`
- `backend/node/src/models/product.js`
- `backend/tools/seed-categories.sql`, `seed-3d-products.sql`

**Cách demo:**

- Mở phpMyAdmin hoặc MySQL CLI, chạy `SHOW TABLES;` và `DESCRIBE orders;`.
- Chỉ vào `models/*.js` để thấy câu lệnh dùng `?`, không nối chuỗi từ input.
- Sau khi đặt hàng, chạy `SELECT` trên `orders` và `order_items` để thấy dữ liệu thật.

### 3.4. Bash — vận hành và rollback (F17)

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

### 3.5. YAML — CI/CD (F18)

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

### 3.6. PHP — backend dự phòng (F19)

**Tính năng:**

1. PHP 8.3 vẫn chạy song song như backend rollback.
2. Cùng contract `/api`, cùng cookie session `webshop3d_session`, tương thích hash bcrypt.
3. Có script chuyển đổi Node ↔ PHP và health check tự động.
4. Cho thấy quá trình migration giữa hai ngôn ngữ kịch bản phổ biến.

**Minh chứng:**

- `backend/public/index.php`
- `backend/src/handlers/*.php`
- `deploy/switch-api.sh`

**Cách demo:**

- Chạy local bằng PHP: `node run-dev.js`.
- Chạy local bằng Node: `node run-dev.js --node`.
- Trên server: `sudo webshop3d-switch-api status|php|node`.

### 3.7. Kiểm thử tự động (F20)

**Tính năng:**

1. 13 test contract đọc dữ liệu, chạy được với cả Node API và PHP API.
2. 11 test mutation: login/session, CSRF, RBAC, đặt hàng COD, cập nhật đơn, upload ảnh.
3. 5 test đơn vị cho rate limiter (fake clock, disable, chuẩn hóa khóa).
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

> Không bật `RUN_MUTATIONS` khi trỏ `API_URL` vào production. Hai tài khoản fixture `admin`/`buyer` do `backend/node/test/fixture.sql` tạo và chỉ dùng cho database test.

---

## 4. Kiến trúc hệ thống và luồng request

### 4.1. Sơ đồ tổng quát

```text
Người dùng
    |
    | HTTPS
    v
+-----------------------------+
| Nginx                       |
|                             |
|  /            -> React dist |
|  /api/*       -> Node :3000 |
|  /uploads/*   -> Ảnh tĩnh   |
|  /dbadmin/    -> phpMyAdmin |
+-----------------------------+
         |                |
         v                v
+----------------+   +----------------+
| Node.js API    |   | MariaDB        |
| Express        |<->| webshop3d      |
+----------------+   +----------------+
         |
         v
+----------------+
| File uploads   |
| /uploads/...   |
+----------------+
```

### 4.2. Thành phần chính

| Thành phần | Vai trò |
| --- | --- |
| Nginx | Nhận HTTPS, phục vụ file tĩnh, proxy `/api`, phục vụ `/uploads` |
| React frontend | Giao diện người dùng và quản trị |
| Node.js + Express | Xử lý API, xác thực, phân quyền, CRUD |
| MariaDB | Lưu tài khoản, sản phẩm, danh mục, session, đơn hàng, newsletter |
| Hệ thống file | Lưu ảnh sản phẩm |
| systemd | Quản lý tiến trình Node API |
| PHP-FPM | Backend dự phòng để rollback |
| Certbot | Cấp và gia hạn chứng chỉ HTTPS |
| GitHub Actions | Build, test và triển khai tự động |

### 4.3. Luồng request tổng quát

1. Người dùng mở `https://webshop3d.io.vn`.
2. Nginx trả file tĩnh của React.
3. React gọi API tại `/api/...`.
4. Nginx chuyển request `/api` đến Node.js tại `127.0.0.1:3000`.
5. Express chạy middleware: CORS → session → CSRF → route.
6. Route gọi model truy vấn MariaDB.
7. API trả JSON; React cập nhật giao diện.
8. Ảnh sản phẩm được phục vụ trực tiếp từ `/uploads/products/...`.

### 4.4. Điểm khác biệt Node và PHP

| Nội dung | Node.js | PHP |
| --- | --- | --- |
| Runtime | Node 20 + Express | PHP 8.3 |
| Session | Bảng `node_sessions` | Session file của PHP |
| Cookie | `webshop3d_session` | `webshop3d_session` |
| Contract API | Chuẩn chính | Tương thích để rollback |
| Vai trò hiện tại | Backend chính | Backend dự phòng |

---

## 5. Cơ sở dữ liệu và API chi tiết

### 5.1. Thông tin chung

- Hệ quản trị: MariaDB/MySQL.
- Tên database: `webshop3d`.
- Bảng mã: `utf8mb4`.
- Engine: InnoDB.
- Schema chuẩn: `backend/schema.sql`.

### 5.2. Chín bảng chính

| Bảng | Cột quan trọng | Vai trò |
| --- | --- | --- |
| `accounts` | `id`, `username`, `email`, `password_hash`, `first_name`, `last_name`, `profile_picture`, `role`, `is_active`, `created_at`, `updated_at`, `last_login` | Tài khoản `user`/`admin`/`owner` |
| `categories` | `id`, `name_en`, `name_vi`, `slug`, `description` | Danh mục song ngữ Anh/Việt |
| `products` | `id`, `name`, `price`, `compare_at_price`, `image`, `category`, `description`, `rating`, `review_count`, `base_rating`, `base_review_count`, `base_initialized`, `is_featured`, `sales_count`, `created_at` | Sản phẩm, giá, ảnh, danh mục |
| `orders` | `id`, `account_id`, `status`, `payment_method`, `payment_status`, `subtotal_amount`, `discount_amount`, `shipping_amount`, `total_amount`, `currency`, `full_name`, `email`, `phone`, `address_line1`, `address_line2`, `city`, `region`, `postal_code`, `country`, `notes`, `created_at`, `updated_at` | Đơn hàng, địa chỉ, COD, trạng thái |
| `order_items` | `id`, `order_id`, `product_id`, `quantity`, `price_at_purchase`, `product_name`, `product_image`, `line_total` | Chi tiết sản phẩm trong đơn, kèm snapshot tên/ảnh/giá lúc mua |
| `node_sessions` | `id`, `account_id`, `expires`, `created_at`, `updated_at` | Session của Node API |
| `newsletter_subscribers` | `id`, `email`, `created_at` | Email đăng ký nhận tin |
| `cart_items` | `id`, `product_id` | Giỏ hàng phía server (hiện frontend giữ giỏ trong browser; bảng dùng khi xóa sản phẩm) |
| `reviews` | `id`, `product_id`, `account_id`, `rating`, `comment`, `created_at` | Đánh giá của người dùng đã đăng nhập |
| `discount_rules` | `id`, `name`, `type`, `scope_type`, `scope_value`, `value`, `min_subtotal`, `starts_at`, `ends_at`, `is_active` | Quy tắc ưu đãi tự động theo lịch |

### 5.3. Quan hệ dữ liệu

```text
accounts (1) ---- (n) node_sessions
accounts (1) ---- (n) orders
categories (1) -- (n) products    (liên kết qua name_en)
orders (1) ------ (n) order_items
products (1) ---- (n) order_items
products (1) ---- (n) cart_items
products (1) ---- (n) reviews
```

### 5.4. Danh sách endpoint

Có **39 handler** dưới tiền tố `/api`; handler health phục vụ cả `/api/` và `/api/health`.

| Method | Endpoint | Chức năng |
| --- | --- | --- |
| GET | `/api/health` | Kiểm tra API và database |
| POST | `/api/auth/register` | Đăng ký tài khoản |
| POST | `/api/auth/login` | Đăng nhập |
| POST | `/api/auth/logout` | Đăng xuất |
| GET | `/api/auth/me` | Lấy tài khoản hiện tại |
| GET | `/api/auth/csrf` | Cấp CSRF token và cookie đọc được |
| POST | `/api/auth/update-password` | Đổi mật khẩu |
| POST | `/api/auth/update-username` | Đổi username |
| POST | `/api/auth/google` | Đăng nhập kiểu Google |
| GET | `/api/products` | Danh sách/tìm kiếm/lọc sản phẩm |
| GET | `/api/products/:id` | Chi tiết sản phẩm |
| POST | `/api/products/create` | Thêm sản phẩm |
| POST | `/api/products/update` | Sửa sản phẩm |
| POST | `/api/products/delete` | Xóa sản phẩm |
| POST | `/api/products/upload-image` | Upload ảnh sản phẩm |
| GET | `/api/categories` | Danh sách danh mục |
| POST | `/api/categories/create` | Thêm danh mục |
| POST | `/api/categories/update` | Sửa danh mục |
| POST | `/api/categories/delete` | Xóa danh mục |
| GET | `/api/accounts` | Danh sách tài khoản (owner) |
| POST | `/api/accounts/update` | Cập nhật role/trạng thái (owner) |
| POST | `/api/orders` | Tạo đơn hàng COD từ giỏ hàng |
| GET | `/api/orders` | Danh sách đơn của tài khoản hiện tại |
| GET | `/api/orders/:id` | Chi tiết đơn (chủ đơn hoặc admin) |
| GET | `/api/admin/orders` | Danh sách/lọc đơn cho admin |
| PATCH | `/api/admin/orders/:id` | Cập nhật trạng thái đơn/thanh toán |
| POST | `/api/newsletter` | Đăng ký newsletter |
| GET | `/api/products/suggest` | Gợi ý tìm kiếm cho ô search ở điều hướng |
| GET | `/api/catalog/stats` | Tổng số sản phẩm/danh mục/đang giảm/điểm trung bình |
| GET | `/api/deals/active` | Danh sách discount rule đang có hiệu lực |
| GET | `/api/deals/products` | Sản phẩm được áp ưu đãi kèm giá hiệu lực và hạn kết thúc |
| GET | `/api/admin/discounts` | Danh sách discount rule (admin) |
| POST | `/api/admin/discounts` | Tạo discount rule (admin) |
| POST | `/api/admin/discounts/update` | Sửa/bật/tắt discount rule (admin) |
| POST | `/api/admin/discounts/delete` | Xóa discount rule (admin) |
| GET | `/api/events/stream` | Server-Sent Events: đơn hàng/ưu đãi/catalogue trực tiếp |
| GET | `/api/admin/analytics` | Doanh thu theo ngày, đơn theo trạng thái, top sản phẩm, totals |
| GET | `/api/products/:id/reviews` | Danh sách đánh giá của sản phẩm |
| POST | `/api/products/:id/reviews` | Gửi đánh giá (đã đăng nhập) |

### 5.5. Cấu trúc lỗi và health check

- API nằm dưới tiền tố `/api`, dữ liệu trao đổi dạng JSON.
- Lỗi trả theo cấu trúc thống nhất:

```json
{
  "error": {
    "message": "Nội dung lỗi",
    "fields": {
      "ten_truong": "Lỗi cụ thể"
    }
  }
}
```

- Node API tương thích 1:1 với PHP API cũ: cùng đường dẫn, method, cấu trúc JSON, chuỗi lỗi, tên cookie và hash bcrypt `$2y$`.
- Ví dụ `GET /api/health`:

```json
{
  "ok": true,
  "php": "not applicable (node)",
  "node": "v20.20.2",
  "database": {
    "connected": true,
    "name": "webshop3d",
    "accounts": 4,
    "products": 90
  }
}
```

Trường `php` được giữ lại để tương thích frontend cũ; giá trị thực tế cho biết backend đang chạy là Node.

---

## 6. Các luồng xử lý chính

### 6.1. Xem danh sách sản phẩm

1. Người dùng mở `/catalog`.
2. React gọi `GET /api/products`.
3. Nginx proxy request đến Node API.
4. Express đọc tham số tìm kiếm, danh mục, giới hạn.
5. Node truy vấn MariaDB.
6. API trả JSON gồm `items`, `total`, `limit`, `offset`.
7. React render danh sách sản phẩm.

### 6.2. Đăng nhập

1. Người dùng nhập username/email và mật khẩu.
2. React gọi `POST /api/auth/login`.
3. Node tìm tài khoản trong database.
4. `bcryptjs` so sánh mật khẩu với `password_hash`.
5. Nếu đúng, Node tạo session mới trong `node_sessions`.
6. Node gửi cookie `webshop3d_session` với `HttpOnly`, `SameSite=Lax`, `Secure` khi HTTPS.
7. React gọi `/api/auth/me` để lấy thông tin tài khoản.

### 6.3. Upload ảnh sản phẩm

1. Admin chọn ảnh trong trang quản trị.
2. React gửi `multipart/form-data` đến `POST /api/products/upload-image`.
3. `multer` nhận file vào bộ nhớ.
4. Node kiểm tra dung lượng tối đa 5 MB.
5. Node kiểm tra MIME thực tế bằng magic bytes.
6. Nếu hợp lệ, Node ghi file vào thư mục uploads.
7. API trả URL dạng `/uploads/products/<filename>`.
8. Ảnh được Nginx phục vụ trực tiếp.

### 6.4. Thêm/sửa/xóa sản phẩm

1. React gửi request đến endpoint admin.
2. Node kiểm tra session và role `admin`/`owner`.
3. Node validate dữ liệu.
4. Node kiểm tra danh mục có tồn tại.
5. Node thực hiện truy vấn SQL.
6. API trả JSON xác nhận.
7. React cập nhật giao diện.

### 6.5. Đăng ký newsletter

1. Người dùng nhập email.
2. React gọi `POST /api/newsletter`.
3. Node validate email.
4. Node tạo bảng nếu chưa có.
5. Node dùng `INSERT IGNORE` để tránh trùng email.
6. API trả `ok` và trạng thái `already_subscribed`.

### 6.6. Đặt hàng COD

1. Người dùng đăng nhập, thêm sản phẩm vào giỏ.
2. React gửi `POST /api/orders` kèm danh sách sản phẩm và địa chỉ giao hàng.
3. Express kiểm tra session, CSRF token và role.
4. Node đọc lại giá sản phẩm từ database, không tin giá do client gửi.
5. Node tính tạm tính, phí vận chuyển và tổng tiền.
6. Node ghi `orders` + `order_items` trong một transaction.
7. API trả mã đơn dạng `ORD-00001` và chi tiết đơn.
8. React chuyển đến trang chi tiết đơn. API `GET /api/orders` đã sẵn sàng cho danh sách đơn, nhưng Profile/History chưa nối giao diện.

### 6.7. Quản lý đơn hàng (admin)

1. Admin mở workspace và chọn tab Orders.
2. React gọi `GET /api/admin/orders` với bộ lọc trạng thái/tìm kiếm.
3. Node kiểm tra role `admin`/`owner` và truy vấn SQL.
4. Admin cập nhật trạng thái qua `PATCH /api/admin/orders/:id`.
5. Node validate trạng thái hợp lệ và ghi thay đổi.
6. Dashboard tổng hợp KPI từ dữ liệu đơn hàng.

---

### 6.8. Ưu đãi tự động (auto discount)

1. Admin tạo rule trong workspace → tab **Auto discounts** (loại %/số tiền, phạm vi, ngưỡng tạm tính tối thiểu, lịch bắt đầu–kết thúc, bật/tắt).
2. Node lưu rule vào `discount_rules` và broadcast `deal.changed` qua SSE.
3. Frontend nhận sự kiện → tải lại `/api/deals/active` (trang chủ/giỏ/checkout tự cập nhật dòng giảm giá; mục Deals đếm ngược tới hạn kết thúc gần nhất).
4. Khi tạo đơn, server tính giảm giá bằng cùng công thức (`discount.js`) bên trong transaction và lưu `discount_amount` — client không tự quyết định số tiền được trừ.

### 6.9. Đánh giá sản phẩm

1. Người dùng đã đăng nhập gửi `POST /api/products/:id/reviews` (rating 1–5, comment tùy chọn ≤1000 ký tự).
2. Server kiểm tra sản phẩm tồn tại; nếu đây là đánh giá thật đầu tiên, chụp `rating`/`review_count` hiện tại vào `base_rating`/`base_review_count`.
3. Server cộng dồn: rating mới = (base_rating × base_count + tổng sao từ bảng `reviews`) / (base_count + số đánh giá thật), ghi lại vào `products`.
4. Trang chủ xếp **Top rated** bằng `sort=rating` phía server, nên thứ hạng thay đổi ngay sau mỗi đánh giá mới.

---

## 7. Xác thực, phân quyền và bảo mật

### 7.1. Xác thực

- Mật khẩu được băm bằng bcrypt; Node tương thích hash `$2y$` do PHP tạo ra.
- Cookie session `webshop3d_session` có `HttpOnly`, `SameSite=Lax`, `Secure` khi HTTPS.
- Session thường có thời hạn 24 giờ; "remember me" dùng cookie và session 30 ngày.
- Session lưu trong database, không lưu toàn bộ trạng thái trong cookie.
- Session được rotate sau đăng nhập và thu hồi khi đăng xuất.

### 7.2. Phân quyền

| Role | Quyền |
| --- | --- |
| `user` | Tài khoản thường: giỏ hàng, đặt hàng, xem đơn của mình, cập nhật hồ sơ |
| `admin` | Quản lý sản phẩm, danh mục, ảnh, đơn hàng |
| `owner` | Toàn quyền, quản lý tài khoản |

Quy tắc:

- API quản trị yêu cầu `admin` hoặc `owner`.
- API danh sách tài khoản yêu cầu `owner`.
- Owner không thể tự hạ quyền chính mình.
- Phải có ít nhất một owner đang hoạt động.

### 7.3. Bảo mật

- HTTPS bắt buộc; HTTP chuyển hướng sang HTTPS.
- CSRF token cho mọi request thay đổi dữ liệu (`X-CSRF-Token`), kèm kiểm tra `Origin`/`Referer`.
- Rate limit cho đăng nhập, đăng ký, Google, hồ sơ và newsletter.
- Google token được xác minh phía server, không tin email do client gửi.
- Truy vấn SQL dùng parameterized query.
- Upload giới hạn 5 MB và kiểm tra MIME thực tế bằng magic bytes.
- Nginx không thực thi PHP trong thư mục uploads.
- UFW chỉ mở cổng cần thiết; fail2ban được cài đặt.
- phpMyAdmin có basic auth và đăng nhập MySQL; `/dbadmin/setup/` bị chặn `403`.
- Thông tin nhạy cảm không lưu trong Git; CORS chỉ cho phép origin localhost khi phát triển.

### 7.4. Những điểm cần tiếp tục cải thiện

- Đổi mật khẩu các tài khoản còn dùng mật khẩu mặc định.
- Cân nhắc giới hạn IP hoặc thêm rule fail2ban cho `/dbadmin/`.
- Bật cảnh báo khi service hoặc backup gặp lỗi.

---

## 8. Giao diện, ngôn ngữ và theme

### 8.1. Giao diện

- Thiết kế **blueprint workshop**: nền giấy ấm, mực xanh đậm, lưới graph-paper mờ ở trang chủ và vùng ảnh sản phẩm, nhãn kỹ thuật mono (FIG. 01…, giá tiền, danh mục), đường cắt nét đứt — và không gradient/glow trang trí.
- Toàn bộ màu/khoảng cách/bo góc/shadow nằm trong token ngữ nghĩa (`frontend/src/styles/tokens.css`) cho cả sáng và tối, thay cho hex rải rác trước đây; bo góc nhỏ 4–12px, chữ nhỏ theo thang token.
- Chuyển động tiết chế: hiệu ứng xuất hiện khi cuộn cho từng mục trang chủ, card nhấc nhẹ khi hover, dropdown/thanh tiến trình slideshow — tất cả tắt khi `prefers-reduced-motion`.
- Bố cục responsive cho desktop, tablet và mobile bằng grid/flex, `max-width`, media query.

### 8.2. Song ngữ

- Người dùng chuyển đổi Anh/Việt.
- Chuỗi giao diện quản lý trong `frontend/src/i18n/translations.js`.
- Lỗi từ API được ánh xạ sang khóa dịch để hiển thị đúng ngôn ngữ.

### 8.3. Theme sáng/tối

- Theme điều khiển bằng thuộc tính `data-theme`.
- Logo ở theme sáng dùng quy tắc invert đơn giản:

```css
html[data-theme='light'] img[src="/Logo.png"] {
  filter: invert(1);
}
```

- Không dùng tile màu hoặc thiết kế lại logo.
- Lựa chọn theme được lưu vào `localStorage` (`webshop3d:theme`) và đồng bộ với mặc định hệ thống; một đoạn script nhỏ trong `index.html` áp theme ngay từ đầu để tránh nháy sáng/tối khi tải trang.

---

## 9. Kiểm thử và kết quả

### 9.1. Bảng kiểm thử

| Loại test | Số lượng | Nội dung |
| --- | ---: | --- |
| Contract đọc dữ liệu | 13 | Health, sản phẩm, danh mục, 404, JSON lỗi, CORS, CSRF, Google |
| Mutation | 11 | Login/session, CSRF, RBAC, đặt hàng COD, cập nhật đơn, upload |
| Rate limit | 5 | Sliding window, reset sau đăng nhập, disable, chuẩn hóa khóa |
| **Mặc định** | **18** | 13 contract + 5 rate-limit |
| **Đầy đủ** | **29** | Bật `RUN_MUTATIONS=1` |

### 9.2. Kết quả

- Bộ mặc định: **18/18 test pass**.
- Bộ đầy đủ: **29/29 test pass** trên database fixture.
- 13 test contract chạy được với cả Node API và PHP API.
- CRUD sản phẩm/danh mục được kiểm tra thủ công; upload ảnh và cập nhật đơn có test tự động trong chế độ mutation.
- CI chạy mutation test trên MariaDB fixture.

### 9.3. Kiểm tra trên môi trường live

- `GET /api/health` trả `ok: true`.
- `GET /api/products` trả dữ liệu thật.
- `/catalog` và `/product/1` trả HTTP 200.
- Đăng nhập bằng tài khoản admin thành công; `/api/auth/me` trả đúng tài khoản.
- Upload ảnh trả URL và ảnh truy cập được; ảnh test đã được xóa sau khi kiểm tra.
- Phân quyền owner-only trả đúng lỗi.
- Rollback sang PHP và quay lại Node đều thành công.

### 9.4. Kiểm thử CI

- **Frontend:** cài dependency và build.
- **PHP rollback:** lint toàn bộ file PHP.
- **Node API:** khởi động MariaDB, nạp `backend/schema.sql` + `test/fixture.sql`, chạy **toàn bộ 29 test** với `RUN_MUTATIONS=1`, tài khoản fixture `admin`/`buyer`, mật khẩu `TestPass123!`.
- Workflow deploy có job `preflight` kiểm tra 4 secrets; nếu thiếu, job deploy được bỏ qua kèm cảnh báo thay vì fail.

---

## 10. Triển khai, vận hành và rollback

### 10.1. Môi trường production

| Thành phần | Giá trị |
| --- | --- |
| Tên miền | `webshop3d.io.vn` |
| VPS | Ubuntu 24.04 LTS |
| Web server | Nginx 1.24 |
| Node | 20.20.2 |
| PHP dự phòng | 8.3.6 |
| Database | MariaDB/MySQL, database `webshop3d` |
| Node service | `webshop3d-api` |
| API nội bộ | `127.0.0.1:3000` |
| Uploads | `/var/www/webshop3d/backend/public/uploads/products` |
| Backups | `/var/backups/webshop3d` |
| Backup schedule | Hằng ngày lúc 02:15, giữ 14 ngày |

### 10.2. Cấu trúc thư mục trên server

```text
/var/www/webshop3d/
  frontend/dist/              React build
  backend/
    public/                   PHP rollback API + uploads
    src/                      PHP handlers
    node/                     Node API
      src/                    Mã nguồn API
      package.json
      node_modules/
  deploy/
    switch-api.sh
    systemd/webshop3d-api.service
    backup.sh
```

### 10.3. Quy trình triển khai

```text
git push origin main
  -> GitHub Actions
  -> preflight kiểm tra secrets
  -> build React frontend
  -> lint PHP rollback backend
  -> rsync frontend/dist và backend lên VPS
  -> npm ci --omit=dev trên VPS
  -> restart webshop3d-api
  -> health check
```

Contract test chạy ở workflow **CI** riêng. Deploy loại trừ:

- `public/uploads/`
- `config.local.php`
- `backend/node/node_modules/`
- `backend/node/.env`

Nhờ đó không ghi đè dữ liệu runtime và không làm lộ thông tin cấu hình.

### 10.4. Rollback PHP

Mục đích: nếu Node API gặp sự cố sau khi chuyển đổi, hệ thống quay lại PHP ngay mà không cần revert code hoặc restore database.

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
5. Gọi `/api/health`.
6. Tự động khôi phục cấu hình cũ nếu lỗi.

### 10.5. Thời gian soak và hiện trạng

- Thời gian soak dự kiến đến **07/12/2026**.
- Hiện PHP vẫn được giữ làm backend dự phòng; việc gỡ PHP chờ quyết định sau khi theo dõi độ ổn định.
- Node API đang là backend chính; production hiện chạy bản cập nhật thủ công.
- `ci.yml` đã có 3 job; `deploy.yml` cần đủ 4 secrets trước khi dùng.
- Các thay đổi cục bộ chưa được commit theo quy định của dự án.

---

## 11. Hạn chế và hướng phát triển

### 11.1. Hạn chế hiện tại

- Hệ thống chạy trên một VPS duy nhất, chưa có cân bằng tải hoặc dự phòng nhiều máy chủ.
- Đã có đặt hàng COD, xem chi tiết đơn và quản lý đơn cho admin; danh sách đơn của khách trong Profile/History còn là dữ liệu demo.
- Nút đăng nhập Google trên form chưa được nối; endpoint `/api/auth/google` và trang Google Setup đã có.
- Chưa tích hợp cổng thanh toán online.
- Deploy tự động cần cấu hình đủ 4 secrets.
- Một số tài khoản vẫn dùng mật khẩu cần đổi.
- PHP vẫn tồn tại trong thời gian soak, làm hệ thống chưa "thuần Node".
- Chưa có monitoring/cảnh báo tự động ngoài log và backup.

### 11.2. Hướng phát triển

- Nối nút Google sign-in với endpoint có sẵn.
- Hiển thị danh sách đơn thật trong Profile/History.
- Bổ sung thanh toán online và theo dõi vận chuyển; mở rộng discount rules (flash sale theo giờ).
- Hoàn thiện deploy tự động để GitHub là nguồn triển khai chính.
- Đổi mật khẩu toàn bộ tài khoản quan trọng; gỡ PHP sau khi hết soak nếu Node ổn định.
- Thêm monitoring, alert và dashboard vận hành.
- Đưa uploads lên CDN; chuyển pub/sub SSE từ bộ nhớ sang Redis khi mở rộng nhiều instance; bổ sung kiểm thử end-to-end cho giao diện.
- Tách cấu hình môi trường rõ ràng hơn cho staging/production.

---

## 12. Kết luận

WebShop3D là website bán hàng in 3D có kiến trúc rõ ràng: React cho giao diện, Node.js/Express cho API, MariaDB cho dữ liệu và Nginx cho triển khai trên VPS. Dự án thể hiện được nhiều nội dung của môn **Ngôn ngữ kịch bản**:

- **JavaScript phía client:** SPA, state, sự kiện, gọi API, i18n, theme.
- **JavaScript phía server:** Node.js/Express, REST API, session, bảo mật.
- **SQL:** thiết kế bảng, truy vấn có tham số, transaction.
- **Bash:** tự động chuyển backend, backup, health check.
- **YAML:** CI/CD.
- **PHP:** backend dự phòng và rollback.
- **Kiểm thử:** 18 test mặc định, 29 test đầy đủ.

Hệ thống đã được kiểm thử, triển khai thật trên `https://webshop3d.io.vn`, có HTTPS, backup, phân quyền và cơ chế rollback. Đây là nền tảng phù hợp để tiếp tục mở rộng thành một hệ thống thương mại điện tử hoàn chỉnh.

---

## 13. Phụ lục: lệnh thường dùng, tài liệu, tham khảo

### 13.1. Chạy local

```powershell
# Cách nhanh: Vite + Node API (server-side JavaScript)
node run-dev.js --node

# Hoặc Vite + PHP API dự phòng
node run-dev.js

# Hoặc chạy Node API thủ công (sau khi đã cấu hình DB_* nếu cần)
cd backend/node
node src/server.js
```

Node API dùng cùng database `webshop3d`, tự tạo bảng còn thiếu và phục vụ `/uploads` ở local. Với database mới, nạp schema chuẩn `backend/schema.sql` trước.

### 13.2. Chạy test

```powershell
cd backend/node
$env:API_URL="http://127.0.0.1:3000/api"
npm test
```

Bộ mặc định chạy 18 test (13 contract + 5 rate-limit). Test có thay đổi dữ liệu (login, CSRF, đặt hàng, cập nhật đơn, upload) chỉ chạy trên database test/fixture:

```powershell
$env:RUN_MUTATIONS="1"
$env:TEST_USERNAME="admin"; $env:TEST_PASSWORD="TestPass123!"
$env:TEST_USER_USERNAME="buyer"; $env:TEST_USER_PASSWORD="TestPass123!"
npm test
```

Hai tài khoản trên do `backend/node/test/fixture.sql` tạo; không dùng mật khẩu này trên production.

### 13.3. Kiểm tra server

```bash
sudo webshop3d-switch-api status
sudo systemctl status webshop3d-api
sudo journalctl -u webshop3d-api -n 50 --no-pager
sudo tail -n 50 /var/log/nginx/error.log
```

### 13.4. Kiểm tra live API

```powershell
curl.exe --noproxy '*' --resolve webshop3d.io.vn:443:125.253.114.191 -i https://webshop3d.io.vn/api/health
```

### 13.5. Rollback

```bash
sudo webshop3d-switch-api php
sudo webshop3d-switch-api node
```

### 13.6. Tài liệu kèm theo

| Tài liệu | Nội dung |
| --- | --- |
| `BAO_CAO_NGON_NGU_KICH_BAN.md` | Bản trình bày: 12 mục, bảng 27 tính năng, lộ trình demo 5–7 phút |
| `DOI_CHIEU_MON_HOC.md` | Bảng đối chiếu yêu cầu môn học với code |
| `KICH_BAN_DEMO.md` | Kịch bản demo 5–7 phút và câu hỏi thường gặp |
| `README.md` | Mục lục thư mục môn học |
| `screenshots/` | 30 ảnh giao diện chụp từ production (14/12/2026) dùng khi demo |

### 13.7. Tài liệu tham khảo

- Node.js: https://nodejs.org/
- Express: https://expressjs.com/
- React: https://react.dev/
- Vite: https://vite.dev/
- MariaDB: https://mariadb.org/
- Nginx: https://nginx.org/
- GitHub Actions: https://docs.github.com/actions
- Let's Encrypt: https://letsencrypt.org/
