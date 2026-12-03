(function () {
    var TX = window.FL_CONTENT_TAXONOMY;
    var A = window.FL_DISCOVER_ACCESS;
    if (!TX || !A) return;
    var params = new URLSearchParams(location.search);
    var active = params.get('category') || TX.HOT_ID;
    var sub = params.get('sub') || '';
    if (!TX.getNode(active) && TX.mapLegacyId) {
        var mapped = TX.mapLegacyId(active);
        if (mapped && mapped.l1) {
            active = mapped.l1;
            sub = mapped.l2 || '';
        }
    }
    // 停用的节点只关入口：深链落到热门（规格 §3.1）
    if (TX.isOpen) {
        if (!TX.isOpen(active)) { active = TX.HOT_ID; sub = ''; }
        if (sub && !TX.isOpen(sub)) sub = '';
    }

    function esc(s) {
        var d = document.createElement('div');
        d.textContent = s == null ? '' : String(s);
        return d.innerHTML;
    }

    function go(cat, nextSub) {
        var p = new URLSearchParams();
        if (cat && cat !== TX.HOT_ID) p.set('category', cat);
        if (nextSub) p.set('sub', nextSub);
        location.href = 'discover.html' + (p.toString() ? '?' + p.toString() : '');
    }

    var pills = document.getElementById('h5Pills');
    pills.innerHTML = TX.getLevel1().map(function (n) {
        return '<button type="button" class="' + (n.id === active ? 'on' : '') + '" data-cat="' + n.id + '">' + (n.icon || '') + ' ' + esc(n.name) + '</button>';
    }).join('');
    pills.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-cat]');
        if (btn) go(btn.getAttribute('data-cat'), '');
    });

    var subs = document.getElementById('h5Subs');
    var node = TX.getNode(active);
    if (node && node.kind === 'content') {
        subs.innerHTML = '<button type="button" class="' + (sub ? '' : 'on') + '" data-sub="">全部</button>' +
            TX.getL2(active).map(function (n) {
                return '<button type="button" class="' + (n.id === sub ? 'on' : '') + '" data-sub="' + n.id + '">' + esc(n.name) + '</button>';
            }).join('');
        subs.addEventListener('click', function (e) {
            var btn = e.target.closest('[data-sub]');
            if (btn) go(active, btn.getAttribute('data-sub'));
        });
    }

    var list = A.filterFeedForDiscover(active, { l2: sub });
    var grid = document.getElementById('h5Grid');
    if (!list.length) {
        grid.innerHTML = '<div class="h5-empty">该分类暂无内容</div>';
        return;
    }
    grid.innerHTML = '<div class="h5-grid">' + list.map(function (p) {
        return '<div class="h5-card"><div class="cover"></div><div class="t">' + esc(p.title) + '</div></div>';
    }).join('') + '</div>' +
        // 游客最多 5 条，末尾接登录卡片（规格 §6.2 第 3 步）
        (A.isGuest && A.isGuest()
            ? '<div class="h5-guest-end"><p>登录查看更多内容</p><a class="h5-guest-btn" href="login.html">登录</a></div>'
            : '');
})();
