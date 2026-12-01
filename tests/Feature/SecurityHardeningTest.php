<?php

use App\Models\User;
use Illuminate\Support\Facades\Notification;

it('sends baseline security headers on every response', function () {
    $response = $this->get('/');

    $response->assertOk()
        ->assertHeader('X-Content-Type-Options', 'nosniff')
        ->assertHeader('X-Frame-Options', 'DENY')
        ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    expect($response->headers->get('Content-Security-Policy'))->toContain("frame-ancestors 'none'")
        ->and($response->headers->get('Strict-Transport-Security'))->toBeNull(); // only on HTTPS in production
});

it('limits account creation per IP', function () {
    foreach (range(1, 5) as $i) {
        $this->post(route('register.store'), [
            'name' => "Spam {$i}", 'email' => "spam{$i}@example.com", 'password' => 'password-123456', 'password_confirmation' => 'password-123456',
        ]);
        auth()->logout();
    }

    $this->post(route('register.store'), [
        'name' => 'Spam 6', 'email' => 'spam6@example.com', 'password' => 'password-123456', 'password_confirmation' => 'password-123456',
    ])->assertStatus(429);

    expect(User::where('email', 'spam6@example.com')->exists())->toBeFalse();
});

it('limits password reset emails per address', function () {
    Notification::fake();
    $user = User::factory()->create();

    foreach (range(1, 5) as $i) {
        $this->post(route('password.email'), ['email' => $user->email])->assertStatus(302);
    }
    $this->post(route('password.email'), ['email' => $user->email])->assertStatus(429);
});
