<?php

use App\Models\WelcomePageContent;
use Inertia\Testing\AssertableInertia as Assert;

test('welcome page is displayed', function () {
    $this->withoutVite();

    $this->get(route('home'))
        ->assertOk()
        ->assertSee([
            '<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">',
            '<link rel="icon" href="/authenticator-icon-light.svg" type="image/svg+xml" sizes="any">',
            '<link rel="icon" href="/authenticator-icon.svg" type="image/svg+xml" sizes="any" media="(prefers-color-scheme: light)">',
            '<link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180">',
        ], false)
        ->assertInertia(
            fn (Assert $page) => $page
                ->component('welcome')
                ->where('name', config('app.name'))
                ->where('content.hero.line_highlight', 'TOR Forgeries')
                ->where('content.metrics.training_samples', '135K+')
                ->where('content.metrics.f1_score', '0.90')
                ->where('content.about.steps.2.description', 'Each check produces a verdict - Likely Authentic or Suspicious - with a per-region score and graph.')
                ->where('content.thesis.cards.3.label', 'TRAINING SAMPLES')
                ->where('images.logo', '/usep-logo-small.png')
                ->where('images.heroBackground', '/welcome-hero-background.png')
                ->where('images.torPreview', '/welcome-tor-preview.png'),
        );
});

test('welcome page displays stored cms content', function () {
    $this->withoutVite();

    WelcomePageContent::factory()->create([
        'content' => array_replace_recursive(
            WelcomePageContent::defaultContent(),
            [
                'hero' => [
                    'line_highlight' => 'Custom Highlight',
                ],
                'metrics' => [
                    'training_samples' => '999K+',
                ],
            ],
        ),
    ]);

    $this->get(route('home'))
        ->assertOk()
        ->assertInertia(
            fn (Assert $page) => $page
                ->component('welcome')
                ->where('content.hero.line_highlight', 'Custom Highlight')
                ->where('content.metrics.training_samples', '999K+'),
        );
});
