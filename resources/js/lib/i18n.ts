import { usePage } from '@inertiajs/react';
import type { Locale } from '@/lib/money';

// Vietnamese first, English second. Server-side messages live in lang/{vi,en}/*.php.

const vi = {
    nav_transactions: 'Giao dịch',
    nav_section: 'Doanh nghiệp',
    switch_workspace: 'Chuyển doanh nghiệp',
    new_workspace: 'Tạo doanh nghiệp mới',
    profile_small_business: 'Kinh doanh nhỏ',
    profile_freelancer: 'Freelancer / Chuyên gia độc lập',
    profile_solo_entrepreneur: 'Kinh doanh một mình',
    profile_small_business_hint: 'Quán cà phê, tiệm hoa, nhà hàng, tiệm nail…',
    profile_freelancer_hint: 'Designer, developer, nhiếp ảnh, tư vấn…',
    profile_solo_entrepreneur_hint:
        'Bán hàng online, creator, kinh doanh cá nhân…',

    onboarding_title: 'Tạo doanh nghiệp của bạn',
    onboarding_desc: 'Mất chưa tới một phút. Bạn có thể đổi lại sau.',
    business_name: 'Tên doanh nghiệp',
    business_name_ph: 'VD: Mộc Coffee',
    business_type: 'Loại hình',
    currency: 'Tiền tệ',
    timezone: 'Múi giờ',
    opening_title: 'Bạn đang có bao nhiêu tiền?',
    opening_desc:
        'Số dư hiện tại, để MicroBiz tính đúng tiền đang có. Để trống nếu bằng 0.',
    cash_opening: 'Tiền mặt',
    bank_opening: 'Ngân hàng',
    create_workspace: 'Bắt đầu',

    add: 'Thêm giao dịch',
    income: 'Thu',
    expense: 'Chi',
    transfer: 'Chuyển tiền',
    owner: 'Vốn chủ',
    income_long: 'Khoản thu',
    expense_long: 'Khoản chi',
    amount: 'Số tiền',
    amount_help: 'Có thể gõ 150k, 1,5tr, 2.000.000',
    date: 'Ngày phát sinh',
    paid_on: 'Ngày nhận/trả tiền',
    due_date: 'Hạn thanh toán',
    category: 'Danh mục',
    description: 'Mô tả',
    description_ph: 'VD: Bán hàng ca sáng',
    client: 'Khách hàng / NCC',
    project: 'Dự án',
    none: '— Không —',
    account: 'Tài khoản',
    from_account: 'Từ tài khoản',
    to_account: 'Đến tài khoản',
    received: 'Đã nhận tiền',
    not_received: 'Chưa nhận',
    paid: 'Đã trả',
    not_paid: 'Chưa trả',
    partial: 'Một phần',
    status: 'Trạng thái',
    save: 'Lưu',
    cancel: 'Hủy',
    owner_in: 'Góp thêm vốn',
    owner_out: 'Rút tiền cá nhân',
    owner_note:
        'Tiền chủ rút ra hoặc góp vào không phải doanh thu hay chi phí, nên không làm thay đổi lợi nhuận.',
    transfer_note:
        'Chuyển giữa các tài khoản của bạn không làm thay đổi tổng số dư hay lợi nhuận.',
    pending_note:
        'Được tính vào doanh thu/chi phí ngay; tiền chỉ được cộng/trừ khi bạn ghi nhận thanh toán.',

    all: 'Tất cả',
    open_only: 'Chưa thanh toán',
    search: 'Tìm mô tả, khách hàng, dự án…',
    no_results: 'Chưa có giao dịch nào trong kỳ này',
    no_results_hint: 'Bấm “Thêm giao dịch” để ghi khoản thu hoặc chi đầu tiên.',
    show_voided: 'Hiện giao dịch đã hủy',
    voided: 'Đã hủy',
    overdue: 'Quá hạn',
    details: 'Chi tiết giao dịch',
    record_payment: 'Ghi nhận thanh toán',
    payment_history: 'Lịch sử thanh toán',
    remaining: 'Còn lại',
    paid_so_far: 'Đã thanh toán',
    void_tx: 'Hủy giao dịch',
    void_reason: 'Lý do hủy',
    void_reason_ph: 'VD: Nhập nhầm số tiền',
    void_confirm:
        'Giao dịch và các khoản thanh toán liên quan sẽ bị loại khỏi mọi số liệu. Lịch sử vẫn được lưu trong nhật ký.',
    total_income: 'Tổng thu',
    total_expense: 'Tổng chi',
    accounts: 'Tài khoản tiền',
    read_only: 'Bạn chỉ có quyền xem trong doanh nghiệp này.',
};

