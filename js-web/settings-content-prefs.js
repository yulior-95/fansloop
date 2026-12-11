(function () {
    var P = window.FL_CONTENT_PREFS;
    var POL = window.FL_CONTENT_POLICY;
    if (!P) return;

    function guest() {
        return new URLSearchParams(location.search).get('guest') === '1';
    }

    function paint() {
        var prefs = P.get();
        document.querySelectorAll('[data-sensitive]').forEach(function (btn) {
            btn.classList.toggle('on', btn.getAttribute('data-sensitive') === prefs.sensitiveLevel);
        });
        var sw = document.getElementById('adultSwitch');
        var row = document.getElementById('adult');
        var policyOn = !POL || !POL.get || POL.get().adultEnabled !== false;
        if (row) {
            row.hidden = !policyOn;
            row.style.display = policyOn ? '' : 'none';
        }
        if (!sw) return;
        sw.classList.toggle('on', !!prefs.showAdult);
        sw.setAttribute('aria-checked', prefs.showAdult ? 'true' : 'false');
        if (guest()) {
            sw.classList.add('is-disabled');
            sw.setAttribute('aria-disabled', 'true');
        }
    }

    document.addEventListener('click', function (e) {
        var levelBtn = e.target.closest('[data-sensitive]');
        if (levelBtn) {
            var level = levelBtn.getAttribute('data-sensitive');
            if (P.chooseSensitive) P.chooseSensitive(level);
            else P.set({ sensitiveLevel: level });
            paint();
            return;
        }
        var sw = e.target.closest('#adultSwitch');
        if (!sw) return;
        if (guest()) return;
        if (P.get().showAdult) {
            P.set({ showAdult: false });
            paint();
            return;
        }
        if (window.FL_AGE_GATE) window.FL_AGE_GATE.requestEnable(paint);
    });

    /* 深链 #sensitive / #adult：浏览器原生锚点只把这一行顶到滚动区最上沿，
       H5 会被叠在内容上的导航栏盖住，Web 会把上面的「内容偏好」分组标题滚出去。
       这里改成让整张分组卡片的顶部落在可视区上沿（H5 让开导航栏），留 12px 间距。 */
    function scrollParent(el) {
        var p = el.parentElement;
        while (p && p !== document.body) {
            var oy = getComputedStyle(p).overflowY;
            if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight) return p;
            p = p.parentElement;
        }
        return null;
    }

    function revealHash() {
        var id = (location.hash || '').slice(1);
        if (!id) return;
        var row = document.getElementById(id);
        if (!row || !row.classList.contains('pri-row')) return;
        var card = row.closest('.set-card') || row;
        var sc = scrollParent(card);
        var GAP = 12;
        if (!sc) {
            var hd = document.querySelector('.app-header');
            var inset = hd && getComputedStyle(hd).position !== 'static' ? hd.getBoundingClientRect().bottom : 0;
            window.scrollTo(0, card.getBoundingClientRect().top + window.pageYOffset - inset - GAP);
            return;
        }
        var scTop = sc.getBoundingClientRect().top;
        var nav = document.querySelector('.nav-bar');
        var cover = nav ? Math.max(0, nav.getBoundingClientRect().bottom - scTop) : 0;
        sc.scrollTop = card.getBoundingClientRect().top - scTop + sc.scrollTop - cover - GAP;
    }

    function revealSoon() {
        requestAnimationFrame(revealHash);
        // 刷新时浏览器会在 load 之后再恢复一次旧滚动位置，补一次兜底
        setTimeout(revealHash, 300);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paint);
    else paint();
    if (location.hash && 'scrollRestoration' in history) history.scrollRestoration = 'manual';
    if (document.readyState === 'complete') revealSoon();
    else window.addEventListener('load', revealSoon);
    window.addEventListener('hashchange', revealSoon);
    P.onChange(paint);
    if (POL && POL.onChange) POL.onChange(paint);
})();
