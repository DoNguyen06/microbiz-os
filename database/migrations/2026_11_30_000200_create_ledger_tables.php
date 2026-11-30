<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Ledger: money accounts, categories, contacts, projects, transactions (economic events)
 * and cash movements (real money in/out). See docs/02-architecture.md §3.
 *
 * Money = BIGINT minor units, always > 0 (direction lives in kind/direction).
 * Business dates = DATE in the workspace's local timezone.
 * Every child row references its parent through (workspace_id, id) so the database itself
 * rejects cross-tenant links.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('accounts', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('workspace_id')->constrained()->cascadeOnDelete();
            $table->string('name', 80);
            $table->string('type', 20);
            $table->char('currency', 3);
            $table->bigInteger('opening_balance_minor')->default(0);
            $table->date('opening_balance_date');
            $table->timestamp('archived_at')->nullable();
            $table->timestamps();
            $table->unique(['workspace_id', 'id']);
        });

        Schema::create('categories', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('workspace_id')->constrained()->cascadeOnDelete();
            $table->string('kind', 10);
            $table->string('code', 40)->nullable();
            $table->string('name', 80);
            $table->string('color', 9)->nullable();
            $table->boolean('is_system')->default(false);
            $table->timestamp('archived_at')->nullable();
            $table->timestamps();
            $table->unique(['workspace_id', 'id']);
            $table->unique(['workspace_id', 'kind', 'name']);
        });

        Schema::create('contacts', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('workspace_id')->constrained()->cascadeOnDelete();
            $table->string('kind', 10)->default('client');
            $table->string('name', 120);
            $table->string('email')->nullable();
            $table->string('phone', 30)->nullable();
            $table->text('notes')->nullable();
            $table->timestamp('archived_at')->nullable();
            $table->timestamps();
            $table->unique(['workspace_id', 'id']);
        });

        Schema::create('projects', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('workspace_id')->constrained()->cascadeOnDelete();
            $table->ulid('contact_id')->nullable();
            $table->string('name', 120);
            $table->string('status', 12)->default('active');
            $table->bigInteger('budget_minor')->nullable();
            $table->char('currency', 3);
            $table->date('starts_on')->nullable();
            $table->date('ends_on')->nullable();
            $table->timestamps();
            $table->unique(['workspace_id', 'id']);
            $table->foreign(['workspace_id', 'contact_id'])->references(['workspace_id', 'id'])->on('contacts');
        });

        Schema::create('transactions', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('workspace_id')->constrained()->cascadeOnDelete();
            $table->string('kind', 10);
            $table->bigInteger('amount_minor');
            $table->char('currency', 3);
            $table->date('transaction_date');
            $table->date('due_date')->nullable();
            $table->string('payment_status', 10)->default('unpaid');
            $table->ulid('category_id');
            $table->ulid('contact_id')->nullable();
            $table->ulid('project_id')->nullable();
            $table->string('description')->nullable();
            $table->string('reference', 80)->nullable();
            $table->timestamp('voided_at')->nullable();
            $table->string('void_reason')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['workspace_id', 'id']);
            $table->foreign(['workspace_id', 'category_id'])->references(['workspace_id', 'id'])->on('categories');
            $table->foreign(['workspace_id', 'contact_id'])->references(['workspace_id', 'id'])->on('contacts');
            $table->foreign(['workspace_id', 'project_id'])->references(['workspace_id', 'id'])->on('projects');
            $table->index(['workspace_id', 'transaction_date']);
            $table->index(['workspace_id', 'project_id']);
        });

        Schema::create('cash_movements', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('workspace_id')->constrained()->cascadeOnDelete();
            $table->ulid('account_id');
            $table->string('direction', 3);
            $table->string('kind', 24);
            $table->bigInteger('amount_minor');
            $table->char('currency', 3);
            $table->date('occurred_on');
            $table->ulid('transaction_id')->nullable();
            $table->ulid('transfer_id')->nullable();
            $table->string('description')->nullable();
            $table->timestamp('voided_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->foreign(['workspace_id', 'account_id'])->references(['workspace_id', 'id'])->on('accounts');
            $table->foreign(['workspace_id', 'transaction_id'])->references(['workspace_id', 'id'])->on('transactions');
            $table->index(['workspace_id', 'occurred_on']);
            $table->index(['account_id', 'occurred_on']);
            $table->index('transaction_id');
            $table->index('transfer_id');
        });

        if (DB::getDriverName() === 'pgsql') {
            foreach ([
                "ALTER TABLE accounts ADD CONSTRAINT accounts_type_check CHECK (type IN ('cash','bank','ewallet','other'))",
                "ALTER TABLE categories ADD CONSTRAINT categories_kind_check CHECK (kind IN ('income','expense'))",
                "ALTER TABLE contacts ADD CONSTRAINT contacts_kind_check CHECK (kind IN ('client','supplier','both'))",
                "ALTER TABLE projects ADD CONSTRAINT projects_status_check CHECK (status IN ('planned','active','completed','cancelled'))",
                'ALTER TABLE projects ADD CONSTRAINT projects_budget_check CHECK (budget_minor IS NULL OR budget_minor >= 0)',
                "ALTER TABLE transactions ADD CONSTRAINT transactions_kind_check CHECK (kind IN ('income','expense'))",
                'ALTER TABLE transactions ADD CONSTRAINT transactions_amount_check CHECK (amount_minor > 0)',
                "ALTER TABLE transactions ADD CONSTRAINT transactions_status_check CHECK (payment_status IN ('unpaid','partial','paid'))",
                "ALTER TABLE cash_movements ADD CONSTRAINT cash_movements_direction_check CHECK (direction IN ('in','out'))",
                "ALTER TABLE cash_movements ADD CONSTRAINT cash_movements_kind_check CHECK (kind IN ('transaction_payment','transfer','owner_contribution','owner_withdrawal','adjustment'))",
                'ALTER TABLE cash_movements ADD CONSTRAINT cash_movements_amount_check CHECK (amount_minor > 0)',
                "ALTER TABLE cash_movements ADD CONSTRAINT cash_movements_payment_link_check CHECK ((kind = 'transaction_payment') = (transaction_id IS NOT NULL))",
                "ALTER TABLE cash_movements ADD CONSTRAINT cash_movements_transfer_link_check CHECK ((kind = 'transfer') = (transfer_id IS NOT NULL))",
                "CREATE INDEX transactions_open_idx ON transactions (workspace_id, kind) WHERE voided_at IS NULL AND payment_status <> 'paid'",
            ] as $sql) {
                DB::statement($sql);
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('cash_movements');
        Schema::dropIfExists('transactions');
        Schema::dropIfExists('projects');
        Schema::dropIfExists('contacts');
        Schema::dropIfExists('categories');
        Schema::dropIfExists('accounts');
    }
};
