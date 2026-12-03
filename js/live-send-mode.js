/**
 * 观看直播：发言 / 弹幕 发送模式（对齐抖音直播输入栏切换）
 * 发言 → 只进聊天列表；弹幕 → 只飞过画面，不进发言列表
 */
(function (global) {
    var KEY = 'fl_live_send_mode';

    function get() {
        try {
            return sessionStorage.getItem(KEY) === 'danmu' ? 'danmu' : 'chat';
        } catch (e) {
            return 'chat';
        }
    }

    function set(mode) {
        mode = mode === 'danmu' ? 'danmu' : 'chat';
        try { sessionStorage.setItem(KEY, mode); } catch (e) { /* ignore */ }
        return mode;
    }

    function isDanmu() {
        return get() === 'danmu';
    }

    function apply(root) {
        root = root || document;
        var mode = get();
        root.querySelectorAll('[data-live-send-mode]').forEach(function (btn) {
            btn.setAttribute('data-mode', mode);
            btn.classList.toggle('is-danmu', mode === 'danmu');
            btn.setAttribute('aria-pressed', mode === 'danmu' ? 'true' : 'false');
            btn.setAttribute('title', mode === 'danmu' ? '当前：弹幕（点击可改发言）' : '当前：发言（点击可改弹幕）');
            btn.querySelectorAll('[data-seg]').forEach(function (seg) {
                seg.classList.toggle('on', seg.getAttribute('data-seg') === mode);
            });
        });
        root.querySelectorAll('[data-live-send-input]').forEach(function (inp) {
            inp.placeholder = mode === 'danmu' ? '发弹幕…' : '说点什么…';
            inp.setAttribute('aria-label', mode === 'danmu' ? '弹幕输入' : '发言输入');
        });
        root.querySelectorAll('[data-live-send-wrap]').forEach(function (el) {
            el.classList.toggle('is-danmu', mode === 'danmu');
        });
    }

    function bind(root) {
        root = root || document;
        apply(root);
        root.querySelectorAll('[data-live-send-mode]').forEach(function (btn) {
            if (btn.getAttribute('data-live-send-bound') === '1') return;
            btn.setAttribute('data-live-send-bound', '1');
            btn.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                set(isDanmu() ? 'chat' : 'danmu');
                apply(root);
            });
        });
    }

    global.FLLiveSendMode = {
        get: get,
        set: set,
        isDanmu: isDanmu,
        apply: apply,
        bind: bind
    };
})(typeof window !== 'undefined' ? window : this);
