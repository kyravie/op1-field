'use strict';

// Lenis für weiches Scrollen und Sprunglinks.
if (window.Lenis) {
    const wrapper = document.querySelector('.page-content');
    new Lenis({
        wrapper,
        content: wrapper.querySelector('.page-inner'),
        autoRaf: true,
        anchors: true,
        stopInertiaOnNavigate: true,
        respectReducedMotion: true
    });
}
