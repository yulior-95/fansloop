/**
 * 我的申诉：交易申诉 / 内容申诉 两个标签（docs/content-appeal-requirements.md 第八节）。
 * Web pages-web/my-appeals.html、H5 pages/my-appeals.html 共用。
 * 交易申诉：页面原有的提示和列表原样放进「交易申诉」标签。
 * 内容申诉：FL_ContentAppeal.records()（作品下架、数字商品下架、分类申诉），点卡片在卡片内展开详情。
 * 交易申诉的提示条右侧加「账变记录 ›」快捷入口（8.2 第 2 条）。
 * 地址：?tab=content 打开内容申诉；&id=<申诉单号> 展开这条并滚到可见处。
 */
(function (global) {
    var S = global.FL_ContentAppeal;
    var UI = global.FL_ContentAppealUI;
    if (!S || !UI) return;
    var isH5 = UI.isH5;
    var esc = UI.esc;
    var list = document.querySelector('.appeal-list');
    var hint = document.querySelector('.appeal-hint') || document.querySelector('.app-content > .hint');
    if (!list) return;

    var CSS = [
        '.ca-tabs{display:flex;gap:4px;padding:4px;margin:0 0 16px;border-radius:12px;background:var(--ca-input);border:1px solid var(--ca-line);max-width:880px;box-sizing:border-box}',
        '.ca-tabs button{flex:1;height:36px;border:0;border-radius:9px;background:transparent;color:var(--ca-fg2);font-size:14px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px}',
        '.ca-tabs button.active{background:var(--ca-card);color:var(--ca-fg);box-shadow:0 2px 8px rgba(0,0,0,.18)}',
        '.ca-tabs .cnt{min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:var(--ca-amber-bg);color:var(--ca-amber-fg);font-size:11px;line-height:18px}',
        '.ca-pane[hidden]{display:none}',
        '.ca-rec-list{max-width:880px;display:flex;flex-direction:column;gap:12px}',
        '.ca-rec{border-radius:var(--r-lg,14px);border:1px solid var(--ca-line);background:var(--ca-card);color:var(--ca-fg);scroll-margin-top:96px}',
        '.ca-rec.is-focus{box-shadow:0 0 0 2px rgba(168,85,247,.55)}',
        '.ca-rec-hd{display:block;width:100%;text-align:left;padding:16px 18px;border:0;background:transparent;color:inherit;font:inherit;cursor:pointer}',
        '.ca-rec-top{display:flex;align-items:center;gap:8px;justify-content:space-between}',
        '.ca-rec-type{font-size:12px;font-weight:800;color:var(--ca-fg2)}',
        '.ca-rec-type i{margin-right:5px;color:var(--ca-red-fg)}',
        '.ca-rec-obj{display:flex;gap:12px;align-items:center;margin-top:10px}',
        '.ca-rec-obj img,.ca-rec-obj .ph{width:48px;height:48px;border-radius:10px;object-fit:cover;flex-shrink:0;background:var(--ca-input)}',
        '.ca-rec-obj .ph{display:flex;align-items:center;justify-content:center;color:var(--ca-fg3)}',
        '.ca-rec-obj .t{font-size:14px;font-weight:700;line-height:1.35;word-break:break-word}',
        '.ca-rec-obj .m{margin-top:3px;font-size:12px;color:var(--ca-fg3);font-variant-numeric:tabular-nums;word-break:break-all}',
        '.ca-rec-desc{margin-top:10px;font-size:13px;line-height:1.55;color:var(--ca-fg2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
        '.ca-rec-more{margin-top:8px;font-size:12px;color:var(--ca-fg3)}',
        '.ca-rec-more i{margin-left:4px;transition:transform .15s}',
        '.ca-rec.is-open .ca-rec-more i{transform:rotate(180deg)}',
        '.ca-rec-bd{padding:0 18px 16px;border-top:1px solid var(--ca-line)}',
        '.ca-rec-bd dl{margin:12px 0 0;display:grid;grid-template-columns:80px 1fr;gap:8px 12px;font-size:13px;line-height:1.55}',
        '.ca-rec-bd dt{color:var(--ca-fg3)}.ca-rec-bd dd{margin:0;color:var(--ca-fg);word-break:break-word}',
        '.ca-steps{list-style:none;margin:14px 0 0;padding:0;display:flex;flex-direction:column;gap:10px}',
        '.ca-steps li{position:relative;padding-left:22px;font-size:13px;color:var(--ca-fg2)}',
        '.ca-steps li::before{content:"";position:absolute;left:3px;top:5px;width:9px;height:9px;border-radius:50%;background:var(--ca-line);border:1px solid var(--ca-fg3)}',
        '.ca-steps li.done::before{background:#A855F7;border-color:#A855F7}',
        '.ca-steps li.now::before{background:#F59E0B;border-color:#F59E0B}',
        '.ca-steps li.bad::before{background:#94A3B8;border-color:#94A3B8}',
        '.ca-steps li.ok::before{background:#10B981;border-color:#10B981}',
        '.ca-steps li b{color:var(--ca-fg);font-weight:700;margin-right:8px}',
        '.ca-steps li span{font-size:12px;color:var(--ca-fg3)}',
        '.ca-rec-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}',
        '.ca-rec-acts a,.ca-rec-acts button{height:32px;padding:0 14px;border-radius:8px;border:1px solid var(--ca-line);background:transparent;color:var(--ca-fg);font-size:12px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:6px;text-decoration:none}',
        '.ca-rec-tip{margin-top:12px;font-size:12px;color:var(--ca-fg3)}',
        '.ca-empty{max-width:880px;padding:40px 20px;text-align:center;border:1px dashed var(--ca-line);border-radius:14px;color:var(--ca-fg3);font-size:13px;line-height:1.6}',
        '.ca-empty b{display:block;color:var(--ca-fg);font-size:14px;margin-bottom:4px}',
        '.ca-hint-row{display:flex;align-items:flex-start;gap:10px}',
        '.ca-hint-row .tx{flex:1;min-width:0}',
        '.ca-tx-link{flex-shrink:0;align-self:center;color:#C084FC;font-size:12px;font-weight:700;text-decoration:none;white-space:nowrap}',
        '.ca-tx-link i{font-size:10px;margin-left:2px}',
        'html[data-fl-theme="light"] .ca-tx-link,:root[data-theme="light"] .ca-tx-link{color:#7C3AED}',
        /* H5 */
        '.ca-tabs.is-h5{margin:10px 16px 0;max-width:none}',
        '.ca-tabs.is-h5 button{height:32px;font-size:13px}',
        '.ca-pane.is-h5 .ca-rec-list{margin:10px 16px 0;gap:10px}',
        '.ca-pane.is-h5 .ca-rec-hd{padding:14px}',
        '.ca-pane.is-h5 .ca-rec-bd{padding:0 14px 14px}',
        '.ca-pane.is-h5 .ca-rec-bd dl{grid-template-columns:68px 1fr;font-size:12px}',
        '.ca-pane.is-h5 .ca-rec-acts a,.ca-pane.is-h5 .ca-rec-acts button{flex:1;justify-content:center}',
        '.ca-pane.is-h5 .ca-empty{margin:10px 16px 0}',
        '.ca-pane.is-h5 > .hint{margin:10px 16px 0}'
    ].join('');

    function injectStyle() {
        UI.injectStyle();
        if (document.getElementById('caMyStyle')) return;
        var st = document.createElement('style');
        st.id = 'caMyStyle';
        st.textContent = CSS;
        document.head.appendChild(st);
    }

    var TYPE_ICON = { '作品下架': 'fa-ban', '数字商品下架': 'fa-ban', '分类申诉': 'fa-scale-balanced' };
    var PILL = { pending: 'pending', approved: 'approved', denied: 'denied' };

    function steps(r) {
        var h = '<li class="done"><b>提交申诉</b><span>' + esc(S.fmtTime(r.at)) + '</span></li>';
        if (r.status === 'pending') {
            h += '<li class="now"><b>平台处理中</b><span>通常 3 个工作日内处理，期间不能撤回</span></li><li><b>处理结果</b><span>请留意通知消息</span></li>';
        } else {
            h += '<li class="done"><b>平台处理</b><span>' + esc(S.fmtTime(r.handledAt)) + '</span></li>' +
                '<li class="' + (r.status === 'approved' ? 'ok' : 'bad') + '"><b>' + (r.status === 'approved' ? '已通过' : '未通过') + '</b><span>' + esc(r.note || '') + '</span></li>';
        }
        return h;
    }

    /** 未通过时底部说明（8.2 第 5 条） */
    function deniedTip(r) {
        return r.status === 'denied' ? '<p class="ca-rec-tip">如仍有异议，请联系客服。</p>' : '';
    }

    function actions(r) {
        var a = '';
        var removal = r.source === 'removal';
        if (removal && r.kind === 'work' && !r.deleted) {
            if (r.status === 'approved' && r.restored) a += '<a href="profile.html"><i class="fa-regular fa-image"></i> 查看动态</a>';
            else a += '<button type="button" data-ca-act="view-work" data-ca-id="' + esc(r.itemId) + '" data-ca-from="' + esc('my-appeals.html?tab=content&id=' + r.no) + '"><i class="fa-regular fa-eye"></i> 查看作品</button>';
        }
        if (removal && r.kind === 'product') {
            a += '<a href="' + (isH5 ? 'creator-showcase-manage.html' : 'creator-showcase.html?owner=1') + '"><i class="fa-solid fa-store"></i> 查看商品</a>';
        }
        return a ? '<div class="ca-rec-acts">' + a + '</div>' : '';
    }

    function recHtml(r) {
        var cover = r.cover ? '<img src="' + esc(r.cover) + '" alt="">' : '<span class="ph"><i class="fa-solid fa-layer-group"></i></span>';
        var meta = '申诉单号 ' + esc(r.displayNo || r.no) + '</div><div class="m">提交于 ' + esc(S.fmtTime(r.at));
        var dl = '<dt>' + esc(r.reasonLabel) + '</dt><dd>' + esc(r.reason) + '</dd>';
        if (r.source !== 'taxonomy') dl += '<dt>下架时间</dt><dd>' + esc(S.fmtTime(r.removedAt)) + '</dd>';
        dl += '<dt>' + esc(r.textLabel || '申诉说明') + '</dt><dd>' + esc(r.text) + '</dd>';
        if (r.images && r.images.length) dl += '<dt>凭证图片</dt><dd>' + S.evidenceHtml(r.images) + '</dd>';
        if (r.status !== 'pending') dl += '<dt>处理说明</dt><dd>' + esc(r.note || '—') + '</dd>';
        if (r.deleted) dl += '<dt>作品</dt><dd>已删除</dd>';
        return '<article class="ca-rec" data-ca-rec="' + esc(r.no) + '">' +
            '<button type="button" class="ca-rec-hd" aria-expanded="false">' +
            '<div class="ca-rec-top"><span class="ca-rec-type"><i class="fa-solid ' + (TYPE_ICON[r.type] || 'fa-ban') + '"></i>' + esc(r.type) + '</span>' +
            '<span class="ca-pill ca-pill--' + PILL[r.status] + '">' + esc(r.statusLabel) + '</span></div>' +
            '<div class="ca-rec-obj">' + cover + '<div><div class="t">' + esc(r.title) + '</div><div class="m">' + meta + '</div></div></div>' +
            '<div class="ca-rec-desc">' + esc(r.text) + '</div>' +
            '<div class="ca-rec-more">查看详情<i class="fa-solid fa-chevron-down"></i></div>' +
            '</button>' +
            '<div class="ca-rec-bd" hidden><dl>' + dl + '</dl><ol class="ca-steps">' + steps(r) + '</ol>' + actions(r) +
            deniedTip(r) +
            '</div></article>';
    }

    /* ---------- 标签与两个面板 ---------- */
    injectStyle();
    var tradePane = document.createElement('div');
    tradePane.className = 'ca-pane' + (isH5 ? ' is-h5' : '');
    tradePane.setAttribute('data-ca-pane', 'trade');
    list.parentNode.insertBefore(tradePane, hint || list);
    if (hint) {
        tradePane.appendChild(hint);
        /* 提示条右侧加去账变记录的快捷入口：两端都是同目录的 transactions.html */
        if (!hint.querySelector('.ca-tx-link')) {
            var tx = document.createElement('div');
            tx.className = 'tx';
            while (hint.firstChild) tx.appendChild(hint.firstChild);
            hint.appendChild(tx);
            hint.classList.add('ca-hint-row');
            var link = document.createElement('a');
            link.className = 'ca-tx-link';
            link.href = 'transactions.html';
            link.innerHTML = '账变记录<i class="fa-solid fa-chevron-right" aria-hidden="true"></i>';
            hint.appendChild(link);
        }
    }
    tradePane.appendChild(list);

    var contentPane = document.createElement('div');
    contentPane.className = 'ca-pane' + (isH5 ? ' is-h5' : '');
    contentPane.setAttribute('data-ca-pane', 'content');
    contentPane.hidden = true;
    tradePane.parentNode.insertBefore(contentPane, tradePane.nextSibling);

    var tabs = document.createElement('div');
    tabs.className = 'ca-tabs' + (isH5 ? ' is-h5' : '');
    tabs.setAttribute('role', 'tablist');
    tabs.innerHTML = '<button type="button" role="tab" data-ca-tab="trade">交易申诉</button>' +
        '<button type="button" role="tab" data-ca-tab="content">内容申诉<span class="cnt" hidden></span></button>';
    tradePane.parentNode.insertBefore(tabs, tradePane);

    function renderContent(focusNo) {
        var recs = S.records();
        var pending = recs.filter(function (r) { return r.status === 'pending'; }).length;
        var cnt = tabs.querySelector('.cnt');
        cnt.textContent = String(pending);
        cnt.hidden = !pending;
        var hintCls = isH5 ? 'hint' : 'appeal-hint';
        contentPane.innerHTML = '<div class="' + hintCls + '"><i class="fa-solid fa-circle-info"></i> 内容申诉从我的主页「下架」、创建内容页「平台强制下架」、我的橱窗或通知里发起。每次下架只能申诉一次，处理中不能撤回。</div>' +
            (recs.length ? '<div class="ca-rec-list">' + recs.map(recHtml).join('') + '</div>'
                : '<div class="ca-empty"><b>暂无内容申诉</b>作品或商品被平台下架、分类被调整时，可以在对应页面提交申诉。</div>');
        if (focusNo) {
            var el = null;
            contentPane.querySelectorAll('[data-ca-rec]').forEach(function (n) { if (n.getAttribute('data-ca-rec') === focusNo) el = n; });
            if (el) {
                toggle(el, true);
                el.classList.add('is-focus');
                setTimeout(function () { el.scrollIntoView({ block: 'center' }); }, 60);
            }
        }
    }

    function toggle(rec, open) {
        var bd = rec.querySelector('.ca-rec-bd');
        var hd = rec.querySelector('.ca-rec-hd');
        open = open == null ? bd.hidden : open;
        bd.hidden = !open;
        rec.classList.toggle('is-open', open);
        hd.setAttribute('aria-expanded', open ? 'true' : 'false');
        rec.querySelector('.ca-rec-more').firstChild.textContent = open ? '收起详情' : '查看详情';
    }

    function setTab(tab, keepUrl) {
        tabs.querySelectorAll('[data-ca-tab]').forEach(function (b) {
            var on = b.getAttribute('data-ca-tab') === tab;
            b.classList.toggle('active', on);
            b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        tradePane.hidden = tab !== 'trade';
        contentPane.hidden = tab !== 'content';
        if (keepUrl) return;
        try {
            var u = new URL(location.href);
            if (tab === 'content') u.searchParams.set('tab', 'content'); else u.searchParams.delete('tab');
            u.searchParams.delete('id');
            history.replaceState(history.state, '', u.pathname + u.search + u.hash);
        } catch (e) { /* ignore */ }
    }

    tabs.addEventListener('click', function (e) {
        var b = e.target.closest('[data-ca-tab]');
        if (b) setTab(b.getAttribute('data-ca-tab'));
    });
    contentPane.addEventListener('click', function (e) {
        var hd = e.target.closest('.ca-rec-hd');
        if (hd) toggle(hd.closest('.ca-rec'));
    });
    global.addEventListener('fl-content-appeal-change', function () { renderContent(''); });

    var q = new URLSearchParams(location.search);
    var tab = q.get('tab') === 'content' ? 'content' : 'trade';
    renderContent(tab === 'content' ? q.get('id') : '');
    setTab(tab, true);
})(typeof window !== 'undefined' ? window : this);
