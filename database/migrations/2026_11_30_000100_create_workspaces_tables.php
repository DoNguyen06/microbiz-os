<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('locale', 5)->default('vi')->after('password');
        });

        Schema::create('workspaces', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->string('slug', 60)->unique();
            $table->string('name', 120);
            $table->string('business_profile', 30);
            $table->char('base_currency', 3)->default('VND');
            $table->string('timezone', 64)->default('Asia/Ho_Chi_Minh');
            $table->string('locale', 5)->default('vi');
            $table->unsignedTinyInteger('week_starts_on')->default(1);
            $table->foreignId('owner_id')->constrained('users');
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('workspace_members', function (Blueprint $table) {
            $table->foreignUlid('workspace_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('role', 20);
            $table->timestamp('joined_at')->useCurrent();
            $table->primary(['workspace_id', 'user_id']);
            $table->index('user_id');
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement("ALTER TABLE workspaces ADD CONSTRAINT workspaces_profile_check CHECK (business_profile IN ('small_business','freelancer','solo_entrepreneur'))");
            DB::statement('ALTER TABLE workspaces ADD CONSTRAINT workspaces_week_check CHECK (week_starts_on BETWEEN 0 AND 6)');
            DB::statement("ALTER TABLE workspace_members ADD CONSTRAINT workspace_members_role_check CHECK (role IN ('owner','admin','member','viewer'))");
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('workspace_members');
        Schema::dropIfExists('workspaces');
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('locale'));
    }
};
