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

/* 5. Dynamic Homepage Blog Feed (fetches live merchant dashboard blogs like Jalawi) */
(function () {
    'use strict';
    var feeds = document.querySelectorAll('[data-blog-home-feed]');
    if (!feeds.length) return;

    var isAr = (document.documentElement.lang || '').indexOf('ar') === 0 || document.documentElement.dir === 'rtl';

    function esc(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function resolveImg(article, fallback) {
        var src = article.featured_image_url || article.featured_image || article.image_url || article.image || article.cover_image || '';
        if (src && typeof src === 'object') src = src.url || src.path || '';
        return src || fallback || '';
    }

    function formatDate(raw) {
        if (!raw) return '';
        var d = new Date(raw);
        if (isNaN(d.getTime())) return String(raw);
        try {
            return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
        } catch (e) {
            return String(raw).slice(0, 10);
        }
    }

    function pickLocalized(article, key) {
        if (isAr && article[key + '_ar']) return article[key + '_ar'];
        if (!isAr && article[key + '_en']) return article[key + '_en'];
        return article[key] || article[key + '_ar'] || article[key + '_en'] || '';
    }

    fetch('/api/storefront/blogs?per_page=12', { headers: { 'Accept': 'application/json' } })
        .then(function (res) { return res.ok ? res.json() : null; })
        .then(function (json) {
            if (!json) return;
            var list = [];
            if (json.data) {
                list = Array.isArray(json.data) ? json.data : (json.data.data || []);
            } else if (Array.isArray(json)) {
                list = json;
            }
            if (!list.length) return;

            feeds.forEach(function (feed) {
                var readMore = feed.getAttribute('data-read-more') || (isAr ? 'قراءة المزيد' : 'Read More');
                var limit = parseInt(feed.getAttribute('data-limit'), 10) || 3;
                var storeName = feed.getAttribute('data-store-name') || '';
                var fallbackImg = feed.getAttribute('data-fallback-img') || '';
                var items = list.slice(0, limit);

                feed.innerHTML = items.map(function (article, index) {
                    var url = '/blogs/' + encodeURIComponent(article.slug || article.id);
                    var imgUrl = resolveImg(article, fallbackImg);
                    var title = esc(pickLocalized(article, 'title'));
                    var excerpt = esc(pickLocalized(article, 'excerpt') || pickLocalized(article, 'summary') || '');
                    var dateStr = esc(formatDate(article.published_at || article.created_at));
                    var author = esc((article.author && (article.author.name || article.author)) || article.author_name || storeName);
                    var tag = esc((article.category && (isAr ? (article.category.name_ar || article.category.name) : (article.category.name || article.category.name_ar))) || article.tag || '');

                    return '<article class="rawaa-blog-card is-revealed" style="--reveal-delay: ' + (60 + index * 90) + 'ms;">' +
                        '<a class="rawaa-blog-card__media" href="' + url + '" tabindex="-1">' +
                            (imgUrl ? '<img src="' + esc(imgUrl) + '" alt="' + title + '" loading="lazy">' : '') +
                        '</a>' +
                        '<div class="rawaa-blog-card__body">' +
                            '<div class="rawaa-blog-card__meta">' +
                                (dateStr ? '<span>' + dateStr + '</span>' : '') +
                                (author ? '<span class="rawaa-blog-card__author"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M5 20c0-3.5 3.1-6 7-6s7 2.5 7 6"/></svg><span>' + author + '</span></span>' : '') +
                            '</div>' +
                            '<h3 class="rawaa-blog-card__title" data-falak-part="article_title"><a href="' + url + '">' + title + '</a></h3>' +
                            (excerpt ? '<p class="rawaa-blog-card__excerpt">' + excerpt + '</p>' : '') +
                            '<a class="rawaa-blog-card__more" data-falak-part="read_more" href="' + url + '">' + esc(readMore) + '</a>' +
                            (tag ? '<div class="rawaa-blog-card__tag"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><circle cx="7" cy="7" r="1.2"/></svg><span>' + tag + '</span></div>' : '') +
                        '</div>' +
                    '</article>';
                }).join('');
            });
        })
        .catch(function (err) {
            if (window.console && console.warn) console.warn('[Rawaa Blog] Home feed fallback:', err);
        });
})();

/* 6. Dynamic Products Catalog (fetches live store products & prices via Falak SDK) */
(function () {
    'use strict';
    var grids = document.querySelectorAll('[data-price-catalog-feed]');
    if (!grids.length) return;

    var isAr = (document.documentElement.lang || '').indexOf('ar') === 0 || document.documentElement.dir === 'rtl';

    function esc(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function stripHtml(html) {
        return String(html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    }

    function formatPrice(p, fallbackCurrency) {
        var mapped = p.price_cents === undefined && p.price_amount !== undefined;
        var base = mapped
            ? Number(p.compare_at_amount != null ? p.compare_at_amount : (p.price_amount != null ? p.price_amount : 0))
            : Number(p.price_cents != null ? p.price_cents : (p.price != null ? p.price : 0));
        var disc = mapped
            ? (p.compare_at_amount ? Number(p.price_amount != null ? p.price_amount : 0) : 0)
            : Number(p.discount_price_cents != null ? p.discount_price_cents : 0);
        var effective = (disc > 0 && disc < base) ? disc : base;
        if (!isFinite(effective)) return '';
        if (window.falak && typeof window.falak.money === 'function') {
            try { return window.falak.money(effective, p.currency || undefined); } catch (e) {}
        }
        return effective.toFixed(2) + (fallbackCurrency ? ' ' + fallbackCurrency : '');
    }

    function hydrateCatalogs() {
        if (!window.falak || !window.falak.product || typeof window.falak.product.fetch !== 'function') return;

        grids.forEach(function (grid) {
            var source = grid.getAttribute('data-source') || 'latest';
            var limit = parseInt(grid.getAttribute('data-limit'), 10) || 8;
            var catId = grid.getAttribute('data-category') || '';
            var currency = grid.getAttribute('data-currency') || '';
            var fallbackImg = grid.getAttribute('data-fallback-img') || '';

            var query = { limit: limit, page: 1 };
            if (source === 'bestseller') query.sort = 'best_selling';
            else if (source === 'featured') query.sort = 'top_rated';
            else if (source === 'category' && catId) query.category = catId;

            window.falak.product.fetch(query)
                .then(function (result) {
                    var list = (result && (result.products || result.data)) || (Array.isArray(result) ? result : []);
                    if (!list.length) return;

                    grid.innerHTML = list.slice(0, limit).map(function (p, i) {
                        var href = (window.falak.url && typeof window.falak.url.product === 'function')
                            ? window.falak.url.product(p.id)
                            : ('/product/' + encodeURIComponent(p.id));
                        var name = esc((isAr && p.name_ar) ? p.name_ar : (p.name || p.name_ar || ''));
                        var rawDesc = (isAr && p.short_description_ar) ? p.short_description_ar
                            : (p.short_description || (isAr && p.description_ar ? p.description_ar : p.description) || '');
                        var desc = esc(stripHtml(rawDesc).slice(0, 95));
                        var img = p.image_path || p.image || (p.images && p.images[0] && (p.images[0].url || p.images[0].image_path)) || fallbackImg;
                        var priceStr = esc(formatPrice(p, currency));

                        return '<a class="rawaa-catalog__row is-revealed" href="' + esc(href) + '" style="--reveal-delay: ' + (40 + (i % 8) * 45) + 'ms;">' +
                            '<div class="rawaa-catalog__thumb">' +
                                (img ? '<img src="' + esc(img) + '" alt="' + name + '" loading="lazy">' : '') +
                            '</div>' +
                            '<div class="rawaa-catalog__body">' +
                                '<div class="rawaa-catalog__top">' +
                                    '<h3 class="rawaa-catalog__name">' + name + '</h3>' +
                                    '<span class="rawaa-catalog__leader" aria-hidden="true"></span>' +
                                    (priceStr ? '<span class="rawaa-catalog__price">' + priceStr + '</span>' : '') +
                                '</div>' +
                                (desc ? '<p class="rawaa-catalog__desc">' + desc + '</p>' : '') +
                            '</div>' +
                        '</a>';
                    }).join('');
                })
                .catch(function (err) {
                    if (window.console && console.warn) console.warn('[Rawaa Catalog] Live products fallback:', err);
                });
        });
    }

    function whenSdk(fn) {
        if (window.falak && typeof window.falak.onReady === 'function') {
            window.falak.onReady().then(fn);
            return;
        }
        var ran = false;
        function tryRun() {
            if (ran) return;
            if (window.falak && typeof window.falak.onReady === 'function') {
                ran = true;
                window.falak.onReady().then(fn);
            }
        }
        window.addEventListener('load', tryRun);
        window.addEventListener('falak::ready', tryRun);
        var attempts = 0;
        var timer = window.setInterval(function () {
            attempts++;
            if (ran || attempts > 40) { window.clearInterval(timer); return; }
            tryRun();
        }, 150);
    }

    whenSdk(hydrateCatalogs);
})();

/* 7. Dynamic Photo Grid / Shop by Category (aligned with Jalawi — pulls live store categories & images) */
(function () {
    'use strict';
    var autoGrids = document.querySelectorAll('[data-rawaa-catcards]');
    var pickedCards = document.querySelectorAll('[data-rawaa-catcards-picked] .rawaa-catcard[data-category-id]');
    if (!autoGrids.length && !pickedCards.length) return;

    var isAr = (document.documentElement.lang || '').indexOf('ar') === 0 || document.documentElement.dir === 'rtl';

    function esc(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function catImage(cat) {
        var raw = cat.image_url || cat.image || cat.image_path || cat.thumbnail || '';
        if (raw && typeof raw === 'object') raw = raw.url || raw.path || '';
        return String(raw || '').trim();
    }

    function catName(cat) {
        return (isAr && cat.name_ar) ? cat.name_ar : (cat.name || cat.name_ar || '');
    }

    function whenSdk(fn) {
        if (window.falak && typeof window.falak.onReady === 'function') {
            window.falak.onReady().then(fn);
            return;
        }
        var ran = false;
        function tryRun() {
            if (ran) return;
            if (window.falak && typeof window.falak.onReady === 'function') {
                ran = true;
                window.falak.onReady().then(fn);
            }
        }
        window.addEventListener('load', tryRun);
        window.addEventListener('falak::ready', tryRun);
        var attempts = 0;
        var timer = window.setInterval(function () {
            attempts++;
            if (ran || attempts > 40) { window.clearInterval(timer); return; }
            tryRun();
        }, 150);
    }

    function hydrateCatCards() {
        if (!window.falak || !window.falak.product || typeof window.falak.product.categories !== 'function') return;

        window.falak.product.categories()
            .then(function (res) {
                var raw = (res && res.data) ? res.data : (res && res.categories ? res.categories : res);
                var list = Array.isArray(raw) ? raw : [];
                if (!list.length) return;

                /* Index all categories (including children) for picked cards */
                var byId = {};
                (function walk(arr) {
                    arr.forEach(function (c) {
                        byId[String(c.id)] = c;
                        if (Array.isArray(c.children)) walk(c.children);
                    });
                })(list);

                pickedCards.forEach(function (card) {
                    var c = byId[card.getAttribute('data-category-id')];
                    if (!c) return;
                    card.href = '/products?category_id[]=' + encodeURIComponent(c.id);
                    var nameEl = card.querySelector('[data-cat-name]');
                    if (nameEl && !nameEl.hasAttribute('data-custom')) nameEl.textContent = catName(c);
                    var imgEl = card.querySelector('[data-cat-image]');
                    var liveImg = catImage(c);
                    if (imgEl && !imgEl.hasAttribute('data-custom') && liveImg) {
                        imgEl.src = liveImg;
                        imgEl.alt = catName(c);
                    }
                });

                /* Auto-populated grids: use top-level root categories (like Jalawi) */
                var roots = list.filter(function (c) { return c.parent_id === null || c.parent_id === undefined; });
                var shownBase = roots.length ? roots : list;

                autoGrids.forEach(function (grid) {
                    var limit = parseInt(grid.getAttribute('data-limit'), 10) || 5;
                    var fallbacks = (grid.getAttribute('data-fallbacks') || '').split('|').filter(Boolean);
                    var items = shownBase.slice(0, limit);

                    grid.innerHTML = items.map(function (cat, i) {
                        var href = '/products?category_id[]=' + encodeURIComponent(cat.id);
                        var name = esc(catName(cat));
                        var fb = fallbacks.length ? fallbacks[i % fallbacks.length] : '';
                        var img = catImage(cat) || fb;

                        return '<a class="rawaa-catcard" href="' + href + '">' +
                            '<div class="rawaa-catcard__media">' +
                                (img ? '<img src="' + esc(img) + '" alt="' + name + '" loading="lazy"' + (fb && img !== fb ? ' onerror="this.onerror=null;this.src=\'' + esc(fb) + '\'"' : '') + '>' : '') +
                            '</div>' +
                            '<div class="rawaa-catcard__foot">' +
                                '<span class="rawaa-catcard__name">' + name + '</span>' +
                                '<svg class="rawaa-catcard__arrow" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>' +
                            '</div>' +
                        '</a>';
                    }).join('');
                });
            })
            .catch(function (err) {
                if (window.console && console.warn) console.warn('[Rawaa PhotoGrid] Fallback:', err);
            });
    }

    whenSdk(hydrateCatCards);
})();
