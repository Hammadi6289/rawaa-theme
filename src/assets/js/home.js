/*
    Falak Theme 2026 — home page behavior: hero slider rotation + dots, and
    the slides' background clips.
    Respects prefers-reduced-motion by not auto-rotating and by leaving every
    background video on its poster.
*/
(function () {
    'use strict';

    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    /* Same "phone" as the <picture> source and the --mobile-only CSS in
       enhanced-slider.twig / app.css, so the three never disagree. */
    var isPhone = window.matchMedia('(max-width: 767px)').matches;

    document.querySelectorAll('.hero-slider').forEach(function (slider) {
        var slides = slider.querySelectorAll('.hero-slider__slide');
        if (!slides.length) return;

        var dotsWrap = slider.querySelector('.hero-slider__dots');
        var current = 0;
        var timer = null;

        /*
         * Each clip ships without a `src`: the template resolves the
         * per-viewport fallbacks (own video → own image → the other
         * viewport's media) into data-hero-src / data-hero-src-mobile, and
         * the pick here is strict — no attribute for this viewport means it
         * shows the <picture> instead, and fetching anyway would pull a file
         * a display:none element never plays. Chosen once: a <source media>
         * on a <video> is evaluated at load and never re-read, so a resize
         * would not swap it either.
         *
         * The phone poster is swapped before the reduced-motion exit on
         * purpose: a visitor who gets no video still gets the portrait still
         * the merchant uploaded for phones.
         */
        slider.querySelectorAll('[data-hero-video]').forEach(function (video) {
            var posterMobile = video.getAttribute('data-hero-poster-mobile');
            if (isPhone && posterMobile) video.setAttribute('poster', posterMobile);

            if (reduceMotion) return;   // poster stays, no download

            var src = isPhone
                ? video.getAttribute('data-hero-src-mobile')
                : video.getAttribute('data-hero-src');
            if (src) video.src = src;
        });

        /*
         * A slide's background clip runs only while that slide is on screen.
         * The other slides are display:none, which hides a <video> but does
         * not stop it, so each one is paused explicitly and only the active
         * one is played (the markup autoplays just the first). Under reduced
         * motion nothing plays: the poster, the slide's own image, stands in.
         *
         * play() returns a promise that rejects when the browser declines
         * (a policy, or a pause that beat it); the poster covers that case,
         * so the rejection is swallowed rather than logged as an error.
         */
        function syncVideos() {
            slides.forEach(function (slide, i) {
                var video = slide.querySelector('.hero-slider__video');
                if (!video) return;

                if (i !== current || reduceMotion) {
                    video.pause();
                    return;
                }

                var playing = video.play();
                if (playing && typeof playing.catch === 'function') playing.catch(function () {});
            });
        }

        function show(index) {
            current = (index + slides.length) % slides.length;

            slides.forEach(function (slide, i) {
                slide.classList.toggle('is-active', i === current);
            });

            if (dotsWrap) {
                dotsWrap.querySelectorAll('.hero-slider__dot').forEach(function (dot, i) {
                    dot.classList.toggle('is-active', i === current);
                });
            }

            syncVideos();
        }

        syncVideos();

        if (slides.length < 2) return;

        if (dotsWrap) {
            dotsWrap.addEventListener('click', function (event) {
                var dot = event.target.closest('[data-slide-to]');
                if (!dot) return;
                show(Number(dot.getAttribute('data-slide-to')));
                restart();
            });
        }

        slider.querySelectorAll('[data-slide-dir]').forEach(function (arrow) {
            arrow.addEventListener('click', function () {
                show(current + Number(arrow.getAttribute('data-slide-dir')));
                restart();
            });
        });

        /*
         * How fast the carousel advances, in milliseconds, or 0 for not at all.
         *
         * Read off the element rather than hard-coded, so the merchant's
         * "Advance slides automatically" switch and its speed actually reach
         * the behaviour. Missing attribute falls back to the old 5s, which is
         * what a slide placed before those settings existed should keep doing.
         *
         * A missing or empty attribute is NOT zero. Number(null) and Number('')
         * are both 0, which would read as "never advance" and silently stop any
         * slider that predates these settings.
         */
        var raw = slider.getAttribute('data-autoplay');
        var delay = raw === null || raw === '' ? 5000 : Number(raw);
        if (!Number.isFinite(delay) || delay < 0) delay = 5000;

        function restart() {
            if (timer) window.clearInterval(timer);
            if (delay === 0) return;
            if (reduceMotion) return;
            timer = window.setInterval(function () { show(current + 1); }, delay);
        }

        restart();
    });
})();


