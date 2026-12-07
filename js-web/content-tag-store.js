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
            { id: 't-cos', name: '漫展', family: 'style', l2: ['acg-cosplay'], enabled: true },
            // 18+ 人群（规格 §3.5，P2）：族默认关闭，后台打开 audience18Enabled 后才在发现页筛选里出现
            { id: 'a18-female', name: '女性', family: 'audience18', l2: [], enabled: true },
            { id: 'a18-male', name: '男性', family: 'audience18', l2: [], enabled: true },
            { id: 'a18-couple', name: '情侣', family: 'audience18', l2: [], enabled: true },
            { id: 'a18-trans', name: '跨性别', family: 'audience18', l2: [], enabled: true },
            // 语言与地区（P2）：发布页选填，不计入标签上限
            { id: 'lang-zh-cn', name: '简体中文', family: 'locale', kind: 'lang', l2: [], enabled: true },
            { id: 'lang-zh-tw', name: '繁體中文', family: 'locale', kind: 'lang', l2: [], enabled: true },
            { id: 'lang-en', name: 'English', family: 'locale', kind: 'lang', l2: [], enabled: true },
            { id: 'lang-ja', name: '日本語', family: 'locale', kind: 'lang', l2: [], enabled: true },
            { id: 'lang-ko', name: '한국어', family: 'locale', kind: 'lang', l2: [], enabled: true },
            { id: 'region-cn', name: '中国大陆', family: 'locale', kind: 'region', l2: [], enabled: true },
            { id: 'region-hmt', name: '港澳台', family: 'locale', kind: 'region', l2: [], enabled: true },
            { id: 'region-jp', name: '日本', family: 'locale', kind: 'region', l2: [], enabled: true },
            { id: 'region-kr', name: '韩国', family: 'locale', kind: 'region', l2: [], enabled: true },
            { id: 'region-sea', name: '东南亚', family: 'locale', kind: 'region', l2: [], enabled: true },
            { id: 'region-na', name: '北美', family: 'locale', kind: 'region', l2: [], enabled: true },
            { id: 'region-eu', name: '欧洲', family: 'locale', kind: 'region', l2: [], enabled: true }
        ],
        banned: ['博彩', '赌场', 'casino', '下注', '赌博'],
        /** 合并记录：被合并的标签名 → 目标标签名。类目树 recTags 里的旧名在推荐时按此改写 */
        merged: {}
    };

    function clone(v) { return JSON.parse(JSON.stringify(v)); }

    function read() {
        var data = null;
        try {
            var raw = localStorage.getItem(KEY);
            if (raw) data = JSON.parse(raw);
        } catch (e) { /* ignore */ }
        if (!data) data = clone(DEFAULTS);
        if (!data.tags) data.tags = [];
        if (!data.banned) data.banned = [];
        if (!data.merged || typeof data.merged !== 'object') data.merged = {};
        // 早先存下的词表没有 18+ 人群和语言地区：按 id 补上默认项（运营删过的不会再出现在默认里以外的地方）
        var have = {};
        data.tags.forEach(function (t) { have[t.id] = true; });
        DEFAULTS.tags.forEach(function (t) {
            if ((t.family === 'audience18' || t.family === 'locale') && !have[t.id]) data.tags.push(clone(t));
        });
        return data;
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

    /** 沿合并记录找到最终的标签名（防环） */
    function resolveName(name, data) {
        data = data || read();
        var cur = name;
        var seen = {};
        while (data.merged[cur] && !seen[cur]) {
            seen[cur] = true;
            cur = data.merged[cur];
        }
        return cur;
    }

    function findByName(name, data) {
        var n = norm(name);
        return (data || read()).tags.filter(function (t) { return norm(t.name) === n; })[0] || null;
    }

    /** 词表里停用的标签不再推荐；词表里没有的名字（类目树自带的 recTags）照常推荐 */
    function isDisabled(name, data) {
        var t = findByName(name, data);
        return !!(t && t.enabled === false);
    }

    function suggest(l2Id) {
        var tx = global.FL_CONTENT_TAXONOMY;
        var node = tx && tx.getNode(l2Id);
        var fromNode = (node && node.recTags) || [];
        var data = read();
        var extra = (data.tags || []).filter(function (t) {
            return t.family === 'style' && (t.l2 || []).indexOf(l2Id) >= 0;
        }).map(function (t) { return t.name; });
        var out = [];
        fromNode.concat(extra).forEach(function (name) {
            var finalName = resolveName(name, data);
            if (isDisabled(finalName, data) || isBanned(finalName)) return;
            if (out.indexOf(finalName) < 0) out.push(finalName);
        });
        return out;
    }

    /** 新增标签：去空白后不能为空、不能命中禁用词、不能与已有标签重名。locale 族要带 kind（lang / region） */
    function addTag(name, family, kind) {
        var clean = String(name || '').trim();
        if (!clean) return { ok: false, error: '请输入标签名' };
        if (isBanned(clean)) return { ok: false, error: '包含不允许的标签' };
        var data = read();
        if (findByName(clean, data)) return { ok: false, error: '已有同名标签' };
        delete data.merged[clean];
        var tag = { id: 't-' + Date.now(), name: clean, family: family || 'style', l2: [], enabled: true };
        if (tag.family === 'locale') {
            if (kind !== 'lang' && kind !== 'region') return { ok: false, error: '请选择语言或地区' };
            tag.id = (kind === 'lang' ? 'lang-' : 'region-') + Date.now();
            tag.kind = kind;
        }
        data.tags.push(tag);
        write(data);
        return { ok: true, tag: tag };
    }

    /** 把 A 合并进 B：A 的关联二级并入 B，A 从词表移除，并记下 A→B 供推荐改写 */
    function mergeTags(fromId, toId) {
        if (!fromId || !toId || fromId === toId) return { ok: false, error: '请选择两个不同的标签' };
        var data = read();
        var from = data.tags.filter(function (t) { return t.id === fromId; })[0];
        var to = data.tags.filter(function (t) { return t.id === toId; })[0];
        if (!from || !to) return { ok: false, error: '标签不存在' };
        (from.l2 || []).forEach(function (id) {
            if (!to.l2) to.l2 = [];
            if (to.l2.indexOf(id) < 0) to.l2.push(id);
        });
        Object.keys(data.merged).forEach(function (k) {
            if (data.merged[k] === from.name) data.merged[k] = to.name;
        });
        data.merged[from.name] = to.name;
        data.tags = data.tags.filter(function (t) { return t.id !== fromId; });
        write(data);
        return { ok: true, from: from, to: to };
    }

    function getTags(opts) {
        opts = opts || {};
        return read().tags.filter(function (t) {
            if (opts.family && t.family !== opts.family) return false;
            if (opts.kind && t.kind !== opts.kind) return false;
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
        resolveName: function (name) { return resolveName(name); },
        isDisabled: function (name) { return isDisabled(name); },
        addTag: addTag,
        mergeTags: mergeTags,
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
