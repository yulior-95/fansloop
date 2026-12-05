/**
 * 主页昵称下的「主分类 · 副分类」一行。Web 与 H5 共用。
 * 规格 §8：点击进入对应发现页；未设置且没有帖子时，自己看显示「暂未设置分类」并链到编辑资料，别人看不显示。
 *
 * FL_CREATOR_TAX_BADGE.mount(el, { handle, self, discoverHref, editHref, onEdit, plainName })
 *   plainName: H5 用简体 name，不走 i18n
 */
(function (global) {
    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
        });
    }

    function render(el, opts) {
        var C = global.FL_CREATOR_TAXONOMY;
        var TX = global.FL_CONTENT_TAXONOMY;
        if (!el || !C || !TX) return;
        var handle = opts.handle || (C.currentHandle && C.currentHandle());
        var data = C.resolve ? C.resolve(handle) : (C.get(handle) || {});
        var ids = [data.primary].concat(data.secondary || []).filter(function (id, i, arr) {
            // 停用的一级不在主页分类行出现（规格 §3.1）
            return id && TX.getNode(id) && (!TX.isOpen || TX.isOpen(id)) && arr.indexOf(id) === i;
        });
        var base = opts.discoverHref || 'discover.html';
        if (ids.length) {
            el.hidden = false;
            el.innerHTML = ids.map(function (id, i) {
                var node = TX.getNode(id);
                var name = opts.plainName ? node.name : TX.nodeName(node);
                return '<a class="fl-ctax-chip' + (i === 0 ? ' is-primary' : '') + '" href="' + base + '?category=' + encodeURIComponent(id) + '"' +
                    (i === 0 ? ' title="主分类"' : ' title="副分类"') + '>' +
                    (node.icon ? '<span aria-hidden="true">' + esc(node.icon) + '</span> ' : '') + esc(name) + '</a>';
            }).join('');
            return;
        }
        if (opts.self) {
            el.hidden = false;
            el.innerHTML = '<a class="fl-ctax-empty" href="' + esc(opts.editHref || '#') + '"><i class="fa-solid fa-folder-plus"></i> 暂未设置分类</a>';
            var link = el.querySelector('.fl-ctax-empty');
            if (link && opts.onEdit) {
                link.addEventListener('click', function (e) { e.preventDefault(); opts.onEdit(); });
            }
            return;
        }
        el.hidden = true;
        el.innerHTML = '';
    }

    function injectStyle() {
        if (document.getElementById('flCtaxStyle')) return;
        var st = document.createElement('style');
        st.id = 'flCtaxStyle';
        st.textContent =
            '.fl-ctax-row{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 2px}' +
            '.fl-ctax-row[hidden]{display:none}' +
            '.fl-ctax-chip,.fl-ctax-empty{display:inline-flex;align-items:center;gap:4px;padding:3px 10px;border-radius:999px;font-size:12px;line-height:18px;text-decoration:none;white-space:nowrap;' +
            'border:1px solid var(--border-color,var(--border,rgba(127,127,127,.3)));color:inherit;opacity:.9}' +
            '.fl-ctax-chip.is-primary{border-color:var(--brand-purple,#7c3aed);color:var(--brand-purple,#7c3aed);opacity:1}' +
            '.fl-ctax-empty{border-style:dashed;opacity:.75}';
        document.head.appendChild(st);
    }

    function mount(el, opts) {
        if (!el) return;
        opts = opts || {};
        injectStyle();
        el.classList.add('fl-ctax-row');
        var paint = function () { render(el, opts); };
        paint();
        var C = global.FL_CREATOR_TAXONOMY;
        var TX = global.FL_CONTENT_TAXONOMY;
        if (C && C.onChange) C.onChange(paint);
        if (TX && TX.onChange) TX.onChange(paint);
        document.addEventListener('goodfans-lang-change', paint);
    }

    global.FL_CREATOR_TAX_BADGE = { mount: mount, render: render };
})(typeof window !== 'undefined' ? window : this);
