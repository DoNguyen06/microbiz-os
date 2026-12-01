# MicroBiz OS — Kế hoạch triển khai theo giai đoạn

Mỗi stage kết thúc bằng: test xanh, demo chạy được, checklist bên dưới được tick.

## Stage 1 — Nền móng ✅

- [x] PRD, điểm chưa rõ, rủi ro → `docs/01-prd.md`
- [x] Kiến trúc modular monolith, financial engine, multi-tenancy → `docs/02-architecture.md`
- [x] Database schema PostgreSQL → `database/reference/schema.sql`, `docs/03-database-schema.md`
- [x] Wireframe dạng **prototype tương tác** (React + Tailwind, dữ liệu mẫu) → `prototype/`
- [x] Engine tính toán tham chiếu + test (Vitest) → `prototype/src/domain/`
- [x] Khởi tạo **Laravel 13** + Inertia React + Pest (starter kit có sẵn đăng nhập, 2FA, passkey)
- [x] Migrations workspace / ledger / audit; khóa ngoại kép chống cross-tenant; CHECK constraints trên PostgreSQL
- [x] `app/Modules/*`: Money, MoneyParser, DateRange, CurrentWorkspace, BelongsToWorkspace (fail-closed), Actions, Queries
- [x] Pest: quy tắc tài chính (cùng kịch bản với test TypeScript) + cô lập tenant; PHPStan 0 lỗi
- [x] Chạy `php artisan migrate` trên PostgreSQL thật; bộ test chạy được trên cả SQLite và PostgreSQL
- [x] Commit đầu tiên
- [ ] Đẩy lên GitHub, CI GitHub Actions (Pint, PHPStan, Pest)

Ghi chú thay đổi so với thiết kế gốc: `users.id` giữ kiểu `bigint` của starter kit; bảng của tenant dùng **ULID**; AI tables để Stage 6.

## Stage 2 — Auth, Workspace, Thu/Chi ✅

- [x] Đăng ký/đăng nhập/quên mật khẩu/2FA/passkey (starter kit); `/dashboard` → workspace gần nhất hoặc onboarding
- [x] Onboarding: tên, loại hình, tiền tệ, múi giờ, số dư đầu kỳ (gõ được "5tr") → seed danh mục + tài khoản
- [x] Middleware `ResolveCurrentWorkspace` (`/w/{slug}/…`, 404 cho người ngoài), Gate `write-ledger` (viewer chỉ xem)
- [x] Thu/chi (đã nhận / chưa nhận + hạn), ghi nhận thanh toán từng phần, hủy có lý do, chuyển tiền, góp/rút vốn
- [x] UI: danh sách giao dịch theo tháng, lọc Thu/Chi/Chưa thanh toán, tìm kiếm, số dư tài khoản, form nhập nhanh, chi tiết giao dịch, chuyển doanh nghiệp
- [x] Tiếng Việt mặc định (UI + thông báo lỗi), tiếng Anh thứ hai (`users.locale`)
- [x] Feature test: onboarding, nhập liệu, lỗi form, thanh toán, hủy, phân quyền viewer, cô lập tenant qua HTTP
- [ ] Còn lại: dịch các trang đăng nhập/cài đặt của starter kit sang tiếng Việt; nút đổi ngôn ngữ trong Cài đặt

## Stage 3 — Dashboard, Dòng tiền, Báo cáo ✅

- [x] Tổng quan: Doanh thu · Chi phí · Lợi nhuận ước tính · Số dư tiền (4 khái niệm tách biệt, có chú giải), so sánh tháng trước, khách còn nợ / bạn còn nợ, cảnh báo quá hạn, biểu đồ thu–chi 6 tháng (có dạng bảng), giao dịch gần đây, số dư từng tài khoản
- [x] Theo hồ sơ: freelancer / solo → lợi nhuận theo dự án; kinh doanh nhỏ → khoản cần theo dõi
- [x] Dòng tiền: tiền vào/ra/ròng, đầu kỳ → cuối kỳ, góp/rút vốn, chuyển nội bộ (không tính), biểu đồ 6 tháng, biến động tiền
- [x] Báo cáo ngày/tuần/tháng: tóm tắt + cơ cấu doanh thu/chi phí theo danh mục; lưu ý "không thay thế kế toán/thuế"
- [x] Feature test với fixture cố định (khóa ngày hôm nay), viewer đọc được, người ngoài 404; chạy trên SQLite và PostgreSQL
- [ ] Xuất CSV báo cáo → Stage 4

## Stage 3b — Quản trị hệ thống (`/admin`) ✅

Admin hệ thống (chủ SaaS) **khác** owner/admin của từng doanh nghiệp.

