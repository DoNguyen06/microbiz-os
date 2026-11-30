<?php

return [
    'admin' => [
        // Platform admins must have two-factor authentication confirmed to open /admin.
        'require_two_factor' => (bool) env('ADMIN_REQUIRE_2FA', true),
    ],

    'support_access' => [
        // How long a business owner's "let support look" permission lasts.
        'hours' => (int) env('SUPPORT_ACCESS_HOURS', 24),
    ],
];
