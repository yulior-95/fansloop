/**
 * 设置 › 通知偏好 · 分组渲染与开关（Web / H5 共用）
 * 方案：docs/notification-preferences-optimization.md 第六、七节；分组、事件文案与线上两端一致（Web / H5 各自文案见 notification-catalog.js）
 *
 * 依赖 notification-catalog.js；渲染到 [data-nf-pref-groups]。
 * H5 页须在 js/h5-settings-common.js 之前加载：渲染出的开关带 data-h5-bound="1"，避免被通用脚本重复绑定。
 * ?ads=0 模拟没创建过广告的用户（不显示两项广告事件）。
 */
(function (global) {
    var C = global.FLNotifyCatalog;
    var host = document.querySelector('[data-nf-pref-groups]');
    if (!C || !host) return;

    var IS_H5 = document.body.classList.contains('page-settings-h5');
    var esc = C.esc;
    var CH_LABEL = { inapp: '站内', email: '邮件', push: '推送' };

    function toast(msg) {
        if (global.H5SettingsCommon && global.H5SettingsCommon.toast) { global.H5SettingsCommon.toast(msg); return; }
        var el = document.getElementById('nfcPrefToast');
        if (!el) {
            el = document.createElement('div');
            el.id = 'nfcPrefToast';
            el.setAttribute('role', 'status');
            el.style.cssText = 'position:fixed;left:50%;bottom:32px;transform:translateX(-50%);z-index:9999;padding:10px 16px;border-radius:10px;' +
                'background:rgba(17,17,27,0.94);color:#fff;font-size:12.5px;box-shadow:0 10px 30px rgba(0,0,0,0.35);transition:opacity .2s;opacity:0;pointer-events:none';
            document.body.appendChild(el);
        }
        el.textContent = msg;
        el.style.opacity = '1';
        clearTimeout(toast._t);
        toast._t = setTimeout(function () { el.style.opacity = '0'; }, 2200);
    }

    function sw(on, attrs, locked, label) {
        return '<div class="switch' + (on ? ' on' : '') + (locked ? ' nfc-locked' : '') + '" role="switch" tabindex="' + (locked ? '-1' : '0') + '" data-h5-bound="1"' +
            ' aria-checked="' + (on ? 'true' : 'false') + '"' + (locked ? ' aria-disabled="true"' : '') +
            ' aria-label="' + esc(label) + '" ' + attrs + ' style="display:inline-block"></div>';
    }

    var T = C.txt;

    function chSwitches(e, p) {
        return C.CHANNELS.map(function (ch, i) {
            return sw(p.events[e.key][ch], 'data-nf-ev="' + e.key + '" data-ch="' + ch + '"', !!e.lock[i], T(e.title) + ' · ' + CH_LABEL[ch]);
        });
    }

    // Web：表格（事件 | 站内 | 邮件 | 推送），与线上 Web 一致
    function eventRowWeb(e, p) {
        return '<tr data-nf-ev-row="' + e.key + '">' +
            '<td><div class="item-info"><div class="it-ic it-ic--' + e.color + '"><i class="' + e.icon + '"></i></div>' +
            '<div class="it-meta"><div class="ti">' + esc(T(e.title)) + '</div>' +
            '<div class="sub">' + esc(T(e.desc)) + '</div></div></div></td>' +
            chSwitches(e, p).map(function (h) { return '<td>' + h + '</td>'; }).join('') + '</tr>';
    }

    // H5：一行放下图标、名称说明和三个小开关，与线上 H5 一致
    function eventRowH5(e, p) {
        return '<div class="nfc-h5-row" data-nf-ev-row="' + e.key + '">' +
            '<div class="it-ic it-ic--' + e.color + '"><i class="' + e.icon + '"></i></div>' +
            '<div class="nfc-h5-main"><div class="ti">' + esc(T(e.title)) + '</div><div class="sub">' + esc(T(e.desc)) + '</div></div>' +
            '<div class="nfc-h5-sws">' + chSwitches(e, p).join('') + '</div></div>';
    }

    function groupCard(g, p) {
        var ads = C.isAdvertiser();
        var body = g.sections.map(function (s) {
            var evs = s.events.filter(function (e) { return ads || !e.adOnly; });
            if (!evs.length) return '';
            if (IS_H5) {
                return (s.title ? '<div class="nfc-h5-sec">' + esc(s.title) + '</div>' : '') +
                    evs.map(function (e) { return eventRowH5(e, p); }).join('');
            }
            return (s.title ? '<tr class="nfc-sec-title"><td colspan="4">' + esc(s.title) + '</td></tr>' : '') +
                evs.map(function (e) { return eventRowWeb(e, p); }).join('');
        }).join('');
        var on = p.groups[g.key];
        var list = IS_H5
            ? '<div class="nfc-h5-list"><div class="nfc-h5-head"><span>事件</span><span class="nfc-h5-chs"><span>站内</span><span>邮件</span><span>推送</span></span></div>' + body + '</div>'
            : '<table class="notif-table"><thead><tr><th>事件</th><th>站内</th><th>邮件</th><th>推送</th></tr></thead><tbody>' + body + '</tbody></table>';
        return '<div class="set-card' + (on ? '' : ' nfc-group-off') + '" data-nf-pref-group="' + g.key + '">' +
            '<div class="ssh nfc-ssh">' +
            '<div class="ic-circle" style="background:' + g.grad + '"><i class="' + g.icon + '"></i></div>' +
            '<div class="nfc-ssh-main"><h3>' + esc(g.title) + '</h3><p>' + esc(T(g.desc)) + '</p>' +
            '<div class="nfc-group-hint"><i class="fa-regular fa-bell"></i>显示在：通知中心' +
            g.tabs.map(function (t) { return '<b>「' + esc(C.tabLabel(t)) + '」</b>'; }).join('') + '标签</div></div>' +
            sw(on, 'data-nf-group="' + g.key + '"', false, g.title + ' 分组总开关') +
            '</div>' + list +
            (g.note ? '<div class="nfc-group-note"><i class="fa-solid fa-circle-info"></i>' + esc(g.note) + '</div>' : '') +
            '</div>';
    }

    // 免打扰：设置页「免打扰时间」开关与时段，和通知中心「通知设置」弹窗的「启用免打扰」读写同一份 dnd
    var dndSw = document.querySelector('[data-nf-dnd-switch]');
    var dndStart = document.querySelector('[data-nf-dnd-start]');
    var dndEnd = document.querySelector('[data-nf-dnd-end]');

    function renderDnd(p) {
        if (dndSw) setSwitch(dndSw, p.dnd.on);
        if (dndStart) dndStart.value = p.dnd.start;
        if (dndEnd) dndEnd.value = p.dnd.end;
    }

    function render() {
        var p = C.load();
        host.innerHTML = C.GROUPS.map(function (g) { return groupCard(g, p); }).join('');
        renderDnd(p);
    }

    if (dndSw) {
        dndSw.addEventListener('click', function () {
            var p = C.load();
            p.dnd.on = !p.dnd.on;
            C.save(p);
            setSwitch(dndSw, p.dnd.on);
            toast(p.dnd.on ? '已启用免打扰' : '已关闭免打扰');
        });
    }
    [dndStart, dndEnd].forEach(function (inp) {
        if (!inp) return;
        inp.addEventListener('change', function () {
            var p = C.load();
            if (dndStart) p.dnd.start = dndStart.value || p.dnd.start;
            if (dndEnd) p.dnd.end = dndEnd.value || p.dnd.end;
            C.save(p);
        });
    });

    function setSwitch(el, on) {
        el.classList.toggle('on', on);
        el.setAttribute('aria-checked', on ? 'true' : 'false');
    }

    function handle(el) {
        if (el.hasAttribute('data-nf-group')) {
            var key = el.getAttribute('data-nf-group');
            var on = !el.classList.contains('on');
            setSwitch(el, on);
            C.setGroup(key, on);
            var card = el.closest('[data-nf-pref-group]');
            if (card) card.classList.toggle('nfc-group-off', !on);
            var g = C.GROUPS.filter(function (x) { return x.key === key; })[0];
            toast((on ? '已开启「' : '已关闭「') + g.title + '」');
            return;
        }
        if (el.hasAttribute('data-nf-ev')) {
            if (el.classList.contains('nfc-locked')) return; // 线上：账户安全提醒的邮件强制开启，开关不可点
            var card2 = el.closest('[data-nf-pref-group]');
            if (card2 && card2.classList.contains('nfc-group-off')) return;
            var ev = el.getAttribute('data-nf-ev');
            var ch = el.getAttribute('data-ch');
            var p = C.load();
            p.events[ev][ch] = !p.events[ev][ch];
            C.save(p);
            setSwitch(el, p.events[ev][ch]);
        }
    }

    host.addEventListener('click', function (e) {
        var el = e.target.closest('.switch');
        if (el && host.contains(el)) handle(el);
    });
    host.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        var el = e.target.closest && e.target.closest('.switch');
        if (!el) return;
        e.preventDefault();
        handle(el);
    });

    var resetBtn = document.getElementById('btnNotifReset');
    if (resetBtn) {
        resetBtn.addEventListener('click', function () {
            C.reset();
            render();
            if (!IS_H5) toast('已恢复默认通知偏好');
        });
    }

    // 通知中心快捷设置在另一个标签页改动时同步
    global.addEventListener('storage', function (e) { if (e.key === C.STORE_KEY) render(); });

    render();
})(window);
