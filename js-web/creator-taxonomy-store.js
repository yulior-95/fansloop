/**
 * 创作者分类。按 handle 存储，缺省视为可在发现页和搜索中展示。
 */
(function (global) {
    var KEY = 'fl_creator_taxonomy_v1';
    var listeners = [];

    /** 原型里 Luna 在不同页面用过几个 handle，统一到发现页样本里的 @lunamoon */
    var ALIASES = { '@luna': '@lunamoon', '@luna_web3': '@lunamoon' };
    /** 原型没有登录 handle，「我」固定为 Luna 🌙（与 auth-session 的默认账号一致） */
    var CURRENT_HANDLE = '@lunamoon';

    function norm(handle) {
        var h = String(handle || '').trim();
        if (!h) return '';
        h = h.charAt(0) === '@' ? h : '@' + h;
        return ALIASES[h.toLowerCase()] || h;
    }

    var SEED_VER_KEY = 'fl_creator_taxonomy_seed_ver';
    var SEED_VERSION = 2;
    var seeded = false;
    var SEED_ROWS = {
        '@test01': {
            primary: 'lifestyle', secondary: ['style'], privateTags: [],
            discoverable: true, auto: false
        },
        '@hiddenlab': {
            primary: 'style', secondary: ['acg'], privateTags: [],
            discoverable: false, auto: false
        }
    };

    function tx() { return global.FL_CONTENT_TAXONOMY; }

    function isContentL1(id) {
        var T = tx();
        if (!T || !T.getNode) return true;
        var n = T.getNode(id);
        return !!(n && n.kind === 'content' && T.getPath(id).length === 1);
    }

    /** 副分类只能是内容一级：旧数据里的二级回溯到一级，去掉与主分类重复和互相重复的，最多 2 个 */
    function cleanSecondary(list, primary) {
        var T = tx();
        var out = [];
        (list || []).forEach(function (id) {
            if (!id) return;
            var l1 = id;
            if (T && T.getNode && !isContentL1(id)) l1 = T.rootIdOf ? T.rootIdOf(id) : null;
            if (!l1 || l1 === primary || out.indexOf(l1) >= 0 || !isContentL1(l1)) return;
            out.push(l1);
        });
        return out.slice(0, 2);
    }

    function readRaw() {
        try {
            var raw = localStorage.getItem(KEY);
            if (raw) return JSON.parse(raw);
        } catch (e) { /* ignore */ }
        return {};
    }

    function ensureSeed() {
        if (seeded) return;
        seeded = true;
        var ver = 0;
        try { ver = parseInt(localStorage.getItem(SEED_VER_KEY) || '0', 10) || 0; } catch (e) { /* ignore */ }
        if (ver >= SEED_VERSION) return;
        var all = readRaw();
        Object.keys(SEED_ROWS).forEach(function (handle) {
            var row = all[handle];
            if (!row) all[handle] = SEED_ROWS[handle];
            // v1 种子把副分类写成了二级 id，升级时换成 v2 种子
            else if (ver < 2 && JSON.stringify(row.secondary) === JSON.stringify(handle === '@test01' ? ['ls-food'] : ['style-portrait'])) {
                row.secondary = SEED_ROWS[handle].secondary.slice();
            }
        });
        // 旧别名下存的行挪到统一 handle
        Object.keys(ALIASES).forEach(function (alias) {
            if (all[alias] && !all[ALIASES[alias]]) all[ALIASES[alias]] = all[alias];
            delete all[alias];
        });
        write(all);
        try { localStorage.setItem(SEED_VER_KEY, String(SEED_VERSION)); } catch (e) { /* ignore */ }
    }

    function read() {
        ensureSeed();
        return readRaw();
    }

    function write(data) {
        try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
        listeners.forEach(function (fn) { try { fn(data); } catch (err) { /* ignore */ } });
    }

    function get(handle) {
        var all = read();
        var key = norm(handle);
        var row = all[key];
        if (!row) return null;
        return Object.assign({}, row, { secondary: cleanSecondary(row.secondary, row.primary) });
    }

    /** 该 handle 已发帖 primaryCategory 的众数；并列取 publishedAt 最新的一条。没有帖返回空串 */
    function inferPrimary(handle) {
        var key = norm(handle);
        var T = global.FL_DISCOVER_TAXONOMY;
        var posts = (T && T.posts) || [];
        var count = {};
        var latest = {};
        posts.forEach(function (p) {
            if (norm(p.handle) !== key) return;
            var c = p.primaryCategory;
            if (!c || c === 'uncategorized' || !isContentL1(c)) return;
            count[c] = (count[c] || 0) + 1;
            var t = Date.parse(p.publishedAt || 0) || 0;
            if (!latest[c] || t > latest[c]) latest[c] = t;
        });
        var best = '';
        Object.keys(count).forEach(function (c) {
            if (!best || count[c] > count[best] || (count[c] === count[best] && latest[c] > latest[best])) best = c;
        });
        return best;
    }

    /**
     * 展示用：auto 为 true（或从没保存过）时，主分类取已发帖众数。
     * 返回 { primary, secondary, discoverable, auto, inferred }，inferred 表示主分类是推算出来的。
     */
    function resolve(handle) {
        var row = get(handle);
        var base = row || { primary: '', secondary: [], privateTags: [], discoverable: true, auto: true };
        var out = Object.assign({}, base, { inferred: false });
        if (base.auto !== false) {
            var guess = inferPrimary(handle);
            if (guess) {
                out.primary = guess;
                out.inferred = !base.primary || base.primary !== guess;
            }
            out.secondary = cleanSecondary(base.secondary, out.primary);
        }
        return out;
    }

    function isDiscoverable(handle) {
        var row = get(handle);
        if (!row) return true;
        return row.discoverable !== false;
    }

    function set(handle, partial) {
        var key = norm(handle);
        if (!key) return null;
        var all = read();
        var prev = all[key] || { primary: '', secondary: [], privateTags: [], discoverable: true, auto: true };
        var primary = partial.primary != null ? partial.primary : prev.primary;
        all[key] = {
            primary: primary,
            secondary: cleanSecondary(partial.secondary != null ? partial.secondary : prev.secondary, primary),
            privateTags: partial.privateTags != null ? partial.privateTags.slice(0, 10) : prev.privateTags,
            discoverable: partial.discoverable != null ? !!partial.discoverable : prev.discoverable !== false,
            auto: partial.auto != null ? !!partial.auto : false
        };
        write(all);
        return all[key];
    }

    global.FL_CREATOR_TAXONOMY = {
        KEY: KEY,
        get: get,
        set: set,
        resolve: resolve,
        inferPrimary: inferPrimary,
        normHandle: norm,
        currentHandle: function () { return CURRENT_HANDLE; },
        isDiscoverable: isDiscoverable,
        onChange: function (fn) { if (typeof fn === 'function') listeners.push(fn); }
    };

    if (global.addEventListener) {
        global.addEventListener('storage', function (e) {
            if (e && e.key === KEY) listeners.forEach(function (fn) { try { fn(readRaw()); } catch (err) { /* ignore */ } });
        });
    }
})(typeof window !== 'undefined' ? window : this);
