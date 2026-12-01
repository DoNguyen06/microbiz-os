<?php

use App\Models\User;

it('switches the interface language for the signed-in user', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->get(route('profile.edit'))->assertSee('<html lang="vi"', false);

    $this->patch(route('locale.update'), ['locale' => 'en'])->assertRedirect();
    expect($user->fresh()->locale)->toBe('en');
    $this->get(route('profile.edit'))->assertSee('<html lang="en"', false);

    $this->patch(route('locale.update'), ['locale' => 'fr'])->assertSessionHasErrors('locale');
    expect($user->fresh()->locale)->toBe('en');
});

it('shows Vietnamese validation and sign-in messages by default', function () {
    $user = User::factory()->create();

    $this->post(route('login.store'), ['email' => $user->email, 'password' => 'wrong-password'])
        ->assertSessionHasErrors(['email' => 'Email hoặc mật khẩu không đúng.']);
});
