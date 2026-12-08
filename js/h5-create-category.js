/**
 * H5 发布页（create-post / create-video）共用：内容分类底部弹层（一级 + 二级）、分级说明、AI 标记校验。
 * 类目直接读 FL_CONTENT_TAXONOMY，按 id 选择；后台改名、停用后弹层和已选值跟着更新。
 *
 * 页面需要的节点：#catOvl #catRow #catValue #catHint #catCol1 #catCol2 #catCloseBtn #catClearBtn #catConfirmBtn
 *                #h5Rating #h5RatingNote #h5RatingTip #h5Ai #h5AiErr
 * FL_H5_CREATE_CAT.get()      已选二级 id（未选为 ''）
 * FL_H5_CREATE_CAT.validate(toast) 依次检查二级类目、AI 标记；缺失时提示并滚到对应控件
 */
(function (global) {
    var TX = global.FL_CONTENT_TAXONOMY;
    if (!TX) return;
    var $ = function (id) { return document.getElementById(id); };
    var picked = '';
    var draft = { l1: '', l2: '' };

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
        });
    }

    function toast(m) {
        if (global.DigitalH5Nav && global.DigitalH5Nav.toast) global.DigitalH5Nav.toast(m);
    }

    function renderCols() {
        var c1 = $('catCol1');
        var c2 = $('catCol2');
        if (!c1 || !c2) return;
        c1.innerHTML = TX.getContentL1().map(function (n) {
            return '<div class="cat-opt' + (draft.l1 === n.id ? ' on' : '') + '" data-l1="' + esc(n.id) + '">' +
                (n.icon ? esc(n.icon) + ' ' : '') + esc(n.name) + '</div>';
        }).join('');
        if (!draft.l1) {
            c2.innerHTML = '<div class="cat-empty">请先选择一级分类</div>';
        } else {
            var l2 = TX.getL2(draft.l1);
            c2.innerHTML = l2.length ? l2.map(function (n) {
                return '<div class="cat-opt' + (draft.l2 === n.id ? ' on' : '') + '" data-l2="' + esc(n.id) + '">' + esc(n.name) + '</div>';
            }).join('') : '<div class="cat-empty">该分类暂无可选子类，请选择其他分类</div>';
        }
        var confirm = $('catConfirmBtn');
        if (confirm) confirm.disabled = !draft.l2;
    }

    function renderValue() {
        var val = $('catValue');
        var hint = $('catHint');
        var row = $('catRow');
        if (val) val.textContent = picked ? TX.getPathLabel(picked) : '选择内容分类（一级 + 二级）';
        if (hint) hint.textContent = picked ? '已选择' : '未选择';
        if (row && picked) row.classList.remove('is-invalid');
        var note = $('h5RatingNote');
        if (note) {
            var text = TX.ratingNote ? TX.ratingNote(picked) : '';
            note.textContent = text;
            note.hidden = !text;
        }
    }

    function setPicked(id) {
        picked = id && TX.isAssignable(id) ? id : '';
        renderValue();
        if (global.FL_H5_CREATE_TAGS && global.FL_H5_CREATE_TAGS.refreshSuggest) global.FL_H5_CREATE_TAGS.refreshSuggest(picked);
    }

    function open() {
        draft = { l1: picked ? TX.rootIdOf(picked) : '', l2: picked };
        renderCols();
        $('catOvl').classList.add('open');
    }

    function close() {
        $('catOvl').classList.remove('open');
    }

    function mount() {
        var ovl = $('catOvl');
        if (!ovl) return;
        $('catRow').addEventListener('click', open);
        $('catCloseBtn').addEventListener('click', close);
        ovl.addEventListener('click', function (e) { if (e.target === ovl) close(); });
        $('catClearBtn').addEventListener('click', function () {
            setPicked('');
            close();
        });
        $('catConfirmBtn').addEventListener('click', function () {
            if (!draft.l2) return toast('选到二级分类即可发布');
            setPicked(draft.l2);
            close();
        });
        $('catCol1').addEventListener('click', function (e) {
            var opt = e.target.closest('[data-l1]');
            if (!opt) return;
            draft = { l1: opt.getAttribute('data-l1'), l2: '' };
            renderCols();
        });
        $('catCol2').addEventListener('click', function (e) {
            var opt = e.target.closest('[data-l2]');
            if (!opt) return;
            draft.l2 = opt.getAttribute('data-l2');
            renderCols();
        });
        /* 选敏感或 18+ 时分级下方的简要说明（规格 §7.1），与 Web 发布页同一句 */
        var RATING_TIP = {
            sensitive: '敏感内容默认模糊显示，用户点开后才能查看。',
            adult: '仅对已开启 18+ 的成年用户可见。'
        };
        var rating = $('h5Rating');
        if (rating) rating.addEventListener('change', function () {
            var tip = $('h5RatingTip');
            if (!tip) return;
            tip.textContent = RATING_TIP[rating.value] || '';
            tip.hidden = !RATING_TIP[rating.value];
        });
        var ai = $('h5Ai');
        if (ai) ai.addEventListener('change', function () {
            ai.classList.remove('is-invalid');
            var err = $('h5AiErr');
            if (err) err.hidden = true;
        });
        TX.onChange(function () {
            if (picked && !TX.isAssignable(picked)) picked = '';
            renderValue();
            if (ovl.classList.contains('open')) {
                if (draft.l1 && !TX.getContentL1().some(function (n) { return n.id === draft.l1; })) draft = { l1: '', l2: '' };
                if (draft.l2 && !TX.isAssignable(draft.l2)) draft.l2 = '';
                renderCols();
            }
        });
        renderValue();
    }

    function validate(showToast) {
        var say = showToast || toast;
        if (!picked) {
            var row = $('catRow');
            if (row) {
                row.classList.add('is-invalid');
                row.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            say('请先选择内容分类');
            return false;
        }
        var ai = $('h5Ai');
        if (ai && !ai.value) {
            ai.classList.add('is-invalid');
            var err = $('h5AiErr');
            if (err) err.hidden = false;
            ai.scrollIntoView({ behavior: 'smooth', block: 'center' });
            say('请选择 AI 标记');
            return false;
        }
        return true;
    }

    global.FL_H5_CREATE_CAT = {
        get: function () { return picked; },
        set: setPicked,
        open: open,
        validate: validate
    };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
    else mount();
})(window);
