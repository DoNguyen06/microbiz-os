<?php

namespace App\Modules\Workspace;

enum BusinessProfile: string
{
    case SmallBusiness = 'small_business';
    case Freelancer = 'freelancer';
    case SoloEntrepreneur = 'solo_entrepreneur';

    /**
     * Default income categories per profile: [code, vi, en].
     *
     * @return list<array{0: string, 1: string, 2: string}>
     */
    public function defaultIncomeCategories(): array
    {
        return match ($this) {
            self::SmallBusiness => [['sales', 'Bán hàng', 'Sales'], ['service', 'Dịch vụ', 'Services'], ['other', 'Thu khác', 'Other income']],
            self::Freelancer => [['project_fee', 'Phí dự án', 'Project fees'], ['retainer', 'Retainer hằng tháng', 'Monthly retainer'], ['other', 'Thu khác', 'Other income']],
            self::SoloEntrepreneur => [['online_sales', 'Bán hàng online', 'Online sales'], ['commission', 'Hoa hồng / Affiliate', 'Commission / Affiliate'], ['other', 'Thu khác', 'Other income']],
        };
    }

    /** @return list<array{0: string, 1: string, 2: string}> */
    public static function defaultExpenseCategories(): array
    {
        return [
            ['rent', 'Thuê mặt bằng', 'Rent'],
            ['salary', 'Lương', 'Salary'],
            ['supplies', 'Nguyên vật liệu', 'Supplies'],
            ['software', 'Phần mềm', 'Software'],
            ['transport', 'Đi lại', 'Transportation'],
            ['marketing', 'Marketing', 'Marketing'],
            ['utilities', 'Điện, nước, Internet', 'Utilities'],
            ['contractor', 'Thuê ngoài / CTV', 'Contractors'],
            ['other', 'Khác', 'Other'],
        ];
    }
}
