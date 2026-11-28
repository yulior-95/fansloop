/**
 * 内容标签词表。风格标签与话题的上限在 FL_CONTENT_POLICY.tagMax，不在族上再设 max。
 */
(function (global) {
    var KEY = 'fl_content_tags_v1';
    var listeners = [];

    var DEFAULTS = {
        families: [
            { id: 'style', name: '风格与人设', enabled: true },
            { id: 'audience18', name: '18+ 人群', enabled: false },
            { id: 'locale', name: '语言与地区', enabled: false }
        ],
        tags: [
            { id: 't-kpop', name: 'K-pop', family: 'style', l2: ['dance-cover'], enabled: true },
            { id: 't-film', name: '胶片', family: 'style', l2: ['style-portrait'], enabled: true },
            { id: 't-ootd', name: 'OOTD', family: 'style', l2: ['style-outfit'], enabled: true },
            { id: 't-cos', name: '漫展', family: 'style', l2: ['acg-cosplay'], enabled: true }
        ],
        banned: ['博彩', '赌场', 'casino', '下注', '赌博']
    };

    function clone(v) { return JSON.parse(JSON.stringify(v)); }

    function read() {
        try {
            var raw = localStorage.getItem(KEY);
            if (raw) return JSON.parse(raw);
        } catch (e) { /* ignore */ }
        return clone(DEFAULTS);
    }

    function write(data) {
        try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
        listeners.forEach(function (fn) { try { fn(data); } catch (err) { /* ignore */ } });
    }

    function norm(text) {
        return String(text || '').replace(/[\s\u00a0\r\n\t\u3000]+/g, '').toLowerCase();
    }

    function isBanned(text) {
        var n = norm(text);
        if (!n) return false;
        var data = read();
        var hit = (data.banned || []).some(function (w) { return n.indexOf(norm(w)) >= 0; });
        if (hit) return true;
        var store = global.FLSensitiveWordsStore;
        if (store && store.getEnabledWords) {
            return store.getEnabledWords('content').some(function (w) { return n.indexOf(norm(w)) >= 0; });
        }
        return false;
    }

    function suggest(l2Id) {
        var tx = global.FL_CONTENT_TAXONOMY;
        var node = tx && tx.getNode(l2Id);
        var fromNode = (node && node.recTags) || [];
        var data = read();
        var extra = (data.tags || []).filter(function (t) {
            return t.enabled !== false && t.family === 'style' && (t.l2 || []).indexOf(l2Id) >= 0;
        }).map(function (t) { return t.name; });
        var out = [];
        fromNode.concat(extra).forEach(function (name) {
            if (out.indexOf(name) < 0) out.push(name);
        });
        return out;
    }

    function getTags(opts) {
        opts = opts || {};
        return read().tags.filter(function (t) {
            if (opts.family && t.family !== opts.family) return false;
            if (opts.l2 && (t.l2 || []).indexOf(opts.l2) < 0) return false;
            if (!opts.includeDisabled && t.enabled === false) return false;
            return true;
        });
    }

    global.FL_CONTENT_TAGS = {
        KEY: KEY,
        getTags: getTags,
        isBanned: isBanned,
        suggest: suggest,
        read: read,
        save: function (data) { write(data); return data; },
        reset: function () { var d = clone(DEFAULTS); write(d); return d; },
        onChange: function (fn) { if (typeof fn === 'function') listeners.push(fn); }
    };

    if (global.addEventListener) {
        global.addEventListener('storage', function (e) {
            if (e && e.key === KEY) listeners.forEach(function (fn) { try { fn(read()); } catch (err) { /* ignore */ } });
        });
    }
})(typeof window !== 'undefined' ? window : this);
