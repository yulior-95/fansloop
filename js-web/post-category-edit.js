/**
 * 自己主页作品卡的「编辑分类与分级」（规格 §7.2）。Web pages-web/profile.html 与 H5 pages/profile.html 共用。
 *
 * 作品卡写 data-post-id="发现页帖子 id"，本脚本在卡片操作区加「更多」按钮，菜单里只有「编辑分类与分级」。
 * 弹层与发布页同一套口径：一级 + 二级（必须选到二级）、分级三选一。
 * - 分类随时可改，保存后立即生效
 * - 分级调高立即生效；调低进复审，复审前按原分级展示，作品卡显示「分级复审中」
 * - 运营改过的字段（opsLocked）灰显，说明「该项已由平台调整，如有异议请在通知里申诉」
 *
 * FL_POST_CATEGORY_EDIT.mount({ root, compact, plainName, toast })
 * FL_POST_CATEGORY_EDIT.open(postId)
 */
(function (global) {
    var opts = { root: document, compact: false, plainName: false, toast: null };
    var RATINGS = [['all', '全年龄'], ['sensitive', '敏感'], ['adult', '18+']];
    var LOCK_NOTE = '该项已由平台调整，如有异议请在通知里申诉';
    var menuEl = null;
    var menuOpenedAt = 0;

    function O() { return global.FL_POST_OVERRIDES; }
    function TX() { return global.FL_CONTENT_TAXONOMY; }

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
        });
    }

    function name(n) {
        var tx = TX();
        if (!n) return '';
        return opts.plainName || !tx.nodeName ? n.name : tx.nodeName(n);
    }

    function toast(msg) {
        if (typeof opts.toast === 'function') return opts.toast(msg);
        var t = document.createElement('div');
        t.className = 'pce-toast';
        t.textContent = msg;
        document.body.appendChild(t);
        setTimeout(function () { t.remove(); }, 2400);
    }

    function injectStyle() {
        if (document.getElementById('pceStyle')) return;
        var st = document.createElement('style');
        st.id = 'pceStyle';
        st.textContent =
            '.pce-badge{display:inline-flex;align-items:center;gap:4px;margin-top:4px;padding:1px 7px;border-radius:999px;font-size:11px;font-weight:600;line-height:18px;color:#FBBF24;background:rgba(251,191,36,.12);border:1px solid rgba(251,191,36,.35)}' +
            '.pce-menu{position:fixed;z-index:10050;min-width:168px;padding:6px;border-radius:12px;background:#1c1c28;border:1px solid rgba(255,255,255,.1);box-shadow:0 12px 32px rgba(0,0,0,.45)}' +
            '.pce-menu button{display:flex;align-items:center;gap:8px;width:100%;padding:9px 10px;border:0;border-radius:8px;background:none;color:#f4f4f5;font-size:13px;text-align:left;cursor:pointer}' +
            '.pce-menu button:hover,.pce-menu button:focus-visible{background:rgba(139,92,246,.18);outline:none}' +
            '.pce-ovl{position:fixed;inset:0;z-index:10060;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.6);padding:16px}' +
            '.pce-dlg{width:100%;max-width:440px;max-height:calc(100vh - 32px);overflow:auto;border-radius:16px;background:#16161f;border:1px solid rgba(255,255,255,.08);color:#f4f4f5;box-shadow:0 24px 64px rgba(0,0,0,.5)}' +
            '.pce-ovl.is-sheet{align-items:flex-end;padding:0}' +
            '.pce-ovl.is-sheet .pce-dlg{max-width:none;border-radius:18px 18px 0 0;padding-bottom:env(safe-area-inset-bottom)}' +
            '.pce-hd{padding:18px 20px 6px}.pce-hd h3{margin:0;font-size:16px;font-weight:700}' +
            '.pce-hd p{margin:4px 0 0;font-size:12px;color:rgba(244,244,245,.55);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
            '.pce-bd{padding:10px 20px 4px;display:grid;gap:14px}' +
            '.pce-field>.pce-lb{display:block;margin-bottom:6px;font-size:13px;font-weight:600}' +
            '.pce-field>.pce-lb em{color:#F87171;font-style:normal;margin-left:2px}' +
            '.pce-row{display:grid;grid-template-columns:1fr 1fr;gap:8px}' +
            '.pce-row select{width:100%;height:38px;padding:0 10px;border-radius:10px;border:1px solid rgba(255,255,255,.12);background:#1f1f2b;color:#f4f4f5;font-size:13px}' +
            '.pce-row select:disabled{opacity:.45;cursor:not-allowed}' +
            '.pce-seg{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}' +
            '.pce-seg label{position:relative}' +
            '.pce-seg input{position:absolute;opacity:0;pointer-events:none}' +
            '.pce-seg span{display:flex;align-items:center;justify-content:center;height:36px;border-radius:10px;border:1px solid rgba(255,255,255,.12);background:#1f1f2b;font-size:13px;cursor:pointer}' +
            '.pce-seg input:checked+span{border-color:#8B5CF6;background:rgba(139,92,246,.2);color:#fff;font-weight:600}' +
            '.pce-seg input:focus-visible+span{outline:2px solid #8B5CF6;outline-offset:2px}' +
            '.pce-seg input:disabled+span{opacity:.45;cursor:not-allowed}' +
            '.pce-note{margin:6px 0 0;font-size:12px;line-height:1.5;color:rgba(244,244,245,.55)}' +
            '.pce-note.is-warn{color:#FBBF24}.pce-note.is-lock{color:#A1A1AA}.pce-note.is-err{color:#F87171}' +
            '.pce-ft{display:flex;justify-content:flex-end;gap:8px;padding:14px 20px 18px}' +
            '.pce-btn{height:36px;padding:0 16px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:transparent;color:#f4f4f5;font-size:13px;font-weight:600;cursor:pointer}' +
            '.pce-btn.is-primary{border:0;background:linear-gradient(135deg,#8B5CF6,#EC4899);color:#fff}' +
            '.pce-toast{position:fixed;left:50%;bottom:88px;transform:translateX(-50%);z-index:10070;max-width:86vw;padding:9px 14px;border-radius:10px;background:rgba(24,24,32,.96);border:1px solid rgba(255,255,255,.12);color:#fff;font-size:13px}';
        document.head.appendChild(st);
    }

    /* ---------- 作品卡 ---------- */

    function decorate() {
        var o = O();
        if (!o) return;
        (opts.root || document).querySelectorAll('.work-card[data-post-id]').forEach(function (card) {
            var id = card.getAttribute('data-post-id');
            var actions = card.querySelector('.work-actions');
            if (actions && !actions.querySelector('[data-act="post-more"]')) {
                var btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'work-act';
                btn.setAttribute('data-act', 'post-more');
                btn.setAttribute('aria-haspopup', 'menu');
                btn.setAttribute('aria-label', '更多');
                btn.title = '更多';
                btn.innerHTML = opts.compact
                    ? '<i class="fa-solid fa-ellipsis" aria-hidden="true"></i>'
                    : '<i class="fa-solid fa-ellipsis" aria-hidden="true"></i> 更多';
                actions.appendChild(btn);
            }
            var rec = o.record(id);
            var body = card.querySelector('.work-body') || card;
            var badge = body.querySelector('.pce-badge');
            if (rec && rec.ratingPending) {
                if (!badge) {
                    badge = document.createElement('span');
                    badge.className = 'pce-badge';
                    var time = body.querySelector('.work-time');
                    // 只在新建时写内容：MutationObserver 会回调 decorate，重复写会循环
                    badge.innerHTML = '<i class="fa-solid fa-hourglass-half" aria-hidden="true"></i> 分级复审中';
                    if (time) time.insertAdjacentElement('beforebegin', badge);
                    else body.appendChild(badge);
                }
                badge.title = '已申请改为「' + o.ratingLabel(rec.ratingPending) + '」，复审通过前按「' + o.ratingLabel((o.current(id) || {}).rating) + '」展示';
            } else if (badge) {
                badge.remove();
            }
        });
    }

    function closeMenu() {
        if (menuEl) { menuEl.remove(); menuEl = null; }
    }

    function openMenu(btn) {
        closeMenu();
        var card = btn.closest('.work-card');
        var id = card && card.getAttribute('data-post-id');
        if (!id) return;
        menuEl = document.createElement('div');
        menuEl.className = 'pce-menu';
        menuEl.setAttribute('role', 'menu');
        menuEl.innerHTML = '<button type="button" role="menuitem" data-pce-edit="' + esc(id) + '">' +
            '<i class="fa-solid fa-tags" aria-hidden="true"></i> 编辑分类与分级</button>';
        document.body.appendChild(menuEl);
        var r = btn.getBoundingClientRect();
        var w = menuEl.offsetWidth;
        var h = menuEl.offsetHeight;
        var left = Math.min(Math.max(8, r.right - w), window.innerWidth - w - 8);
        var top = r.bottom + 6;
        if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 6);
        menuEl.style.left = left + 'px';
        menuEl.style.top = top + 'px';
        menuOpenedAt = Date.now();
        menuEl.querySelector('button').focus({ preventScroll: true });
    }

    function onDocClick(e) {
        var t = e.target;
        if (!t || !t.closest) return;
        var more = t.closest('[data-act="post-more"]');
        if (more) {
            // 捕获阶段拦下，避免卡片打开详情、也避免原有操作按钮的处理
            e.preventDefault();
            e.stopPropagation();
            if (menuEl) closeMenu(); else openMenu(more);
            return;
        }
        var item = t.closest('[data-pce-edit]');
        if (item) {
            e.preventDefault();
            e.stopPropagation();
            var id = item.getAttribute('data-pce-edit');
            closeMenu();
            open(id);
            return;
        }
        if (menuEl && !t.closest('.pce-menu')) closeMenu();
    }

    /* ---------- 弹层 ---------- */

    function open(id) {
        var o = O();
        var tx = TX();
        if (!o || !tx) return;
        var cur = o.current(id);
        if (!cur) return;
        injectStyle();
        var rec = o.record(id) || {};
        var lockCat = o.isLocked(id, 'category');
        var lockRating = o.isLocked(id, 'rating');
        var l2 = cur.categoryId && tx.isAssignable(cur.categoryId) ? cur.categoryId : '';
        var l1 = l2 ? tx.rootIdOf(l2) : (cur.primaryCategory && tx.isOpen && tx.isOpen(cur.primaryCategory) ? cur.primaryCategory : '');
        var rating = rec.ratingPending || cur.rating || 'all';

        var ovl = document.createElement('div');
        ovl.className = 'pce-ovl' + (window.innerWidth < 640 ? ' is-sheet' : '');
        ovl.innerHTML =
            '<div class="pce-dlg" role="dialog" aria-modal="true" aria-labelledby="pceTitle">' +
            '<div class="pce-hd"><h3 id="pceTitle">编辑分类与分级</h3><p>' + esc(cur.title || id) + '</p></div>' +
            '<div class="pce-bd">' +
            '<div class="pce-field"><span class="pce-lb">内容分类<em>*</em></span>' +
            '<div class="pce-row"><select id="pceL1" aria-label="内容一级"' + (lockCat ? ' disabled' : '') + '></select>' +
            '<select id="pceL2" aria-label="内容二级"' + (lockCat ? ' disabled' : '') + '></select></div>' +
            (lockCat ? '<p class="pce-note is-lock">' + LOCK_NOTE + '</p>' : '<p class="pce-note">分类随时可改，保存后立即生效。</p>') +
            '<p class="pce-note is-err" id="pceCatErr" hidden>请选到二级分类</p></div>' +
            '<div class="pce-field"><span class="pce-lb">内容分级<em>*</em></span>' +
            '<div class="pce-seg" role="radiogroup" aria-label="内容分级">' + RATINGS.map(function (p) {
                return '<label><input type="radio" name="pce-rating" value="' + p[0] + '"' + (p[0] === rating ? ' checked' : '') +
                    (lockRating ? ' disabled' : '') + '><span>' + p[1] + '</span></label>';
            }).join('') + '</div>' +
            (lockRating
                ? '<p class="pce-note is-lock">' + LOCK_NOTE + '</p>'
                : (rec.ratingPending
                    ? '<p class="pce-note is-warn">分级复审中：已申请改为「' + o.ratingLabel(rec.ratingPending) + '」，复审通过前按「' + o.ratingLabel(cur.rating) + '」展示。</p>'
                    : '') +
                  '<p class="pce-note" id="pceRatingNote"></p>') +
            '</div></div>' +
            '<div class="pce-ft"><button type="button" class="pce-btn" data-pce-cancel>取消</button>' +
            '<button type="button" class="pce-btn is-primary" data-pce-save>保存</button></div></div>';
        document.body.appendChild(ovl);

        var l1El = ovl.querySelector('#pceL1');
        var l2El = ovl.querySelector('#pceL2');
        var noteEl = ovl.querySelector('#pceRatingNote');
        var errEl = ovl.querySelector('#pceCatErr');

        function renderL1() {
            l1El.innerHTML = '<option value="">请选择一级</option>' + tx.getContentL1().map(function (n) {
                return '<option value="' + esc(n.id) + '"' + (n.id === l1 ? ' selected' : '') + '>' + (n.icon ? esc(n.icon) + ' ' : '') + esc(name(n)) + '</option>';
            }).join('');
        }
        function renderL2() {
            var kids = l1 ? tx.getL2(l1) : [];
            l2El.innerHTML = '<option value="">' + (l1 ? (kids.length ? '请选择二级' : '该分类暂无可选子类') : '先选一级') + '</option>' + kids.map(function (n) {
                return '<option value="' + esc(n.id) + '"' + (n.id === l2 ? ' selected' : '') + '>' + esc(name(n)) + '</option>';
            }).join('');
            if (!lockCat) l2El.disabled = !l1;
        }
        function renderNote() {
            if (!noteEl) return;
            var picked = (ovl.querySelector('input[name="pce-rating"]:checked') || {}).value || rating;
            var base = cur.rating || 'all';
            var text = '';
            if (o.RANK[picked] < o.RANK[base]) text = '调低分级需平台复审，复审通过前仍按「' + o.ratingLabel(base) + '」展示。';
            else if (o.RANK[picked] > o.RANK[base]) text = '调高分级保存后立即生效。';
            if (picked === 'adult') text += (text ? ' ' : '') + '18+ 内容默认不在发现页展示，仅对已开启 18+ 的成年用户可见。';
            noteEl.textContent = text;
            noteEl.hidden = !text;
        }
        renderL1();
        renderL2();
        renderNote();

        l1El.addEventListener('change', function () { l1 = l1El.value; l2 = ''; renderL2(); });
        l2El.addEventListener('change', function () { l2 = l2El.value; errEl.hidden = true; });
        ovl.addEventListener('change', function (e) { if (e.target.name === 'pce-rating') renderNote(); });

        function close() {
            ovl.remove();
            document.removeEventListener('keydown', onKey, true);
        }
        function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
        document.addEventListener('keydown', onKey, true);
        ovl.addEventListener('click', function (e) {
            if (e.target === ovl || e.target.closest('[data-pce-cancel]')) { close(); return; }
            if (!e.target.closest('[data-pce-save]')) return;
            if (!lockCat && !l2) {
                errEl.hidden = false;
                l2El.focus();
                return;
            }
            var picked = (ovl.querySelector('input[name="pce-rating"]:checked') || {}).value;
            var res = o.creatorEdit(id, { categoryId: lockCat ? '' : l2, rating: lockRating ? '' : picked });
            close();
            decorate();
            if (res.rating === 'down') toast('已提交分级复审，复审通过前按原分级展示');
            else if (res.rating === 'up' && res.category) toast('已保存，分类和分级已生效');
            else if (res.rating === 'up') toast('已保存，分级已生效');
            else if (res.category) toast('已保存，分类已生效');
            else toast('没有改动');
        });
        (lockCat ? ovl.querySelector('input[name="pce-rating"]:checked') || ovl.querySelector('[data-pce-cancel]') : l1El).focus();
    }

    function mount(o) {
        opts = Object.assign(opts, o || {});
        injectStyle();
        decorate();
        if (!mount.bound) {
            mount.bound = true;
            document.addEventListener('click', onDocClick, true);
            document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });
            // 点击时浏览器可能还在把按钮滚进视野，刚打开的一小段时间里不因滚动关闭
            window.addEventListener('scroll', function () { if (Date.now() - menuOpenedAt > 400) closeMenu(); }, true);
            if (O() && O().onChange) O().onChange(decorate);
            // 作品卡会被下架 / 恢复等操作移动，移动后补上按钮
            if (global.MutationObserver) {
                new MutationObserver(function () { decorate(); }).observe(opts.root === document ? document.body : opts.root, { childList: true, subtree: true });
            }
        }
    }

    global.FL_POST_CATEGORY_EDIT = { mount: mount, open: open, refresh: decorate };
})(window);
