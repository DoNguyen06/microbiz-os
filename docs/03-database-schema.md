# MicroBiz OS — Database schema

DDL đầy đủ: [`database/schema.sql`](../database/schema.sql) (PostgreSQL 16). Khi có Laravel, mỗi khối sẽ thành một migration.

## ERD

```mermaid
erDiagram
    users ||--o{ workspace_members : "thuộc"
    workspaces ||--o{ workspace_members : "có"
    workspaces ||--o{ accounts : ""
    workspaces ||--o{ categories : ""
    workspaces ||--o{ contacts : ""
    workspaces ||--o{ projects : ""
    workspaces ||--o{ transactions : ""
    workspaces ||--o{ cash_movements : ""
    workspaces ||--o{ audit_logs : ""
    contacts ||--o{ projects : "khách của"
    categories ||--o{ transactions : "phân loại"
    contacts ||--o{ transactions : ""
    projects ||--o{ transactions : ""
    transactions ||--o{ cash_movements : "được thanh toán bởi"
    accounts ||--o{ cash_movements : "tiền vào/ra"
```

## Bảng chính

| Bảng                                | Vai trò                             | Ghi chú quan trọng                              |
| ----------------------------------- | ----------------------------------- | ----------------------------------------------- |
| `users`                             | Người dùng                          | email unique không phân biệt hoa thường         |
| `workspaces`                        | Doanh nghiệp / tenant               | `business_profile`, `base_currency`, `timezone` |
| `workspace_members`                 | Ai thuộc workspace nào, vai trò gì  | PK kép                                          |
| `accounts`                          | Nơi giữ tiền (két, ngân hàng, MoMo) | `opening_balance_minor` + ngày đầu kỳ           |
| `categories`                        | Danh mục thu/chi                    | seed theo hồ sơ kinh doanh                      |
| `contacts`                          | Khách hàng / nhà cung cấp           |                                                 |
| `projects`                          | Dự án                               | gắn khách; `budget_minor` tùy chọn              |
| `transactions`                      | **Khoản thu / chi** (kinh tế)       | `transaction_date` → doanh thu, lợi nhuận       |
| `cash_movements`                    | **Tiền thật vào/ra**                | `occurred_on` → dòng tiền, số dư                |
| `audit_logs`                        | Nhật ký thay đổi                    | append-only, jsonb before/after                 |
| `ai_usage_logs`, `ai_credit_ledger` | Phase 2                             | token, chi phí, credit                          |

## Các bất biến (invariants) được DB đảm bảo

1. `amount_minor > 0` — chiều tiền nằm ở `kind`/`direction`, không dùng số âm.
2. FK kép `(workspace_id, x_id)` → không thể tham chiếu chéo tenant.
3. `kind = 'transaction_payment'` ⇔ có `transaction_id`; `kind = 'transfer'` ⇔ có `transfer_id`.
4. Không có cột tiền kiểu `float/real/double`.

## Bất biến do tầng ứng dụng đảm bảo (có test)

- Tổng `cash_movements` của một transaction ≤ `amount_minor` (không thu quá).
- `currency` của movement = currency của account = currency của transaction = `base_currency` (MVP).
- Một `transfer_id` có đúng 2 dòng: 1 `out` + 1 `in`, cùng số tiền, khác tài khoản.
- `payment_status` khớp tổng movements (`unpaid` = 0, `partial` < amount, `paid` = amount).
- Hủy transaction ⇒ hủy luôn các movements của nó (trong cùng DB transaction).

## Danh mục mặc định (seed)

**Chi phí:** Thuê mặt bằng (`rent`), Lương (`salary`), Nguyên vật liệu (`supplies`), Phần mềm (`software`), Đi lại (`transport`), Marketing (`marketing`), Khác (`other`).

**Thu nhập theo hồ sơ:**

- Small business: Bán hàng, Dịch vụ, Khác
- Freelancer: Phí dự án, Retainer hằng tháng, Khác
- Solo entrepreneur: Bán hàng online, Hoa hồng/Affiliate, Khác
