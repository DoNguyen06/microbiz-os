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

## Stage 3b — Quản trị hệ thống (`/admin`) — làm ngay sau Stage 3

Admin hệ thống (chủ SaaS) **khác** owner/admin của từng doanh nghiệp.

- Cờ `users.is_platform_admin` (chỉ bật bằng lệnh artisan), middleware riêng, bắt buộc 2FA.
- Luôn xem được: người dùng, doanh nghiệp, loại hình, gói, hoạt động cuối, **số lượng** giao dịch (không xem nội dung), lượt dùng AI.
- Thao tác: khóa/mở tài khoản, gửi lại email xác minh, hỗ trợ chuyển chủ sở hữu, nhật ký đăng nhập.
- Xem số liệu tài chính **chỉ khi chủ doanh nghiệp cấp quyền hỗ trợ** (bảng `support_access_grants`, có hạn, chỉ đọc, mọi lần xem ghi audit log mà khách cũng thấy).
- Thống kê tổng hợp toàn hệ thống (khách mới, tỷ lệ quay lại, phân bố loại hình) — không lộ dữ liệu từng doanh nghiệp.
- Truy vấn `/admin` là lớp riêng, chỉ đọc, chủ động bỏ global scope chỉ cho metadata.

## Stage 4 — Khách hàng, Dự án, CSV

- CRUD contacts/projects, `ProjectProfitabilityQuery`, công nợ theo khách.
- Export CSV (queue, UTF-8 BOM, chống CSV injection); Import CSV có bước xem trước + chống trùng.

## Stage 5 — Hardening & Deploy

- Security review (OWASP ASVS L1), rate limit, PostgreSQL RLS (tùy chọn), backup/restore.
- PWA: manifest, service worker, offline shell.
- Billing (plans/subscriptions), monitoring (Sentry), log.
- Deploy VPS/Forge, staging + production.

## Stage 6 — AI (sau khi lõi ổn định)

- `AiGateway` + `UsageMeter` + `CreditLedger` + rate limit.
- Thứ tự: gợi ý danh mục → đọc hóa đơn → giải thích tháng → phát hiện chi bất thường → hỏi đáp trên dữ liệu.

## Môi trường cần cài trên máy dev (Windows)

1. **Laravel Herd for Windows** (gồm PHP 8.3+ và Composer) — hoặc Laragon.
2. **PostgreSQL 16** (installer EDB) hoặc Docker Desktop.
3. **Git for Windows** + tài khoản GitHub.
4. Node.js (đã có: v24).
