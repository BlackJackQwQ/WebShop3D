# Báo cáo tổng quan website WebShop3D

**Môn học:** Ngôn ngữ kịch bản  
**Trường:** EPU  
**Sinh viên thực hiện:** ........................................  
**Giảng viên hướng dẫn:** ........................................  
**Thời gian cập nhật:** 02/12/2026

---

## Mục lục

1. [Tóm tắt](#1-tóm-tắt)
2. [Mục tiêu và phạm vi](#2-mục-tiêu-và-phạm-vi)
3. [Bài toán và yêu cầu](#3-bài-toán-và-yêu-cầu)
4. [Kiến trúc tổng thể](#4-kiến-trúc-tổng-thể)
5. [Công nghệ sử dụng](#5-công-nghệ-sử-dụng)
6. [Liên hệ với môn Ngôn ngữ kịch bản](#6-liên-hệ-với-môn-ngôn-ngữ-kịch-bản)
7. [Chức năng của hệ thống](#7-chức-năng-của-hệ-thống)
8. [Thiết kế cơ sở dữ liệu](#8-thiết-kế-cơ-sở-dữ-liệu)
9. [Thiết kế API](#9-thiết-kế-api)
10. [Các luồng xử lý chính](#10-các-luồng-xử-lý-chính)
11. [Xác thực, phân quyền và bảo mật](#11-xác-thực-phân-quyền-và-bảo-mật)
12. [Giao diện, ngôn ngữ và giao diện sáng/tối](#12-giao-diện-ngôn-ngữ-và-giao-diện-sángtối)
13. [Triển khai và vận hành](#13-triển-khai-và-vận-hành)
14. [Kiểm thử và kết quả](#14-kiểm-thử-và-kết-quả)
15. [Cơ chế rollback PHP](#15-cơ-chế-rollback-php)
16. [Hạn chế hiện tại](#16-hạn-chế-hiện-tại)
17. [Hướng phát triển](#17-hướng-phát-triển)
18. [Kết luận](#18-kết-luận)
19. [Tài liệu tham khảo](#19-tài-liệu-tham-khảo)
20. [Phụ lục lệnh thường dùng](#20-phụ-lục-lệnh-thường-dùng)

---

## 1. Tóm tắt

WebShop3D là một website thương mại điện tử chuyên về sản phẩm in 3D, được triển khai trên một tên miền duy nhất:

**https://webshop3d.io.vn**

Website gồm hai phần chính:

- **Trang bán hàng công khai:** hiển thị danh mục, sản phẩm, tìm kiếm, lọc theo danh mục, xem chi tiết sản phẩm và đăng ký nhận tin.
- **Không gian quản trị:** dành riêng cho tài khoản `admin` và `owner`, cho phép quản lý sản phẩm, danh mục, hình ảnh và tài khoản.

Hệ thống sử dụng dữ liệu thật từ cơ sở dữ liệu MariaDB/MySQL, không dùng sản phẩm demo trong môi trường production.

Về mặt kỹ thuật, website đang được vận hành với:

- **Frontend:** React + Vite, viết bằng JavaScript.
- **Backend API:** Node.js 20 + Express, viết bằng JavaScript.
- **Cơ sở dữ liệu:** MariaDB/MySQL.
- **Web server:** Nginx.
- **Hệ điều hành:** Ubuntu 24.04 LTS.
- **Triển khai:** một VPS duy nhất, có HTTPS, backup hằng ngày và cơ chế rollback sang PHP.

---

## 2. Mục tiêu và phạm vi

### 2.1. Mục tiêu

- Xây dựng một website bán hàng hiện đại cho sản phẩm in 3D.
- Cho phép khách hàng xem và tìm kiếm sản phẩm nhanh chóng.
- Cung cấp không gian quản trị để quản lý sản phẩm, danh mục và tài khoản.
- Hỗ trợ song ngữ Anh/Việt.
- Hỗ trợ giao diện sáng/tối và hiển thị tốt trên nhiều kích thước màn hình.
- Triển khai được trên một VPS giá rẻ, dễ vận hành và có khả năng rollback khi có sự cố.
- Thể hiện được các kiến thức của môn **Ngôn ngữ kịch bản** thông qua việc sử dụng JavaScript, Node.js, SQL, Bash và YAML.

### 2.2. Phạm vi

Tài liệu này mô tả:

- Kiến trúc tổng thể của website.
- Các công nghệ và framework đang sử dụng.
- Chức năng của người dùng và quản trị viên.
- Thiết kế cơ sở dữ liệu và API.
- Quy trình xác thực, phân quyền, upload ảnh và bảo mật.
- Quy trình triển khai, kiểm thử và rollback.
- Hiện trạng và hướng phát triển của hệ thống.

Tài liệu không trình bày chi tiết quy trình thanh toán/đặt hàng hoàn chỉnh, vì phạm vi hiện tại tập trung vào catalogue sản phẩm và không gian quản trị.

---

## 3. Bài toán và yêu cầu

Website được xây dựng để giải quyết các yêu cầu sau:

| Yêu cầu | Cách đáp ứng |
| --- | --- |
| Giữ thiết kế hiện có | Không thay đổi bố cục/visual theo hướng khác |
| Hỗ trợ tiếng Anh và tiếng Việt | Lớp i18n tùy chỉnh trong frontend |
| Hỗ trợ giao diện sáng/tối | Thuộc tính `data-theme` và CSS |
| Hiển thị tốt trên mobile | CSS responsive |
| Dùng dữ liệu thật | API đọc trực tiếp từ MariaDB |
| Không có sản phẩm demo | Production dùng dữ liệu thật |
| Không gian quản trị riêng | Chỉ `admin` và `owner` được truy cập |
| Một tên miền duy nhất | Nginx phục vụ frontend, API và uploads |
| Có thể rollback | Chuyển `/api` giữa Node và PHP |
| Nguồn chính là GitHub | GitHub Actions được chuẩn bị để triển khai |

---

## 4. Kiến trúc tổng thể

Website chạy trên mô hình một máy chủ VPS, với Nginx làm cổng vào duy nhất:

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

### 4.1. Thành phần chính

| Thành phần | Vai trò |
| --- | --- |
| Nginx | Nhận HTTPS, phục vụ file tĩnh, proxy `/api`, phục vụ `/uploads` |
| React frontend | Giao diện người dùng và quản trị |
| Node.js + Express | Xử lý API, xác thực, phân quyền, CRUD |
| MariaDB | Lưu tài khoản, sản phẩm, danh mục, session, newsletter |
| Hệ thống file | Lưu ảnh sản phẩm |
| systemd | Quản lý tiến trình Node API |
| PHP-FPM | Backend dự phòng để rollback |
| Certbot | Cấp và gia hạn chứng chỉ HTTPS |
| GitHub Actions | Build, test và triển khai tự động |

### 4.2. Luồng request tổng quát

1. Người dùng mở `https://webshop3d.io.vn`.
2. Nginx trả về file tĩnh của React.
3. React gọi API tại `/api/...`.
4. Nginx chuyển request `/api` đến Node.js tại `127.0.0.1:3000`.
5. Node.js xử lý nghiệp vụ, truy vấn MariaDB và trả JSON.
6. React cập nhật giao diện.
7. Ảnh sản phẩm được phục vụ trực tiếp từ `/uploads/products/...`.

---

## 5. Công nghệ sử dụng

### 5.1. Bảng công nghệ

| Thành phần | Công nghệ | Giải thích |
| --- | --- | --- |
| Frontend | React + Vite | Xây dựng giao diện SPA, build nhanh bằng Vite |
| Ngôn ngữ frontend | JavaScript/JSX | Không dùng TypeScript |
| Styling | CSS | Giao diện sáng/tối, responsive |
| i18n | Lớp dịch tùy chỉnh | Chuyển đổi Anh/Việt |
| Backend runtime | Node.js 20 | Chạy JavaScript phía server |
| Backend framework | Express | Định tuyến API, middleware |
| Database | MariaDB/MySQL | Cơ sở dữ liệu quan hệ |
| DB driver | `mysql2` | Kết nối Node.js với MariaDB |
| Xác thực | `bcryptjs` | Băm và kiểm tra mật khẩu |
| Upload | `multer` | Nhận file ảnh từ request |
| Web server | Nginx 1.24 | Reverse proxy và phục vụ file tĩnh |
| OS | Ubuntu 24.04 LTS | Môi trường máy chủ |
| Process manager | systemd | Chạy và tự khởi động lại Node API |
| HTTPS | Let's Encrypt + Certbot | Chứng chỉ TLS tự động |
| CI/CD | GitHub Actions | Build, test, lint, deploy |
| Backup | Bash + cron | Sao lưu database và uploads |
| Backend dự phòng | PHP 8.3 | Rollback nhanh nếu Node gặp sự cố |

### 5.2. Vì sao chọn Node.js?

- Cùng ngôn ngữ JavaScript với frontend.
- Xử lý bất đồng bộ tốt, phù hợp với API REST và nhiều request đồng thời.
- Hệ sinh thái npm phong phú.
- Dễ trao đổi dữ liệu JSON với React.
- Dễ mô tả trong báo cáo môn Ngôn ngữ kịch bản vì thể hiện rõ mô hình server-side scripting.

### 5.3. Vì sao vẫn còn PHP?

PHP không còn là backend chính, nhưng vẫn được giữ lại trong thời gian **soak 7 ngày** để rollback nhanh. Đây là phương án an toàn khi chuyển đổi backend:

- Node là backend chính.
- PHP-FPM vẫn được cài và cấu hình.
- Nginx có thể chuyển `/api` từ Node sang PHP chỉ bằng một lệnh.
- Sau khi hết thời gian soak và hệ thống ổn định, có thể gỡ PHP.

---

## 6. Liên hệ với môn Ngôn ngữ kịch bản

Website này sử dụng nhiều loại ngôn ngữ kịch bản ở các tầng khác nhau:

### 6.1. Client-side scripting

- **JavaScript/JSX** trong React xử lý sự kiện người dùng, trạng thái giao diện, chuyển đổi ngôn ngữ, chuyển theme và gọi API.
- React render giao diện dựa trên dữ liệu nhận từ API.

### 6.2. Server-side scripting

- **Node.js** chạy JavaScript phía server.
- **Express** định nghĩa route, middleware và xử lý request/response.
- Sử dụng `async/await` để xử lý truy vấn database và I/O bất đồng bộ.
- API trả dữ liệu dạng JSON cho frontend.

### 6.3. Database scripting

- Các câu lệnh **SQL** được dùng để truy vấn, thêm, sửa, xóa dữ liệu.
- Node.js dùng `mysql2` với parameterized query để hạn chế SQL injection.

### 6.4. Automation scripting

- **Bash script** dùng cho:
  - Chuyển đổi backend Node/PHP.
  - Kiểm tra Nginx và health check.
  - Sao lưu database và uploads.
- **YAML** dùng cho cấu hình GitHub Actions CI/CD.

### 6.5. Legacy scripting

- **PHP 8.3** vẫn tồn tại như backend dự phòng.
- Việc chuyển từ PHP sang Node thể hiện quá trình migration giữa hai ngôn ngữ kịch bản phổ biến.

### 6.6. Các khái niệm lập trình được thể hiện

| Khái niệm | Biểu hiện trong project |
| --- | --- |
| Biến, hàm, module | JavaScript ES modules trong `backend/node/src` |
| Xử lý bất đồng bộ | `async/await`, Promise |
| REST API | Các endpoint `/api/...` |
| JSON | Định dạng request/response |
| Session/Cookie | `webshop3d_session` |
| Phân quyền | `user`, `admin`, `owner` |
| Upload file | `multer`, kiểm tra MIME và dung lượng |
| Bảo mật mật khẩu | bcrypt |
| SQL | Truy vấn MariaDB |
| Tự động hóa | Bash, cron, GitHub Actions |

---

## 7. Chức năng của hệ thống

### 7.1. Chức năng dành cho khách hàng

| Chức năng | Mô tả |
| --- | --- |
| Trang chủ | Giới thiệu website và các sản phẩm nổi bật |
| Catalogue | Danh sách sản phẩm có phân trang |
| Tìm kiếm | Tìm theo tên và mô tả sản phẩm |
| Lọc danh mục | Lọc theo slug danh mục |
| Chi tiết sản phẩm | Xem thông tin, giá, mô tả, đánh giá |
| Quick view | Xem nhanh sản phẩm từ catalogue |
| Newsletter | Đăng ký nhận tin |
| Chuyển ngôn ngữ | Anh/Việt |
| Chuyển theme | Sáng/tối |
| Responsive | Hiển thị tốt trên desktop, tablet, mobile |

### 7.2. Chức năng dành cho quản trị viên

Chỉ tài khoản có role `admin` hoặc `owner` mới được truy cập.

| Chức năng | Quyền | Mô tả |
| --- | --- | --- |
| Đăng nhập | admin/owner | Xác thực tài khoản |
| Dashboard | admin/owner | Xem tổng quan |
| Quản lý sản phẩm | admin/owner | Thêm, sửa, xóa sản phẩm |
| Upload ảnh | admin/owner | Tải ảnh sản phẩm lên server |
| Quản lý danh mục | admin/owner | Thêm, sửa, xóa danh mục |
| Quản lý tài khoản | owner | Đổi role, khóa/mở tài khoản |
| Đổi mật khẩu | đã đăng nhập | Cập nhật mật khẩu |
| Đổi username | đã đăng nhập | Cập nhật tên đăng nhập |

### 7.3. Quy tắc nghiệp vụ

- Không thể xóa sản phẩm đang xuất hiện trong đơn hàng.
- Không thể xóa danh mục đang có sản phẩm.
- Không thể tự hạ quyền owner của chính mình.
- Phải luôn có ít nhất một owner đang hoạt động.
- Slug danh mục được tạo một lần và giữ nguyên để không làm hỏng URL.
- Sản phẩm phải thuộc danh mục tồn tại nếu có chọn danh mục.
- Ảnh phải đúng định dạng và không vượt quá 5 MB.

---

## 8. Thiết kế cơ sở dữ liệu

### 8.1. Thông tin chung

- Hệ quản trị: MariaDB/MySQL.
- Tên database: `webshop3d`.
- User ứng dụng: `webshop`.
- Bảng mã: `utf8mb4`.
- Engine: InnoDB.

### 8.2. Các bảng chính

#### Bảng `accounts`

Lưu tài khoản người dùng, admin và owner.

| Cột | Ý nghĩa |
| --- | --- |
| `id` | Khóa chính |
| `username` | Tên đăng nhập, duy nhất |
| `email` | Email, duy nhất |
| `password_hash` | Mật khẩu đã băm bằng bcrypt |
| `first_name`, `last_name` | Họ tên |
| `profile_picture` | Ảnh đại diện |
| `role` | `user`, `admin`, `owner` |
| `is_active` | Trạng thái hoạt động |
| `created_at`, `updated_at`, `last_login` | Thời gian |

#### Bảng `categories`

Lưu danh mục song ngữ.

| Cột | Ý nghĩa |
| --- | --- |
| `id` | Khóa chính |
| `name_en` | Tên tiếng Anh, duy nhất |
| `name_vi` | Tên tiếng Việt |
| `slug` | Đường dẫn URL, duy nhất |
| `description` | Mô tả |

#### Bảng `products`

Lưu sản phẩm.

| Cột | Ý nghĩa |
| --- | --- |
| `id` | Khóa chính |
| `name` | Tên sản phẩm |
| `price` | Giá |
| `compare_at_price` | Giá gốc/giá so sánh |
| `image` | Đường dẫn ảnh |
| `category` | Tên danh mục tiếng Anh |
| `description` | Mô tả |
| `rating`, `review_count` | Đánh giá |
| `is_featured` | Sản phẩm nổi bật |
| `sales_count` | Số lượt bán |
| `created_at` | Ngày tạo |

#### Bảng `node_sessions`

Lưu session phía server cho Node API.

| Cột | Ý nghĩa |
| --- | --- |
| `id` | Session ID 64 ký tự hex |
| `account_id` | Tài khoản sở hữu session |
| `expires` | Thời điểm hết hạn |
| `created_at`, `updated_at` | Thời gian |

#### Bảng `newsletter_subscribers`

Lưu email đăng ký nhận tin.

| Cột | Ý nghĩa |
| --- | --- |
| `id` | Khóa chính |
| `email` | Email duy nhất |
| `created_at` | Thời gian đăng ký |

#### Các bảng liên quan

- `order_items`: kiểm tra sản phẩm đã có trong đơn hàng chưa trước khi xóa.
- `cart_items`: xóa khỏi giỏ khi xóa sản phẩm.
- `reviews`: xóa đánh giá khi xóa sản phẩm.

### 8.3. Quan hệ dữ liệu

```text
accounts (1) ---- (n) node_sessions
categories (1) -- (n) products    (liên kết qua name_en)
products (1) ---- (n) order_items
products (1) ---- (n) cart_items
products (1) ---- (n) reviews
```

---

## 9. Thiết kế API

### 9.1. Nguyên tắc

- API nằm dưới tiền tố `/api`.
- Dữ liệu trao đổi dạng JSON.
- Lỗi trả về theo cấu trúc thống nhất:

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

- Node API được thiết kế tương thích 1:1 với PHP API cũ:
  - Cùng đường dẫn.
  - Cùng HTTP method.
  - Cùng cấu trúc JSON.
  - Cùng chuỗi lỗi.
  - Cùng tên cookie `webshop3d_session`.
  - Tương thích hash bcrypt `$2y$` của PHP.

### 9.2. Danh sách endpoint

| Method | Endpoint | Chức năng |
| --- | --- | --- |
| GET | `/api/health` | Kiểm tra API và database |
| POST | `/api/auth/register` | Đăng ký tài khoản |
| POST | `/api/auth/login` | Đăng nhập |
| POST | `/api/auth/logout` | Đăng xuất |
| GET | `/api/auth/me` | Lấy tài khoản hiện tại |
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
| POST | `/api/newsletter` | Đăng ký newsletter |

### 9.3. Ví dụ health check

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

Trường `php` được giữ lại để tương thích với frontend cũ; giá trị thực tế cho biết backend đang chạy là Node.

---

## 10. Các luồng xử lý chính

### 10.1. Xem danh sách sản phẩm

1. Người dùng mở `/catalog`.
2. React gọi `GET /api/products`.
3. Nginx proxy request đến Node API.
4. Express đọc tham số tìm kiếm, danh mục, giới hạn.
5. Node truy vấn MariaDB.
6. API trả JSON gồm `items`, `total`, `limit`, `offset`.
7. React render danh sách sản phẩm.

### 10.2. Đăng nhập

1. Người dùng nhập username/email và mật khẩu.
2. React gọi `POST /api/auth/login`.
3. Node tìm tài khoản trong database.
4. `bcryptjs` so sánh mật khẩu với `password_hash`.
5. Nếu đúng, Node tạo session mới trong `node_sessions`.
6. Node gửi cookie `webshop3d_session` với `HttpOnly`, `SameSite=Lax`, `Secure` khi dùng HTTPS.
7. React gọi `/api/auth/me` để lấy thông tin tài khoản.

### 10.3. Upload ảnh sản phẩm

1. Admin chọn ảnh trong trang quản trị.
2. React gửi `multipart/form-data` đến `POST /api/products/upload-image`.
3. `multer` nhận file vào bộ nhớ.
4. Node kiểm tra dung lượng tối đa 5 MB.
5. Node kiểm tra MIME thực tế bằng magic bytes.
6. Nếu hợp lệ, Node ghi file vào thư mục uploads.
7. API trả URL dạng `/uploads/products/<filename>`.
8. Ảnh được Nginx phục vụ trực tiếp.

### 10.4. Thêm/sửa/xóa sản phẩm

1. React gửi request đến endpoint admin.
2. Node kiểm tra session và role `admin`/`owner`.
3. Node validate dữ liệu.
4. Node kiểm tra danh mục có tồn tại.
5. Node thực hiện truy vấn SQL.
6. API trả JSON xác nhận.
7. React cập nhật giao diện.

### 10.5. Đăng ký newsletter

1. Người dùng nhập email.
2. React gọi `POST /api/newsletter`.
3. Node validate email.
4. Node tạo bảng nếu chưa có.
5. Node dùng `INSERT IGNORE` để tránh trùng email.
6. API trả `ok` và trạng thái `already_subscribed`.

---

## 11. Xác thực, phân quyền và bảo mật

### 11.1. Xác thực

- Mật khẩu được băm bằng bcrypt.
- Node tương thích với hash `$2y$` do PHP tạo ra.
- Cookie session có tên `webshop3d_session`.
- Session thường có thời hạn 24 giờ.
- “Remember me” dùng cookie và session 30 ngày.
- Session được lưu trong database, không lưu toàn bộ trạng thái trong cookie.

### 11.2. Phân quyền

| Role | Quyền |
| --- | --- |
| `user` | Tài khoản thường |
| `admin` | Quản lý sản phẩm, danh mục, ảnh |
| `owner` | Toàn quyền, quản lý tài khoản |

Quy tắc:

- API quản trị yêu cầu `admin` hoặc `owner`.
- API danh sách tài khoản yêu cầu `owner`.
- Owner không thể tự hạ quyền chính mình.
- Phải có ít nhất một owner đang hoạt động.

### 11.3. Bảo mật

- HTTPS bắt buộc; HTTP chuyển hướng sang HTTPS.
- Cookie `HttpOnly`, `SameSite=Lax`, `Secure` khi chạy HTTPS.
- Truy vấn SQL dùng parameterized query.
- Upload giới hạn 5 MB và kiểm tra MIME thực tế.
- Nginx không thực thi PHP trong thư mục uploads.
- UFW chỉ mở cổng cần thiết.
- fail2ban được cài đặt.
- phpMyAdmin có basic auth và đăng nhập MySQL.
- `/dbadmin/setup/` bị chặn 403.
- Thông tin nhạy cảm không lưu trong Git.
- CORS chỉ cho phép origin localhost khi phát triển.

### 11.4. Những điểm cần tiếp tục cải thiện

- Đổi mật khẩu các tài khoản còn dùng mật khẩu mặc định.
- Cân nhắc giới hạn IP hoặc thêm rule fail2ban cho `/dbadmin/`.
- Bật cảnh báo khi service hoặc backup gặp lỗi.

---

## 12. Giao diện, ngôn ngữ và giao diện sáng/tối

### 12.1. Giao diện

- Giữ nguyên thiết kế hiện có.
- Không thực hiện thay đổi visual theo hướng “sáng tạo” ngoài yêu cầu.
- Bố cục responsive cho desktop, tablet và mobile.

### 12.2. Song ngữ

- Người dùng chuyển đổi Anh/Việt.
- Chuỗi giao diện được quản lý trong `frontend/src/i18n/translations.js`.
- Lỗi từ API được ánh xạ sang khóa dịch để hiển thị đúng ngôn ngữ.

### 12.3. Theme sáng/tối

- Theme được điều khiển bằng thuộc tính `data-theme`.
- Logo ở theme sáng dùng quy tắc invert đơn giản:

```css
html[data-theme='light'] img[src="/Logo.png"] {
  filter: invert(1);
}
```

- Không dùng tile màu hoặc thiết kế lại logo.

---

## 13. Triển khai và vận hành

### 13.1. Môi trường production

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

### 13.2. Cấu trúc thư mục trên server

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

### 13.3. Quy trình triển khai dự kiến

```text
git push origin main
  -> GitHub Actions
  -> build React frontend
  -> chạy Node contract tests với MariaDB fixture
  -> lint PHP rollback backend
  -> rsync frontend/dist và backend lên VPS
  -> npm ci --omit=dev trên VPS
  -> restart webshop3d-api
```

Workflow loại trừ:

- `public/uploads/`
- `config.local.php`
- `backend/node/node_modules/`
- `backend/node/.env`

Nhờ đó không ghi đè dữ liệu runtime và không làm lộ thông tin cấu hình.

### 13.4. Hiện trạng triển khai

- Node API đang là backend chính.
- PHP vẫn được cài để rollback.
- Production hiện chạy bản cập nhật thủ công.
- GitHub Actions đã được chuẩn bị nhưng chưa bật deploy key/secrets.
- Các thay đổi cục bộ chưa được commit theo quy định của dự án.

---

## 14. Kiểm thử và kết quả

### 14.1. Kiểm thử hợp đồng API

Bộ test kiểm tra API Node có cùng hành vi với PHP cũ:

- Health check.
- Danh sách sản phẩm.
- Lọc theo slug danh mục.
- Chi tiết sản phẩm.
- Danh sách danh mục.
- Lỗi 404.
- JSON không hợp lệ.
- Lỗi chưa đăng nhập.
- Validate đăng nhập.
- CORS.
- Đăng nhập, `/auth/me`, đăng xuất.

Kết quả:

- Node API: **13/13 test pass**.
- PHP API: **13/13 test pass**.
- CRUD sản phẩm, danh mục và upload ảnh đã được kiểm tra thủ công.

### 14.2. Kiểm thử trên môi trường live

Đã kiểm tra:

- `GET /api/health` trả `ok: true`.
- `GET /api/products` trả dữ liệu thật.
- `/catalog` và `/product/1` trả HTTP 200.
- Đăng nhập bằng tài khoản admin thành công.
- `/api/auth/me` trả đúng tài khoản.
- Upload ảnh trả URL và ảnh truy cập được.
- Ảnh test đã được xóa sau khi kiểm tra.
- Phân quyền owner-only trả đúng lỗi.
- Rollback sang PHP và quay lại Node đều thành công.

### 14.3. Kiểm thử CI

Workflow CI dự kiến:

- Cài dependency frontend.
- Build frontend.
- Khởi động MariaDB fixture.
- Cài dependency Node.
- Chạy contract tests.
- Lint toàn bộ file PHP rollback.

---

## 15. Cơ chế rollback PHP

### 15.1. Mục đích

Nếu Node API gặp sự cố sau khi chuyển đổi, hệ thống có thể quay lại PHP ngay mà không cần revert code hoặc restore database.

### 15.2. Lệnh

```bash
sudo webshop3d-switch-api status
sudo webshop3d-switch-api php
sudo webshop3d-switch-api node
```

### 15.3. Cách hoạt động

1. Lưu cấu hình hiện tại.
2. Tạo cấu hình đích.
3. Chạy `nginx -t`.
4. Reload Nginx.
5. Gọi `/api/health`.
6. Nếu lỗi, tự động khôi phục cấu hình cũ.

### 15.4. Thời gian soak

PHP-FPM được giữ đến **07/12/2026**. Nếu sau thời gian này mọi thứ ổn định, có thể:

- Gỡ PHP-FPM.
- Xóa mã PHP không còn dùng.
- Chỉ giữ Node API.

---

## 16. Hạn chế hiện tại

- Hệ thống chạy trên một VPS duy nhất, chưa có cân bằng tải hoặc dự phòng nhiều máy chủ.
- Chưa có quy trình thanh toán/đặt hàng hoàn chỉnh trong phạm vi tài liệu này.
- GitHub Actions chưa được kích hoạt đầy đủ do chưa cấu hình deploy key/secrets.
- Một số tài khoản vẫn dùng mật khẩu cần đổi.
- PHP vẫn tồn tại trong thời gian soak, làm hệ thống chưa “thuần Node”.
- Chưa có hệ thống monitoring/cảnh báo tự động ngoài log và backup.

---

## 17. Hướng phát triển

- Hoàn thiện GitHub Actions để GitHub thực sự là nguồn triển khai chính.
- Đổi mật khẩu toàn bộ tài khoản quan trọng.
- Gỡ PHP sau khi hết soak nếu Node ổn định.
- Bổ sung quy trình giỏ hàng, đặt hàng và thanh toán nếu cần.
- Thêm monitoring, alert và dashboard vận hành.
- Tối ưu ảnh, cache và CDN.
- Bổ sung kiểm thử end-to-end cho giao diện.
- Tách cấu hình môi trường rõ ràng hơn cho staging/production.

---

## 18. Kết luận

WebShop3D là một website bán hàng in 3D có kiến trúc rõ ràng, sử dụng React cho giao diện, Node.js/Express cho API, MariaDB cho dữ liệu và Nginx cho triển khai trên một VPS.

Dự án thể hiện được nhiều nội dung của môn **Ngôn ngữ kịch bản**:

- JavaScript chạy ở cả client và server.
- Node.js và Express xử lý API.
- SQL truy vấn cơ sở dữ liệu.
- Bash và YAML dùng cho tự động hóa.
- PHP được giữ lại như một backend dự phòng trong quá trình migration.

Hệ thống đã được kiểm thử, triển khai thực tế trên tên miền `https://webshop3d.io.vn`, có HTTPS, backup, phân quyền và cơ chế rollback. Đây là nền tảng phù hợp để tiếp tục mở rộng thành một hệ thống thương mại điện tử hoàn chỉnh.

---

## 19. Tài liệu tham khảo

- Node.js: https://nodejs.org/
- Express: https://expressjs.com/
- React: https://react.dev/
- Vite: https://vite.dev/
- MariaDB: https://mariadb.org/
- Nginx: https://nginx.org/
- GitHub Actions: https://docs.github.com/actions
- Let's Encrypt: https://letsencrypt.org/

---

## 20. Phụ lục lệnh thường dùng

### 20.1. Chạy local

```powershell
# PHP API dự phòng
C:\xampp\php\php.exe -S 127.0.0.1:8080 -t backend/public

# Node API
cd backend/node
npm install
$env:DB_HOST="127.0.0.1"
$env:DB_NAME="webshop3d"
$env:DB_USER="root"
$env:DB_PASS=""
$env:PORT="3100"
npm start

# Frontend
cd frontend
npm install
npm run dev
```

### 20.2. Chạy test

```powershell
cd backend/node
$env:API_URL="http://127.0.0.1:3100/api"
npm test
```

Test có thay đổi dữ liệu:

```powershell
$env:RUN_MUTATIONS="1"
$env:TEST_USERNAME="admin"
$env:TEST_PASSWORD="admin"
npm test
```

### 20.3. Kiểm tra server

```bash
sudo webshop3d-switch-api status
sudo systemctl status webshop3d-api
sudo journalctl -u webshop3d-api -n 50 --no-pager
sudo tail -n 50 /var/log/nginx/error.log
```

### 20.4. Kiểm tra live API

```powershell
curl.exe --noproxy '*' --resolve webshop3d.io.vn:443:125.253.114.191 -i https://webshop3d.io.vn/api/health
```

### 20.5. Rollback

```bash
sudo webshop3d-switch-api php
sudo webshop3d-switch-api node
```
