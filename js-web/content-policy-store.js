/**
 * 后台内容策略。与用户偏好分开存放。
 */
(function (global) {
    var KEY = 'fl_content_policy_v1';
    var listeners = [];

    function defaults() {
        return { adultEnabled: true, newCreatorDays: 30, tagMax: 10, audience18Enabled: false };
    }

    function read() {
        try {
            var raw = localStorage.getItem(KEY);
            if (raw) return Object.assign(defaults(), JSON.parse(raw));
        } catch (e) { /* ignore */ }
        return defaults();
    }

    function write(data) {
        try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
        listeners.forEach(function (fn) { try { fn(data); } catch (err) { /* ignore */ } });
    }

    global.FL_CONTENT_POLICY = {
        KEY: KEY,
        get: read,
        set: function (partial) {
            var next = Object.assign(read(), partial || {});
            write(next);
            return next;
        },
        onChange: function (fn) { if (typeof fn === 'function') listeners.push(fn); }
    };

    if (global.addEventListener) {
        global.addEventListener('storage', function (e) {
            if (e && e.key === KEY) listeners.forEach(function (fn) { try { fn(read()); } catch (err) { /* ignore */ } });
        });
    }
})(typeof window !== 'undefined' ? window : this);