- [x] Cờ `users.is_platform_admin`, chỉ bật bằng `php artisan microbiz:admin <email>` (`--revoke` để gỡ); không gán được qua form
- [x] Middleware `EnsurePlatformAdmin`: người ngoài nhận 404; admin chưa bật 2FA bị chuyển tới Bảo mật (`ADMIN_REQUIRE_2FA`)
- [x] Tổng quan hệ thống: người dùng, đã xác minh, mới 30 ngày, bị khóa, doanh nghiệp theo loại hình, hoạt động 30 ngày, tổng **số lượng** giao dịch, đăng ký theo tuần — không có số tiền
- [x] Người dùng: tìm kiếm, trạng thái (xác minh, 2FA), khóa có lý do / mở khóa, gửi lại email xác minh; không khóa được chính mình hay admin khác; người bị khóa bị đăng xuất ở request kế tiếp
- [x] Doanh nghiệp: danh sách + chi tiết (chủ, thành viên, số giao dịch, hoạt động cuối)
- [x] Quyền hỗ trợ do **chủ doanh nghiệp** cấp ở trang **Hỗ trợ** (24 giờ, thu hồi được, tự hết hạn); chỉ owner/admin của doanh nghiệp cấp được
- [x] Mọi lần admin xem số liệu được ghi vào `platform_audit_logs` **và** nhật ký của doanh nghiệp — chủ doanh nghiệp thấy ai đã xem, lúc nào
- [ ] Sau này: lượt dùng AI (Stage 6), gói cước (Stage 5), hỗ trợ chuyển chủ sở hữu, nhật ký đăng nhập

## Stage 4 — Khách hàng, Dự án, CSV ✅

- [x] Khách hàng & nhà cung cấp: tạo/sửa/lưu trữ, tìm kiếm, đã bán, còn nợ bạn, quá hạn, bạn còn nợ
- [x] Dự án: tạo/sửa (ngân sách gõ "45tr", trạng thái, ngày), doanh thu / chi phí / lợi nhuận / % đã thu / % ngân sách
- [x] Xuất CSV giao dịch theo kỳ (UTF-8 BOM cho Excel, chống chèn công thức `=+-@`), từ trang Giao dịch và Báo cáo
- [x] Nhập CSV 2 bước: xem trước (tiêu đề cột Việt/Anh, ngày d/m/Y, số tiền "1,5tr", dấu `,` hoặc `;`) → xác nhận; báo lỗi từng dòng, cảnh báo, phát hiện trùng (trong file và với dữ liệu đã có); file mẫu tải về; nhập lại được chính file đã xuất
- [x] Trang đăng nhập/đăng ký/cài đặt/2FA/passkey bằng tiếng Việt (`resources/js/lib/tr.ts`), thông báo lỗi đăng nhập tiếng Việt, nút đổi ngôn ngữ Việt/Anh trong Cài đặt hồ sơ
- [x] `php artisan db:seed --class=DemoSeeder`: 6 tháng dữ liệu mẫu cho "Mộc Coffee (demo)" và "Linh Studio (demo)"
- [ ] Sau này: xuất CSV chạy nền (queue) khi dữ liệu rất lớn

## Stage 5 — Hardening & Deploy (phần trong code ✅)

- [x] Rà soát bảo mật; sửa lỗi xóa tài khoản (chủ doanh nghiệp bị lỗi 500 do khóa ngoại) — `DeleteUserAccount`
- [x] Header bảo mật (`SecurityHeaders`), giới hạn tần suất đăng ký / email đặt lại / xác minh (`ThrottleSensitiveRoutes`), giới hạn chung 300 req/phút/người
- [x] Sao lưu `microbiz:backup` (pg_dump, giữ 14 ngày, off-site tùy chọn), lên lịch 02:30 hằng đêm + trước mỗi deploy; đã thử khôi phục khớp 100%
- [x] PWA: manifest, icon (192/512/maskable/apple), service worker (không bao giờ cache số liệu), trang offline
- [x] Tài liệu triển khai + mẫu cấu hình: `docs/05-deployment.md`, `deploy/` (env production, nginx, supervisor, deploy.sh không downtime)
- [x] Quyết định (12/2026): **giai đoạn đầu chạy miễn phí** cho người dùng; hạ tầng 0 đồng — Oracle Cloud Always Free + DuckDNS + Brevo + Oracle Object Storage ([06-free-hosting.md](06-free-hosting.md)); `deploy/setup-server.sh` cài máy chủ một lệnh, `deploy.yml` tự deploy sau khi CI xanh
- [ ] Tạo VM, tên miền, email, bucket sao lưu (người dùng làm theo 06-free-hosting.md), rồi deploy lần đầu
- [ ] Gói cước & thanh toán — **để sau**, khi bắt đầu thu phí (cổng: Stripe / VNPay / MoMo / PayOS)
- [ ] PostgreSQL Row-Level Security (lớp phòng thủ thứ hai)
- [ ] Mời thành viên, chuyển quyền chủ sở hữu
- [ ] Theo dõi lỗi (Sentry/Flare), giám sát uptime

## Stage 6 — AI (sau khi lõi ổn định)

- `AiGateway` + `UsageMeter` + `CreditLedger` + rate limit.
- Thứ tự: gợi ý danh mục → đọc hóa đơn → giải thích tháng → phát hiện chi bất thường → hỏi đáp trên dữ liệu.

## Môi trường cần cài trên máy dev (Windows)

1. **Laravel Herd for Windows** (gồm PHP 8.3+ và Composer) — hoặc Laragon.
2. **PostgreSQL 16** (installer EDB) hoặc Docker Desktop.
3. **Git for Windows** + tài khoản GitHub.
4. Node.js (đã có: v24).
