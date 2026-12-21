/**
 * H5 主题首屏同步 · 须放在 <head>（common.css 之后）以避免浅色 FOUC
 * 与 digital-h5-nav.js 共用 localStorage key: h5_settings_theme
 */
(function () {
    try {
        if (typeof location === 'undefined' || location.protocol !== 'file:') return;
        var href = String(location.href || '').replace(/\\/g, '/');
        var key = '/web3-app-prototype/';
        var i = href.toLowerCase().lastIndexOf(key);
        if (i < 0) return;
        var rest = href.slice(i + key.length);
        try { rest = decodeURI(rest); } catch (e) { /* keep */ }
        if (!rest) rest = 'pages/home.html';
        location.replace('http://127.0.0.1:8766/' + rest);
    } catch (err) { /* ignore */ }
})();
(function () {
    try {
        var path = (location.pathname || '').split('/').pop();
        if (path !== 'content-detail.html') return;
        var q = new URLSearchParams(location.search || '');
        var id = q.get('id') || '';
        var preview = q.get('type') === 'live-preview' || /^lp-/.test(id);
        if (!preview) return;
        var go = function () {
            if (document.getElementById('cdImmersive')) return;
            q.set('type', 'live-preview');
            q.set('v', '23');
            location.replace(location.pathname + '?' + q.toString() + (location.hash || ''));
        };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go);
        else go();
    } catch (e) { /* ignore */ }
})();
(function (global) {
    var H5_MAIN_TAB_PAGES = {
        'home.html': true,
        'fl2-home-after-login.html': true,
        'subscriptions.html': true,
        'search.html': true,
        'messages.html': true,
        'profile.html': true
    };

    function currentPageFile() {
        var path = global.location && global.location.pathname ? global.location.pathname : '';
        var file = (path.split('/').pop() || '').split('?')[0].toLowerCase();
        if (file && file.indexOf('.') < 0) file += '.html';
        return file;
    }

    function applyH5TabBarPolicy() {
        var body = document.body;
        if (!body) return;
        if (body.classList.contains('page-no-tab-bar') || body.classList.contains('h5-main-tab')) return;
        if (body.getAttribute('data-h5-root-tab') === '1') {
            body.classList.add('h5-main-tab');
            return;
        }
        var file = currentPageFile();
        if (H5_MAIN_TAB_PAGES[file]) {
            body.classList.add('h5-main-tab');
        } else {
            body.classList.add('page-no-tab-bar');
        }
    }

    try {
        var theme = 'dark';
        var flRaw = localStorage.getItem('fl_display_prefs_v1');
        if (flRaw) {
            try {
                var fp = JSON.parse(flRaw);
                var mode = fp.theme || 'dark';
                if (mode === 'auto') {
                    theme = (global.matchMedia && global.matchMedia('(prefers-color-scheme: light)').matches) ? 'light' : 'dark';
                } else {
                    theme = mode === 'light' ? 'light' : 'dark';
                }
            } catch (e) { /* fall through */ }
        }
        if (!flRaw) {
            var key = 'h5_settings_theme';
            var pref = localStorage.getItem(key) || 'dark';
            theme = pref;
            if (pref === 'system') {
                theme = (global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
            } else if (pref !== 'light') {
                theme = 'dark';
            }
        }
        var root = document.documentElement;
        root.setAttribute('data-theme', theme);
        root.setAttribute('data-fl-high-contrast', '1');
        if (theme === 'light') root.style.colorScheme = 'light';
        else root.style.colorScheme = 'dark';
        function paintBody() {
            if (!document.body) return;
            document.body.classList.toggle('light-bg', theme === 'light');
            document.body.classList.toggle('dark-bg', theme !== 'light');
            applyH5TabBarPolicy();
        }
        if (document.body) paintBody();
        else document.addEventListener('DOMContentLoaded', paintBody);
    } catch (e) { /* ignore */ }

    global.applyH5TabBarPolicy = applyH5TabBarPolicy;
})(window);
/* 18+ 进站年龄确认：所有用户端页面都加载 age-gate-boot.js（docs/adult-content-optimization.md §4.6） */
(function () {
    try {
        var cs = document.currentScript;
        var src = cs && cs.src ? cs.src : '';
        var i = src.indexOf('js/h5-theme-boot.js');
        if (i < 0) return;
        var s = document.createElement('script');
        s.src = src.slice(0, i) + 'js-web/age-gate-boot.js?v=20261214';
        s.async = true;
        (document.head || document.documentElement).appendChild(s);
    } catch (e) { /* ignore */ }
})();
