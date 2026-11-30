<?php

return [
    'errors' => [
        'invalid_amount' => 'Invalid amount. Examples: 150k, 1.5m, 2,000,000',
        'overpayment' => 'More than the remaining amount.',
        'invalid_date' => 'Invalid date.',
        'invalid_category' => 'Choose a matching category.',
        'unknown_account' => 'Choose an account.',
        'currency_mismatch' => 'This account uses a different currency.',
        'same_account' => 'The two accounts must differ.',
        'unknown_contact' => 'Client not found.',
        'unknown_project' => 'Project not found.',
        'unknown_transaction' => 'Transaction not found.',
    ],
    'toasts' => [
        'saved' => 'Saved',
        'payment_recorded' => 'Payment recorded',
        'voided' => 'Transaction voided',
    ],
    'attributes' => [
        'business_name' => 'business name',
        'profile' => 'business type',
        'currency' => 'currency',
        'timezone' => 'timezone',
        'amount' => 'amount',
        'date' => 'date',
        'paid_on' => 'payment date',
        'due_date' => 'due date',
        'category_id' => 'category',
        'account_id' => 'account',
        'to_account_id' => 'destination account',
        'description' => 'description',
        'reason' => 'reason',
    ],
];
