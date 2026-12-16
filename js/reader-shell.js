/**
 * HoliBooks - Shared Reader Shell Enhancer
 * Unifies Light/Sepia/Dark theme switchers, font-size steppers,
 * reading progress hairline, and modal/search/bookmark triggers.
 */
(function () {
    'use strict';

    const THEME_LABELS = {
        light: 'Light Linen',
        sepia: 'Warm Sepia',
        dark: 'Obsidian Ink'
    };

    const FONT_SCALE_MIN = 0.85;
    const FONT_SCALE_MAX = 1.35;
    const FONT_SCALE_STEP = 0.08;

    function syncThemeUI() {
        const current = (window.HoliBooks && window.HoliBooks.theme && window.HoliBooks.theme.current) || 'light';

        document.querySelectorAll('[data-theme-choice]').forEach((btn) => {
            const active = btn.dataset.themeChoice === current;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });

        const mobileText = document.getElementById('mobile-theme-text');
        if (mobileText) {
            mobileText.textContent = `Theme: ${THEME_LABELS[current] || 'Light Linen'}`;
        }

        const darkIcon = document.getElementById('theme-icon-dark');
        const lightIcon = document.getElementById('theme-icon-light');
        if (darkIcon && lightIcon) {
            const isDark = current === 'dark';
            darkIcon.style.display = isDark ? 'block' : 'none';
            lightIcon.style.display = isDark ? 'none' : 'block';
        }
    }

    function initThemeSwitcher() {
        document.querySelectorAll('[data-theme-choice]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const choice = btn.dataset.themeChoice;
                if (window.HoliBooks && window.HoliBooks.theme) {
                    window.HoliBooks.theme.set(choice);
                }
            });
        });

        document.addEventListener('holibooks:themechange', syncThemeUI);
        syncThemeUI();
    }

    function initFontStepper() {
        const container = document.getElementById('verses-container');
        const incBtn = document.getElementById('reader-font-increase');
        const decBtn = document.getElementById('reader-font-decrease');
        const mIncBtn = document.getElementById('mobile-reader-font-increase');
        const mDecBtn = document.getElementById('mobile-reader-font-decrease');
        const readout = document.getElementById('reader-font-readout');

        if (!container || (!incBtn && !decBtn && !mIncBtn && !mDecBtn)) return;

        let scale = 1;
        try {
            const saved = parseFloat(localStorage.getItem('holibooks_reader_font_scale'));
            if (Number.isFinite(saved) && saved >= FONT_SCALE_MIN && saved <= FONT_SCALE_MAX) {
                scale = saved;
            }
        } catch {
            scale = 1;
        }

        function applyScale() {
            container.style.setProperty('--reader-font-scale', scale.toFixed(2));
            if (readout) {
                readout.textContent = `${Math.round(scale * 100)}%`;
            }
            try {
                localStorage.setItem('holibooks_reader_font_scale', scale.toFixed(2));
            } catch {
                // Ignore blocked storage
            }
        }

        function step(delta) {
            scale = Math.min(FONT_SCALE_MAX, Math.max(FONT_SCALE_MIN, Number((scale + delta).toFixed(2))));
            applyScale();
        }

        if (incBtn) incBtn.addEventListener('click', () => step(FONT_SCALE_STEP));
        if (decBtn) decBtn.addEventListener('click', () => step(-FONT_SCALE_STEP));
        if (mIncBtn) mIncBtn.addEventListener('click', () => step(FONT_SCALE_STEP));
        if (mDecBtn) mDecBtn.addEventListener('click', () => step(-FONT_SCALE_STEP));

        applyScale();
    }

    function initReadingProgress() {
        const bar = document.getElementById('reading-progress');
        if (!bar || bar.dataset.shellProgress !== 'auto') return;

        const update = () => {
            const scrollTop = window.scrollY || window.pageYOffset || 0;
            const docHeight = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
            const pct = Math.min(100, Math.max(0, (scrollTop / docHeight) * 100));
            bar.style.width = `${pct.toFixed(1)}%`;
        };

        const throttled = window.HoliBooks && typeof window.HoliBooks.throttle === 'function'
            ? window.HoliBooks.throttle(update, 50)
            : update;

        window.addEventListener('scroll', throttled);
        window.addEventListener('resize', throttled);
        update();
    }

    function initQuickTriggers() {
        document.querySelectorAll('[data-open-search]').forEach((btn) => {
            btn.addEventListener('click', () => {
                if (window.globalSearch && typeof window.globalSearch.open === 'function') {
                    window.globalSearch.open();
                }
            });
        });

        document.querySelectorAll('[data-open-bookmarks]').forEach((btn) => {
            btn.addEventListener('click', () => {
                if (window.bookmarkManager && typeof window.bookmarkManager.openDrawer === 'function') {
                    window.bookmarkManager.openDrawer();
                }
            });
        });
    }

    function initReaderShell() {
        initThemeSwitcher();
        initFontStepper();
        initReadingProgress();
        initQuickTriggers();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initReaderShell);
    } else {
        initReaderShell();
    }
})();
