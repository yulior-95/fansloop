(function (global) {
    var tags = [];
    var hashtags = [];

    function limit() {
        var policy = global.FL_CONTENT_POLICY;
        return (policy && policy.get && policy.get().tagMax) || 10;
    }

    function count() { return tags.length + hashtags.length; }

    function esc(v) {
        return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
        });
    }

    function toast(msg) {
        if (global.DigitalH5Nav && global.DigitalH5Nav.toast) global.DigitalH5Nav.toast(msg);
    }

    function paint() {
        var countEl = document.getElementById('h5TagCount');
        var chosen = document.getElementById('h5Chosen');
        if (countEl) countEl.textContent = count() + ' / ' + limit();
        if (!chosen) return;
        chosen.innerHTML = tags.map(function (n) {
            return '<button type="button" class="h5-tag-chip" data-rm="tag:' + esc(n) + '">' + esc(n) + ' ×</button>';
        }).concat(hashtags.map(function (n) {
            return '<button type="button" class="h5-tag-chip" data-rm="hash:' + esc(n) + '">#' + esc(n) + ' ×</button>';
        })).join('');
    }

    function add(raw) {
        var text = String(raw || '').trim();
        if (!text) return;
        var isHash = text.charAt(0) === '#';
        var name = text.replace(/^#\s*/, '');
        if (!name) return;
        var api = global.FL_CONTENT_TAGS;
        if (api && api.isBanned && api.isBanned(name)) {
            toast('包含不允许的标签');
            return;
        }
        if (count() >= limit()) {
            toast('标签和话题合计最多 ' + limit() + ' 个');
            return;
        }
        var list = isHash ? hashtags : tags;
        if (list.indexOf(name) < 0) list.push(name);
        paint();
    }

    function refreshSuggest(l2Id) {
        var box = document.getElementById('h5Suggest');
        if (!box) return;
        var api = global.FL_CONTENT_TAGS;
        var rec = (api && l2Id) ? api.suggest(l2Id) : [];
        box.innerHTML = rec.filter(function (n) { return tags.indexOf(n) < 0; }).map(function (n) {
            return '<button type="button" class="h5-tag-sug" data-add="' + esc(n) + '">+ ' + esc(n) + '</button>';
        }).join('');
    }

    function bind() {
        var input = document.getElementById('h5TagInput');
        if (!input || input.getAttribute('data-bound') === '1') return;
        input.setAttribute('data-bound', '1');
        input.addEventListener('keydown', function (e) {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            add(input.value);
            input.value = '';
        });
        var chosen = document.getElementById('h5Chosen');
        if (chosen) chosen.addEventListener('click', function (e) {
            var btn = e.target.closest('[data-rm]');
            if (!btn) return;
            var parts = btn.getAttribute('data-rm').split(':');
            var name = parts.slice(1).join(':');
            if (parts[0] === 'hash') hashtags = hashtags.filter(function (n) { return n !== name; });
            else tags = tags.filter(function (n) { return n !== name; });
            paint();
        });
        var sug = document.getElementById('h5Suggest');
        if (sug) sug.addEventListener('click', function (e) {
            var btn = e.target.closest('[data-add]');
            if (btn) add(btn.getAttribute('data-add'));
        });
        paint();
    }

    global.FL_H5_CREATE_TAGS = {
        commitInput: function () {
            var input = document.getElementById('h5TagInput');
            var pending = input ? String(input.value || '').trim() : '';
            if (pending) {
                var before = count();
                add(pending);
                if (count() === before) return false;
                input.value = '';
            }
            var api = global.FL_CONTENT_TAGS;
            var all = tags.concat(hashtags);
            if (api && api.isBanned && all.some(function (name) { return api.isBanned(name); })) {
                toast('包含不允许的标签');
                return false;
            }
            return true;
        },
        add: add,
        refreshSuggest: refreshSuggest,
        getTags: function () { return tags.slice(); },
        getHashtags: function () { return hashtags.slice(); }
    };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
    else bind();
})(window);
