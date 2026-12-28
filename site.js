'use strict';

// Load the saved theme
const html = document.documentElement;
const themeKey = 'teenage-engineering-op1-theme';
try {
    if (localStorage.getItem(themeKey) === 'dark') html.dataset.theme = 'dark';
} catch {
    // The light theme still works without browser storage.
}

document.addEventListener('DOMContentLoaded', () => {
    const themeButton = document.querySelector('#theme');
    themeButton.addEventListener('click', () => {
        html.dataset.theme = html.dataset.theme === 'dark' ? 'light' : 'dark';
        try { localStorage.setItem(themeKey, html.dataset.theme); } catch {}
    });

    // Contact form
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
