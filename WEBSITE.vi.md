# BÁO CÁO WEBSITE WEBSHOP3D

**Môn học:** Ngôn ngữ kịch bản  
**Trường:** EPU  
**Sinh viên thực hiện:** ........................................  
**Giảng viên hướng dẫn:** ........................................  
**Ngày cập nhật:** 02/12/2026

---

## Tóm tắt

WebShop3D là website thương mại điện tử chuyên về sản phẩm in 3D, được triển khai trên một tên miền duy nhất tại địa chỉ:

**https://webshop3d.io.vn**

Website gồm hai phần chính: trang bán hàng công khai và không gian quản trị dành riêng cho tài khoản `admin`/`owner`. Người dùng có thể xem danh mục, tìm kiếm sản phẩm, lọc theo danh mục, xem chi tiết sản phẩm, đăng ký nhận tin, chuyển đổi tiếng Anh/tiếng Việt và chọn giao diện sáng/tối. Quản trị viên có thể quản lý sản phẩm, danh mục, hình ảnh và tài khoản.

Hệ thống sử dụng dữ liệu thật từ MariaDB/MySQL, không dùng sản phẩm demo trong môi trường production. Về kiến trúc, website dùng React + Vite cho frontend, Node.js 20 + Express cho backend API, MariaDB cho cơ sở dữ liệu, Nginx làm web server và Ubuntu 24.04 LTS làm hệ điều hành. PHP 8.3 vẫn được giữ lại như backend dự phòng để rollback trong thời gian chuyển đổi.

**Từ khóa:** Ngôn ngữ kịch bản, JavaScript, Node.js, React, Express, MariaDB, Nginx, REST API, bảo mật, triển khai.

---

## 1. Giới thiệu

Trong những năm gần đây, thương mại điện tử và các website giới thiệu sản phẩm ngày càng phổ biến. Với các cửa hàng nhỏ và vừa, một website có khả năng quản lý sản phẩm, danh mục và hình ảnh là công cụ cần thiết để giới thiệu sản phẩm đến khách hàng.

WebShop3D được xây dựng cho lĩnh vực in 3D — một lĩnh vực có nhiều sản phẩm đa dạng như máy in, nhựa in, phụ kiện, linh kiện và các sản phẩm in theo yêu cầu. Website cần đáp ứng ba yêu cầu chính:

1. Khách hàng xem và tìm kiếm sản phẩm thuận tiện.
2. Quản trị viên cập nhật sản phẩm, danh mục và hình ảnh dễ dàng.
3. Hệ thống chạy ổn định trên một VPS duy nhất, có bảo mật, sao lưu và khả năng rollback.

Báo cáo này trình bày tổng quan về bài toán, kiến trúc, công nghệ, chức năng, cơ sở dữ liệu, quy trình triển khai và kết quả kiểm thử của website.

---

## 2. Mục tiêu của đề tài

- Xây dựng website bán hàng cho sản phẩm in 3D.
- Hiển thị dữ liệu thật từ cơ sở dữ liệu.
- Hỗ trợ tìm kiếm, lọc và xem chi tiết sản phẩm.
- Cung cấp không gian quản trị riêng cho admin/owner.
- Hỗ trợ song ngữ Anh/Việt.
- Hỗ trợ giao diện sáng/tối và responsive.
- Triển khai trên một tên miền duy nhất với HTTPS.
- Có cơ chế sao lưu và rollback khi gặp sự cố.
- Vận dụng kiến thức môn Ngôn ngữ kịch bản vào một sản phẩm thực tế.

---

## 3. Phạm vi

Báo cáo tập trung vào:

- Kiến trúc tổng thể của website.
- Các công nghệ và framework sử dụng.
- Chức năng dành cho khách hàng và quản trị viên.
- Thiết kế cơ sở dữ liệu và API.
- Xác thực, phân quyền, upload ảnh và bảo mật.
- Triển khai, kiểm thử và rollback.

Phạm vi hiện tại tập trung vào catalogue sản phẩm và không gian quản trị. Quy trình thanh toán/đặt hàng hoàn chỉnh chưa được trình bày chi tiết trong tài liệu này.

