(function () {
    var TX = window.FL_CONTENT_TAXONOMY;
    var A = window.FL_DISCOVER_ACCESS;
    if (!TX || !A) return;
    var params = new URLSearchParams(location.search);
    var active = params.get('category') || TX.HOT_ID;
    var sub = params.get('sub') || '';
    var tag = params.get('tag') || '';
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
    // 热门下的 sub 是分类热榜选中的内容一级；其他频道没有二级行（规格 §6.1，P2）
    var hotBoard = active === TX.HOT_ID;
    var node0 = TX.getNode(active);
    if (sub && node0 && node0.kind === 'channel') {
        var okL1 = hotBoard && TX.getContentL1().some(function (n) { return n.id === sub; });
        if (!okL1) sub = '';
    }

    function esc(s) {
        var d = document.createElement('div');
        d.textContent = s == null ? '' : String(s);
        return d.innerHTML;
    }

    function go(cat, nextSub, nextTag) {
        var p = new URLSearchParams();
        if (cat && cat !== TX.HOT_ID) p.set('category', cat);
        if (nextSub) p.set('sub', nextSub);
        if (nextTag) p.set('tag', nextTag);
        // 页内切换频道、二级、标签用 replace，不叠加历史：左上返回直接回到进来的页面（搜索页或其他入口）
        location.replace('discover.html' + (p.toString() ? '?' + p.toString() : ''));
    }

    var pills = document.getElementById('h5Pills');
    pills.innerHTML = TX.getLevel1().map(function (n) {
        return '<button type="button" class="' + (n.id === active ? 'on' : '') + '" data-cat="' + n.id + '">' + (n.icon || '') + ' ' + esc(n.name) + '</button>';
    }).join('');
    pills.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-cat]');
        if (btn) go(btn.getAttribute('data-cat'), '');
    });

    // 选中项在横向条外时滚到中间（从搜索浮层点排在后面的频道进来时也能看到选中项）
    function revealOn(row) {
        var on = row && row.querySelector('button.on');
        if (!on) return;
        var delta = on.getBoundingClientRect().left - row.getBoundingClientRect().left;
        row.scrollLeft += delta - (row.clientWidth - on.offsetWidth) / 2;
    }
    revealOn(pills);

    var subs = document.getElementById('h5Subs');
    var node = TX.getNode(active);
    if (hotBoard) {
        subs.setAttribute('aria-label', '分类热榜');
        subs.innerHTML = '<button type="button" class="' + (sub ? '' : 'on') + '" data-sub="">全部</button>' +
            TX.getContentL1().map(function (n) {
                return '<button type="button" class="' + (n.id === sub ? 'on' : '') + '" data-sub="' + n.id + '">' + (n.icon || '') + ' ' + esc(n.name) + '</button>';
            }).join('');
        subs.addEventListener('click', function (e) {
            var btn = e.target.closest('[data-sub]');
            if (btn) go(active, btn.getAttribute('data-sub'));
        });
    } else if (node && node.kind === 'content') {
        subs.innerHTML = '<button type="button" class="' + (sub ? '' : 'on') + '" data-sub="">全部</button>' +
            TX.getL2(active).map(function (n) {
                return '<button type="button" class="' + (n.id === sub ? 'on' : '') + '" data-sub="' + n.id + '">' + esc(n.name) + '</button>';
            }).join('');
        subs.addEventListener('click', function (e) {
            var btn = e.target.closest('[data-sub]');
            if (btn) go(active, btn.getAttribute('data-sub'), tag);
        });

        // 一级页按标签筛选：该一级使用最多的 8 个标签与话题，单选，深链 tag（规格 §14 P2）
        var TG = window.FL_CONTENT_TAGS;
        var count = {};
        var T0 = window.FL_DISCOVER_TAXONOMY;
        A.filterFeedForDiscover(active, {}).forEach(function (p) {
            (T0 && T0.labelsOf ? T0.labelsOf(p) : (p.tags || [])).forEach(function (name) {
                if (TG && TG.isDisabled && TG.isDisabled(name)) return;
                count[name] = (count[name] || 0) + 1;
            });
        });
        var top = Object.keys(count).sort(function (a, b) { return count[b] - count[a] || a.localeCompare(b); }).slice(0, 8);
        if (tag && top.indexOf(tag) < 0) top.push(tag);
        if (top.length) {
            var tagRow = document.createElement('div');
            tagRow.className = 'h5-subs h5-tags';
            tagRow.setAttribute('aria-label', '按标签筛选');
            tagRow.innerHTML = '<span class="h5-tags-lb"># 标签</span>' + top.map(function (name) {
                return '<button type="button" class="' + (name === tag ? 'on' : '') + '" data-tag="' + esc(name) + '" aria-pressed="' + (name === tag) + '">' + esc(name) + '</button>';
            }).join('');
            subs.insertAdjacentElement('afterend', tagRow);
            tagRow.addEventListener('click', function (e) {
                var btn = e.target.closest('[data-tag]');
                if (!btn) return;
                var name = btn.getAttribute('data-tag');
                go(active, sub, name === tag ? '' : name);
            });
        }
    } else {
        tag = '';
    }

    revealOn(subs);
    var list = A.filterFeedForDiscover(active, hotBoard ? { l1: sub } : { l2: sub, tag: tag });
    var grid = document.getElementById('h5Grid');
    if (!list.length) {
        grid.innerHTML = '<div class="h5-empty">' + (hotBoard && sub ? '该分类本周暂无热门' : tag ? '没有符合当前筛选的内容' : '该分类暂无内容') + '</div>';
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
