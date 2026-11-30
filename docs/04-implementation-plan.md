# MicroBiz OS — Kế hoạch triển khai theo giai đoạn

Mỗi stage kết thúc bằng: test xanh, demo chạy được, checklist bên dưới được tick.

## Stage 1 — Nền móng *(đang làm)*
- [x] PRD, điểm chưa rõ, rủi ro → `docs/01-prd.md`
- [x] Kiến trúc modular monolith, financial engine, multi-tenancy → `docs/02-architecture.md`
- [x] Database schema PostgreSQL → `database/reference/schema.sql`, `docs/03-database-schema.md`
- [x] Wireframe dạng **prototype tương tác** (React + Tailwind, dữ liệu mẫu) → `prototype/`
- [x] Engine tính toán tham chiếu + test (Vitest) → `prototype/src/domain/`
- [x] Khởi tạo **Laravel 13** + Inertia React + Pest (starter kit có sẵn đăng nhập, 2FA, passkey)
- [x] Migrations workspace / ledger / audit; khóa ngoại kép chống cross-tenant; CHECK constraints trên PostgreSQL
- [x] `app/Modules/*`: Money, MoneyParser, DateRange, CurrentWorkspace, BelongsToWorkspace (fail-closed), Actions, Queries
- [x] Pest: quy tắc tài chính (cùng kịch bản với test TypeScript) + cô lập tenant; PHPStan 0 lỗi
- [ ] Chạy `php artisan migrate` trên PostgreSQL thật (cần điền `DB_USERNAME`/`DB_PASSWORD` trong `.env`)
- [ ] Commit đầu tiên + đẩy lên GitHub, CI GitHub Actions (Pint, PHPStan, Pest)

Ghi chú thay đổi so với thiết kế gốc: `users.id` giữ kiểu `bigint` của starter kit; bảng của tenant dùng **ULID**; AI tables để Stage 6.

## Stage 2 — Auth, Workspace, Thu/Chi
- Đăng ký/đăng nhập/quên mật khẩu (starter kit), onboarding tạo workspace + seed danh mục + tài khoản + số dư đầu kỳ.
- `BelongsToWorkspace`, middleware `ResolveCurrentWorkspace`, policies.
- Actions: `RecordIncome`, `RecordExpense`, `RecordPayment`, `VoidTransaction`; Audit observer.
- UI: form nhập nhanh (port từ prototype `QuickAdd`), danh sách giao dịch có lọc.
- Test: Money, actions, cô lập tenant cho mọi route.

## Stage 3 — Dashboard, Dòng tiền, Báo cáo
- `FinancialSummaryQuery`, `CashFlowQuery`, `CategoryBreakdownQuery` (SQL aggregate, số nguyên).
- `TransferFunds`, `OwnerContribution`, `OwnerWithdrawal`.
- Dashboard theo hồ sơ kinh doanh; báo cáo ngày/tuần/tháng.
- Test so khớp kết quả với bộ test tham chiếu TypeScript (cùng fixture).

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
