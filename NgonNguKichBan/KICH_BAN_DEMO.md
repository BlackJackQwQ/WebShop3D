# Kịch bản demo — môn Ngôn ngữ kịch bản (5–7 phút)

**Nguyên tắc:** demo trên **local** với database test/demo; không thao tác xóa/sửa dữ liệu trên production.

---

## Chuẩn bị trước khi vào phòng

1. MySQL/XAMPP đang chạy.
2. Đã cài dependency:
   - `frontend/node_modules`
   - `backend/node/node_modules`
3. Mở sẵn 3 cửa sổ:
   - Terminal chạy `node run-dev.js --node`
   - Trình duyệt `http://localhost:5173`
   - DevTools → tab Network và Console
4. Chuẩn bị tài khoản demo (theo `backend/README.md`) hoặc tài khoản test tự tạo.

---

## 0. Mở đầu (30 giây)

> “Đề tài WebShop3D là website bán sản phẩm in 3D. Em dùng JavaScript ở cả client và server, SQL cho dữ liệu, Bash và YAML cho tự động hóa, và giữ PHP làm backend rollback. Em xin demo theo đúng 6 tầng ngôn ngữ kịch bản trong báo cáo.”

---

## 1. Client-side JavaScript (1 phút)

Thao tác:
- Đổi ngôn ngữ Anh ↔ Việt.
- Đổi theme sáng ↔ tối.
- Gõ tìm kiếm hoặc chọn danh mục ở catalogue.
- Mở nhanh một sản phẩm (Quick view), thêm vào giỏ.
- Nhấn nút tim trên một thẻ sản phẩm, mở trang **Wishlist** ở thanh điều hướng (số đếm trên tim tăng).
- Gõ vào ô tìm kiếm ở thanh điều hướng để thấy gợi ý sản phẩm lấy trực tiếp từ API.

Nói:
> “Các thao tác này chạy bằng JavaScript/React: state, event, context. Không tải lại trang — đây là SPA.”

Chỉ file:
- `frontend/src/i18n/LanguageContext.jsx`
- `frontend/src/theme/ThemeContext.jsx`
- `frontend/src/cart/CartContext.jsx`

---

## 2. Gọi REST API (45 giây)

Thao tác:
- Mở DevTools → Network.
- Refresh catalogue.
- Chỉ request `GET /api/products?...` và response JSON.
- Gõ thử một từ khóa: request `/api/products/suggest` và `/api/catalog/stats` xuất hiện — tìm kiếm và thống kê đều do Node truy vấn SQL, không lọc ở trình duyệt.

Nói:
> “Frontend gọi API bằng `fetch`, nhận JSON. Hàm dùng chung nằm ở `frontend/src/api/client.js`, có xử lý CSRF và retry.”

---

## 3. Server-side JavaScript (1 phút)

Thao tác:
- Chỉ terminal đang chạy `node run-dev.js --node`.
- Mở `http://127.0.0.1:3000/api/health`.
- Chỉ file `backend/node/src/server.js` và `backend/node/src/routes/products.js`.

Nói:
> “Node.js chạy JavaScript phía server. Express định nghĩa route, middleware; handler dùng `async/await` để gọi database.”

---

## 4. SQL và đặt hàng (1–1,5 phút)

Thao tác:
- Đăng nhập.
- Thêm 2 sản phẩm vào giỏ.
- Vào checkout, nhập địa chỉ, đặt hàng COD.
- Mở trang chi tiết đơn vừa đặt, xem mã đơn `ORD-...`.

Nói:
> “Giá được đọc lại từ database ở server, không tin giá client gửi. Đơn hàng ghi vào `orders` và `order_items` trong một transaction. Truy vấn dùng parameterized query để chống SQL injection. Nếu admin đã tạo quy tắc ưu đãi tự động, server tự trừ tiền trong cùng transaction và lưu vào `discount_amount`.”

Chỉ file:
- `backend/node/src/routes/orders.js`
- `backend/node/src/models/order.js`
- `backend/node/src/db.js` (`withTransaction`)

---

## 5. Admin: CRUD, upload, quản lý đơn (1 phút)

Thao tác:
- Đăng nhập admin.
- Mở tab sản phẩm: sửa một sản phẩm (hoặc tạo/xóa sản phẩm test).
- Upload một ảnh nhỏ.
- Mở tab Orders, đổi trạng thái một đơn test.
- Mở tab **Auto discounts**: tạo rule giảm 10% toàn cửa hàng, có hạn kết thúc — quay lại tab giỏ hàng/checkout để thấy dòng giảm giá xuất hiện tức thì nhờ SSE, và mục Deals ngoài trang chủ hiện countdown.
- Cuộn Overview: khối **API status** (phiên bản Node + thời gian phản hồi đo thật) và **Analytics** (doanh thu theo ngày, top sản phẩm) đều lấy từ các endpoint tổng hợp SQL.