export type MsgKey = keyof typeof vi;

const en: Record<MsgKey, string> = {
    nav_transactions: 'Transactions',
    nav_section: 'Business',
    switch_workspace: 'Switch business',
    new_workspace: 'Create a new business',
    profile_small_business: 'Small business',
    profile_freelancer: 'Freelancer / Independent pro',
    profile_solo_entrepreneur: 'Solo entrepreneur',
    profile_small_business_hint:
        'Coffee shop, florist, restaurant, nail salon…',
    profile_freelancer_hint: 'Designer, developer, photographer, consultant…',
    profile_solo_entrepreneur_hint:
        'Online seller, creator, one-person business…',

    onboarding_title: 'Create your business',
    onboarding_desc: 'Takes less than a minute. You can change it later.',
    business_name: 'Business name',
    business_name_ph: 'e.g. Moc Coffee',
    business_type: 'Business type',
    currency: 'Currency',
    timezone: 'Timezone',
    opening_title: 'How much money do you have now?',
    opening_desc:
        'Current balances, so MicroBiz knows your real cash. Leave empty for zero.',
    cash_opening: 'Cash',
    bank_opening: 'Bank',
    create_workspace: 'Get started',

    add: 'Add transaction',
    income: 'Income',
    expense: 'Expense',
    transfer: 'Transfer',
    owner: 'Owner',
    income_long: 'Income',
    expense_long: 'Expense',
    amount: 'Amount',
    amount_help: 'You can type 150k, 1.5m, 2,000,000',
    date: 'Transaction date',
    paid_on: 'Payment date',
    due_date: 'Due date',
    category: 'Category',
    description: 'Description',
    description_ph: 'e.g. Morning sales',
    client: 'Client / Supplier',
    project: 'Project',
    none: '— None —',
    account: 'Account',
    from_account: 'From account',
    to_account: 'To account',
    received: 'Received',
    not_received: 'Pending',
    paid: 'Paid',
    not_paid: 'Unpaid',
    partial: 'Partial',
    status: 'Status',
    save: 'Save',
    cancel: 'Cancel',
    owner_in: 'Owner contribution',
    owner_out: 'Owner withdrawal',
    owner_note:
        'Money the owner takes out or puts in is neither revenue nor expense, so profit does not change.',
    transfer_note:
        'Moving money between your own accounts changes neither total balance nor profit.',
    pending_note:
        'Counts toward revenue/expenses now; cash changes only when you record the payment.',

    all: 'All',
    open_only: 'Unpaid',
    search: 'Search description, client, project…',
    no_results: 'No transactions in this period yet',
    no_results_hint:
        'Click “Add transaction” to record your first income or expense.',
    show_voided: 'Show voided',
    voided: 'Voided',
    overdue: 'Overdue',
    details: 'Transaction details',
    record_payment: 'Record payment',
    payment_history: 'Payment history',
    remaining: 'Remaining',
    paid_so_far: 'Paid so far',
    void_tx: 'Void transaction',
    void_reason: 'Reason',
    void_reason_ph: 'e.g. Wrong amount',
    void_confirm:
        'The transaction and its payments will be excluded from all figures. History stays in the audit log.',
    total_income: 'Total income',
    total_expense: 'Total expenses',
    accounts: 'Money accounts',
    read_only: 'You have view-only access to this business.',
};

const messages: Record<Locale, Record<MsgKey, string>> = { vi, en };

export function useLocale(): Locale {
    const { locale } = usePage().props;
    return locale === 'en' ? 'en' : 'vi';
}

export function useT(): (key: MsgKey) => string {
    const locale = useLocale();
    return (key) => messages[locale][key];
}
