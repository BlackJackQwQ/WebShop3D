# Đối chiếu môn Ngôn ngữ kịch bản — WebShop3D

**Cập nhật:** 14/12/2026

**Phạm vi:** đối chiếu nội dung môn học với code thật trong repo, dùng cho báo cáo và buổi bảo vệ.

---

## 1. Bảng đối chiếu tổng quát

| Nội dung môn học | Minh chứng trong repo | Cách kiểm tra / demo |
| --- | --- | --- |
| Client-side scripting | `frontend/src/App.jsx`, `frontend/src/pages/`, `components/`, `i18n/LanguageContext.jsx`, `theme/ThemeContext.jsx`, `cart/CartContext.jsx` | Đổi ngôn ngữ Anh/Việt, đổi theme sáng/tối, tìm kiếm có gợi ý, lọc/sắp xếp sản phẩm phía server, lưu wishlist, nhận live events |
| Gọi API bằng JavaScript | `frontend/src/api/client.js` | Mở DevTools → Network, xem request `/api/products`, `/api/orders` |
| Server-side scripting | `backend/node/src/server.js`, `routes/`, `models/`, `auth.js`, `session.js`, `csrf.js`, `rate-limit.js` | Chạy `node run-dev.js --node`, đăng nhập, đặt hàng |
| Xử lý bất đồng bộ | `async/await`, `Promise`, `withTransaction()` trong `backend/node/src/db.js` | Xem route/model; chạy test contract |
| REST API + JSON | `backend/node/src/routes/*.js` | `GET /api/health`, `GET /api/products`, `POST /api/orders` |
| Database scripting (SQL) | `backend/schema.sql`, `backend/node/src/models/*.js`, `backend/node/src/db.js`, `backend/tools/*.sql`, `backend/node/test/fixture.sql` | Xem parameterized query; import `backend/schema.sql`; mở phpMyAdmin/MySQL CLI |
| Xác thực / session / bcrypt | `backend/node/src/auth.js`, `session.js`, `routes/auth.js` | Đăng nhập, kiểm tra cookie `webshop3d_session` |
| CSRF protection | `backend/node/src/csrf.js`, `frontend/src/api/client.js` | Gửi request thiếu `X-CSRF-Token` → 403 |
| Phân quyền (RBAC) | `requireAdmin`/`requireOwner` trong `auth.js`, `routes/accounts.js` | Đăng nhập admin, thử API owner-only → lỗi |
| Upload file | `backend/node/src/routes/products-admin.js` (`multer`, magic bytes), `server.js` (`/uploads`) | Upload ảnh trong admin (tự chuẩn hóa WebP + thumbnail bằng `sharp`); mở URL `/uploads/products/...` |
| Rate limiting | `backend/node/src/rate-limit.js`, `test/rate-limit.test.mjs` | Chạy test rate-limit; gọi login sai nhiều lần |
| Thời gian thực (SSE) | `backend/node/src/events.js`, `routes/events.js`, `frontend/src/hooks/liveEvents.js` | Mở `/system` hoặc trang chủ: ticker cập nhật khi có đơn/ưu đãi mới; admin nhận toast đơn mới |
| Ưu đãi tự động | `backend/node/src/discount.js`, `models/discount.js`, `routes/discounts.js`, `components/admin/DiscountsPanel.jsx` | Admin tạo rule 10% → giỏ/checkout tự trừ `discount_amount`, Deals hiện countdown |
| Đánh giá người dùng | `backend/node/src/routes/reviews.js`, `models/review.js`, `pages/ProductPage.jsx` | Đăng nhập → gửi đánh giá sao → rating sản phẩm và mục Top rated thay đổi |
| Phân tích dữ liệu (SQL aggregates) | `routes/analytics.js`, `GET /catalog/stats` trong `routes/products.js` | Overview hiện doanh thu theo ngày/top sản phẩm; stats strip trang chủ đếm bằng số liệu server |
| Bash scripting | `deploy/switch-api.sh`, `backup.sh`, `health-check.sh`, `apply-edge-hardening.sh` | `bash -n` để kiểm tra cú pháp; đọc luồng switch/backup |
| YAML / CI-CD | `.github/workflows/ci.yml`, `deploy.yml` | Xem 3 job CI; chạy workflow trên GitHub |
| PHP legacy / rollback | `backend/public/index.php`, `backend/src/handlers/*.php`, `deploy/switch-api.sh` | `sudo webshop3d-switch-api status\|php\|node` |
| Kiểm thử | `backend/node/test/contract.test.mjs`, `rate-limit.test.mjs` | `npm test` (18 test); `RUN_MUTATIONS=1 npm test` (29 test) |

