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
        if (opts.sort === 'new') {
            list.sort(function (a, b) { return Date.parse(b.publishedAt || 0) - Date.parse(a.publishedAt || 0); });
        } else if (access && access.hotScore) {
            list.sort(function (a, b) { return access.hotScore(b) - access.hotScore(a); });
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
    global.FL_SEARCH_RESULTS = { search: search };
})(typeof window !== 'undefined' ? window : this);
