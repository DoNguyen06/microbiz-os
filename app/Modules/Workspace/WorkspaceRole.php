<?php

namespace App\Modules\Workspace;

enum WorkspaceRole: string
{
    case Owner = 'owner';
    case Admin = 'admin';
    case Member = 'member';
    case Viewer = 'viewer';

    public function canWriteFinancialData(): bool
    {
        return $this !== self::Viewer;
    }

    public function canManageWorkspace(): bool
    {
        return $this === self::Owner || $this === self::Admin;
    }
}
