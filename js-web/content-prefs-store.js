/**
 * 用户内容偏好。与后台策略 fl_content_policy_v1 分开。
 * 敏感默认档是 standard：没有 sensitiveChosenAt（用户没在设置页点选过）的一律按 standard，
 * 包括早先自动写入默认 strict 的本地数据。只有设置页点选时才写 sensitiveChosenAt。
 */
(function (global) {
    var KEY = 'fl_content_prefs_v1';
    var UNLOCK_KEY = 'fl_sensitive_unlock_v1';
    var listeners = [];

    function policy() {
        return global.FL_CONTENT_POLICY;
    }

    function defaults() {
        return { showAdult: false, ageConfirmedAt: null, sensitiveLevel: 'standard', sensitiveChosenAt: null };
    }

    function read() {
        try {
            var raw = localStorage.getItem(KEY);
            if (raw) {
                var data = Object.assign(defaults(), JSON.parse(raw));
                if (!data.sensitiveChosenAt) data.sensitiveLevel = 'standard';
                return data;
            }
        } catch (e) { /* ignore */ }
        return defaults();
    }

    function write(data) {
        try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
        listeners.forEach(function (fn) { try { fn(data); } catch (err) { /* ignore */ } });
    }

    function isGuest() {
        var access = global.FL_DISCOVER_ACCESS;
        if (access && access.isGuest) return access.isGuest();
        try {
            return new URLSearchParams(location.search).get('guest') === '1';
        } catch (e) {
            return false;
        }
    }

    function canSeeAdult() {
        if (isGuest()) return false;
        var pol = policy();
        if (pol && pol.get && pol.get().adultEnabled === false) return false;
        var prefs = read();
        return !!(prefs.showAdult && prefs.ageConfirmedAt);
    }

    function sensitiveLevel() {
        return read().sensitiveLevel || 'standard';
    }

    function unlocked(postId) {
        try {
            var raw = sessionStorage.getItem(UNLOCK_KEY);
            var list = raw ? JSON.parse(raw) : [];
            return list.indexOf(postId) >= 0;
        } catch (e) {
            return false;
        }
    }

    function unlock(postId) {
        try {
            var raw = sessionStorage.getItem(UNLOCK_KEY);
            var list = raw ? JSON.parse(raw) : [];
            if (list.indexOf(postId) < 0) list.push(postId);
            sessionStorage.setItem(UNLOCK_KEY, JSON.stringify(list));
        } catch (e) { /* ignore */ }
    }

    /** 严格档隐藏 sensitive；adult 另由 canSeeAdult 决定 */
    function hiddenByRating(post) {
        if (!post) return false;
        var rating = post.rating || 'all';
        if (rating === 'adult') return !canSeeAdult();
        if (rating === 'sensitive') return sensitiveLevel() === 'strict';
        return false;
    }

    function maskSensitive(post) {
        if (!post || post.rating !== 'sensitive') return false;
        if (sensitiveLevel() !== 'standard') return false;
        return !unlocked(post.id);
    }

    global.FL_CONTENT_PREFS = {
        KEY: KEY,
        get: read,
        set: function (partial) {
            var next = Object.assign(read(), partial || {});
            write(next);
            return next;
        },
        /** 设置页点选敏感档：同时记下 sensitiveChosenAt */
        chooseSensitive: function (level) {
            var next = Object.assign(read(), { sensitiveLevel: level, sensitiveChosenAt: new Date().toISOString() });
            write(next);
            return next;
        },
        canSeeAdult: canSeeAdult,
        sensitiveLevel: sensitiveLevel,
        hiddenByRating: hiddenByRating,
        maskSensitive: maskSensitive,
        unlockSensitive: unlock,
        onChange: function (fn) { if (typeof fn === 'function') listeners.push(fn); }
    };

    if (global.addEventListener) {
        global.addEventListener('storage', function (e) {
            if (e && e.key === KEY) listeners.forEach(function (fn) { try { fn(read()); } catch (err) { /* ignore */ } });
        });
    }
})(typeof window !== 'undefined' ? window : this);
