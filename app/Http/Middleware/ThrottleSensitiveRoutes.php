<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Symfony\Component\HttpFoundation\Response;

/**
 * Rate limits for Fortify routes that send email or create accounts. Fortify only
 * throttles login and two-factor out of the box; without this, these endpoints could be used
 * to spam inboxes or mass-register accounts.
 */
class ThrottleSensitiveRoutes
{
    /** route name => [max attempts per minute, key] */
    private const LIMITS = [
        'register.store' => [5, 'ip'],
        'password.email' => [5, 'ip+email'],
        'password.update' => [5, 'ip'],
        'verification.send' => [3, 'user'],
    ];

    public function handle(Request $request, Closure $next): Response
    {
        $name = $request->route()?->getName();
        if (! $request->isMethod('POST') || ! isset(self::LIMITS[$name])) {
            return $next($request);
        }

        [$max, $by] = self::LIMITS[$name];
        $key = 'sensitive:'.$name.':'.match ($by) {
            'user' => (string) ($request->user()?->getKey() ?? $request->ip()),
            'ip+email' => $request->ip().'|'.mb_strtolower((string) $request->input('email')),
            default => (string) $request->ip(),
        };

        if (RateLimiter::tooManyAttempts($key, $max)) {
            throw new ThrottleRequestsException(__('auth.throttle', ['seconds' => RateLimiter::availableIn($key)]), null, [
                'Retry-After' => RateLimiter::availableIn($key),
            ]);
        }
        RateLimiter::hit($key, 60);

        return $next($request);
    }
}
