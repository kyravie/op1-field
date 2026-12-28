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
        document.querySelectorAll('.scroll[href^="#"]').forEach(link => {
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

    const canvas = document.querySelector('.hero-ascii');
    const context = canvas?.getContext('2d');
    if (context) startAscii(canvas, context, wrapper, reducedMotion);

    const stage = document.querySelector('.play-stage');
    if (stage) {
        const hero = stage.parentElement;
        const resizeStage = new ResizeObserver(([entry]) => {
            const height = stage.offsetHeight;
            if (!height) return;
            const zoom = Math.min(1, Math.max(0.01, (entry.contentRect.height - 8) / height));
            stage.style.zoom = zoom.toFixed(4);
        });
        resizeStage.observe(hero);
        document.fonts.ready.then(() => {
            resizeStage.unobserve(hero);
            resizeStage.observe(hero);
        });
    }
}

function startAscii(canvas, context, wrapper, reducedMotion) {
    const glyphs = ' .:-=+*#';
    const markers = ['54-21', '84', '3213', '01', '6'];
    let width = 0;
    let height = 0;
    let cellWidth = 0;
    let cellHeight = 0;
    let visible = false;
    let phase = 0;
    let frame = 0;
    let previousTime = 0;

    function drawAscii() {
        const columns = Math.ceil(width / cellWidth);
        const rows = Math.ceil(height / cellHeight);
        const scrollPhase = reducedMotion.matches ? 0 : wrapper.scrollTop * 0.012;
        const time = phase + scrollPhase;

        context.clearRect(0, 0, width, height);
        for (let row = 0; row < rows; row += 1) {
            const y = row * 0.27;
            let line = '';
            for (let column = 0; column < columns; column += 1) {
                const x = column * 0.07;
                const wave = Math.sin(x - time) + Math.sin(x * 0.47 + time * 0.65);
                const ridge = Math.sin(y + wave * 0.8 - time * 0.7);
                const scan = Math.sin(x * 1.9 + y * 1.8 + time * 1.5);
                const density = Math.max(0, ridge * 0.7 + scan * 0.3);
                const index = Math.floor(density * (glyphs.length - 1));
                line += glyphs[index];
            }
            if (row % 4 === 1) {
                const marker = markers[Math.floor(row / 4) % markers.length];
                const start = (row * 13 + 7) % Math.max(1, columns - marker.length);
                line = line.slice(0, start) + marker + line.slice(start + marker.length);
            }
            context.fillText(line, 0, row * cellHeight);
        }
    }

    function resize() {
        const bounds = canvas.getBoundingClientRect();
        width = Math.round(bounds.width);
        height = Math.round(bounds.height);
        if (!width || !height) return;
        const scale = Math.min(window.devicePixelRatio || 1, 2);
        const fontSize = width < 700 ? 9 : 11;
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
        context.setTransform(scale, 0, 0, scale, 0, 0);
        context.font = `${fontSize}px monospace`;
        context.fillStyle = '#808080';
        context.textBaseline = 'top';
        cellWidth = context.measureText('0').width;
        cellHeight = fontSize * 1.45;
        drawAscii();
        canvas.dataset.ready = '';
    }

    function animateAscii(time) {
        frame = 0;
        if (!visible || reducedMotion.matches || document.hidden) return;
        if (!previousTime || time - previousTime >= 1000 / 24) {
            phase += previousTime ? Math.min(time - previousTime, 60) * 0.0024 : 0;
            drawAscii();
            previousTime = time;
        }
        frame = requestAnimationFrame(animateAscii);
    }

    function resumeAnimation() {
        if (frame || !visible || reducedMotion.matches || document.hidden) return;
        previousTime = 0;
        frame = requestAnimationFrame(animateAscii);
    }

    new ResizeObserver(resize).observe(canvas);
    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        resumeAnimation();
    }, {root: wrapper}).observe(canvas);
    document.addEventListener('visibilitychange', resumeAnimation);
    reducedMotion.addEventListener('change', () => {
        if (reducedMotion.matches) phase = 0;
        if (width && height) drawAscii();
        resumeAnimation();
    });
}
