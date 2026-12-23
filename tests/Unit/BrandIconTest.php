<?php

test('the brand icon is a scalable SVG', function (string $filename) {
    $icon = new DOMDocument;

    expect($icon->load(__DIR__.'/../../public/'.$filename))->toBeTrue()
        ->and($icon->documentElement->tagName)->toBe('svg')
        ->and($icon->documentElement->getAttribute('viewBox'))->not->toBeEmpty();
})->with(['authenticator-icon.svg', 'authenticator-icon-light.svg']);