Nói:
> “API admin kiểm tra role `admin`/`owner`. Upload dùng `multer`, giới hạn 5 MB và kiểm tra magic bytes. Ảnh được phục vụ từ `/uploads`.”

Chỉ file:
- `backend/node/src/routes/products-admin.js`
- `backend/node/src/auth.js`
- `backend/node/src/server.js`

---

## 6. Bash, YAML và rollback (1 phút)

Thao tác:
- Mở `deploy/switch-api.sh`, chỉ 3 lệnh `status/php/node`.
- Mở `.github/workflows/ci.yml`, chỉ 3 job: frontend build, PHP lint, Node contract.
- (Nếu có terminal Linux/WSL) chạy `bash -n deploy/switch-api.sh`.

Nói:
> “Bash tự động chuyển backend, kiểm tra Nginx và health check, tự rollback nếu lỗi. YAML mô tả CI/CD. PHP vẫn được giữ để so sánh và rollback.”

---

## 7. Kiểm thử (30–45 giây)

Thao tác (nếu đã chuẩn bị):
- Chạy `npm test` trong `backend/node`.
- Chỉ kết quả 18 test mặc định; giải thích có thêm 11 test mutation khi bật `RUN_MUTATIONS=1`.

Nói:
> “Bộ test kiểm tra contract API, rate limit; khi bật mutation thì kiểm tra thêm login, CSRF, phân quyền, đặt hàng, cập nhật đơn và upload ảnh.”

---

## 8. Kết luận (30 giây)

> “Website đã thể hiện đủ các tầng ngôn ngữ kịch bản: JavaScript client/server, SQL, Bash, YAML và PHP rollback. Báo cáo, code và bộ test nằm trong thư mục `NgonNguKichBan/`; bảng đối chiếu chi tiết ở `DOI_CHIEU_MON_HOC.md`.”

---

## Câu hỏi dự kiến và trả lời ngắn

| Câu hỏi | Trả lời |
| --- | --- |
| Vì sao dùng cả Node và PHP? | Node là backend chính; PHP giữ làm rollback để chứng minh migration và giảm rủi ro khi chuyển đổi. |
| SQL injection được chặn thế nào? | Dùng parameterized query trong `models/*.js`; không nối chuỗi SQL từ input. |
| Session lưu ở đâu? | Trong bảng `node_sessions`; cookie chỉ giữ session id, có `HttpOnly`, `SameSite`. |
| CSRF là gì, code ở đâu? | Token gửi qua header `X-CSRF-Token`, kiểm tra trong `backend/node/src/csrf.js`. |
| Tại sao giá không lấy từ client? | Server đọc lại giá trong database trước khi tạo đơn, tránh sửa giá phía client. |
| CI làm gì? | Build frontend, lint PHP, chạy contract test Node với MariaDB fixture (bật `RUN_MUTATIONS=1` trên DB test). |
| Ưu đãi tự động tính ở đâu, có bị sửa giá qua client không? | Công thức nằm ở `backend/node/src/discount.js`, áp dụng trong transaction tạo đơn từ giá đọc lại ở DB; client chỉ hiển thị preview từ cùng công thức. |
| SSE khác WebSocket thế nào? | SSE một chiều server→client, tự kết nối lại, đi qua cookie session sẵn có; pub/sub đang trong bộ nhớ của một instance (`events.js`), lên nhiều instance sẽ thay bằng Redis. |
| Đánh giá sao có sửa được rating tùy tiện không? | POST yêu cầu đăng nhập + CSRF; rating tổng hợp trộn đánh giá thật với rating nền đã chụp lần đầu, tính lại trong transaction. |
| Deploy có tự động không? | `deploy.yml` có job `preflight` kiểm tra secrets SSH; thiếu secrets thì bỏ qua deploy kèm cảnh báo. Hiện vẫn ưu tiên deploy thủ công an toàn. |

---

## Phương án dự phòng

- Nếu Node API lỗi: chạy `node run-dev.js` để dùng PHP API và giải thích đây là backend rollback.
- Nếu mạng/DB lỗi: dùng ảnh trong `screenshots/` và mở sẵn các file code chính.
- Nếu không chạy được test: chỉ vào kết quả CI trên GitHub và mô tả 18/29 test.
