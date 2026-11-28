/**
 * 创作者分类。按 handle 存储，缺省视为可在发现页和搜索中展示。
 */
(function (global) {
    var KEY = 'fl_creator_taxonomy_v1';
    var listeners = [];

    function norm(handle) {
        var h = String(handle || '').trim();
        if (!h) return '';
        return h.charAt(0) === '@' ? h : '@' + h;
    }

    var SEED_VER_KEY = 'fl_creator_taxonomy_seed_ver';
    var SEED_VERSION = 1;
    var seeded = false;
    var SEED_ROWS = {
        '@test01': {
            primary: 'lifestyle', secondary: ['ls-food'], privateTags: [],
            discoverable: true, auto: false
        },
        '@hiddenlab': {
            primary: 'style', secondary: ['style-portrait'], privateTags: [],
            discoverable: false, auto: false
        }
    };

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
            if (!all[handle]) all[handle] = SEED_ROWS[handle];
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
        return all[key] || null;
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
        all[key] = {
            primary: partial.primary != null ? partial.primary : prev.primary,
            secondary: partial.secondary != null ? partial.secondary.slice(0, 2) : prev.secondary,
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
        isDiscoverable: isDiscoverable,
        onChange: function (fn) { if (typeof fn === 'function') listeners.push(fn); }
    };
})(typeof window !== 'undefined' ? window : this);
