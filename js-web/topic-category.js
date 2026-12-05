/**
 * 话题榜按内容一级筛选（规格 §9、§14 P2）。Web pages-web/topics.html、topic-detail.html 与 H5 pages/topics.html、topic-detail.html 共用。
 * - 每个话题带一个内容一级。正式规则（规格 §9）：按话题近 30 天帖子最多的一级自动计算，
 *   至少 3 条且占比不低于 40%，否则不归类。下方 TOPIC_L1 只是演示用的计算结果：原型话题大多
 *   不在样例帖的话题里，按规则算会几乎全部没有分类，所以写成固定表。
 * - 榜单上方加「全部 + 启用的内容一级」单选 chips，深链参数 `l1`；每行在统计后面显示分类，点击进发现页该一级。
 * - 话题详情在标题下显示分类，点击进发现页。
 * - 一级已停用：榜单不出该 chip，行和详情不显示分类（停用只关入口，§3.1）。
 * 依赖 FL_CONTENT_TAXONOMY（content-taxonomy-store.js）。
 */
(function (global) {
    var TX = global.FL_CONTENT_TAXONOMY;
    if (!TX) return;

    var TOPIC_L1 = {
        '富士山日出': 'style', 'Apex 大师之路': 'gaming', '雨夜小提琴': 'music', '城市街拍': 'style',
        'Solidity 入门': 'learn', '周五咖啡馆': 'lifestyle', '京都之春': 'lifestyle', '银盐时代': 'style',
        '京都拉面图鉴': 'lifestyle', 'Web3 创作者经济': 'learn', '深夜电台': 'chat', '公路电影': 'story',
        '北欧极简家': 'lifestyle', '手冲咖啡课': 'lifestyle', '马拉松首秀': 'fitness', '无人机航拍': 'style',
        '复古游戏机': 'gaming', '独立音乐人': 'music', '露营装备党': 'lifestyle', '猫咪行为学': 'learn',
        '二手胶片机': 'style', '阳台园艺': 'lifestyle', '极简衣橱': 'style', '城市骑行': 'fitness',
        '播客入门': 'learn', '水彩慢生活': 'style', '黑胶收藏': 'music', '街头滑板': 'fitness',
        '开源协作': 'learn', '周末市集': 'lifestyle', '晨跑打卡': 'fitness', '古风汉服': 'style',
        '机甲模型': 'acg', '小众播客': 'learn', '城市露营': 'lifestyle', '胶片冲洗': 'style',
        '室内绿植': 'lifestyle', '精酿啤酒': 'lifestyle', '古典吉他': 'music', '街霸格斗': 'gaming',
        '考研日记': 'learn', '减脂餐': 'fitness', '国风插画': 'acg', '二手市集': 'lifestyle',
        '地下 Live': 'music', '桌面搭案': 'lifestyle', '飞蝇钓': 'lifestyle', '地铁阅读': 'learn',
        '独立播客': 'learn', '夜跑安全': 'fitness'
    };

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
        });
    }

    function cleanTitle(text) {
        return String(text || '').replace(/^\s*#\s*/, '').replace(/\s+/g, ' ').trim();
    }

    /** 话题名 → 启用中的内容一级节点；没有映射或已停用时为 null */
    function l1Of(title) {
        var id = TOPIC_L1[cleanTitle(title)];
        if (!id) return null;
        var node = TX.getNode(id);
        if (!node || node.kind !== 'content') return null;
        if (TX.isOpen && !TX.isOpen(id)) return null;
        return node;
    }

    function nodeName(n) { return TX.nodeName ? TX.nodeName(n) : n.name; }

    function discoverHref(id) { return 'discover.html?category=' + encodeURIComponent(id); }

    function injectStyle() {
        if (document.getElementById('tpCatStyle')) return;
        var st = document.createElement('style');
        st.id = 'tpCatStyle';
        st.textContent =
            '.tp-cat-chips{display:flex;gap:8px;overflow-x:auto;padding:2px 0 12px;margin-bottom:4px;scrollbar-width:none}' +
            '.tp-cat-chips::-webkit-scrollbar{display:none}' +
            '.h5-tp-leaderboard~.tp-cat-empty,.tp-cat-chips--h5{padding-left:16px;padding-right:16px}' +
            '.tp-cat-chip{flex:none;height:30px;padding:0 12px;border-radius:999px;border:1px solid var(--border-color,rgba(255,255,255,.12));background:var(--bg-card,transparent);color:var(--text-secondary,rgba(255,255,255,.7));font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap}' +
            '.tp-cat-chip.on{border-color:transparent;background:var(--brand-purple,#7c3aed);color:#fff}' +
            '.tp-cat-tag{display:inline-flex;align-items:center;gap:4px;padding:0 8px;height:20px;border-radius:999px;background:rgba(139,92,246,.14);color:#c4b5fd;font-size:11px;font-weight:600;text-decoration:none;white-space:nowrap}' +
            '.tp-cat-tag:hover{background:rgba(139,92,246,.24)}' +
            '.tp-cat-filtered .tp-lb-row.is-lazy-hidden:not(.is-cat-out),.tp-cat-filtered .h5-lb-row.is-lazy-hidden:not(.is-cat-out){display:flex!important}' +
            '.tp-cat-filtered .tp-lb-row.is-cat-out,.tp-cat-filtered .h5-lb-row.is-cat-out{display:none!important}' +
            '.tp-cat-empty{padding:28px 12px;text-align:center;font-size:13px;color:var(--text-secondary,rgba(255,255,255,.6))}' +
            '.tp-cat-empty a{color:var(--brand-purple,#a78bfa);font-weight:600;margin-left:6px}' +
            '.td-cat-row{margin-top:8px}';
        document.head.appendChild(st);
    }

    /* ---------- 话题榜 ---------- */

    function mountBoard(board) {
        var rows = Array.prototype.slice.call(board.querySelectorAll('.tp-lb-row, .h5-lb-row'));
        if (!rows.length) return;
        rows.forEach(function (row) {
            var title = row.querySelector('.tp-lb-title, .h5-lb-title');
            var node = l1Of(title && title.textContent);
            row.setAttribute('data-topic-l1', node ? node.id : '');
            var stats = row.querySelector('.tp-lb-stats, .h5-lb-stats');
            if (!node || !stats || stats.querySelector('.tp-cat-tag')) return;
            var a = document.createElement('a');
            a.className = 'tp-cat-tag';
            a.href = discoverHref(node.id);
            a.title = '去发现页看「' + nodeName(node) + '」';
            a.innerHTML = (node.icon ? '<span aria-hidden="true">' + esc(node.icon) + '</span>' : '') + esc(nodeName(node));
            // 行本身 onclick 进话题详情，点分类时不触发
            a.addEventListener('click', function (e) { e.stopPropagation(); });
            stats.appendChild(a);
        });

        var params = new URLSearchParams(location.search);
        var active = params.get('l1') || '';
        var l1s = TX.getContentL1();
        if (active && !l1s.some(function (n) { return n.id === active; })) active = '';

        var chips = document.createElement('div');
        chips.className = 'tp-cat-chips' + (board.classList.contains('h5-tp-leaderboard') ? ' tp-cat-chips--h5' : '');
        chips.setAttribute('role', 'tablist');
        chips.setAttribute('aria-label', '按分类筛选话题');
        chips.innerHTML = '<button type="button" class="tp-cat-chip" data-l1="">全部</button>' +
            l1s.map(function (n) {
                return '<button type="button" class="tp-cat-chip" data-l1="' + esc(n.id) + '">' + (n.icon ? esc(n.icon) + ' ' : '') + esc(nodeName(n)) + '</button>';
            }).join('');
        board.parentNode.insertBefore(chips, board);

        var empty = document.createElement('div');
        empty.className = 'tp-cat-empty';
        empty.hidden = true;
        board.parentNode.insertBefore(empty, board.nextSibling);

        var more = document.getElementById('tpLbLoadMore');
        var moreWrap = more && more.parentNode !== board.parentNode ? more.parentNode : more;

        function apply() {
            chips.querySelectorAll('.tp-cat-chip').forEach(function (b) {
                var on = b.getAttribute('data-l1') === active;
                b.classList.toggle('on', on);
                b.setAttribute('aria-selected', on ? 'true' : 'false');
            });
            board.classList.toggle('tp-cat-filtered', !!active);
            var shown = 0;
            rows.forEach(function (row) {
                var out = !!active && row.getAttribute('data-topic-l1') !== active;
                row.classList.toggle('is-cat-out', out);
                if (!out) shown += 1;
            });
            if (active && !shown) {
                var node = TX.getNode(active);
                empty.innerHTML = '该分类暂无上榜话题<a href="' + discoverHref(active) + '">去发现页看看' + esc(node ? nodeName(node) : '') + '</a>';
                empty.hidden = false;
            } else {
                empty.hidden = true;
            }
            // 筛选时已列出全部命中的话题，「加载更多」不再适用
            if (moreWrap) moreWrap.hidden = !!active;
            var next = new URLSearchParams(location.search);
            if (active) next.set('l1', active); else next.delete('l1');
            var qs = next.toString();
            history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
        }

        chips.addEventListener('click', function (e) {
            var b = e.target.closest('[data-l1]');
            if (!b) return;
            active = b.getAttribute('data-l1') || '';
            apply();
        });
        apply();
    }

    /* ---------- 话题详情 ---------- */

    function mountDetail(h1) {
        var title = new URLSearchParams(location.search).get('t') || h1.textContent;
        var node = l1Of(title);
        if (!node || document.querySelector('.td-cat-row')) return;
        var row = document.createElement('div');
        row.className = 'td-cat-row';
        row.innerHTML = '<a class="tp-cat-tag" href="' + discoverHref(node.id) + '" title="去发现页看「' + esc(nodeName(node)) + '」">' +
            (node.icon ? '<span aria-hidden="true">' + esc(node.icon) + '</span>' : '') + '分类 · ' + esc(nodeName(node)) +
            ' <i class="fa-solid fa-chevron-right" style="font-size:9px"></i></a>';
        h1.insertAdjacentElement('afterend', row);
    }

    function init() {
        injectStyle();
        document.querySelectorAll('.tp-leaderboard, .h5-tp-leaderboard').forEach(mountBoard);
        var h1 = document.querySelector('.td-hero h1, .h5-td-hero h1');
        if (h1) mountDetail(h1);
    }

    global.FL_TOPIC_CATEGORY = { l1Of: l1Of, map: TOPIC_L1 };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})(window);
