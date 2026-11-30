# MicroBiz OS

**Biết rõ tiền của bạn. Hiểu doanh nghiệp của bạn. Ra quyết định tốt hơn.**
_Know your money. Understand your business. Make better decisions._

SaaS quản lý tài chính nhẹ cho hộ kinh doanh nhỏ, freelancer và người kinh doanh một mình.
Phục vụ quản trị nội bộ — không thay thế sổ sách kế toán hay kê khai thuế.

## Stack

Laravel 13 · Inertia 3 + React 19 + TypeScript + Tailwind 4 · PostgreSQL · Pest · PHPStan

## Cấu trúc

| Đường dẫn                                   | Nội dung                                                                                                         |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `app/Modules/Ledger`                        | ⭐ Financial engine: `Domain` (Money, MoneyParser, DateRange, enums), `Models`, `Actions` (ghi), `Queries` (đọc) |
| `app/Modules/Workspace`                     | Tenant: `Workspace`, `CurrentWorkspace`, `BelongsToWorkspace`, `CreateWorkspace`                                 |
| `app/Modules/Contacts`, `Projects`, `Audit` | Khách hàng/NCC, dự án + lợi nhuận dự án, nhật ký thay đổi                                                        |
| `database/migrations/2026_11_30_*`          | Bảng workspace, ledger, audit                                                                                    |
| `database/reference/schema.sql`             | DDL PostgreSQL tham chiếu (thiết kế gốc)                                                                         |
| `tests/Unit/Ledger`, `tests/Feature/Ledger` | Test quy tắc tài chính & cô lập tenant                                                                           |
| `docs/`                                     | PRD, kiến trúc, schema, kế hoạch                                                                                 |
| `prototype/`                                | Prototype UI tương tác (Vite + React, dữ liệu mẫu) — nguồn để port giao diện ở Stage 2–3                         |

## Cài đặt lần đầu

```powershell
composer install
npm install
copy .env.example .env   # nếu chưa có .env
php artisan key:generate
```

Sửa `.env` cho PostgreSQL (tự điền mật khẩu của bạn):

```
DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=microbiz_os
DB_USERNAME=postgres
DB_PASSWORD=...
```

```powershell
php artisan migrate
composer run dev        # Laravel + Vite
```

## Kiểm tra chất lượng

```powershell
php artisan test        # Pest (test dùng SQLite in-memory)
vendor/bin/phpstan analyse
vendor/bin/pint --test
```

## Quy tắc tài chính cốt lõi

- Tiền = số nguyên đơn vị nhỏ nhất (`bigint`), không bao giờ dùng float.
- **Doanh thu / lợi nhuận ước tính** tính từ `transactions` theo ngày phát sinh.
- **Dòng tiền / số dư** tính từ `cash_movements` theo ngày tiền thực sự chuyển.
- Chuyển khoản nội bộ, góp vốn, rút vốn không ảnh hưởng lợi nhuận.
- Không xóa cứng giao dịch: chỉ hủy (void) + ghi audit log.
- Mọi dữ liệu thuộc một workspace; truy vấn tự lọc theo workspace hiện tại và từ chối chạy khi chưa chọn workspace; DB có khóa ngoại kép `(workspace_id, id)`.
