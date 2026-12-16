(function () {
    var P = window.FL_CONTENT_PREFS;
    var POL = window.FL_CONTENT_POLICY;
    if (!P) return;

    function guest() {
        return new URLSearchParams(location.search).get('guest') === '1';
    }

    function esc(v) {
        return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
        });
    }

    /** 开关显示的是实际效果：开了 18+ 但所在国家要求证件验证、还没通过 KYC 时显示为关 */
    function adultOn() {
        var prefs = P.get();
        if (!prefs.showAdult) return false;
        return !(P.adultBlocked && P.adultBlocked());
    }

    /** 所在国家要求证件验证时，开关下方的说明（§4.8） */
    function paintRegionNote(row) {
        var info = row.querySelector('.row-info') || row;
        var note = document.getElementById('adultRegionNote');
        var blocked = P.adultBlocked && P.adultBlocked();
        if (!blocked) {
            if (note) note.remove();
            return;
        }
        if (!note) {
            note = document.createElement('div');
            note.id = 'adultRegionNote';
            note.className = 'adult-region-note';
            info.appendChild(note);
        }
        var name = P.regionName() || '你所在的地区';
        var st = P.kycStatus();
        var text = st === 'reviewing'
            ? '你所在的地区（' + name + '）需完成身份验证后才能查看 18+ 内容。身份验证审核中，通过后即可查看。'
            : '你所在的地区（' + name + '）需完成身份验证后才能查看 18+ 内容。';
        var link = st === 'reviewing' ? '查看进度' : st === 'guest' ? '去登录' : '去验证';
        note.innerHTML = '<i class="fa-solid fa-id-card" aria-hidden="true"></i><span>' + esc(text) +
            ' <button type="button" class="adult-region-go" data-adult-region>' + esc(link) + '</button></span>';
    }

    /** 原型演示：模拟当前 IP 所在国家（正式版按 IP 识别，没有这一项） */
    function paintRegionDemo(row) {
        var POLX = POL || {};
        if (!POLX.REGIONS) return;
        var box = document.getElementById('adultRegionDemo');
        if (!box) {
            box = document.createElement('div');
            box.id = 'adultRegionDemo';
            box.className = 'adult-region-demo';
            row.parentNode.insertBefore(box, row.nextSibling);
            box.addEventListener('change', function (e) {
                if (e.target.id === 'adultRegionSel') P.setRegion(e.target.value);
            });
        }
        var cur = P.currentRegion();
        var list = (POLX.get().ageVerifyRegions || []);
        var opts = '<option value=""' + (cur ? '' : ' selected') + '>其他地区（不需要证件验证）</option>' +
            POLX.REGIONS.map(function (r) {
                var mark = list.indexOf(r.name) >= 0 ? '（需证件验证）' : '';
                return '<option value="' + r.code + '"' + (r.code === cur ? ' selected' : '') + '>' + esc(r.name + mark) + '</option>';
            }).join('');
        box.innerHTML = '<span class="lb"><i class="fa-solid fa-flask" aria-hidden="true"></i> 原型演示 · 模拟当前 IP 所在国家</span>' +
            '<select id="adultRegionSel" aria-label="模拟当前 IP 所在国家">' + opts + '</select>' +
            '<span class="hint">正式版按 IP 识别；名单在后台「内容分级」里配置</span>';
    }

    function injectCss() {
        if (document.getElementById('adultRegionCss')) return;
        var st = document.createElement('style');
        st.id = 'adultRegionCss';
        st.textContent =
            '.adult-region-note{display:flex;gap:6px;align-items:flex-start;margin-top:8px;padding:8px 10px;border-radius:10px;' +
            'background:rgba(59,130,246,.12);color:#93c5fd;font-size:12px;line-height:1.55}' +
            '.adult-region-note i{margin-top:3px}' +
            '.adult-region-go{border:0;background:none;padding:0;color:#c4b5fd;font-weight:700;text-decoration:underline;cursor:pointer;font-size:12px;font-family:inherit}' +
            '.adult-region-demo{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin:4px 16px 12px;padding:10px 12px;' +
            'border:1px dashed rgba(168,85,247,.45);border-radius:10px;font-size:12px;color:var(--t-secondary,rgba(255,255,255,.7))}' +
            '.adult-region-demo .lb{font-weight:700;color:#c4b5fd}' +
            '.adult-region-demo select{height:30px;border-radius:8px;padding:0 8px;background:var(--bg-input,rgba(255,255,255,.06));' +
            'color:inherit;border:1px solid var(--border,rgba(255,255,255,.12));font-size:12px;font-family:inherit}' +
            '.adult-region-demo select option{background:#16161f;color:#fff}' +
            '.adult-region-demo .hint{flex-basis:100%;opacity:.75}' +
            'html[data-fl-theme="light"] .adult-region-note{color:#1d4ed8}' +
            'html[data-fl-theme="light"] .adult-region-demo select option{background:#fff;color:#111}';
        document.head.appendChild(st);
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
        var on = adultOn();
        sw.classList.toggle('on', on);
        sw.setAttribute('aria-checked', on ? 'true' : 'false');
        if (row && policyOn) {
            injectCss();
            paintRegionNote(row);
            paintRegionDemo(row);
        }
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
        if (e.target.closest('[data-adult-region]')) {
            if (window.FL_AGE_GATE && window.FL_AGE_GATE.showRegion) window.FL_AGE_GATE.showRegion({ onDone: paint });
            return;
        }
        var sw = e.target.closest('#adultSwitch');
        if (!sw) return;
        if (guest()) return;
        if (adultOn()) {
            if (P.chooseAdult) P.chooseAdult(false);
            else P.set({ showAdult: false });
            paint();
            return;
        }
        // 已确认成年直接打开；没确认过或未成年（受限模式，开关不锁）先确认年龄；
        // 所在国家要求证件验证、还没通过 KYC 的，弹身份验证说明（docs/adult-content-optimization.md §4.2、§4.8）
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