---

## 4. Cơ sở lý thuyết và công nghệ

### 4.1. Ngôn ngữ kịch bản trong hệ thống

Ngôn ngữ kịch bản là ngôn ngữ được dùng để điều khiển, tự động hóa hoặc xử lý logic trong một môi trường nhất định. Trong website này, ngôn ngữ kịch bản xuất hiện ở nhiều tầng:

- **JavaScript phía client:** xử lý sự kiện, trạng thái giao diện, chuyển ngôn ngữ, chuyển theme và gọi API.
- **JavaScript phía server:** Node.js chạy JavaScript để xử lý request, xác thực, phân quyền và truy vấn dữ liệu.
- **SQL:** truy vấn cơ sở dữ liệu.
- **Bash:** tự động hóa việc chuyển backend, kiểm tra health và sao lưu.
- **YAML:** cấu hình quy trình CI/CD trên GitHub Actions.
- **PHP:** backend dự phòng, thể hiện quá trình chuyển đổi giữa hai ngôn ngữ kịch bản.

### 4.2. Kiến trúc client-server

Website hoạt động theo mô hình client-server:

- **Client:** trình duyệt chạy ứng dụng React.
- **Server:** Nginx nhận request, chuyển `/api` đến Node.js.
- **Database:** MariaDB lưu dữ liệu.
- **Storage:** thư mục uploads lưu ảnh sản phẩm.

Luồng tổng quát:

```text
Trình duyệt
    -> HTTPS
    -> Nginx
        -> React static
        -> Node.js API
        -> MariaDB
        -> Uploads
```

### 4.3. SPA và REST API

Frontend là một Single Page Application (SPA): khi người dùng chuyển trang, React cập nhật giao diện mà không tải lại toàn bộ trang. Dữ liệu được lấy từ API REST dưới tiền tố `/api`, trao đổi dạng JSON.

Ví dụ:

```http
GET /api/products?limit=2
```

Phản hồi:

```json
{
  "items": [],
  "total": 90,
  "limit": 2,
  "offset": 0
}
```

### 4.4. Bảng công nghệ

| Thành phần | Công nghệ | Vai trò |
| --- | --- | --- |
| Frontend | React + Vite | Giao diện SPA |
| Ngôn ngữ frontend | JavaScript/JSX | Xử lý logic phía client |
| Styling | CSS | Giao diện sáng/tối, responsive |
| i18n | Lớp dịch tùy chỉnh | Chuyển Anh/Việt |
| Backend | Node.js 20 + Express | API REST |
| Database | MariaDB/MySQL | Lưu dữ liệu |
| DB driver | `mysql2` | Kết nối database |
| Xác thực | `bcryptjs` | Băm/kiểm tra mật khẩu |
| Upload | `multer` | Nhận file ảnh |
| Web server | Nginx 1.24 | Reverse proxy, file tĩnh |
| OS | Ubuntu 24.04 LTS | Môi trường máy chủ |
| Process manager | systemd | Quản lý Node API |
| HTTPS | Let's Encrypt + Certbot | Chứng chỉ TLS |
| CI/CD | GitHub Actions | Build, test, deploy |
| Backup | Bash + cron | Sao lưu dữ liệu |
| Rollback | PHP 8.3 | Backend dự phòng |

---

## 5. Phân tích và thiết kế hệ thống

### 5.1. Kiến trúc tổng thể

```text
+-------------------------------+
|           Người dùng          |
+---------------+---------------+
                |
                | HTTPS
                v
+-------------------------------+
|            Nginx              |
|  /            -> React dist   |
|  /api/*       -> Node :3000   |
|  /uploads/*   -> Ảnh tĩnh     |
|  /dbadmin/    -> phpMyAdmin   |
+---------------+---------------+
                |
                v
+-------------------------------+
|       Node.js + Express       |
|   Xác thực, CRUD, upload      |
+---------------+---------------+
                |
                v
+-------------------------------+
|           MariaDB             |
|         webshop3d             |
+-------------------------------+
```

