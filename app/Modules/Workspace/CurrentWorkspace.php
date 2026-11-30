<?php

namespace App\Modules\Workspace;

use App\Modules\Workspace\Models\Workspace;
use LogicException;

/**
 * The tenant the current request (or job / test) is acting in.
 * Registered as a scoped singleton, so it resets between requests and queued jobs.
 * Tenant-owned models refuse to query when it is not set (fail closed).
 */
final class CurrentWorkspace
{
    private ?Workspace $workspace = null;

    /** Role of the acting user in this workspace (null for system contexts such as jobs/tests). */
    private ?WorkspaceRole $role = null;

    public function set(Workspace $workspace, ?WorkspaceRole $role = null): void
    {
        $this->workspace = $workspace;
        $this->role = $role;
    }

    public function clear(): void
    {
        $this->workspace = null;
        $this->role = null;
    }

    public function role(): ?WorkspaceRole
    {
        return $this->role;
    }

    public function has(): bool
    {
        return $this->workspace !== null;
    }

    public function get(): Workspace
    {
        return $this->workspace ?? throw new LogicException('No current workspace: tenant-owned data cannot be accessed without one.');
    }

    public function id(): string
    {
        return $this->get()->id;
    }

    /**
     * Run a callback inside another workspace, then restore the previous one.
     *
     * @template T
     *
     * @param  callable(): T  $callback
     * @return T
     */
    public function runAs(Workspace $workspace, callable $callback): mixed
    {
        $previous = $this->workspace;
        $this->workspace = $workspace;
        try {
            return $callback();
        } finally {
            $this->workspace = $previous;
        }
    }
}
