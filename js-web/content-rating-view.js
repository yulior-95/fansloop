/**
 * 发现页以外的内容列表按分级过滤（规格 §11）：别人的创作者主页作品列表、话题详情、首页信息流。Web 与 H5 共用。
 * 与发现页同一套口径（FL_CONTENT_PREFS）：
 *   - 看不到的 adult、被「严格」档隐藏的 sensitive：整条隐藏
 *   - 「标准」档的 sensitive：盖一层「敏感内容 · 点击查看」，第一次点击只解除模糊（本次会话有效），再次点击才打开
 *
 * 列表项写 data-rating="sensitive|adult" 和 data-rating-id="唯一 id"；没写 data-rating 的按全年龄处理。
 * FL_RATING_VIEW.filter(items)            数据数组先过滤（item.rating / item.id）
 * FL_RATING_VIEW.apply(root, { mask, hint })  对 root 里的 [data-rating] 隐藏或加遮罩；mask 为遮罩挂载点的选择器（相对列表项）；
 *                                          hint 为 true 时，解除模糊后弹「已显示这条敏感内容，不想每次都点？去设置」（与发现页相同，规格 §4.2）
 */
(function (global) {
    var roots = [];

    function P() { return global.FL_CONTENT_PREFS; }

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
        });
    }

    function label() {
        if (global.FLI18n && global.FLI18n.t && global.FLI18n.getLangCode) {
            var v = global.FLI18n.t(global.FLI18n.getLangCode(), 'disc_sensitive_mask');
            if (v) return v;
        }
        return '敏感内容 · 点击查看';
    }

    function injectStyle() {
        if (document.getElementById('flRatingViewStyle')) return;
        var st = document.createElement('style');
        st.id = 'flRatingViewStyle';
        st.textContent =
            '.fl-rv-host{position:relative}' +
            '.fl-rv-mask{position:absolute;inset:0;z-index:5;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;' +
            'background:rgba(10,10,18,.55);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);color:#fff;font-size:12px;font-weight:600;' +
            'text-align:center;cursor:pointer;border-radius:inherit;padding:8px}' +
            '.fl-rv-mask i{font-size:18px;opacity:.9}' +
            '.fl-rv-badge{position:absolute;top:8px;right:8px;z-index:4;padding:1px 6px;border-radius:4px;background:#DC2626;color:#fff;font-size:10px;font-weight:700;line-height:16px}' +
            '[data-rv-hidden]{display:none !important}' +
            '#flRvSensToast{position:fixed;top:84px;left:50%;z-index:13000;display:flex;align-items:center;gap:4px;width:max-content;max-width:92vw;' +
            'padding:10px 16px;border-radius:14px;background:rgba(20,20,30,.94);border:1px solid rgba(255,255,255,.14);color:#fff;font-size:12px;font-weight:600;' +
            'transform:translateX(-50%) translateY(-10px);opacity:0;pointer-events:none;transition:opacity .2s,transform .2s}' +
            '#flRvSensToast.show{opacity:1;transform:translateX(-50%) translateY(0);pointer-events:auto}' +
            '#flRvSensToast a{color:#C4B5FD;font-weight:700;text-decoration:underline}' +
            ':root[data-theme="light"] #flRvSensToast a,html[data-fl-theme="light"] #flRvSensToast a{color:#7C3AED}';
        document.head.appendChild(st);
    }

    function post(el) {
        return { id: el.getAttribute('data-rating-id') || '', rating: el.getAttribute('data-rating') || 'all' };
    }

    function filter(items) {
        var prefs = P();
        if (!prefs || !prefs.hiddenByRating) return items.slice();
        return items.filter(function (it) { return !prefs.hiddenByRating(it); });
    }

    function paintRoot(entry) {
        var prefs = P();
        var root = entry.root;
        root.querySelectorAll('[data-rating]').forEach(function (el) {
            var p = post(el);
            var host = entry.mask ? (el.querySelector(entry.mask) || el) : el;
            var oldMask = host.querySelector(':scope > .fl-rv-mask');
            var oldBadge = host.querySelector(':scope > .fl-rv-badge');
            if (prefs && prefs.hiddenByRating && prefs.hiddenByRating(p)) {
                el.setAttribute('data-rv-hidden', '1');
                return;
            }
            el.removeAttribute('data-rv-hidden');
            host.classList.add('fl-rv-host');
            var masked = !!(prefs && prefs.maskSensitive && prefs.maskSensitive(p));
            if (masked && !oldMask) {
                host.insertAdjacentHTML('beforeend', '<div class="fl-rv-mask" data-rv-id="' + esc(p.id) + '" role="button" tabindex="0">' +
                    '<i class="fa-regular fa-eye-slash"></i><span>' + esc(label()) + '</span></div>');
            } else if (!masked && oldMask) {
                oldMask.remove();
            }
            var adult = p.rating === 'adult';
            if (adult && !oldBadge) host.insertAdjacentHTML('beforeend', '<span class="fl-rv-badge">18+</span>');
            else if (!adult && oldBadge) oldBadge.remove();
        });
    }

    function unlockFrom(e) {
        if (!e.target.closest) return false;
        var mask = e.target.closest('.fl-rv-mask');
        // 键盘回车在列表项上触发的 click（target 是列表项本身）也先解除遮罩
        if (!mask && e.target.hasAttribute && e.target.hasAttribute('data-rating')) {
            mask = e.target.querySelector('.fl-rv-mask');
        }
        if (!mask) return false;
        e.preventDefault();
        e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        var prefs = P();
        if (prefs && prefs.unlockSensitive) prefs.unlockSensitive(mask.getAttribute('data-rv-id'));
        mask.remove();
        return true;
    }

    /** 解除模糊后的提示；H5 桌面预览时 body 只有手机宽度且靠左，按 body 的实际中线定位，提示才落在手机屏里 */
    function hint() {
        var el = document.getElementById('flRvSensToast');
        if (!el) {
            el = document.createElement('div');
            el.id = 'flRvSensToast';
            el.setAttribute('role', 'status');
            document.body.appendChild(el);
        }
        el.innerHTML = '<span>已显示这条敏感内容，不想每次都点？</span><a href="settings-privacy.html#sensitive">去设置</a>';
        var r = document.body.getBoundingClientRect();
        el.style.setProperty('left', Math.round(r.left + r.width / 2) + 'px', 'important');
        el.classList.add('show');
        clearTimeout(hint._t);
        hint._t = setTimeout(function () { el.classList.remove('show'); }, 4000);
    }

    function apply(root, opts) {
        if (!root) return;
        injectStyle();
        opts = opts || {};
        var entry = null;
        roots.forEach(function (r) { if (r.root === root) entry = r; });
        if (!entry) {
            entry = { root: root, mask: opts.mask || '', hint: !!opts.hint };
            roots.push(entry);
            var onUnlock = function (e) {
                if (unlockFrom(e) && entry.hint) hint();
            };
            // 捕获阶段先处理遮罩，避免第一次点击就打开详情
            root.addEventListener('click', onUnlock, true);
            root.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' || e.key === ' ') onUnlock(e);
            }, true);
        } else if (opts.mask) {
            entry.mask = opts.mask;
        }
        paintRoot(entry);
    }

    function repaintAll() { roots.forEach(paintRoot); }

    if (global.FL_CONTENT_PREFS && global.FL_CONTENT_PREFS.onChange) global.FL_CONTENT_PREFS.onChange(repaintAll);
    if (global.FL_CONTENT_POLICY && global.FL_CONTENT_POLICY.onChange) global.FL_CONTENT_POLICY.onChange(repaintAll);
    document.addEventListener('goodfans-lang-change', function () {
        roots.forEach(function (r) {
            r.root.querySelectorAll('.fl-rv-mask span').forEach(function (s) { s.textContent = label(); });
        });
    });

    global.FL_RATING_VIEW = { filter: filter, apply: apply, repaint: repaintAll };
})(typeof window !== 'undefined' ? window : this);
