<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Platform administration (the SaaS operator — not a business's own owner/admin).
 * See docs/04-implementation-plan.md, Stage 3b.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            // Only ever set from the server with `php artisan microbiz:admin`.
            $table->boolean('is_platform_admin')->default(false)->after('locale');
            $table->timestamp('suspended_at')->nullable()->after('is_platform_admin');
            $table->string('suspension_reason')->nullable()->after('suspended_at');
        });

        // A business owner lets platform staff look at their figures for a limited time.
        Schema::create('support_access_grants', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('workspace_id')->constrained()->cascadeOnDelete();
            $table->foreignId('granted_by')->constrained('users');
            $table->timestamp('expires_at');
            $table->timestamp('revoked_at')->nullable();
            $table->foreignId('revoked_by')->nullable()->constrained('users');
            $table->timestamps();
            $table->index(['workspace_id', 'expires_at']);
        });

        // Everything platform staff do. Append-only.
        Schema::create('platform_audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('admin_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('action', 40);
            $table->string('subject_type', 40);
            $table->string('subject_id', 40);
            $table->json('meta')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->timestamp('created_at')->useCurrent();
            $table->index(['subject_type', 'subject_id']);
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('platform_audit_logs');
        Schema::dropIfExists('support_access_grants');
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn(['is_platform_admin', 'suspended_at', 'suspension_reason']));
    }
};
