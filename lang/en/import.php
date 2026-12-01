<?php

return [
    'done' => '{0} No rows were imported|{1} Imported :count transaction|[2,*] Imported :count transactions',
    'errors' => [
        'date' => 'Invalid date: ":value" (use 2026-11-25 or 25/11/2026)',
        'type' => 'Invalid type: ":value" (use "income" or "expense")',
        'amount' => 'Invalid amount: ":value"',
        'category' => 'The business has no matching category',
        'account' => 'The business has no money account',
    ],
    'warnings' => [
        'category' => 'No category ":value" — using ":used"',
        'account' => 'No account ":value" — using ":used"',
        'due_date' => 'Ignored invalid due date ":value"',
        'client' => 'Client ":value" not found — left empty',
        'project' => 'Project ":value" not found — left empty',
    ],
];
