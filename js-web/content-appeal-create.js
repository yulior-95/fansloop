/**
 * 创建内容页「平台强制下架」面板（docs/content-appeal-requirements.md 第六节）。
 * Web pages-web/create.html、H5 pages/create.html 共用，挂在 #crRemovedWorksMount。
 * 线上 Web 对应 src/components/RemovedWorks.vue；本面板补了封面、类型、下架时间、查看作品。
 * ?removed=<作品 id>：只显示这一条并滚到面板（通知「去申诉」），右上「查看全部」。
 */
(function (global) {
    var S = global.FL_ContentAppeal;
    var UI = global.FL_ContentAppealUI;
    var mount = document.getElementById('crRemovedWorksMount');
    if (!S || !UI || !mount) return;
    var isH5 = UI.isH5;
    var esc = UI.esc;

    var CSS = [
        '.ca-panel{margin:0 0 22px;border:1px solid var(--ca-line);background:var(--ca-card);border-radius:16px;padding:16px 20px;color:var(--ca-fg);scroll-margin-top:96px}',
        '.ca-panel.is-focus{box-shadow:0 0 0 2px rgba(239,68,68,.55)}',
        '.ca-panel-hd{display:flex;align-items:center;gap:10px;justify-content:space-between;flex-wrap:wrap}',
        '.ca-panel-hd h3{margin:0;font-size:16px;font-weight:800;display:flex;align-items:center;gap:8px}',
        '.ca-panel-hd h3 i{color:var(--ca-red-fg)}',
        '.ca-panel-hd .n{font-size:12px;font-weight:700;color:var(--ca-fg3)}',
        '.ca-panel-all{height:30px;padding:0 12px;border-radius:8px;border:1px solid var(--ca-line);background:transparent;color:var(--ca-fg);font-size:12px;font-weight:600;cursor:pointer}',
        '.ca-row{display:flex;gap:14px;align-items:flex-start;border-top:1px solid var(--ca-line);margin-top:14px;padding-top:14px}',
        '.ca-row-cover{width:64px;height:64px;border-radius:10px;object-fit:cover;flex-shrink:0;background:#222;cursor:pointer}',
        '.ca-row-main{flex:1;min-width:0}',
        '.ca-row-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
        '.ca-row-top strong{font-size:14px;font-weight:700;word-break:break-word}',
        '.ca-type{font-size:11px;font-weight:700;padding:2px 7px;border-radius:6px;background:rgba(168,85,247,.14);color:var(--ca-fg2)}',
        '.ca-row-meta{margin-top:6px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;color:var(--ca-fg3)}',
        '.ca-row p{margin:6px 0 0;font-size:13px;line-height:1.6;color:var(--ca-fg2);word-break:break-word}',
        '.ca-row p b{color:var(--ca-fg);font-weight:600}',
        '.ca-row p.is-hint{color:var(--ca-amber-fg)}',
        '.ca-row-acts button i{font-size:11px;margin-right:2px}',
        '.ca-row-acts{display:flex;gap:8px;flex-shrink:0;align-self:center}',
        '.ca-row-acts button{height:32px;padding:0 12px;border-radius:8px;border:1px solid var(--ca-line);background:transparent;color:var(--ca-fg);font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap}',
        '.ca-row-acts button.is-primary{border:0;color:#fff;background:linear-gradient(135deg,#EF4444,#EC4899)}',
        '.ca-panel-ft{margin-top:14px;padding-top:12px;border-top:1px solid var(--ca-line);font-size:12px;color:var(--ca-fg3)}',
        '.ca-panel-ft a{color:var(--ca-red-fg);font-weight:700;text-decoration:none}',
        '.ca-panel-empty{margin:12px 0 0;font-size:13px;color:var(--ca-fg2)}',
        /* H5：卡片在发布类型下面，按钮换到下一行 */
        '.ca-panel.is-h5{margin:16px 0 0;padding:12px;border-radius:14px}',
        '.ca-panel.is-h5 .ca-panel-hd h3{font-size:14px}',
        '.ca-panel.is-h5 .ca-row{gap:10px;flex-wrap:wrap;margin-top:12px;padding-top:12px}',
        '.ca-panel.is-h5 .ca-row-cover{width:52px;height:52px}',
        '.ca-panel.is-h5 .ca-row-top strong{font-size:13px}',
        '.ca-panel.is-h5 .ca-row p{font-size:12px}',
        '.ca-panel.is-h5 .ca-row-acts{width:100%;align-self:auto}',
        '.ca-panel.is-h5 .ca-row-acts button{flex:1 1 auto;height:30px;padding:0 8px}'
    ].join('');

    function injectStyle() {
        UI.injectStyle();
        if (document.getElementById('caPanelStyle')) return;
        var st = document.createElement('style');
        st.id = 'caPanelStyle';
        st.textContent = CSS;
        document.head.appendChild(st);
    }

    function focusId() {
        var v = new URLSearchParams(location.search).get('removed');
        return v ? String(v) : '';
    }

    function rowHtml(it) {
        var acts = '<button type="button" data-ca-act="view-work" data-ca-id="' + esc(it.id) + '" data-ca-from="create.html">查看作品</button>' +
            UI.actionButtons(it, function (a) { return a.primary ? 'is-primary' : ''; });
        var lines = UI.infoLines(it, 'other').map(function (l) { return '<p' + (l.hint ? ' class="is-hint"' : '') + '>' + l.html + '</p>'; }).join('');
        return '<article class="ca-row" data-ca-row="' + esc(it.id) + '">' +
            '<img class="ca-row-cover" src="' + esc(it.cover) + '" alt="" data-ca-act="view-work" data-ca-id="' + esc(it.id) + '" data-ca-from="create.html">' +
            '<div class="ca-row-main"><div class="ca-row-top"><span class="ca-type">' + esc(it.type) + '</span><strong>' + esc(it.title || '未命名作品') + '</strong></div>' +
            '<div class="ca-row-meta">' + UI.pill(it) + '<span>' + esc(S.fmtTime(it.removedAt)) + ' 下架</span></div>' +
            '<p><b>下架原因：</b>' + esc(it.reason) + '</p>' + lines +
            '</div><div class="ca-row-acts">' + acts + '</div></article>';
    }

    function render(scroll) {
        injectStyle();
        var all = S.removed('work');
        var fid = focusId();
        var list = fid ? all.filter(function (it) { return it.id === fid; }) : all;
        if (!all.length && !fid) { mount.innerHTML = ''; return; }
        mount.innerHTML =
            '<section class="ca-panel' + (isH5 ? ' is-h5' : '') + (fid ? ' is-focus' : '') + '" id="caRemovedPanel" aria-live="polite">' +
            '<header class="ca-panel-hd"><h3><i class="fa-solid fa-ban" aria-hidden="true"></i> 平台强制下架 <span class="n">' + all.length + ' 条</span></h3>' +
            (fid ? '<button type="button" class="ca-panel-all" data-ca-all>查看全部</button>' : '') + '</header>' +
            (list.length ? list.map(rowHtml).join('') : '<p class="ca-panel-empty">暂无对应的下架作品，作品可能已恢复上架。</p>') +
            '<div class="ca-panel-ft">申诉记录在<a href="' + UI.recordHref('') + '">「我的申诉」</a>中查看</div>' +
            '</section>';
        if (scroll && fid) {
            var el = document.getElementById('caRemovedPanel');
            if (el) setTimeout(function () { el.scrollIntoView({ block: isH5 ? 'start' : 'center' }); }, 60);
        }
    }

    mount.addEventListener('click', function (e) {
        if (!e.target.closest('[data-ca-all]')) return;
        try {
            var u = new URL(location.href);
            u.searchParams.delete('removed');
            history.replaceState(history.state, '', u.pathname + u.search + u.hash);
        } catch (err) { /* ignore */ }
        render(false);
    });

    global.addEventListener('fl-content-appeal-change', function () { render(false); });
    render(true);
})(typeof window !== 'undefined' ? window : this);
