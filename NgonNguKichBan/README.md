# Môn Ngôn ngữ kịch bản — EPU

Thư mục tập hợp tài liệu đồ án **WebShop3D** cho môn **Ngôn ngữ kịch bản** tại EPU.

## Nội dung thư mục

| Tệp | Mô tả |
| --- | --- |
| `BAO_CAO_NGON_NGU_KICH_BAN.md` | Báo cáo chính dạng **danh mục tính năng** (12 mục, bảng 27 tính năng F01–F27 gắn với ngôn ngữ kịch bản): tóm tắt, danh mục tính năng, chi tiết theo tầng, kiến trúc, CSDL/API, kiểm thử, triển khai, rollback, kết luận, lộ trình demo |
| `BAO_CAO_NGON_NGU_KICH_BAN_CHI_TIET.md` | Bản kỹ thuật chi tiết (13 mục), cùng bảng 27 tính năng F01–F27, có thêm CSDL, API, luồng xử lý (ưu đãi tự động, đánh giá) và phụ lục lệnh |
| `DOI_CHIEU_MON_HOC.md` | Bảng đối chiếu yêu cầu môn học ↔ minh chứng trong code + cách kiểm tra |
| `KICH_BAN_DEMO.md` | Kịch bản demo 5–7 phút và câu hỏi dự kiến khi bảo vệ |
| `screenshots/` | 30 ảnh giao diện chụp từ production 14/12/2026: trang chủ (sáng/tối/VI/mobile), catalogue + tìm kiếm + dạng danh sách, sản phẩm + reviews, giỏ/checkout, wishlist, trang System, hồ sơ/lịch sử, workspace quản trị (overview + ưu đãi tự động), JSON API, GitHub Actions |

## Đồ án thể hiện gì

Bảng dưới đây map kiến thức môn học với code thật trong repo:

| Tầng | Ngôn ngữ | Vị trí tiêu biểu | Nội dung |
| --- | --- | --- | --- |
| Client-side | JavaScript/JSX | `../frontend/src/` | Sự kiện, state, chuyển Anh/Việt, sáng/tối, gọi API, wishlist, live ticker, hooks truy vấn server |
| Gọi API | JavaScript `fetch` | `../frontend/src/api/client.js` | REST, JSON, cookie, CSRF, retry |
| Server-side | Node.js + Express | `../backend/node/src/` | Route, middleware, `async/await`, xác thực, phân quyền, SSE, ưu đãi tự động, đánh giá, phân tích |
| Database | SQL | `../backend/tools/*.sql`, các model `mysql2` | Truy vấn parameterized, migrate, seed |
| Tự động hóa | Bash | `../deploy/` | Chuyển backend Node/PHP, backup, health check |
| CI/CD | YAML | `../.github/workflows/` | Build frontend, lint PHP, contract tests (18 mặc định / 29 khi bật mutation) |
| Legacy/rollback | PHP | `../backend/public/`, `../backend/src/` | Backend dự phòng, migration PHP → Node |

Các khái niệm khác được chứng minh trong project: `async/await`, Promise, REST API, JSON, session/cookie, phân quyền `user`/`admin`/`owner`, bcrypt, upload file, kiểm thử tự động, Server-Sent Events, auto discount rules, product reviews, SQL tổng hợp (analytics/stats), xử lý ảnh WebP bằng `sharp`, nén gzip và cache header.

## Tài liệu liên quan

- Hướng dẫn chạy API local và tài khoản demo: `../backend/README.md`
- Danh sách trang, route và API: `../PAGES.md`
- Quy trình bảo trì, backup, rollback: `../MAINTENANCE.md`
- Quy tắc làm việc của project: `../AGENT.md`

## Ghi chú

- Báo cáo mô tả **môi trường production**: Node.js là backend chính, PHP 8.3 là backend dự phòng.
- Khi chạy **local**, có thể chọn Node hoặc PHP: `node run-dev.js --node` (Node) hoặc `node run-dev.js` (PHP 8.2 XAMPP). Backend Node nằm ở `backend/node` (xem `../backend/README.md`).
- Hai báo cáo trước đây nằm ở thư mục gốc (`WEBSITE.vi.md`, `WEBSITE.md`) đã được chuyển vào thư mục này và đổi tên cho thống nhất.
- Ảnh trong `screenshots/` được sao chép từ `../PhatTrienPhanMemWebAnToan/screenshots/` (cùng website WebShop3D) để tiện trình bày.
