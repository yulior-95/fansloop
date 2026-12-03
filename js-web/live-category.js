/**
 * 开播前的分级与分类（规格 §7.1）。Web 创建页「直播」和 H5 开播前共用。
 * - 分级必选，三选一，预选全年龄；选 18+ 时提示与发帖相同。
 * - 内容一级必选；二级选填。频道、未归类、停用的不可选。不要求 AI 标记。
 * - 缺项时开播按钮不可用，并提示缺哪一项。
 *
 * 草稿：sessionStorage fl_live_l1_v1（一级 id）、fl_live_meta_v1（{ rating, l1, l2 }）
 * 开播后：localStorage fl_discover_local_live_v1 写一条直播帖，发现页「直播中」和对应一级读它；结束直播时删除。
 *
 * FL_LIVE_CATEGORY.mount({ l1, l2, rating, adultTip, hint, button, plainName })
 * FL_LIVE_CATEGORY.get() / missing() / validate(toast) / publishLivePost(extra) / endLivePost()
 */
(function (global) {
    var L1_KEY = 'fl_live_l1_v1';
    var META_KEY = 'fl_live_meta_v1';
    var POST_KEY = 'fl_discover_local_live_v1';
    var RATINGS = [['all', '全年龄'], ['sensitive', '敏感'], ['adult', '18+']];
    var mounted = null;

    function TX() { return global.FL_CONTENT_TAXONOMY; }

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
        });
    }

    function readMeta() {
        var meta = { rating: 'all', l1: '', l2: '' };
        try {
            var raw = sessionStorage.getItem(META_KEY);
            if (raw) meta = Object.assign(meta, JSON.parse(raw));
            else meta.l1 = sessionStorage.getItem(L1_KEY) || '';
        } catch (e) { /* ignore */ }
        var tx = TX();
        if (tx) {
            var l1Node = meta.l1 && tx.getNode(meta.l1);
            if (!l1Node || l1Node.kind !== 'content' || (tx.isOpen && !tx.isOpen(meta.l1))) meta.l1 = '';
            if (!meta.l1 || !meta.l2 || tx.rootIdOf(meta.l2) !== meta.l1 || !tx.isAssignable(meta.l2)) meta.l2 = '';
        }
        if (['all', 'sensitive', 'adult'].indexOf(meta.rating) < 0) meta.rating = 'all';
        return meta;
    }

    function writeMeta(meta) {
        try {
            sessionStorage.setItem(META_KEY, JSON.stringify(meta));
            sessionStorage.setItem(L1_KEY, meta.l1 || '');
        } catch (e) { /* ignore */ }
    }

    function missing(meta) {
        meta = meta || readMeta();
        var out = [];
        if (!meta.rating) out.push('分级');
        if (!meta.l1) out.push('内容一级');
        return out;
    }

    function hintText(meta) {
        var miss = missing(meta);
        return miss.length ? '请选择' + miss.join('和') + '后再开播' : '';
    }

    function name(n, plain) {
        var tx = TX();
        return plain || !tx.nodeName ? n.name : tx.nodeName(n);
    }

    function renderL1(sel, meta, plain) {
        var tx = TX();
        sel.innerHTML = '<option value="">请选择内容一级</option>' + tx.getContentL1().map(function (n) {
            return '<option value="' + esc(n.id) + '"' + (n.id === meta.l1 ? ' selected' : '') + '>' +
                (n.icon ? esc(n.icon) + ' ' : '') + esc(name(n, plain)) + '</option>';
        }).join('');
    }

    function renderL2(sel, meta, plain) {
        var tx = TX();
        var kids = meta.l1 ? tx.getL2(meta.l1) : [];
        sel.disabled = !meta.l1;
        sel.innerHTML = '<option value="">' + (meta.l1 ? '二级（选填）' : '先选一级') + '</option>' + kids.map(function (n) {
            return '<option value="' + esc(n.id) + '"' + (n.id === meta.l2 ? ' selected' : '') + '>' + esc(name(n, plain)) + '</option>';
        }).join('');
    }

    function renderRating(box, meta) {
        box.innerHTML = '<div class="cat-seg live-rating-seg" role="radiogroup" aria-label="内容分级">' + RATINGS.map(function (pair) {
            return '<label class="cat-seg-opt"><input type="radio" name="live-rating" value="' + pair[0] + '"' +
                (pair[0] === meta.rating ? ' checked' : '') + '><span>' + esc(pair[1]) + '</span></label>';
        }).join('') + '</div>';
    }

    function paintGate(opts, meta) {
        var text = hintText(meta);
        if (opts.hint) {
            opts.hint.textContent = text;
            opts.hint.hidden = !text;
        }
        if (opts.adultTip) opts.adultTip.hidden = meta.rating !== 'adult';
        if (opts.button && opts.gateActive !== false) {
            var blocked = !!text && (!opts.isActive || opts.isActive());
            opts.button.classList.toggle('is-gated', blocked);
            opts.button.setAttribute('aria-disabled', blocked ? 'true' : 'false');
        }
    }

    function mount(opts) {
        var tx = TX();
        if (!tx || !opts || !opts.l1) return null;
        mounted = opts;
        function paint() {
            var meta = readMeta();
            renderL1(opts.l1, meta, opts.plainName);
            if (opts.l2) renderL2(opts.l2, meta, opts.plainName);
            if (opts.rating) renderRating(opts.rating, meta);
            paintGate(opts, meta);
        }
        opts.l1.addEventListener('change', function () {
            var meta = readMeta();
            meta.l1 = opts.l1.value;
            meta.l2 = '';
            writeMeta(meta);
            if (opts.l2) renderL2(opts.l2, meta, opts.plainName);
            paintGate(opts, meta);
        });
        if (opts.l2) opts.l2.addEventListener('change', function () {
            var meta = readMeta();
            meta.l2 = opts.l2.value;
            writeMeta(meta);
        });
        if (opts.rating) opts.rating.addEventListener('change', function (e) {
            if (!e.target || e.target.name !== 'live-rating') return;
            var meta = readMeta();
            meta.rating = e.target.value;
            writeMeta(meta);
            paintGate(opts, meta);
        });
        if (opts.button) {
            // 缺项时拦下点击并提示，按钮本身保持可聚焦
            opts.button.addEventListener('click', function (e) {
                if (opts.button.getAttribute('aria-disabled') !== 'true') return;
                e.preventDefault();
                e.stopImmediatePropagation();
                if (opts.toast) opts.toast(hintText());
                if (opts.l1 && !readMeta().l1) opts.l1.focus();
            }, true);
        }
        paint();
        if (tx.onChange) tx.onChange(paint);
        document.addEventListener('goodfans-lang-change', paint);
        return { refresh: function () { paintGate(opts, readMeta()); }, paint: paint };
    }

    function validate(toast) {
        var text = hintText();
        if (text) {
            if (toast) toast(text);
            if (mounted && mounted.l1 && !readMeta().l1) mounted.l1.focus();
            return false;
        }
        return true;
    }

    function today() {
        var d = new Date();
        function pad(n) { return String(n).padStart(2, '0'); }
        return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    }

    /** 开播：写一条直播帖给发现页（原型用本机存储代替后端） */
    function publishLivePost(extra) {
        var meta = readMeta();
        if (!meta.l1) return null;
        var C = global.FL_CREATOR_TAXONOMY;
        var post = Object.assign({
            id: 'local-live',
            type: 'live',
            live: true,
            title: '深夜爵士 · 即兴钢琴',
            author: 'Luna 🌙',
            handle: (C && C.currentHandle && C.currentHandle()) || '@lunamoon',
            cover: 'local-live-luna',
            av: 'luna-avatar',
            views: '1',
            viewerCount: 1,
            likes: 0,
            comments: 0,
            rating: meta.rating,
            primaryCategory: meta.l1,
            categoryId: meta.l2 || '',
            aiLabel: 'none',
            creatorJoinedDays: 200,
            publishedAt: today()
        }, extra || {});
        try { localStorage.setItem(POST_KEY, JSON.stringify(post)); } catch (e) { /* ignore */ }
        return post;
    }

    function endLivePost() {
        try { localStorage.removeItem(POST_KEY); } catch (e) { /* ignore */ }
    }

    function readLivePost() {
        try {
            var raw = localStorage.getItem(POST_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (e) {
            return null;
        }
    }

    global.FL_LIVE_CATEGORY = {
        POST_KEY: POST_KEY,
        mount: mount,
        get: readMeta,
        missing: missing,
        hintText: hintText,
        validate: validate,
        publishLivePost: publishLivePost,
        endLivePost: endLivePost,
        readLivePost: readLivePost
    };
})(typeof window !== 'undefined' ? window : this);
