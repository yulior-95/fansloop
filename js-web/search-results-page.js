(function () {
    var params = new URLSearchParams(location.search);
    var q = params.get('q') || '';
    var tab = params.get('tab') || 'all';
    var l1 = params.get('l1') || '';
    var format = params.get('format') || 'all';
    var pay = params.get('pay') || 'all';
    var sort = params.get('sort') || 'rel';
    var input = document.getElementById('srQ');
    if (input) input.value = q;
    var headerInput = document.querySelector('.app-header .h-search input[type="search"]');
    if (headerInput && q) headerInput.value = q;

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
            '<select id="srPay"><option value="all">全部付费</option><option value="free">免费</option><option value="subscribe">订阅专享</option><option value="ppv">单篇付费</option></select>' +
            '<select id="srSort"><option value="rel">相关</option><option value="new">最新</option><option value="hot">热门</option></select>';
        document.getElementById('srFormat').value = format;
        document.getElementById('srPay').value = pay;
        document.getElementById('srSort').value = sort || 'rel';
        ['srL1', 'srFormat', 'srPay', 'srSort'].forEach(function (id) {
            document.getElementById(id).addEventListener('change', function (e) {
                var val = e.target.value;
                if (id === 'srL1') location.href = href({ l1: val });
                else if (id === 'srFormat') location.href = href({ format: val === 'all' ? '' : val });
                else if (id === 'srPay') location.href = href({ pay: val === 'all' ? '' : val });
                else location.href = href({ sort: val === 'rel' ? '' : val });
            });
        });
        var html = '';
        /**
         * 内容结果直接打开发现页详情（?post=）。分类仍启用时带上分类，关掉详情回到该分类；
         * 分类已停用时不带，关掉详情回到热门，但用户先看到的是这条帖子本身（规格 §3.1：停用只关入口）。
         */
        function postHref(p) {
            var q = new URLSearchParams();
            var open = function (id) { return id && (!TX.isOpen || TX.isOpen(id)); };
            if (open(p.primaryCategory) && p.primaryCategory !== 'uncategorized') {
                q.set('category', p.primaryCategory);
                if (open(p.categoryId)) q.set('sub', p.categoryId);
            }
            q.set('post', p.id);
            return 'discover.html?' + q.toString();
        }
        function postsHtml(rows) {
            if (!rows.length) return '<div class="sr-empty">该类型暂无结果</div>';
            return rows.map(function (p) {
                return '<div class="sr-card"><a href="' + esc(postHref(p)) + '">' + esc(p.title) + '</a><div>' + esc(p.author) + ' ' + esc(p.handle || '') + '</div></div>';
            }).join('');
        }
        function creatorsHtml(rows) {
            if (!rows.length) return '<div class="sr-empty">该类型暂无结果</div>';
            return rows.map(function (c) {
                // 停用的一级不在创作者行出现（规格 §3.1）
                var root = c.primary && TX && (!TX.isOpen || TX.isOpen(c.primary)) ? TX.nodeName(c.primary) : '';
                return '<div class="sr-card"><a href="creator-profile.html?u=' + encodeURIComponent(c.handle) + '">' + esc(c.author) + '</a> <span class="sr-sub">' + esc(c.handle) + (root ? ' · ' + esc(root) : '') + '</span></div>';
            }).join('');
        }
        function catsHtml(rows) {
            if (!rows.length) return '<div class="sr-empty">该类型暂无结果</div>';
            return rows.map(function (c) {
                var id = c.node.id;
                var parent = c.path[0] && c.path[0].id;
                var link = c.path.length === 1 ? 'discover.html?category=' + parent : 'discover.html?category=' + parent + '&sub=' + id;
                return '<div class="sr-card"><a href="' + link + '">' + esc(c.path.map(function (n) { return TX.nodeName(n); }).join(' / ')) + '</a></div>';
            }).join('');
        }
        function section(title, more, body) {
            return '<div class="sr-sec"><div class="sr-sec-h"><span>' + title + '</span>' + (more ? '<a href="' + more + '">查看全部</a>' : '') + '</div>' + body + '</div>';
        }
        if (!q) {
            html = '<div class="sr-empty">输入关键词后查看结果</div>';
        } else if (tab === 'creators') {
            html = creatorsHtml(data.creators);
        } else if (tab === 'topics') {
            html = data.topics.length ? data.topics.map(function (t) {
                return '<div class="sr-card"><a href="search.html?q=' + encodeURIComponent('#' + t) + '">#' + esc(t) + '</a></div>';
            }).join('') : '<div class="sr-empty">该类型暂无结果</div>';
        } else if (tab === 'cats') {
            html = catsHtml(data.cats);
        } else if (tab === 'posts') {
            html = postsHtml(data.posts);
        } else if (!data.posts.length && !data.creators.length && !data.cats.length) {
            var api2 = window.FL_SEARCH_RESULTS;
            var hot = (api2 && api2.hotL1 ? api2.hotL1(4) : l1s.slice(0, 4)).map(function (n) {
                return '<a href="discover.html?category=' + n.id + '">' + esc(TX.nodeName(n)) + '</a>';
            }).join(' · ');
            var topics = api2 && api2.hotTopics ? api2.hotTopics(4) : [];
            var topicHtml = topics.map(function (t) {
                return '<a href="search.html?q=' + encodeURIComponent('#' + t.name) + '">#' + esc(t.name) + '</a>';
            }).join(' · ');
            html = '<div class="sr-empty">没有找到“' + esc(q) + '”相关结果</div>' +
                '<div class="sr-hot"><span>热门分类</span>' + hot + '</div>' +
                (topicHtml ? '<div class="sr-hot"><span>热门话题</span>' + topicHtml + '</div>' : '');
        } else {
            html = '';
            if (data.creators.length) html += section('创作者', href({ tab: 'creators' }), creatorsHtml(data.creators.slice(0, 3)));
            if (data.cats.length) html += section('分类', href({ tab: 'cats' }), catsHtml(data.cats.slice(0, 4)));
            html += section('内容', data.posts.length > 8 ? href({ tab: 'posts' }) : '', postsHtml(data.posts.slice(0, 8)));
        }
        list.innerHTML = html;
    }
    render();
})();
