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

    public function set(Workspace $workspace): void
    {
        $this->workspace = $workspace;
    }

    public function clear(): void
    {
        $this->workspace = null;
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
