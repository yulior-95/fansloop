/**
 * 通知中心里的「平台调整了你的作品分类 / 分级」（规格 §12.3）。Web pages-web/notifications.html 与 H5 pages/notifications.html 共用。
 * 数据：FL_POST_OVERRIDES.readNotices()（fl_content_ops_notices_v1），运营在举报记录里「重新分类」发现页帖子时写入。
 * 每条显示原值、新值和「申诉」按钮；申诉只提交一条记录（fl_content_appeals_v1）并提示处理时限。
 * 按钮照线上用通知操作的主按钮（.nf-act button.primary，粉色渐变），已申诉为 is-done；弹窗标题照线上「申诉分类调整」。
 *
 * 归在「内容审核」tab（与线上测试环境通知中心的分类一致），不放「系统通知」。
 * 必须在 notifications-filter.js 之前加载：筛选脚本启动时收集 .nf-item，插在它之前才能计入未读和「内容审核」计数。
 */
(function (global) {
    var O = global.FL_POST_OVERRIDES;
    if (!O) return;

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
        });
    }

    function ago(iso) {
        var t = Date.parse(iso);
        if (isNaN(t)) return '刚刚';
        var m = Math.floor((Date.now() - t) / 60000);
        if (m < 1) return '刚刚';
        if (m < 60) return m + ' 分钟前';
        var h = Math.floor(m / 60);
        if (h < 24) return h + ' 小时前';
        return Math.floor(h / 24) + ' 天前';
    }

    function injectStyle() {
        if (document.getElementById('nfOpsStyle')) return;
        var st = document.createElement('style');
        st.id = 'nfOpsStyle';
        st.textContent =
            '.nf-ops-diff{margin-top:6px;display:flex;flex-wrap:wrap;gap:6px 12px;font-size:12px;color:var(--t-secondary,rgba(255,255,255,.65))}' +
            '.nf-ops-diff s{opacity:.7}.nf-ops-diff b{color:var(--t-primary,#fff);font-weight:600}' +
            '.nf-ops-ovl{position:fixed;inset:0;z-index:10080;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.6)}' +
            '.nf-ops-dlg{width:100%;max-width:420px;border-radius:16px;background:#16161f;border:1px solid rgba(255,255,255,.08);color:#f4f4f5;padding:18px 20px}' +
            '.nf-ops-dlg h3{margin:0 0 4px;font-size:16px}.nf-ops-dlg p{margin:0 0 12px;font-size:12px;color:rgba(244,244,245,.55)}' +
            '.nf-ops-dlg textarea{width:100%;min-height:84px;box-sizing:border-box;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.12);background:#1f1f2b;color:#f4f4f5;font:inherit;font-size:13px;resize:vertical}' +
            '.nf-ops-dlg .ft{display:flex;justify-content:flex-end;gap:8px;margin-top:14px}' +
            '.nf-ops-dlg .ft button{height:34px;padding:0 16px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:transparent;color:#f4f4f5;font-weight:600;cursor:pointer}' +
            '.nf-ops-dlg .ft .pri{border:0;background:linear-gradient(135deg,#8B5CF6,#EC4899);color:#fff}' +
            '.nf-ops-toast{position:fixed;left:50%;bottom:88px;transform:translateX(-50%);z-index:10090;max-width:86vw;padding:9px 14px;border-radius:10px;background:rgba(24,24,32,.96);border:1px solid rgba(255,255,255,.12);color:#fff;font-size:13px}';
        document.head.appendChild(st);
    }

    function toast(msg) {
        if (global.DigitalH5Nav && global.DigitalH5Nav.toast) return global.DigitalH5Nav.toast(msg);
        var t = document.createElement('div');
        t.className = 'nf-ops-toast';
        t.textContent = msg;
        document.body.appendChild(t);
        setTimeout(function () { t.remove(); }, 2600);
    }

    function itemHtml(n) {
        var diff = (n.changes || []).map(function (c) {
            return '<span>' + (c.field === 'rating' ? '分级' : '分类') + '：<s>' + esc(c.before) + '</s> → <b>' + esc(c.after) + '</b></span>';
        }).join('');
        return '<div class="nf-ic t-review" aria-hidden="true"><i class="fa-solid fa-scale-balanced"></i></div>' +
            '<div class="nf-body">' +
            '<div class="nf-text"><b>分类调整</b> ' + esc(n.text) + '</div>' +
            '<div class="nf-ops-diff">' + diff + '</div>' +
            '<div class="nf-meta"><span><i class="fa-regular fa-clock"></i> ' + esc(ago(n.at)) + '</span><span class="dot"></span><span class="nfc-badge">分类调整</span></div>' +
            '<div class="nf-act"><button type="button" class="primary' + (n.appealed ? ' is-done' : '') + '" data-ops-appeal="' + esc(n.id) + '"' + (n.appealed ? ' disabled' : '') + '>' +
            (n.appealed ? '已申诉' : '申诉') + '</button></div>' +
            '</div>';
    }

    function render() {
        var list = document.querySelector('.nf-list');
        if (!list) return;
        injectStyle();
        /* 按时间放进对应分组：Web 只有「今天 / 更早」，H5 有「今天 / 昨天 / 本周早些时候」 */
        function anchorOf(n) {
            var days = (Date.now() - (Date.parse(n.at) || Date.now())) / 864e5;
            var keys = days < 1 ? ['today'] : days < 2 ? ['yesterday', 'earlier', 'week'] : ['week', 'earlier', 'yesterday'];
            for (var i = 0; i < keys.length; i++) {
                var h = list.querySelector('.nf-day[data-day="' + keys[i] + '"]');
                if (h) return h;
            }
            return list.querySelector('.nf-day');
        }
        O.readNotices().slice().reverse().forEach(function (n) {
            var anchor = anchorOf(n);
            var el = list.querySelector('.nf-item[data-ops-notice="' + n.id + '"]');
            if (!el) {
                el = document.createElement('div');
                el.className = 'nf-item' + (n.read ? '' : ' unread');
                el.setAttribute('data-nf-type', 'review');
                el.setAttribute('data-nf-badge', '分类调整');
                el.setAttribute('data-ops-notice', n.id);
                el.setAttribute('data-actor-role', 'platform');
                if (anchor) anchor.insertAdjacentElement('afterend', el);
                else list.insertBefore(el, list.firstChild);
            }
            /* 申诉后重画这一条：保留筛选脚本加上的「平台」标签 */
            var tag = el.querySelector('.nf-actor-tag');
            el.innerHTML = itemHtml(n);
            var name = tag && el.querySelector('.nf-text b');
            if (name) name.insertAdjacentElement('afterend', tag);
        });
    }

    function openAppeal(id) {
        var n = O.readNotices().filter(function (x) { return x.id === id; })[0];
        if (!n || n.appealed) return;
        injectStyle();
        var ovl = document.createElement('div');
        ovl.className = 'nf-ops-ovl';
        ovl.innerHTML = '<div class="nf-ops-dlg" role="dialog" aria-modal="true" aria-labelledby="nfOpsTitle">' +
            '<h3 id="nfOpsTitle">申诉分类调整</h3>' +
            '<p>说明你认为原分类或分级正确的理由。平台将在 3 个工作日内处理。</p>' +
            '<textarea id="nfOpsReason" maxlength="300" placeholder="例如：这组作品是旅行风光，不含敏感内容"></textarea>' +
            '<div class="ft"><button type="button" data-ops-cancel>取消</button><button type="button" class="pri" data-ops-submit>提交申诉</button></div></div>';
        document.body.appendChild(ovl);
        var ta = ovl.querySelector('textarea');
        ta.focus();
        function close() { ovl.remove(); document.removeEventListener('keydown', onKey, true); }
        function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
        document.addEventListener('keydown', onKey, true);
        ovl.addEventListener('click', function (e) {
            if (e.target === ovl || e.target.closest('[data-ops-cancel]')) return close();
            if (!e.target.closest('[data-ops-submit]')) return;
            O.appeal(id, ta.value.trim());
            close();
            render();
            toast('已提交，平台将在 3 个工作日内处理');
        });
    }

    document.addEventListener('click', function (e) {
        var btn = e.target.closest && e.target.closest('[data-ops-appeal]');
        if (!btn) return;
        e.preventDefault();
        e.stopPropagation();
        var item = btn.closest('.nf-item');
        if (item && item.classList.contains('unread')) {
            item.classList.remove('unread');
            O.markNoticeRead(btn.getAttribute('data-ops-appeal'));
            global.dispatchEvent(new CustomEvent('fl-nf-unread-changed'));
        }
        openAppeal(btn.getAttribute('data-ops-appeal'));
    }, true);

    render();
})(window);
