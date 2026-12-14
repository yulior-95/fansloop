/**
 * 首屏主题同步（须在 common-web.css 之前加载，避免浅色 FOUC）
 * 与 global-display-prefs.js / app-sidebar-global.js 逻辑一致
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
        if (!rest) rest = 'pages-web/home.html';
        location.replace('http://127.0.0.1:8766/' + rest);
    } catch (err) { /* ignore */ }
})();
(function (g) {
    try {
        var FONT_SCALES = [0.875, 0.9375, 1, 1.0625, 1.125];
        var raw = g.localStorage.getItem('fl_display_prefs_v1');
        var p = raw ? JSON.parse(raw) : {};
        var theme = p.theme || 'dark';
        var resolved = theme === 'auto'
            ? (g.matchMedia && g.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
            : (theme === 'light' ? 'light' : 'dark');
        var html = document.documentElement;
        html.setAttribute('data-fl-theme', resolved);
        html.setAttribute('data-fl-theme-mode', theme);
        html.setAttribute('data-fl-high-contrast', '1');
        html.setAttribute('data-fl-sans', '1');
        html.setAttribute('data-fl-motion', p.uiMotion === false ? '0' : '1');
        html.setAttribute('data-fl-glass', p.glass === false ? '0' : '1');
        var idx = p.fontScaleIndex != null ? p.fontScaleIndex : 2;
        if (idx < 0 || idx >= FONT_SCALES.length) idx = 2;
        html.setAttribute('data-fl-font-scale', String(idx));
        html.style.setProperty('--fl-font-scale', String(FONT_SCALES[idx]));
        html.setAttribute('data-fl-timezone', p.timezone || 'system');
        html.setAttribute('data-theme', resolved);
        html.style.colorScheme = resolved === 'light' ? 'light' : 'dark';
        if (g.localStorage.getItem('fl_sidebar_collapsed') === '1') {
            html.classList.add('sidebar-collapsed-pre');
        }
    } catch (e) { /* ignore */ }
})(window);
/* 18+ 进站年龄确认：所有用户端页面都加载 age-gate-boot.js（docs/adult-content-optimization.md §4.6） */
(function () {
    try {
        var cs = document.currentScript;
        var src = cs && cs.src ? cs.src : '';
        var i = src.indexOf('js-web/fl-theme-boot.js');
        if (i < 0) return;
        var s = document.createElement('script');
        s.src = src.slice(0, i) + 'js-web/age-gate-boot.js?v=20261214';
        s.async = true;
        (document.head || document.documentElement).appendChild(s);
    } catch (e) { /* ignore */ }
})();
