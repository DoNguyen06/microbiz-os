# MicroBiz OS — Kiến trúc (Architecture)

## 1. Stack

| Lớp      | Lựa chọn                                                 | Lý do                                                                             |
| -------- | -------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Backend  | **Laravel 12** (PHP 8.3+)                                | Theo brief. Auth, queue, policy, migration, validation có sẵn; đội nhỏ làm nhanh. |
| Frontend | **Inertia.js 2 + React 19 + TypeScript + Tailwind 4**    | Không cần API riêng cho web; React hệ sinh thái lớn; TS bắt lỗi kiểu số tiền.     |
| DB       | **PostgreSQL 16**                                        | `bigint`, `date`, `timestamptz`, `jsonb` cho audit, partial index, RLS khi cần.   |
| Auth     | Session-based (Laravel Fortify / starter kit)            | Bảo mật cookie HttpOnly + CSRF; không cần JWT cho web.                            |
| Queue    | Database queue (MVP) → Redis                             | Export, import CSV, email.                                                        |
| Deploy   | VPS (Ubuntu + Nginx + PHP-FPM) hoặc Laravel Forge / Ploi | Đơn giản, rẻ.                                                                     |

**Kết luận:** Giữ nguyên stack đề xuất — không có lý do kỹ thuật để đổi. Prototype hiện tại viết bằng React + TS + Tailwind nên component UI chuyển thẳng vào `resources/js` của Inertia.

## 2. Modular monolith

```
app/
  Modules/
    Identity/        # User, đăng nhập, hồ sơ
    Workspace/       # Workspace, thành viên, vai trò, CurrentWorkspace, BusinessProfile
    Ledger/          # ⭐ Financial engine dùng chung
      Domain/        #   Money (value object), Currency, TransactionKind, MovementKind...
      Models/        #   Account, Category, Transaction, CashMovement
      Actions/       #   RecordIncome, RecordExpense, RecordPayment, TransferFunds, VoidTransaction
      Queries/       #   FinancialSummaryQuery, CashFlowQuery, CategoryBreakdownQuery
      Policies/
    Contacts/        # Khách hàng / nhà cung cấp
    Projects/        # Dự án + ProjectProfitabilityQuery
    Reporting/       # Báo cáo kỳ, CSV export/import
    Audit/           # AuditLog, observer ghi thay đổi tài chính
    AI/              # (Phase 2) AiGateway, UsageMeter, CreditLedger
  Http/              # Controller mỏng: validate (FormRequest) → gọi Action/Query → Inertia::render
```

Quy tắc:

- Controller **không** chứa logic tài chính. Mọi phép tính nằm trong `Ledger/Queries` và `Ledger/Actions` → test được độc lập.
- Module chỉ gọi nhau qua Action/Query công khai, không truy cập thẳng bảng của module khác.
- Mỗi Action ghi DB trong `DB::transaction()` và phát event (`TransactionRecorded`, `PaymentRecorded`) → Audit lắng nghe.

## 3. Financial engine — mô hình 2 lớp

```
transactions (khoản thu/chi — "điều gì đã xảy ra về kinh tế")
   │ 1 ── n
cash_movements (tiền thật vào/ra một tài khoản — "tiền đã đi đâu")
```

| Sự kiện                     | transactions | cash_movements                                           |
| --------------------------- | ------------ | -------------------------------------------------------- |
| Bán hàng, nhận tiền ngay    | income 500k  | `in` 500k, `kind=transaction_payment`                    |
| Làm dự án, khách chưa trả   | income 20tr  | —                                                        |
| Khách trả cọc 10tr          | —            | `in` 10tr liên kết transaction trên                      |
| Trả tiền thuê               | expense 8tr  | `out` 8tr                                                |
| Chuyển tiền mặt → ngân hàng | —            | `out` 3tr (Tiền mặt) + `in` 3tr (NH), cùng `transfer_id` |
| Chủ rút tiêu cá nhân        | —            | `out` 5tr, `kind=owner_withdrawal`                       |
| Chủ góp thêm vốn            | —            | `in` 20tr, `kind=owner_contribution`                     |

Công thức (deterministic, chỉ dùng số nguyên):

```
Doanh thu(kỳ)          = Σ transactions.amount  where kind=income  and status<>void and transaction_date ∈ kỳ
Chi phí(kỳ)            = Σ transactions.amount  where kind=expense and status<>void and transaction_date ∈ kỳ
Lợi nhuận ước tính     = Doanh thu − Chi phí
Đã thu của transaction = Σ cash_movements.amount where transaction_id = t.id and voided_at is null
Phải thu               = Σ max(0, amount − đã thu) của income chưa void
Phải trả               = tương tự cho expense
Số dư tài khoản(@ngày) = opening_balance + Σ in − Σ out  (occurred_on ≤ ngày)
Số dư tiền             = Σ số dư các tài khoản đang hoạt động
Dòng tiền ròng(kỳ)     = Σ in − Σ out trong kỳ (loại trừ transfer nội bộ khi xem tổng)
```

`transactions.payment_status` (`unpaid | partial | paid`) là **cột phái sinh** được Action cập nhật để lọc nhanh; nguồn sự thật vẫn là `cash_movements`. Test sẽ kiểm tra tính nhất quán.

