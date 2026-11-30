# MicroBiz OS — PRD (Product Requirements Document)

> Phiên bản: 0.1 (Stage 1) · Ngôn ngữ chính: Tiếng Việt · Ngôn ngữ phụ: English
> Định vị: **"Biết rõ tiền của bạn. Hiểu doanh nghiệp của bạn. Ra quyết định tốt hơn."**
> _("Know your money. Understand your business. Make better decisions.")_

---

## 1. Vấn đề (Problem)

Chủ doanh nghiệp siêu nhỏ (quán cà phê, tiệm hoa, tiệm nail), freelancer (designer, dev, nhiếp ảnh) và người kinh doanh một mình đang quản lý tiền bằng Excel, sổ tay, tài khoản ngân hàng cá nhân và Zalo. Họ **không trả lời được nhanh** các câu hỏi:

| Câu hỏi                          | Khái niệm trong sản phẩm                               |
| -------------------------------- | ------------------------------------------------------ |
| Tôi thực sự kiếm được bao nhiêu? | **Doanh thu** (Revenue)                                |
| Tôi tiêu bao nhiêu?              | **Chi phí** (Expenses)                                 |
| Tôi lãi bao nhiêu?               | **Lợi nhuận ước tính** (Estimated profit)              |
| Tôi đang có bao nhiêu tiền?      | **Số dư tiền** (Cash balance)                          |
| Ai đang nợ tôi / tôi nợ ai?      | **Khoản phải thu / phải trả** (Receivables / Payables) |
| Việc kinh doanh có ổn không?     | Xu hướng, so sánh kỳ, dòng tiền                        |

## 2. Người dùng mục tiêu (Personas)

1. **Chị Hạnh — chủ quán cà phê (Small Business).** Bán hàng hằng ngày, tiền mặt + chuyển khoản + MoMo. Chi tiền thuê, lương 2 nhân viên, nguyên liệu. Cần: nhập nhanh doanh thu cuối ngày, xem lãi tháng.
2. **Linh — freelance designer (Freelancer).** Làm theo dự án, khách trả cọc 50% rồi trả nốt. Cần: theo dõi ai còn nợ, dự án nào lãi.
3. **Minh — bán hàng online một mình (Solo Entrepreneur).** Tiền kinh doanh lẫn tiền cá nhân. Cần: tách tiền rút ra tiêu cá nhân khỏi chi phí kinh doanh.

## 3. Phạm vi (Scope)

**Là:** công cụ quản lý tài chính & kinh doanh nhẹ, dành cho người không học kế toán.

**Không phải:** POS, phần mềm kế toán/thuế đầy đủ, ERP, chatbot AI chung chung.
Sản phẩm phục vụ **quản trị nội bộ và minh bạch tài chính**, không thay thế hóa đơn, nghĩa vụ thuế hay sổ sách kế toán theo luật định. Thông điệp này phải xuất hiện trong Điều khoản và phần Báo cáo.

## 4. Ba khái niệm tài chính KHÔNG được lẫn lộn

| Khái niệm              | Định nghĩa trong MicroBiz OS                                                 | Ghi nhận theo                       |
| ---------------------- | ---------------------------------------------------------------------------- | ----------------------------------- |
| **Doanh thu**          | Tổng các khoản thu (income) chưa bị hủy, kể cả khách chưa trả                | `transaction_date` (ngày phát sinh) |
| **Lợi nhuận ước tính** | Doanh thu − Chi phí trong kỳ (cơ sở dồn tích đơn giản)                       | `transaction_date`                  |
| **Số dư tiền**         | Số dư đầu kỳ của các tài khoản tiền + tiền vào − tiền ra (tới thời điểm xem) | `occurred_on` của _cash movement_   |

Hệ quả:

- Khách nợ 10tr → **Doanh thu tăng 10tr, Số dư tiền không đổi, Phải thu tăng 10tr.**
- Chủ rút 5tr tiêu cá nhân → **Số dư tiền giảm 5tr, Chi phí KHÔNG tăng, Lợi nhuận KHÔNG đổi.**
- Chuyển 3tr từ tiền mặt vào ngân hàng → **Tổng số dư không đổi, không ảnh hưởng lợi nhuận.**

Mỗi thẻ số liệu trên Dashboard có một dòng giải thích bằng lời thường ("Tiền thực sự đang có trong két và tài khoản").

