/**
 * GOODFANS H5 · 数字橱窗交互联动
 * 各页通过 data-go / data-back / .tab-bar 完成流程跳转
 */
(function (global) {
    var THEME_KEY = 'h5_settings_theme';
    var mql = null;

    function resolveTheme() {
        if (global.FLDisplayPrefs && typeof global.FLDisplayPrefs.resolveTheme === 'function') {
            var p = global.FLDisplayPrefs.load();
            return global.FLDisplayPrefs.resolveTheme(p.theme);
        }
        var pref = localStorage.getItem(THEME_KEY) || 'dark';
        if (pref === 'system') {
            if (!mql && global.matchMedia) mql = global.matchMedia('(prefers-color-scheme: dark)');
            return mql && mql.matches ? 'dark' : 'light';
        }
        return pref === 'light' ? 'light' : 'dark';
    }

    function applyTheme() {
        var theme = resolveTheme();
        var root = document.documentElement;
        root.setAttribute('data-theme', theme);
        if (document.body) {
            document.body.classList.toggle('light-bg', theme === 'light');
            document.body.classList.toggle('dark-bg', theme !== 'light');
        }
        if (theme === 'light') {
            requestAnimationFrame(function () {
                ensureReadableTextInLightTheme();
                setTimeout(ensureReadableTextInLightTheme, 120);
            });
        } else {
            clearReadableTextFix();
        }
        return theme;
    }

    function parseRgbColor(input) {
        if (!input || input === 'transparent') return null;
        var m = String(input).match(/rgba?\(([^)]+)\)/i);
        if (!m) return null;
        var parts = m[1].split(',').map(function (v) { return parseFloat(v.trim()); });
        if (parts.length < 3) return null;
        return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
    }

    function luminance(c) {
        function chan(v) {
            v = v / 255;
            return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        }
        return 0.2126 * chan(c.r) + 0.7152 * chan(c.g) + 0.0722 * chan(c.b);
    }

    function getEffectiveBackgroundColor(el) {
        var node = el;
        while (node && node !== document.documentElement) {
            var bg = parseRgbColor(global.getComputedStyle(node).backgroundColor);
            if (bg && bg.a > 0.05) return bg;
            node = node.parentElement;
        }
        return parseRgbColor(global.getComputedStyle(document.body || document.documentElement).backgroundColor) || { r: 245, g: 246, b: 251, a: 1 };
    }

    function clearReadableTextFix() {
        document.querySelectorAll('[data-light-text-fixed="1"]').forEach(function (el) {
            el.style.color = '';
            el.removeAttribute('data-light-text-fixed');
        });
    }

    function ensureReadableTextInLightTheme() {
        if (document.documentElement.getAttribute('data-theme') !== 'light') return;
        var selector = 'p,span,div,a,button,label,strong,small,li,h1,h2,h3,h4,h5,h6';
        document.querySelectorAll(selector).forEach(function (el) {
            if (!el || !el.textContent || !el.textContent.trim()) return;
            if (el.children.length && el.textContent.trim().length <= 1) return;
            var cs = global.getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden') return;
            if (el.closest('.num, .cnt, .unread, .badge-num, .create-btn, .st, .btn-primary, .btn-redeem, .btn-r, .wb-go, .gr-note, .g-note, .mf-btns .ok, #redeemOk, .tab-bar, .da-buybar, .home-overlay, .home-sheet, .live-modal-sheet, .creator-search-inline, .tag, .status, .pm-tabs button.active, .pl-filters button, #plModalFilters, #redeemOverlay, #pointsLedgerOverlay, #historyOverlay, #txSupportOverlay, #feedMoreSheet, #liveMoreSheet, #liveShareSheet, .lh-sheet-ovl, .lh-end-ovl, #lhEndOvl, #lhSummaryOvl, #lhMoreSheet, #lhChatSheet, #lhCohostSheet, #lhAdminSheet, #lhShareSheet, .pl-summary .v, .pl-status, .pm-hist-status, .pm-hist-row .pts, .history-summary .v, .detail-item .n .badge, .detail-tabs.pm-tabs .dt, .income-hero, .ih-cell .delta, .trend-sum .ts-r .d, .settle-box, .it-ic, .ic-circle, .row-ic, .m-ic, .dv-ic, .kw-pool, .kw, .inv-highlight, .cool-cell .v, .inv-gold, .warn-box, .da-pill, .da-reject-note')) return;
            if (cs.backgroundImage && cs.backgroundImage !== 'none') return;
            var fg = parseRgbColor(cs.color);
            if (!fg || fg.a <= 0.1) return;
            var bg = getEffectiveBackgroundColor(el);
            var fgLum = luminance(fg);
            var bgLum = luminance(bg);
            var lowContrastInLight = fgLum > 0.78 && bgLum > 0.72;
            if (!lowContrastInLight) return;
            el.style.color = 'var(--text-primary)';
            el.setAttribute('data-light-text-fixed', '1');
        });
    }

    function go(href) {
        if (!href) return;
        var url = href;
        try {
            url = new URL(href, global.location.href).href;
        } catch (err) { /* keep */ }
        try {
            (global.top || global).location.href = url;
        } catch (err2) {
            global.location.href = url;
        }
    }

    function bindClicks(root) {
        var scope = root || document;
        scope.querySelectorAll('[data-go]').forEach(function (el) {
            var href = el.getAttribute('data-go');
            el.style.cursor = el.style.cursor || 'pointer';
            if (href) upgradeToAnchor(el, href);
        });
        scope.querySelectorAll('[data-back]').forEach(function (el) {
            el.style.cursor = el.style.cursor || 'pointer';
            el.addEventListener('click', function () {
                var fallback = el.getAttribute('data-back') || 'profile.html';
                if (history.length > 1) history.back();
                else go(fallback);
            });
        });
    }

    var TAB_BAR_ICON_STYLES = {
        /* FA Free 无 regular 版 house，未选中用 solid + CSS 描边模拟线条 */
        house: ['fa-solid fa-house', 'fa-solid fa-house'],
        heart: ['fa-solid fa-heart', 'fa-regular fa-heart'],
        message: ['fa-solid fa-message', 'fa-regular fa-message'],
        user: ['fa-solid fa-user', 'fa-regular fa-user'],
        compass: ['fa-solid fa-compass', 'fa-regular fa-compass']
    };

    function tabBarIconKind(icon) {
        var c = icon.className;
        if (/\bfa-house\b/.test(c)) return 'house';
        if (/\bfa-heart\b/.test(c)) return 'heart';
        if (/\bfa-message\b/.test(c) || /\bfa-comment\b/.test(c)) return 'message';
        if (/\bfa-user\b/.test(c)) return 'user';
        if (/\bfa-compass\b/.test(c)) return 'compass';
        return null;
    }

    function syncTabBarIcons() {
        var bar = document.querySelector('.tab-bar');
        if (!bar) return;
        bar.querySelectorAll('.tab-item').forEach(function (item) {
            var icon = item.querySelector('i[class*="fa-"]');
            if (!icon) return;
            var kind = tabBarIconKind(icon);
            var pair = kind && TAB_BAR_ICON_STYLES[kind];
            if (!pair) return;
            icon.className = item.classList.contains('active') ? pair[0] : pair[1];
        });
    }

    function tabHrefFromLabel(label) {
        var map = {
            '首页': 'home.html',
            '订阅': 'subscriptions.html',
            '发现': 'search.html',
            '消息': 'messages.html',
            '我的': 'profile.html'
        };
        label = String(label || '').replace(/\s+/g, ' ').trim();
        if (map[label]) return map[label];
        if (label.indexOf('首页') >= 0) return map['首页'];
        if (label.indexOf('订阅') >= 0) return map['订阅'];
        if (label.indexOf('发现') >= 0) return map['发现'];
        if (label.indexOf('消息') >= 0) return map['消息'];
        if (label.indexOf('我的') >= 0) return map['我的'];
        return '';
    }

    /** 没有子节点的元素（img、input 等）不能把内容搬进 <a>，否则元素本身会丢：改成在外面包一层不占布局的链接 */
    var VOID_TAGS = { IMG: 1, INPUT: 1, VIDEO: 1, CANVAS: 1, SVG: 1, IFRAME: 1, HR: 1, BR: 1 };

    function upgradeToAnchor(el, href) {
        if (!el || !href || !el.parentNode) return el;
        if (el.tagName === 'A') {
            el.setAttribute('href', href);
            el.setAttribute('data-h5-link', '');
            return el;
        }
        if (el.disabled) return el;
        if (VOID_TAGS[el.tagName.toUpperCase()]) {
            if (el.parentNode.tagName === 'A' && el.parentNode.hasAttribute('data-h5-wrap')) return el;
            var wrap = document.createElement('a');
            wrap.setAttribute('href', href);
            wrap.setAttribute('data-h5-link', '');
            wrap.setAttribute('data-h5-wrap', '');
            wrap.style.display = 'contents';
            el.parentNode.replaceChild(wrap, el);
            wrap.appendChild(el);
            return el;
        }
        var a = document.createElement('a');
        a.className = el.className;
        Array.prototype.forEach.call(el.attributes, function (attr) {
            if (attr.name === 'class' || attr.name === 'onclick') return;
            a.setAttribute(attr.name, attr.value);
        });
        a.setAttribute('href', href);
        a.setAttribute('data-h5-link', '');
        while (el.firstChild) a.appendChild(el.firstChild);
        el.parentNode.replaceChild(a, el);
        return a;
    }

    function bindTabs() {
        document.querySelectorAll('.tab-bar .tab-item').forEach(function (item) {
            item.style.cursor = 'pointer';
            var span = item.querySelector('span');
            var href = tabHrefFromLabel(span ? span.textContent : item.textContent);
            if (href) upgradeToAnchor(item, href);
        });
        var createBtn = document.querySelector('.tab-bar .create-btn');
        if (createBtn) {
            createBtn.style.cursor = 'pointer';
            upgradeToAnchor(createBtn, 'create.html');
        }
        var create = document.querySelector('.tab-bar .tab-create');
        if (create) create.style.cursor = 'pointer';
        syncTabBarIcons();
        if (document.documentElement.getAttribute('data-h5-tabs-bound') === '1') return;
        document.documentElement.setAttribute('data-h5-tabs-bound', '1');
        document.addEventListener(
            'click',
            function (e) {
                var t = e.target;
                if (!t || !t.closest) return;
                var createHit = t.closest('.tab-bar .create-btn, .tab-bar .tab-create');
                if (createHit) {
                    if (e.cancelable) e.preventDefault();
                    if (e.stopPropagation) e.stopPropagation();
                    go('create.html');
                    return;
                }
                var item = t.closest('.tab-bar .tab-item');
                if (!item) return;
                var href = item.getAttribute('href');
                if (!href) {
                    var span = item.querySelector('span');
                    href = tabHrefFromLabel(span ? span.textContent : item.textContent);
                }
                if (!href) return;
                if (e.cancelable) e.preventDefault();
                if (e.stopPropagation) e.stopPropagation();
                go(href);
            },
            true
        );
    }

    function bindDefaultBackButtons() {
        document.querySelectorAll('.nav-bar .nav-left .nav-btn').forEach(function (btn) {
            if (btn.getAttribute('data-back') || btn.getAttribute('data-go') || btn.getAttribute('data-nav-search')) return;
            if (btn.dataset.autoBackBound === '1') return;
            btn.dataset.autoBackBound = '1';
            btn.style.cursor = btn.style.cursor || 'pointer';
            btn.addEventListener('click', function () {
                if (history.length > 1) history.back();
                else go('profile.html');
            });
        });
    }

    function bindChips(selector, onChange) {
        var wrap = document.querySelector(selector);
        if (!wrap) return;
        wrap.querySelectorAll('.da-chip').forEach(function (chip) {
            chip.style.cursor = 'pointer';
            chip.addEventListener('click', function () {
                wrap.querySelectorAll('.da-chip').forEach(function (c) { c.classList.remove('on'); });
                chip.classList.add('on');
                if (typeof onChange === 'function') onChange(chip.textContent.trim(), chip);
            });
        });
    }

    function toast(msg) {
        var el = document.getElementById('daToast');
        if (!el) {
            el = document.createElement('div');
            el.id = 'daToast';
            el.className = 'da-toast';
            el.setAttribute('role', 'status');
            el.setAttribute('aria-live', 'polite');
            document.body.appendChild(el);
        }
        el.textContent = msg;
        el.classList.add('show');
        clearTimeout(el._t);
        el._t = setTimeout(function () {
            el.classList.remove('show');
        }, 1600);
    }

    function watchOverlaysForLightTheme() {
        if (document.documentElement.getAttribute('data-theme') !== 'light') return;
        if (document.body && document.body.dataset.lightOvlWatch === '1') return;
        if (document.body) document.body.dataset.lightOvlWatch = '1';
        var timer = null;
        var obs = new MutationObserver(function () {
            if (document.documentElement.getAttribute('data-theme') !== 'light') return;
            clearTimeout(timer);
            timer = setTimeout(ensureReadableTextInLightTheme, 80);
        });
        obs.observe(document.body || document.documentElement, {
            subtree: true,
            childList: true,
            attributes: true,
            attributeFilter: ['class', 'style', 'open']
        });
    }

    function applyH5TabBarPolicy() {
        if (global.applyH5TabBarPolicy && document.body && !document.body.dataset.tabBarPolicyApplied) {
            global.applyH5TabBarPolicy();
            document.body.dataset.tabBarPolicyApplied = '1';
            return;
        }
        var body = document.body;
        if (!body || body.classList.contains('page-no-tab-bar') || body.classList.contains('h5-main-tab')) return;
        if (body.getAttribute('data-h5-root-tab') === '1') {
            body.classList.add('h5-main-tab');
            return;
        }
        var file = (location.pathname.split('/').pop() || '').split('?')[0].toLowerCase();
        if (file && file.indexOf('.') < 0) file += '.html';
        var main = {
            'home.html': 1,
            'fl2-home-after-login.html': 1,
            'subscriptions.html': 1,
            'search.html': 1,
            'messages.html': 1,
            'profile.html': 1
        };
        if (main[file] || body.getAttribute('data-page') === 'messages-inbox') body.classList.add('h5-main-tab');
        else body.classList.add('page-no-tab-bar');
    }

    function init() {
        applyTheme();
        applyH5TabBarPolicy();
        watchOverlaysForLightTheme();
        bindClicks();
        bindDefaultBackButtons();
        bindTabs();
        if (!mql && global.matchMedia) mql = global.matchMedia('(prefers-color-scheme: dark)');
        if (mql && !mql._h5ThemeBound) {
            mql._h5ThemeBound = true;
            mql.addEventListener('change', function () {
                if (global.FLDisplayPrefs) {
                    var p = global.FLDisplayPrefs.load();
                    if (p.theme === 'auto') applyTheme();
                    return;
                }
                var pref = localStorage.getItem(THEME_KEY) || 'dark';
                if (pref === 'system') applyTheme();
            });
        }
        if (!global._h5DisplayPrefsBound) {
            global._h5DisplayPrefsBound = true;
            global.addEventListener('goodfans-display-change', function () {
                applyTheme();
                watchOverlaysForLightTheme();
            });
        }
    }

    applyTheme();
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    /** 数字商品详情页：预览 / 本人视角 / 购买栏 */
    function initDaProductDetail(opts) {
        opts = opts || {};
        var params = new URLSearchParams(location.search);
        var preview = params.get('preview') === '1';
        var owner = params.get('owner') === '1';
        var navTitle = document.querySelector('.nav-bar .nav-title');
        if (navTitle) {
            if (preview) navTitle.textContent = '预览';
            else if (owner) navTitle.textContent = '商品详情';
        }
        var shareBtn = document.getElementById('btnShare');
        if (shareBtn) shareBtn.parentNode.removeChild(shareBtn);
        var btn = document.getElementById('btnBuy');
        if (btn && (preview || owner)) {
            btn.disabled = true;
            btn.classList.remove('btn-primary');
            btn.classList.add('btn-secondary');
            btn.textContent = preview ? '预览不可购买' : '本人不可购买';
            return;
        }
        if (btn && typeof opts.onBuy === 'function') {
            btn.addEventListener('click', opts.onBuy);
        }
    }

    global.DigitalH5Nav = {
        go: go,
        toast: toast,
        bindChips: bindChips,
        bindClicks: bindClicks,
        applyTheme: applyTheme,
        initDaProductDetail: initDaProductDetail
    };
})(window);
