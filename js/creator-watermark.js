/**
 * 创作者观看水印（对齐 OnlyFans）
 * 创建图文 / 视频时可开关；开启后叠在播放画面上，平台不提供下载保存。
 */
(function (global) {
    var LAST_KEY = 'gf_wm_last_create';

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function defaultHandle() {
        var u = global.GoodfansAuth && global.GoodfansAuth.getUser && global.GoodfansAuth.getUser();
        if (u && u.name) {
            var n = String(u.name).replace(/🌙/g, '').trim();
            if (n) return '@' + n.replace(/\s+/g, '');
        }
        return '@luna_web3';
    }

    function normText(raw) {
        var s = String(raw || '').trim();
        if (!s) s = defaultHandle();
        return s.charAt(0) === '@' ? s : s;
    }

    function readLast() {
        try {
            var o = JSON.parse(localStorage.getItem(LAST_KEY) || '{}');
            return { enabled: !!o.enabled, text: normText(o.text) };
        } catch (e) {
            return { enabled: false, text: defaultHandle() };
        }
    }

    function writeLast(patch) {
        var next = Object.assign(readLast(), patch || {});
        next.text = normText(next.text);
        try { localStorage.setItem(LAST_KEY, JSON.stringify(next)); } catch (err) { /* ignore */ }
        return next;
    }

    function overlayHtml(text) {
        var label = normText(text);
        return '<div class="gf-creator-wm" aria-hidden="true">' +
            '<span class="gf-creator-wm-tag">' + esc(label) + '</span>' +
            '</div>';
    }

    function mount(host, text) {
        if (!host) return;
        var old = host.querySelector(':scope > .gf-creator-wm');
        if (old) old.remove();
        host.insertAdjacentHTML('beforeend', overlayHtml(text));
    }

    function remove(host) {
        if (!host) return;
        var old = host.querySelector(':scope > .gf-creator-wm');
        if (old) old.remove();
    }

    function bindCreateControls(opts) {
        opts = opts || {};
        var sw = document.getElementById(opts.switchId || 'switchContentWatermark');
        var extra = document.getElementById(opts.extraId || 'wmTextWrap');
        var input = document.getElementById(opts.inputId || 'wmTextInput');
        if (!sw) return;
        var last = readLast();
        sw.classList.toggle('on', last.enabled);
        if (input) input.value = last.text;
        if (extra) extra.classList.toggle('show', last.enabled);
        function persist() {
            writeLast({
                enabled: sw.classList.contains('on'),
                text: input ? input.value : last.text
            });
            if (typeof opts.onChange === 'function') opts.onChange(readLast());
        }
        sw.addEventListener('click', function () {
            sw.classList.toggle('on');
            if (extra) extra.classList.toggle('show', sw.classList.contains('on'));
            persist();
        });
        if (input) input.addEventListener('input', persist);
    }

    function isCreateEnabled() {
        var sw = document.getElementById('switchContentWatermark');
        if (sw) return sw.classList.contains('on');
        return readLast().enabled;
    }

    function createText() {
        var input = document.getElementById('wmTextInput');
        if (input && input.value.trim()) return normText(input.value);
        return readLast().text;
    }

    function rememberFromCreate() {
        return writeLast({
            enabled: isCreateEnabled(),
            text: createText()
        });
    }

    global.FLCreatorWatermark = {
        defaultHandle: defaultHandle,
        overlayHtml: overlayHtml,
        mount: mount,
        remove: remove,
        bindCreateControls: bindCreateControls,
        isCreateEnabled: isCreateEnabled,
        createText: createText,
        rememberFromCreate: rememberFromCreate,
        readLast: readLast
    };
})(window);