## 5. Tính năng MVP

### A. Xác thực & Workspace

- Đăng ký / đăng nhập (email + mật khẩu, session-based), quên mật khẩu, xác minh email.
- Tạo workspace: tên, **hồ sơ kinh doanh** (small_business / freelancer / solo_entrepreneur), tiền tệ gốc, múi giờ, ngôn ngữ (vi/en).
- Một user có thể thuộc nhiều workspace; chuyển workspace nhanh.
- Onboarding tạo sẵn: tài khoản tiền mặc định (Tiền mặt, Ngân hàng), danh mục mặc định theo hồ sơ, nhập số dư đầu kỳ.

### B. Thu nhập (Income)

- Số tiền, ngày phát sinh, danh mục, mô tả, khách hàng/dự án (tùy chọn).
- Trạng thái: **Đã nhận** (tạo luôn tiền vào tài khoản đã chọn) hoặc **Chưa nhận** (có hạn thanh toán).
- Ghi nhận thanh toán sau, **hỗ trợ trả nhiều lần** (cọc + trả nốt).

### C. Chi phí (Expenses)

- Danh mục: Thuê mặt bằng, Lương, Nguyên vật liệu, Phần mềm, Đi lại, Marketing, Khác (+ tùy chỉnh).
- Trạng thái **Đã trả / Chưa trả** (→ phải trả).
- Chi phí định kỳ: Phase sau.

### D. Dashboard

Doanh thu · Chi phí · Lợi nhuận ước tính · Số dư tiền · Khách còn nợ · biểu đồ thu/chi theo tháng · giao dịch gần đây. Dashboard thay đổi nhẹ theo hồ sơ kinh doanh (freelancer: ưu tiên dự án & công nợ; quán: ưu tiên doanh thu theo ngày).

### E. Dòng tiền (Cash flow)

Tiền vào, tiền ra, số dư hiện tại theo từng tài khoản, báo cáo dòng tiền theo tháng. Chuyển tiền giữa tài khoản, góp vốn / rút tiền chủ sở hữu.

### F. Khách hàng & Dự án

CRUD khách hàng, dự án; gắn thu/chi vào dự án; công nợ theo khách; lợi nhuận ước tính theo dự án.

### G. Báo cáo

Tổng hợp ngày/tuần/tháng; cơ cấu thu/chi theo danh mục; xuất CSV (UTF-8 BOM để Excel đọc đúng tiếng Việt).

### Ngoài MVP

Hóa đơn (invoice), định kỳ, đa tiền tệ có tỷ giá, tồn kho/giá vốn, thuế VAT, AI (Phase 2), thanh toán subscription, app native.

## 6. Luồng người dùng quan trọng nhất (Top MVP user flows)

1. **Đăng ký → tạo workspace → nhập số dư đầu kỳ** (< 2 phút, ≤ 3 màn hình).
2. **Ghi một khoản thu/chi nhanh** (≤ 10 giây trên điện thoại: bấm `+` → nhập số → chọn danh mục → Lưu).
3. **Ghi khoản thu chưa nhận → sau đó ghi nhận thanh toán** (một phần hoặc toàn bộ).
4. **Mở Dashboard và hiểu ngay** doanh thu / lãi / tiền đang có / ai còn nợ.
5. **Xem dự án có lãi không** (freelancer).
6. **Rút tiền cá nhân / chuyển giữa tài khoản** mà không làm sai lợi nhuận.
7. **Xuất CSV báo cáo tháng** gửi kế toán hoặc lưu trữ.

## 7. Điểm chưa rõ trong brief & đề xuất xử lý (Ambiguities)

