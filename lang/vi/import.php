<?php

return [
    'done' => '{0} Không có dòng nào được nhập|{1} Đã nhập :count giao dịch|[2,*] Đã nhập :count giao dịch',
    'errors' => [
        'date' => 'Ngày không hợp lệ: ":value" (dùng 25/11/2026 hoặc 2026-11-25)',
        'type' => 'Loại không hợp lệ: ":value" (dùng "thu" hoặc "chi")',
        'amount' => 'Số tiền không hợp lệ: ":value"',
        'category' => 'Doanh nghiệp chưa có danh mục phù hợp',
        'account' => 'Doanh nghiệp chưa có tài khoản tiền nào',
    ],
    'warnings' => [
        'category' => 'Không có danh mục ":value" — dùng ":used"',
        'account' => 'Không có tài khoản ":value" — dùng ":used"',
        'due_date' => 'Bỏ qua hạn thanh toán không hợp lệ ":value"',
        'client' => 'Không tìm thấy khách hàng ":value" — để trống',
        'project' => 'Không tìm thấy dự án ":value" — để trống',
    ],
];
