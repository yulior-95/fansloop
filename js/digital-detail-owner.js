/**
 * H5 数字商品详情 · 本人视图（?owner=1&id=<商品 id>，从「我的橱窗」点「查看」进入）
 * - 按数字商品库填标题、封面、简介、数量；底部照线上 DigitalDetailView：「我的商品」+「管理橱窗」，没有购买，也没有编辑入口。
 * - 平台下架（已强制下架 / 申诉处理中 / 申诉未通过）时，在简介下插入内容申诉的状态块（content-appeal-ui.js statusBlock），
 *   三种状态都不能编辑（docs/content-appeal-requirements.md 4.5 第 8 条）。
 * 依赖：js-web/digital-assets-store.js；平台下架状态另需 content-appeal-store.js、content-appeal-ui.js。
 */
(function (global) {
    var params = new URLSearchParams(location.search);
    if (params.get('owner') !== '1' || params.get('preview') === '1') return;
    var D = global.DigitalAssetsStore;
    var p = D && params.get('id') ? D.getById(params.get('id')) : null;
    if (!p) return;

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function $(sel) { return document.querySelector(sel); }

    function removal() {
        var S = global.FL_ContentAppeal;
        var it = S && S.get ? S.get(p.id) : null;
        return it && it.stage !== 'restored' ? it : null;
    }

    function statusBadge(it) {
        if (it || p.forceDelisted) return '<span class="badge da-ca-badge"><i class="fa-solid fa-ban"></i> 平台下架</span>';
        var label = D.statusLabel ? D.statusLabel(p.status) : p.status;
        return '<span class="badge badge-paid">' + esc(label) + '</span>';
    }

    /** 本人看到的是商品自己的素材（页面里原来的是买家视角的静态示意图，带锁） */
    function renderMedia() {
        var row = $('.da-media-row');
        if (!row) return;
        var items = D.mediaItems(p);
        row.innerHTML = items.map(function (m) {
            return '<div class="tile">' + (m.kind === 'video'
                ? '<video src="' + esc(m.url) + '" muted playsinline preload="metadata"></video><span class="ic"><i class="fa-solid fa-play"></i></span>'
                : '<img src="' + esc(m.url) + '" alt="">') + '</div>';
        }).join('');
        var head = row.previousElementSibling && row.previousElementSibling.querySelector('h3');
        if (head) head.textContent = '商品素材 · ' + D.mediaSummary(p);
        /* 「购买后可获得」是写给买家的，本人视图不显示 */
        document.querySelectorAll('.da-section').forEach(function (sec) {
            var h = sec.querySelector('h3');
            if (h && /购买后可获得/.test(h.textContent)) sec.hidden = true;
        });
    }

    function render() {
        p = D.getById(p.id) || p;
        var it = removal();
        var left = D.remaining(p);
        var hero = $('.da-hero img');
        if (hero && p.coverUrl) hero.src = p.coverUrl;
        var title = $('.da-title');
        if (title) title.textContent = p.title;
        var desc = $('.da-desc');
        if (desc) desc.textContent = p.description || '';
        var meta = $('.da-id');
        if (meta) meta.textContent = p.id + ' · ' + (D.supplyLabel ? D.supplyLabel(p) : '');
        var kicker = $('.da-kicker');
        if (kicker) kicker.innerHTML = '<span class="badge badge-brand">' + esc(D.typeLabel(p.assetType)) + '</span>' + statusBadge(it);
        document.querySelectorAll('.da-stat').forEach(function (st, i) {
            var l = st.querySelector('.l');
            var n = st.querySelector('.n');
            if (!l || !n) return;
            if (i === 0) { n.textContent = String(D.mediaCounts(p).total); l.textContent = '素材'; }
            if (l.textContent === '已售') n.textContent = String(p.soldCount || 0);
            if (l.textContent === '剩余') n.textContent = left === null ? '不限' : String(left);
        });
        renderMedia();

        var wrap = document.getElementById('daCaWrap');
        var Ui = global.FL_ContentAppealUI;
        if (it && Ui && Ui.statusBlock) {
            if (!wrap) {
                wrap = document.createElement('div');
                wrap.id = 'daCaWrap';
                wrap.className = 'da-ca-wrap';
                /* 放在简介下、创作者行上，进页面第一屏就能看到 */
                var anchor = $('.da-body .da-creator') || $('.da-body .da-stats');
                if (anchor) anchor.insertAdjacentElement('beforebegin', wrap);
                else if ($('.da-body')) $('.da-body').appendChild(wrap);
            }
            wrap.innerHTML = Ui.statusBlock(it);
        } else if (wrap) {
            wrap.remove();
        }

        var bar = $('.da-buybar');
        if (bar) {
            bar.innerHTML =
                '<div class="amt"><div class="p">我的商品</div>' +
                '<div class="u">' + (it ? '平台下架 · 不能编辑和上架' : '你是卖家 · 可管理橱窗与库存') + '</div></div>' +
                '<button type="button" class="btn ' + (it ? 'btn-secondary' : 'btn-primary') + '" id="btnDaManage">管理橱窗</button>';
            document.getElementById('btnDaManage').addEventListener('click', function () {
                location.href = 'creator-showcase-manage.html';
            });
        }
    }

    function boot() {
        var nav = $('.nav-bar .nav-title');
        if (nav) nav.textContent = '商品详情';
        var back = $('.nav-bar [data-back]');
        if (back) back.setAttribute('data-back', 'creator-showcase-manage.html');
        var st = document.createElement('style');
        /* 本人看自己的商品不加锁（线上 isLockedPreview 对本人为 false） */
        document.querySelectorAll('.da-media-row .blur').forEach(function (img) { img.classList.remove('blur'); });
        st.textContent =
            '.da-hero .lock{display:none}' +
            '.da-ca-wrap{margin:12px 0}' +
            '.da-kicker .da-ca-badge{background:rgba(239,68,68,.14);border:1px solid rgba(239,68,68,.35);color:var(--ca-red-fg,#FCA5A5)}' +
            '.da-kicker .da-ca-badge i{margin-right:3px;font-size:10px}';
        document.head.appendChild(st);
        render();
        global.addEventListener('fl-content-appeal-change', render);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})(window);
