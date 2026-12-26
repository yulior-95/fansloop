/**
 * 通知中心里的内容申诉通知（docs/content-appeal-requirements.md 7.2）。Web pages-web/notifications.html 与 H5 pages/notifications.html 共用。
 * 由数据即时生成，归在「内容审核」tab：
 *   - FL_ContentAppeal.events()：数字商品被强制下架、下架申诉已提交 / 通过 / 未通过、已恢复上架
 *   - FL_POST_OVERRIDES：分类申诉结果（后台处理过的非演示记录）
 * 写法与 content-ops-notices.js 相同：插在「今天」分组下，时间显示相对时间。
 * 必须在 notifications-filter.js 之前加载，才能计入未读和「内容审核」计数。
 */
(function (global) {
    var S = global.FL_ContentAppeal;
    var O = global.FL_POST_OVERRIDES;
    if (!S) return;
    var SURFACE = /\/pages\//.test(location.pathname) ? 'h5' : 'web';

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
    function recordHref(no) { return 'my-appeals.html?tab=content' + (no ? '&id=' + encodeURIComponent(no) : ''); }
    var SHOWCASE = SURFACE === 'web' ? 'creator-showcase.html?owner=1' : 'creator-showcase-manage.html';
    function appealHref(e) {
        if (e.kind === 'product') return SURFACE === 'web'
            ? 'creator-showcase.html?owner=1&appeal=' + encodeURIComponent(e.itemId)
            : 'creator-showcase-manage.html?appeal=' + encodeURIComponent(e.itemId);
        return 'create.html?removed=' + encodeURIComponent(e.itemId);
    }

    /** 每条：{ key, at, read, badge, fa, text, act: { label, href, primary } } */
    function fromEvent(e) {
        var obj = (e.kind === 'product' ? '数字商品' : '作品') + '「' + esc(e.title) + '」';
        var it = S.get(e.itemId) || {};
        var n = { key: 'ca-' + e.id, evId: e.id, at: e.at, read: e.read, badge: '申诉结果', fa: 'fa-solid fa-gavel' };
        if (e.type === 'removed') {
            n.badge = '违规下架';
            n.fa = 'fa-solid fa-ban';
            n.text = '<b>' + (e.kind === 'product' ? '数字商品被强制下架' : '内容违规下架') + '</b> ' + obj + '因「' + esc(it.reason || '') + '」被平台下架。如有异议可提交申诉。';
            // 还没申诉：去申诉；申诉过：看申诉记录
            n.act = it.appeal
                ? { label: '查看申诉', href: recordHref(it.appeal.no) }
                : { label: '去申诉', primary: 1, href: appealHref(e) };
        } else if (e.type === 'submitted') {
            n.badge = '申诉';
            n.fa = 'fa-solid fa-scale-balanced';
            n.text = '<b>下架申诉已提交</b> 你对' + obj + '的申诉已提交，平台通常 3 个工作日内处理。';
            n.act = { label: '查看进度', href: recordHref(e.appealNo) };
        } else if (e.type === 'approved' || e.type === 'restored') {
            n.fa = 'fa-solid fa-circle-check';
            n.text = e.type === 'approved'
                ? '<b>下架申诉通过</b> ' + obj + '已恢复上架。'
                : '<b>' + (e.kind === 'product' ? '商品已恢复上架' : '作品已恢复上架') + '</b> 平台复核后已恢复' + obj + '。';
            if (e.type === 'restored') n.badge = '恢复上架';
            n.act = e.kind === 'product'
                ? { label: '查看商品', href: SHOWCASE }
                : { label: '查看动态', href: 'profile.html' };
        } else if (e.type === 'denied') {
            n.fa = 'fa-solid fa-circle-xmark';
            n.text = '<b>下架申诉未通过</b> ' + obj + '维持下架：' + esc(e.note || '') + '';
            n.act = { label: '查看结果', href: recordHref(e.appealNo) };
        } else {
            return null;
        }
        return n;
    }

    /* 后台处置（已处理 + 动作 / 已忽略）→ 通知里的结果；备注写入处理结果（post-category-overrides.js resolveAppeal） */
    var TAX_TEXT = { uphold: '未通过', unlock: '已通过', reclassify: '已通过', ignored: '未通过' };
    function taxKey(r) { return r.status === 'ignored' ? 'ignored' : (r.status === 'handled' ? r.action : ''); }
    function taxonomyResults() {
        if (!O || !O.readAppeals) return [];
        return O.readAppeals().filter(function (r) { return r.adminHandled && r.handledAt && TAX_TEXT[taxKey(r)]; }).map(function (r) {
            var k = taxKey(r);
            return {
                key: 'ca-tax-' + r.id, at: r.handledAt, read: false, badge: '申诉结果', fa: 'fa-solid fa-gavel',
                text: '<b>分类申诉结果</b> 你对「' + esc(r.title) + '」的分类申诉' + TAX_TEXT[k] +
                    (r.note ? '：' + esc(r.note) : '') + '。',
                act: { label: '查看结果', href: recordHref(r.id) }
            };
        });
    }

    function itemHtml(n) {
        return '<div class="nf-ic t-review" aria-hidden="true"><i class="' + n.fa + '"></i></div>' +
            '<div class="nf-body"><div class="nf-text">' + n.text + '</div>' +
            '<div class="nf-meta"><span><i class="fa-regular fa-clock"></i> ' + esc(ago(n.at)) + '</span><span class="dot"></span><span class="nfc-badge">' + esc(n.badge) + '</span></div>' +
            (n.act ? '<div class="nf-act"><button type="button"' + (n.act.primary ? ' class="primary"' : '') + ' data-nf-href="' + esc(n.act.href) + '">' + esc(n.act.label) + '</button></div>' : '') +
            '</div>';
    }

    function render() {
        var list = document.querySelector('.nf-list');
        if (!list) return;
        var anchor = list.querySelector('.nf-day[data-day="today"]') || list.querySelector('.nf-day');
        var rows = S.events().map(fromEvent).filter(Boolean).concat(taxonomyResults());
        rows.sort(function (a, b) { return Date.parse(a.at) - Date.parse(b.at); });
        rows.forEach(function (n) {
            if (list.querySelector('.nf-item[data-ca-notice="' + n.key + '"]')) return;
            var el = document.createElement('div');
            el.className = 'nf-item' + (n.read ? '' : ' unread');
            el.setAttribute('data-nf-type', 'review');
            el.setAttribute('data-nf-badge', n.badge);
            el.setAttribute('data-ca-notice', n.key);
            el.setAttribute('data-actor-role', 'platform');
            el.setAttribute('data-nf-href', n.act ? n.act.href : '');
            if (n.evId) el.setAttribute('data-ca-ev', n.evId);
            el.innerHTML = itemHtml(n);
            if (anchor) anchor.insertAdjacentElement('afterend', el);
            else list.insertBefore(el, list.firstChild);
        });
    }

    render();
    // 点过的申诉通知记为已读（刷新后不再显示未读点）
    document.addEventListener('click', function (e) {
        var item = e.target.closest && e.target.closest('.nf-item[data-ca-ev]');
        if (item) S.markEventRead(item.getAttribute('data-ca-ev'));
    }, true);
})(typeof window !== 'undefined' ? window : this);
