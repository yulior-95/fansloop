/**
 * 搜索结果。Web 与 H5 共用筛选规则。
 */
(function (global) {
    function tx() { return global.FL_CONTENT_TAXONOMY; }
    function posts() {
        var T = global.FL_DISCOVER_TAXONOMY;
        return T && T.posts ? T.posts : [];
    }
    function hidden(p) {
        var P = global.FL_CONTENT_PREFS;
        return P && P.hiddenByRating && P.hiddenByRating(p);
    }
    function discoverable(p) {
        var C = global.FL_CREATOR_TAXONOMY;
        if (C && C.isDiscoverable && !C.isDiscoverable(p.handle)) return false;
        return p.creatorDiscoverable !== false;
    }
    function blob(p) {
        var TX = tx();
        var cat = TX && p.categoryId ? TX.nodeName(p.categoryId) : '';
        var root = TX && p.primaryCategory ? TX.nodeName(p.primaryCategory) : '';
        return [p.title, p.author, p.handle, cat, root].concat(p.tags || [], p.hashtags || []).join(' ').toLowerCase();
    }
    function matchQuery(p, q) {
        if (!q) return true;
        if (q.charAt(0) === '#') {
            var tag = q.slice(1).trim().toLowerCase();
            return (p.hashtags || []).some(function (h) { return String(h).toLowerCase() === tag; });
        }
        return blob(p).indexOf(q.toLowerCase()) >= 0;
    }
    function search(q, opts) {
        opts = opts || {};
        var list = posts().filter(function (p) {
            if (hidden(p) || !discoverable(p)) return false;
            if (opts.l1 && p.primaryCategory !== opts.l1) return false;
            if (opts.format && opts.format !== 'all' && p.type !== opts.format) return false;
            var T = global.FL_DISCOVER_TAXONOMY;
            if (opts.pay && opts.pay !== 'all' && T && T.payOf && T.payOf(p) !== opts.pay) return false;
            return matchQuery(p, q);
        });
        var guest = false;
        try {
            var qs = new URLSearchParams(global.location.search);
            guest = qs.get('guest') === '1';
        } catch (e) { /* ignore */ }
        if (guest) {
            var tax = global.FL_DISCOVER_TAXONOMY;
            list = list.filter(function (p) {
                return (p.rating || 'all') === 'all' && tax && tax.payOf && tax.payOf(p) === 'free';
            }).slice(0, 5);
        }
        var access = global.FL_DISCOVER_ACCESS;
        var query = String(q || '').toLowerCase();
        if (opts.sort === 'new') {
            list.sort(function (a, b) { return Date.parse(b.publishedAt || 0) - Date.parse(a.publishedAt || 0); });
        } else if (opts.sort === 'hot' && access && access.hotScore) {
            list.sort(function (a, b) { return access.hotScore(b) - access.hotScore(a); });
        } else if (query) {
            function rel(p) {
                var title = String(p.title || '').toLowerCase();
                if (title === query) return 3;
                if (title.indexOf(query) >= 0) return 2;
                return 1;
            }
            list.sort(function (a, b) { return rel(b) - rel(a); });
        }
        var creators = [];
        var seen = {};
        list.forEach(function (p) {
            if (!p.handle || seen[p.handle]) return;
            seen[p.handle] = true;
            creators.push({ handle: p.handle, author: p.author, primary: p.primaryCategory });
        });
        var topics = [];
        var topicSeen = {};
        list.forEach(function (p) {
            (p.hashtags || []).forEach(function (h) {
                if (topicSeen[h]) return;
                topicSeen[h] = true;
                topics.push(h);
            });
        });
        var cats = [];
        var TX = tx();
        if (TX && TX.searchNodes && q && q.charAt(0) !== '#') cats = TX.searchNodes(q).slice(0, 12);
        return { posts: list, creators: creators, topics: topics, cats: cats };
    }
    function scoreOf(p) {
        var access = global.FL_DISCOVER_ACCESS;
        if (access && access.hotScore) return access.hotScore(p);
        return (Number(p.likes) || 0) + (Number(p.comments) || 0) * 2;
    }

    /** 热门内容一级：按当前用户能看到的帖子热度求和，降序；没有帖子的一级排在后面并保持后台顺序 */
    function hotL1(limit) {
        var TX = tx();
        var l1s = TX ? TX.getContentL1() : [];
        var sum = {};
        posts().forEach(function (p) {
            if (hidden(p) || !discoverable(p) || !p.primaryCategory) return;
            sum[p.primaryCategory] = (sum[p.primaryCategory] || 0) + scoreOf(p);
        });
        return l1s.map(function (n, i) { return { node: n, score: sum[n.id] || 0, i: i }; })
            .sort(function (a, b) { return (b.score - a.score) || (a.i - b.i); })
            .slice(0, limit || 4)
            .map(function (x) { return x.node; });
    }

    /** 热门话题：读话题榜（topics-leaderboard-catalog.js），未引入时返回空数组。name 不带 # */
    function hotTopics(limit) {
        var fn = global.FL_getTopicsLeaderboardHotTopics;
        if (typeof fn !== 'function') return [];
        var rows = [];
        try { rows = fn(limit || 4) || []; } catch (e) { return []; }
        return rows.map(function (t) {
            var raw = typeof t === 'string' ? t : (t && (t.name || t.title || t.t)) || '';
            return { name: String(raw).replace(/^[#\s]+/, '').trim(), href: (t && t.href) || '' };
        }).filter(function (t) { return t.name; }).slice(0, limit || 4);
    }

    global.FL_SEARCH_RESULTS = { search: search, hotL1: hotL1, hotTopics: hotTopics };
})(typeof window !== 'undefined' ? window : this);