### 5.2. Thiết kế cơ sở dữ liệu

Cơ sở dữ liệu `webshop3d` gồm các bảng chính:

| Bảng | Nội dung |
| --- | --- |
| `accounts` | Tài khoản người dùng, admin, owner |
| `categories` | Danh mục song ngữ |
| `products` | Sản phẩm |
| `node_sessions` | Session của Node API |
| `newsletter_subscribers` | Email đăng ký nhận tin |
| `order_items` | Kiểm tra sản phẩm đã có trong đơn |
| `cart_items` | Giỏ hàng |
| `reviews` | Đánh giá sản phẩm |

Quan hệ chính:

- Một tài khoản có thể có nhiều session.
- Một danh mục có nhiều sản phẩm.
- Một sản phẩm có thể xuất hiện trong nhiều đơn hàng, giỏ hàng và đánh giá.

### 5.3. Thiết kế API

API được chia thành các nhóm:

- Health check.
- Xác thực tài khoản.
- Sản phẩm công khai.
- Quản trị sản phẩm.
- Quản trị danh mục.
- Quản trị tài khoản.
- Newsletter.

Các nguyên tắc chính:

- Đường dẫn bắt đầu bằng `/api`.
- Dữ liệu JSON.
- Lỗi có cấu trúc thống nhất.
- Node API tương thích với PHP API cũ để frontend không phải thay đổi.
- Cookie session dùng chung tên `webshop3d_session`.

---

## 6. Cài đặt chức năng

### 6.1. Trang khách hàng

- Trang chủ giới thiệu sản phẩm.
- Catalogue có phân trang.
- Tìm kiếm theo tên/mô tả.
- Lọc theo danh mục.
- Xem chi tiết sản phẩm.
- Quick view.
- Đăng ký newsletter.
- Chuyển ngôn ngữ Anh/Việt.
- Chuyển theme sáng/tối.
- Responsive trên desktop, tablet, mobile.

### 6.2. Không gian quản trị

Chỉ `admin` và `owner` được truy cập.

- Dashboard tổng quan.
- Thêm/sửa/xóa sản phẩm.
- Upload ảnh sản phẩm.
- Thêm/sửa/xóa danh mục.
- Quản lý tài khoản (owner).
- Đổi mật khẩu.
- Đổi username.

### 6.3. Xác thực

- Mật khẩu băm bằng bcrypt.
- Node tương thích hash `$2y$` của PHP.
- Session lưu trong database.
- Cookie `HttpOnly`, `SameSite=Lax`, `Secure` khi HTTPS.
- Session thường 24 giờ.
- “Remember me” 30 ngày.

### 6.4. Phân quyền

| Role | Quyền |
| --- | --- |
| `user` | Tài khoản thường |
| `admin` | Quản lý sản phẩm, danh mục, ảnh |
| `owner` | Toàn quyền, quản lý tài khoản |

Quy tắc:

- Admin/owner mới được dùng API quản trị.
- Owner mới được xem danh sách tài khoản.
- Không tự hạ quyền owner của chính mình.
- Luôn phải có ít nhất một owner hoạt động.

### 6.5. Upload ảnh

- Tối đa 5 MB.
- Chấp nhận JPEG, PNG, WebP, GIF.
- Kiểm tra MIME bằng magic bytes.
- Lưu vào `/uploads/products`.
- Trả URL để frontend hiển thị.
- Nginx phục vụ ảnh trực tiếp, không chạy PHP trong thư mục uploads.

### 6.6. Giao diện và trải nghiệm

- Giữ nguyên thiết kế hiện có.
- Không thiết kế lại logo.
- Logo ở theme sáng chỉ dùng invert:

```css
html[data-theme='light'] img[src="/Logo.png"] {
  filter: invert(1);
}
```

---

## 7. Kiểm thử

### 7.1. Kiểm thử API

Bộ test kiểm tra:

- Health check.
- Danh sách sản phẩm.
- Lọc theo danh mục.
- Chi tiết sản phẩm.
- Danh mục.
- Lỗi 404.
- JSON không hợp lệ.
- Lỗi chưa đăng nhập.
- Validate đăng nhập.
- CORS.
- Đăng nhập, `/auth/me`, đăng xuất.

