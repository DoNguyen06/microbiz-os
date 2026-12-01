<?php

// The app is installable: manifest, icons, offline page and service worker are in place and linked.

it('links the web app manifest and theme colour', function () {
    $this->get('/')->assertOk()
        ->assertSee('<link rel="manifest" href="/manifest.webmanifest">', false)
        ->assertSee('<meta name="theme-color" content="#0f766e">', false);
});

it('ships a valid manifest whose icons exist', function () {
    $manifest = json_decode((string) file_get_contents(public_path('manifest.webmanifest')), true, flags: JSON_THROW_ON_ERROR);

    expect($manifest)->toMatchArray(['short_name' => 'MicroBiz', 'display' => 'standalone', 'start_url' => '/dashboard', 'lang' => 'vi']);
    $sizes = [];
    foreach ($manifest['icons'] as $icon) {
        $path = public_path(ltrim($icon['src'], '/'));
        expect($path)->toBeFile();
        [$w, $h] = getimagesize($path);
        expect("{$w}x{$h}")->toBe($icon['sizes']);
        $sizes[] = $icon['sizes'].($icon['purpose'] ?? '');
    }
    expect($sizes)->toContain('192x192', '512x512', '512x512maskable');
});

it('has an offline page and a service worker that never caches live data', function () {
    expect(public_path('offline.html'))->toBeFile();
    $sw = (string) file_get_contents(public_path('sw.js'));

    expect($sw)->toContain("request.method !== 'GET'")
        ->toContain("request.headers.get('X-Inertia')")
        ->toContain("caches.match('/offline.html')");
});
