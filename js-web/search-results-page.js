(function () {
    var params = new URLSearchParams(location.search);
    var q = params.get('q') || '';
    var tab = params.get('tab') || 'all';
    var l1 = params.get('l1') || '';
    var format = params.get('format') || 'all';
    var pay = params.get('pay') || 'all';
    var sort = params.get('sort') || 'hot';
    var input = document.getElementById('srQ');
    if (input) input.value = q;

    function esc(s) {
        var d = document.createElement('div');
        d.textContent = s == null ? '' : String(s);
        return d.innerHTML;
    }

    function href(next) {
        var p = new URLSearchParams(location.search);
        Object.keys(next).forEach(function (k) {
            if (!next[k]) p.delete(k);
            else p.set(k, next[k]);
        });
        return 'search.html?' + p.toString();
    }

    function render() {
        var TX = window.FL_CONTENT_TAXONOMY;
        var api = window.FL_SEARCH_RESULTS;
        var data = api ? api.search(q, { l1: l1, format: format, pay: pay, sort: sort }) : { posts: [], creators: [], topics: [], cats: [] };
        var tabs = document.getElementById('srTabs');
        var filters = document.getElementById('srFilters');
        var list = document.getElementById('srList');
        var names = [['all', '综合'], ['creators', '创作者'], ['posts', '内容'], ['topics', '话题'], ['cats', '分类']];
        tabs.innerHTML = names.map(function (pair) {
            return '<a class="' + (tab === pair[0] ? 'on' : '') + '" href="' + href({ tab: pair[0] === 'all' ? '' : pair[0] }) + '">' + pair[1] + '</a>';
        }).join('');
        var l1s = TX ? TX.getContentL1() : [];
        filters.innerHTML =
            '<select id="srL1"><option value="">全部分类</option>' + l1s.map(function (n) {
                return '<option value="' + n.id + '"' + (n.id === l1 ? ' selected' : '') + '>' + esc(TX.nodeName(n)) + '</option>';
            }).join('') + '</select>' +
            '<select id="srFormat"><option value="all">全部形式</option><option value="image">图文</option><option value="video">视频</option><option value="live">直播</option></select>' +
            '<select id="srPay"><option value="all">全部付费</option><option value="free">免费</option><option value="subscribe">订阅专享</option><option value="ppv">单篇付费</option></select>';
        document.getElementById('srFormat').value = format;
        document.getElementById('srPay').value = pay;
        ['srL1', 'srFormat', 'srPay'].forEach(function (id) {
            document.getElementById(id).addEventListener('change', function (e) {
                var key = id === 'srL1' ? 'l1' : id === 'srFormat' ? 'format' : 'pay';
                var val = e.target.value;
                if (val === 'all') val = '';
                location.href = href(key === 'l1' ? { l1: val } : (key === 'format' ? { format: val || 'all' } : { pay: val || 'all' }));
            });
        });
        var html = '';
        function postsHtml(rows) {
            if (!rows.length) return '<div class="sr-empty">该类型暂无结果</div>';
            return rows.map(function (p) {
                return '<div class="sr-card"><a href="discover.html?category=' + esc(p.primaryCategory || '') + '&sub=' + esc(p.categoryId || '') + '">' + esc(p.title) + '</a><div>' + esc(p.author) + ' ' + esc(p.handle || '') + '</div></div>';
            }).join('');
        }
        if (!q) {
            html = '<div class="sr-empty">输入关键词后查看结果</div>';
        } else if (tab === 'creators') {
            html = data.creators.length ? data.creators.map(function (c) {
                return '<div class="sr-card"><b>' + esc(c.author) + '</b> ' + esc(c.handle) + '</div>';
            }).join('') : '<div class="sr-empty">该类型暂无结果</div>';
        } else if (tab === 'topics') {
            html = data.topics.length ? data.topics.map(function (t) {
                return '<div class="sr-card">#' + esc(t) + '</div>';
            }).join('') : '<div class="sr-empty">该类型暂无结果</div>';
        } else if (tab === 'cats') {
            html = data.cats.length ? data.cats.map(function (c) {
                var id = c.node.id;
                var parent = c.path[0] && c.path[0].id;
                var link = c.node.level === 1 ? 'discover.html?category=' + parent : 'discover.html?category=' + parent + '&sub=' + id;
                return '<div class="sr-card"><a href="' + link + '">' + esc(c.path.map(function (n) { return TX.nodeName(n); }).join(' / ')) + '</a></div>';
            }).join('') : '<div class="sr-empty">该类型暂无结果</div>';
        } else if (tab === 'posts') {
            html = postsHtml(data.posts);
        } else {
            if (!data.posts.length && !data.creators.length && !data.cats.length) {
                var hot = l1s.slice(0, 4).map(function (n) {
                    return '<a href="discover.html?category=' + n.id + '">' + esc(TX.nodeName(n)) + '</a>';
                }).join(' · ');
                html = '<div class="sr-empty">没有找到“' + esc(q) + '”相关结果</div><div>' + hot + '</div>';
            } else {
                html = postsHtml(data.posts.slice(0, 8));
            }
        }
        list.innerHTML = html;
    }
    render();
})();
