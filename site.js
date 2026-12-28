'use strict';

// Gespeicherten Farbmodus vor dem Laden der Seite übernehmen.
const html = document.documentElement;
const themeKey = 'teenage-engineering-op1-theme';
try {
    html.dataset.theme = localStorage.getItem(themeKey) || 'light';
} catch {}

document.addEventListener('DOMContentLoaded', () => {
    // Nur das passende Video laden, um Datenvolumen zu sparen.
    const video = document.querySelector('.hero-ascii');
    const mobile = window.matchMedia('(max-width: 900px)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    function updateVideo() {
        if (!video) return;
        video.classList.remove('ready');
        if (reducedMotion.matches) {
            video.pause();
            return;
        }
        const size = mobile.matches ? 'mobile' : 'desktop';
        const theme = html.dataset.theme === 'dark' ? 'dark' : 'light';
        video.src = `assets/ascii-${size}-${theme}.mp4`;
    }
    if (video) {
        video.addEventListener('loadeddata', () => video.classList.add('ready'));
        mobile.addEventListener('change', updateVideo);
        reducedMotion.addEventListener('change', updateVideo);
        updateVideo();
    }

    document.querySelector('#theme').addEventListener('click', () => {
        html.dataset.theme = html.dataset.theme === 'dark' ? 'light' : 'dark';
        try { localStorage.setItem(themeKey, html.dataset.theme); } catch {}
        updateVideo();
    });

    // Das Demo-Formular validiert nur; es versendet keine Nachrichten.
    const contact = document.querySelector('#contact');
    const contactForm = document.querySelector('#contact-form');
    const contactStatus = document.querySelector('#contact-status');
    document.querySelector('#open-contact').addEventListener('click', () => contact.showModal());
    document.querySelector('#close-contact').addEventListener('click', () => contact.close());
    contact.addEventListener('click', event => {
        if (event.target !== contact) return;
        const bounds = contact.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
            event.clientY < bounds.top || event.clientY > bounds.bottom) contact.close();
    });
    contactForm.addEventListener('submit', event => {
        event.preventDefault();
        contactStatus.textContent = 'Form checked. No message was sent.';
    });
    contactForm.addEventListener('input', () => { contactStatus.textContent = ''; });
});