/* ==========================================================================
   Rawaa Home Enhancements: Count-Up Stats, Editorial Mini-Slider & Lookbook
   ========================================================================== */
(function () {
    'use strict';

    /* 1. Animated count-up for store-stats */
    var counters = document.querySelectorAll('[data-count-up]');
    if (counters.length && 'IntersectionObserver' in window) {
        var cio = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                var el = entry.target;
                cio.unobserve(el);
                var raw = (el.getAttribute('data-count-up') || '').trim();
                var m = raw.match(/^([^0-9]*)([0-9]+(?:\.[0-9]+)?)(.*)$/);
                if (!m || raw.indexOf('/') !== -1) return;
                var prefix = m[1], target = parseFloat(m[2]), suffix = m[3];
                var decimals = (m[2].split('.')[1] || '').length;
                var start = performance.now();
                var duration = 900;
                function step(now) {
                    var t = Math.min(1, (now - start) / duration);
                    var eased = 1 - Math.pow(1 - t, 3);
                    var val = (target * eased).toFixed(decimals);
                    el.textContent = prefix + val + suffix;
                    if (t < 1) requestAnimationFrame(step);
                    else el.textContent = raw;
                }
                requestAnimationFrame(step);
            });
        }, { threshold: 0.35 });
        counters.forEach(function (c) { cio.observe(c); });
    }

    /* 2. Editorial banner mini-slider */
    document.querySelectorAll('[data-rawaa-mini-slider]').forEach(function (wrap) {
        var slides = wrap.querySelectorAll('.rawaa-editorial-banner__slide');
        var dots = wrap.parentElement ? wrap.parentElement.querySelectorAll('[data-mini-dot]') : [];
        if (slides.length < 2) return;
        var idx = 0;
        function go(n) {
            idx = (n + slides.length) % slides.length;
            slides.forEach(function (s, i) { s.classList.toggle('is-active', i === idx); });
            dots.forEach(function (d, i) { d.classList.toggle('is-active', i === idx); });
        }
        dots.forEach(function (d) {
            d.addEventListener('click', function () { go(Number(d.getAttribute('data-mini-dot')) || 0); });
        });
        window.setInterval(function () { go(idx + 1); }, 5500);
    });

    /* 3. Lookbook quick-add & add-all-to-cart */
    document.querySelectorAll('[data-rawaa-lookbook]').forEach(function (section) {
        var addBtns = section.querySelectorAll('[data-lookbook-add]');
        addBtns.forEach(function (btn) {
            btn.addEventListener('click', function () {
                var pid = (btn.getAttribute('data-lookbook-add') || '').trim();
                var fallback = btn.getAttribute('data-fallback-href') || '/products';
                if (pid && window.falak && window.falak.cart && typeof window.falak.cart.addItem === 'function') {
                    window.falak.cart.addItem({ product_id: pid, quantity: 1 });
                } else {
                    window.location.href = fallback;
                }
            });
        });

        var addAllBtn = section.querySelector('[data-lookbook-add-all]');
        if (addAllBtn) {
            addAllBtn.addEventListener('click', function () {
                var pids = [];
                addBtns.forEach(function (b) {
                    var id = (b.getAttribute('data-lookbook-add') || '').trim();
                    if (id) pids.push(id);
                });
                if (pids.length && window.falak && window.falak.cart && typeof window.falak.cart.addItem === 'function') {
                    pids.reduce(function (p, id) {
                        return p.then(function () { return window.falak.cart.addItem({ product_id: id, quantity: 1 }); });
                    }, Promise.resolve());
                } else {
                    window.location.href = '/products';
                }
            });
        }
    });
})();


/* 4. Store Branches interactive tab switcher */
(function () {
    'use strict';
    document.querySelectorAll('[data-rawaa-branches]').forEach(function (sec) {
        var tabs = sec.querySelectorAll('[data-branch-tab]');
        var panels = sec.querySelectorAll('[data-branch-panel]');
        tabs.forEach(function (tab) {
            tab.addEventListener('click', function () {
                var idx = tab.getAttribute('data-branch-tab');
                tabs.forEach(function (t) {
                    var active = t.getAttribute('data-branch-tab') === idx;
                    t.classList.toggle('is-active', active);
                    t.setAttribute('aria-selected', active ? 'true' : 'false');
                });
                panels.forEach(function (p) {
                    p.classList.toggle('is-active', p.getAttribute('data-branch-panel') === idx);
                });
            });
        });
    });
})();