### Money

- `amount_minor BIGINT`, luôn **dương**; chiều được xác định bởi `kind`/`direction`.
- `currency CHAR(3)`; exponent theo ISO 4217 (VND=0, USD=2, JPY=0).
- PHP: value object `Money` dùng `int` (64-bit) — **không float**. Parse input "1.250.000" hoặc "1,250.50" theo locale ở tầng FormRequest.
- Frontend chỉ định dạng hiển thị; không tự tính số liệu báo cáo (prototype hiện tính tại client chỉ để demo — bản thật lấy từ backend).

### Ngày & múi giờ

- Ngày nghiệp vụ (`transaction_date`, `due_date`, `occurred_on`) là `DATE` theo **giờ địa phương của workspace**.
- "Hôm nay" luôn tính bằng `now($workspace->timezone)->toDateString()`.
- `created_at/updated_at` là `timestamptz` (UTC).
- Tuần bắt đầu thứ Hai (cấu hình được).

## 4. Multi-tenancy (cô lập dữ liệu)

Chiến lược: **một database, cột `workspace_id`** (shared schema).

1. Middleware `ResolveCurrentWorkspace` lấy workspace từ URL `/w/{workspace:slug}/...`, kiểm tra user là thành viên → bind `CurrentWorkspace` vào container.
2. Trait `BelongsToWorkspace`: global scope `where workspace_id = current`, tự gán `workspace_id` khi tạo.
3. Route model binding luôn scoped → ID của workspace khác trả về **404** (không lộ tồn tại).
4. Policy cho mọi model (`view`, `create`, `update`, `void`) dựa trên vai trò.
5. **FK kép**: `UNIQUE (workspace_id, id)` trên bảng cha, FK `(workspace_id, account_id) → accounts(workspace_id, id)` → DB tự chặn việc gắn khoản thu của workspace A vào tài khoản của workspace B, kể cả khi code có bug.
6. Test bắt buộc: user B không đọc/sửa/hủy/xuất CSV được dữ liệu workspace A (feature test cho từng route).
7. Stage 5: cân nhắc PostgreSQL Row-Level Security làm lớp phòng thủ thứ hai.

## 5. Vai trò & phân quyền

| Vai trò | Quyền                                                   |
| ------- | ------------------------------------------------------- |
| owner   | Toàn quyền, xóa workspace, quản lý thành viên & gói     |
| admin   | Mọi thao tác dữ liệu + cài đặt                          |
| member  | Tạo/sửa giao dịch, khách hàng, dự án; không xem cài đặt |
| viewer  | Chỉ xem & xuất báo cáo                                  |

## 6. Audit trail

- Bảng `audit_logs` append-only: ai, khi nào, hành động, bản ghi, `before`/`after` (jsonb), IP, user-agent.
- Ghi cho: tạo/sửa/hủy transaction, cash movement, account, thay đổi số dư đầu kỳ, thành viên.
- Giao dịch tài chính **không hard-delete**; hủy = `voided_at`, `void_reason`.

## 7. AI Gateway (Phase 2 — thiết kế trước, không chặn MVP)

```
Feature (CategorizeTransaction, ExplainMonth...)
   → AiGateway::run(task, workspace, payload)
        ├─ CreditGuard   (đủ credit? rate-limit theo user/workspace)
        ├─ Redactor      (bỏ tên KH, SĐT, email, số TK; chỉ gửi trường cần thiết)
        ├─ Provider      (interface; Anthropic/OpenAI driver)
        ├─ UsageMeter    (input/output tokens, chi phí ước tính → ai_usage_logs)
        └─ CreditLedger  (trừ credit)
```

- AI **không bao giờ tính toán số liệu**. Với tính năng "giải thích tháng này", backend tính số trước (`FinancialSummaryQuery`), AI chỉ diễn giải văn bản; câu trả lời phải trích số từ payload — kiểm tra hậu kỳ: mọi con số trong output phải khớp payload.
- Hệ thống lõi hoạt động 100% khi tắt AI.

## 8. Bảo mật

- HTTPS, cookie `Secure`, `SameSite=Lax`, CSRF (Inertia tự xử lý).
- Rate limit đăng nhập/đăng ký/quên mật khẩu.
- Validation qua FormRequest; số tiền: số nguyên dương ≤ 10¹⁴.
- CSV export: chống CSV injection (tiền tố `'` cho ô bắt đầu bằng `= + - @`).
- Sao lưu DB hằng ngày, thử khôi phục hằng tháng.

## 9. Chiến lược test

- **Unit:** `Money`, parse số tiền, công thức tổng hợp (doanh thu ≠ tiền, rút vốn không phải chi phí, chuyển khoản không đổi tổng, thanh toán một phần...).
- **Feature:** mọi route với user không phải thành viên → 404; viewer không ghi được.
- **Browser (Stage 5):** Pest + Playwright cho luồng nhập giao dịch trên mobile.
- Prototype đã có bộ test Vitest cho engine TypeScript làm **đặc tả tham chiếu** — bản PHP phải cho ra cùng kết quả với cùng dữ liệu.
