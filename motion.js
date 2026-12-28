'use strict';

{
    const wrapper = document.querySelector('.page-content');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const lenis = window.Lenis && new window.Lenis({
        wrapper,
        content: wrapper.querySelector('.page-inner'),
        autoRaf: true,
        respectReducedMotion: true,
        stopInertiaOnNavigate: true
    });

    if (lenis) {
        document.querySelectorAll('.scroll').forEach(link => {
            link.addEventListener('click', event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
                    reducedMotion.matches) return;
                const target = document.getElementById(link.hash.slice(1));
                if (!target) return;
                event.preventDefault();
                if (location.hash !== link.hash) history.pushState(null, '', link.hash);
                target.focus({preventScroll: true});
                lenis.scrollTo(target);
            });
        });
    }
}