| #   | Chưa rõ                                                | Đề xuất (mặc định nếu không có ý kiến khác)                                                                 |
| --- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| 1   | Doanh thu tính theo ngày phát sinh hay ngày nhận tiền? | Doanh thu/lợi nhuận theo **ngày phát sinh**; dòng tiền theo **ngày tiền thực sự vào/ra**. Ghi rõ trên UI.   |
| 2   | Khách trả nhiều lần?                                   | Có. Tách `transactions` (khoản thu/chi) và `cash_movements` (tiền thực chuyển).                             |
| 3   | "Cash balance" tính từ đâu?                            | Từ **tài khoản tiền** (Tiền mặt, Ngân hàng, Ví) có số dư đầu kỳ.                                            |
| 4   | Đa tiền tệ?                                            | MVP: mọi bản ghi lưu mã tiền tệ, nhưng chỉ cho phép **tiền tệ gốc của workspace**. Tỷ giá ở phase sau.      |
| 5   | Thuế (VAT, thuế khoán)?                                | Ngoài phạm vi. Số tiền nhập là số **tổng thực trả/thu**. Có thể thêm `tax_amount` sau.                      |
| 6   | Hoàn tiền (refund)?                                    | MVP: ghi khoản thu âm không cho phép; dùng danh mục chi "Hoàn tiền khách". Phase sau: credit note liên kết. |
| 7   | Nhiều người dùng / phân quyền?                         | Có bảng thành viên + vai trò (owner, admin, member, viewer). MVP UI chỉ cần owner; policy đã sẵn.           |
| 8   | Xóa giao dịch?                                         | Không xóa cứng. **Hủy (void)** có lý do + audit log.                                                        |
| 9   | Ngân sách khởi điểm / lịch sử cũ?                      | Import CSV ở Stage 4; trước đó dùng số dư đầu kỳ.                                                           |
| 10  | Giá vốn hàng bán (COGS) của quán?                      | MVP coi nguyên liệu là chi phí khi mua (đơn giản, dễ hiểu). Ghi chú trong báo cáo.                          |
| 11  | Khóa sổ kỳ đã qua?                                     | Phase sau: "khóa tháng" để tránh sửa số liệu cũ. Audit log đã ghi lại thay đổi.                             |
| 12  | Gói trả phí / giới hạn?                                | Stage 5+: bảng `plans`, `subscriptions`. Không chặn MVP.                                                    |

## 8. Rủi ro kỹ thuật (Technical risks)

| Rủi ro                                               | Mức                | Giảm thiểu                                                                                                                                      |
| ---------------------------------------------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Rò rỉ dữ liệu giữa workspace                         | Cao                | `workspace_id` trên mọi bảng, global scope + policy + FK kép `(workspace_id, id)`, test phân quyền bắt buộc; cân nhắc PostgreSQL RLS ở Stage 5. |
| Sai số tiền (float)                                  | Cao                | Lưu `bigint` đơn vị nhỏ nhất (VND exponent 0, USD exponent 2). Value object `Money`. Cấm float trong domain.                                    |
| Lệch ngày do múi giờ                                 | Trung bình         | Ngày nghiệp vụ lưu kiểu `date` theo giờ địa phương của workspace; timestamp lưu `timestamptz` UTC.                                              |
| Nhầm doanh thu / lợi nhuận / tiền                    | Cao (sản phẩm)     | Mô hình 2 bảng + test tình huống + chú thích UI.                                                                                                |
| Tổng hợp chậm khi dữ liệu lớn                        | Thấp (MVP)         | Index `(workspace_id, transaction_date)`; sau này bảng tổng hợp theo tháng.                                                                     |
| Import CSV trùng lặp                                 | Trung bình         | Hash dòng + xem trước trước khi ghi.                                                                                                            |
| AI bịa số liệu                                       | Cao (Phase 2)      | AI chỉ nhận số đã tính sẵn từ backend; không được tính toán.                                                                                    |
| **Máy hiện tại chưa có PHP/Composer/PostgreSQL/Git** | Chặn Stage 1 setup | Cài Laravel Herd (PHP + Composer) + PostgreSQL + Git, hoặc dùng Docker/Laravel Sail.                                                            |

## 9. Chỉ số thành công (Success metrics)

- Thời gian từ đăng ký đến giao dịch đầu tiên < 3 phút.
- ≥ 60% người dùng mới ghi ≥ 10 giao dịch trong tuần đầu.
- Tỷ lệ quay lại tuần 4 ≥ 30%.
- 0 sự cố rò rỉ dữ liệu giữa workspace.

## 10. Yêu cầu phi chức năng

- Mobile-first, responsive; sẵn sàng PWA (manifest, service worker ở Stage 5).
- Song ngữ vi (mặc định) / en; định dạng số theo locale (`1.250.000 ₫`).
- Truy cập được (contrast AA, điều hướng bàn phím).
- Bảo mật: CSRF, rate-limit đăng nhập, mật khẩu bcrypt/argon2, HTTPS, sao lưu DB hằng ngày.