Kết quả:

- Node API: **13/13 test pass**.
- PHP API: **13/13 test pass**.
- CRUD sản phẩm/danh mục và upload ảnh kiểm tra thành công.

### 7.2. Kiểm thử live

Đã kiểm tra trên `https://webshop3d.io.vn`:

- `/api/health` trả `ok: true`.
- `/api/products` trả dữ liệu thật.
- `/catalog` và `/product/1` trả HTTP 200.
- Đăng nhập admin thành công.
- `/api/auth/me` trả đúng tài khoản.
- Upload ảnh thành công và ảnh truy cập được.
- Ảnh test đã được xóa sau kiểm tra.
- Phân quyền owner-only trả đúng lỗi.
- Rollback PHP → Node hoạt động.

---

## 8. Triển khai

### 8.1. Môi trường production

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
| Backups | `/var/backups/webshop3d` |

### 8.2. Quy trình triển khai dự kiến

```text
git push origin main
  -> GitHub Actions
  -> build frontend
  -> chạy Node contract tests
  -> lint PHP rollback
  -> rsync lên VPS
  -> npm ci --omit=dev
  -> restart webshop3d-api
```

Workflow không ghi đè:

- `public/uploads/`
- `config.local.php`
- `backend/node/node_modules/`
- `backend/node/.env`

### 8.3. Hiện trạng

- Node API đang là backend chính.
- PHP vẫn được giữ để rollback.
- Production hiện chạy bản cập nhật thủ công.
- GitHub Actions đã chuẩn bị nhưng chưa cấu hình deploy key/secrets.
- Các thay đổi cục bộ chưa commit.

---

## 9. Rollback

Nếu Node gặp sự cố, có thể quay lại PHP ngay:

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

Thời gian soak PHP đến **07/12/2026**.

---

## 10. Đánh giá

### 10.1. Ưu điểm

- Kiến trúc rõ ràng, dễ mở rộng.
- Dùng JavaScript xuyên suốt frontend/backend.
- API tương thích với PHP cũ.
- Có phân quyền và bảo mật cơ bản.
- Có HTTPS, backup và rollback.
- Hỗ trợ song ngữ và responsive.
- Dữ liệu thật, không dùng demo.

### 10.2. Hạn chế

- Chạy trên một VPS duy nhất.
- Chưa có quy trình thanh toán/đặt hàng hoàn chỉnh.
- GitHub Actions chưa được bật đầy đủ.
- Một số tài khoản cần đổi mật khẩu.
- PHP vẫn còn trong thời gian soak.
- Chưa có monitoring/cảnh báo tự động.

### 10.3. Hướng phát triển

- Hoàn thiện CI/CD qua GitHub Actions.
- Đổi mật khẩu các tài khoản quan trọng.
- Gỡ PHP sau khi hết soak.
- Bổ sung giỏ hàng, đặt hàng, thanh toán nếu cần.
- Thêm monitoring và cảnh báo.
- Tối ưu ảnh, cache, CDN.
- Bổ sung kiểm thử end-to-end.

---

## 11. Kết luận

WebShop3D là một website bán hàng in 3D có kiến trúc client-server rõ ràng, sử dụng React cho giao diện, Node.js/Express cho API, MariaDB cho dữ liệu và Nginx cho triển khai.

Đề tài đã vận dụng các kiến thức của môn Ngôn ngữ kịch bản vào thực tế:

- JavaScript xử lý cả client và server.
- Node.js/Express xây dựng API.
- SQL truy vấn cơ sở dữ liệu.
- Bash và YAML tự động hóa triển khai.
- PHP được giữ lại như backend dự phòng trong quá trình chuyển đổi.

Hệ thống đã được kiểm thử, triển khai trên tên miền thật, có HTTPS, backup, phân quyền và rollback. Đây là nền tảng phù hợp để tiếp tục phát triển thành một hệ thống thương mại điện tử hoàn chỉnh.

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
