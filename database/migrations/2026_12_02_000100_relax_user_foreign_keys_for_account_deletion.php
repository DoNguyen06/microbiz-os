<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Support-access grants must outlive the person who granted/revoked them
 * (the business's audit trail keeps the history), so those references become nullable.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('support_access_grants', function (Blueprint $table) {
            $table->dropForeign(['granted_by']);
            $table->dropForeign(['revoked_by']);
        });
        Schema::table('support_access_grants', function (Blueprint $table) {
            $table->foreignId('granted_by')->nullable()->change();
            $table->foreign('granted_by')->references('id')->on('users')->nullOnDelete();
            $table->foreign('revoked_by')->references('id')->on('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('support_access_grants', function (Blueprint $table) {
            $table->dropForeign(['granted_by']);
            $table->dropForeign(['revoked_by']);
        });
        Schema::table('support_access_grants', function (Blueprint $table) {
            $table->foreign('granted_by')->references('id')->on('users');
            $table->foreign('revoked_by')->references('id')->on('users');
        });
    }
};