---

## 2. Cách chạy nhanh

```powershell
# Frontend + Node API (khuyến nghị khi demo môn học)
node run-dev.js --node

# Frontend + PHP API dự phòng
node run-dev.js
```

- Node API mặc định ở `http://127.0.0.1:3000`; Vite ở `http://localhost:5173`.
- Node API dùng cùng database `webshop3d`, tự tạo bảng còn thiếu và phục vụ `/uploads` ở local.
- Đổi cổng: đặt biến `API_PORT` (API) hoặc `PORT` (Vite).

---

## 3. Kiểm thử

```powershell
cd backend/node
$env:API_URL="http://127.0.0.1:3000/api"
npm test
```

| Chế độ | Số test | Ghi chú |
| --- | --- | --- |
| Mặc định | 18 | 13 contract đọc dữ liệu + 5 rate-limit |
| `RUN_MUTATIONS=1` | 29 | thêm 11 test login/CSRF/RBAC/đặt hàng/cập nhật đơn/upload; chỉ chạy trên DB test/fixture |

> Không bật `RUN_MUTATIONS` khi trỏ `API_URL` vào production. Tài khoản fixture: `admin` / `buyer`, mật khẩu `TestPass123!`.

---

## 4. Bản đồ file quan trọng

```text
frontend/src/
  api/client.js                 gọi REST, CSRF, retry
  i18n/LanguageContext.jsx      chuyển Anh/Việt
  theme/ThemeContext.jsx        sáng/tối
  cart/CartContext.jsx          giỏ hàng
  wishlist/WishlistContext.jsx    wishlist (localStorage)
  hooks/useProductQuery.js        truy vấn sản phẩm phía server
  hooks/useDeals.js, liveEvents.js ưu đãi + SSE dùng chung
  hooks/useApiHealth.js, useCatalogStats.js  health + thống kê API
  pages/CheckoutPage.jsx        đặt hàng COD
  pages/HistoryPage.jsx         lịch sử đơn (demo tĩnh; API GET /api/orders đã có)
  pages/AdminPage.jsx           workspace quản trị

backend/node/src/
  server.js                     Express app, static /uploads
  routes/                       endpoint /api
  models/                       truy vấn SQL
  auth.js, session.js, csrf.js  xác thực và bảo vệ request
  rate-limit.js                 giới hạn tần suất
  db.js                         pool, transaction, ensureTables

backend/public/, backend/src/   PHP rollback API
deploy/                         Bash: switch, backup, health check
.github/workflows/              YAML: CI và deploy
```

---

## 5. Ghi chú khi bảo vệ

- Báo cáo mô tả **production**: Node.js là backend chính, PHP 8.3 là dự phòng.
- Khi chạy **local**, có thể chọn Node hoặc PHP; cả hai dùng chung database và cookie session.
- Nếu giảng viên hỏi “PHP còn dùng không?”: PHP là backend rollback, chứng minh quá trình migration giữa hai ngôn ngữ kịch bản; có script chuyển đổi và health check tự động.
- Nếu hỏi “SQL ở đâu?”: chỉ vào `models/*.js` (parameterized query) và các file `.sql` trong `backend/tools/`.
- Nếu hỏi “tự động hóa ở đâu?”: chỉ vào `deploy/*.sh` và `.github/workflows/*.yml`.
- Nếu hỏi “ưu đãi tự động tính ở đâu?”: chỉ vào `backend/node/src/discount.js` (công thức dùng chung) và việc áp dụng trong transaction tạo đơn ở `models/order.js`.
- Nếu hỏi “dữ liệu thời gian thực chạy thế nào?”: SSE một chiều qua `routes/events.js`; pub/sub hiện trong bộ nhớ của một instance — lên nhiều instance sẽ thay bằng Redis.
