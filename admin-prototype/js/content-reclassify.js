/**
 * 审核与举报共用的改分类面板。覆盖写入 fl_content_review_overrides_v1。
 * 覆盖记录：新值（primaryCategory / categoryId / rating）、原值 before、操作人、时间。
 * 原值未知时（举报单没有带分类）before 为空，面板要求先选一级和二级再保存。
 */
(function (global) {
    var KEY = 'fl_content_review_overrides_v1';

    function read() {
        try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; }
    }
    function write(data) {
        localStorage.setItem(KEY, JSON.stringify(data));
    }
    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
        });
    }
    function ratingLabel(r) {
        return r === 'adult' ? '18+' : r === 'sensitive' ? '敏感' : r === 'all' ? '全年龄' : '未记录';
    }
    function open(opts) {
        var M = global.AdminModal;
        var TX = global.FL_CONTENT_TAXONOMY;
        if (!M || !TX) return;
        opts = opts || {};
        var all = read();
        var prev = all[opts.id] || null;
        var l1 = (prev && prev.primaryCategory) || opts.primaryCategory || '';
        var l2 = (prev && prev.categoryId) || opts.categoryId || '';
        var rating = (prev && prev.rating) || opts.rating || 'all';
        var known = !!(opts.primaryCategory || opts.categoryId);
        function l2Options(parent, selected) {
            if (!parent) return '<option value="">请先选一级</option>';
            return '<option value="">请选择二级</option>' + TX.getL2(parent).map(function (n) {
                return '<option value="' + esc(n.id) + '"' + (n.id === selected ? ' selected' : '') + '>' + esc(TX.nodeName(n)) + '</option>';
            }).join('');
        }
        var origin = known
            ? esc(TX.nodeName(opts.primaryCategory) + (opts.categoryId ? ' / ' + TX.nodeName(opts.categoryId) : '')) + ' · ' + ratingLabel(opts.rating)
            : '未记录（举报单没有带分类，请按内容实际选择）';
        var body = '<div style="display:grid;gap:10px">' +
            '<div style="font-size:12px;color:rgba(0,0,0,.45)">原分类：' + origin + '</div>' +
            (opts.note ? '<div style="font-size:12px;color:#1677ff">' + esc(opts.note) + '</div>' : '') +
            (prev ? '<div style="font-size:12px;color:rgba(0,0,0,.45)">已有覆盖：' + esc(prev.operator || '运营') + ' · ' + esc(String(prev.at || '').replace('T', ' ').slice(0, 16)) + '</div>' : '') +
            '<label>一级 <select class="ant-input" id="rcL1"><option value="">请选择一级</option>' + TX.getContentL1().map(function (n) {
                return '<option value="' + esc(n.id) + '"' + (n.id === l1 ? ' selected' : '') + '>' + esc(TX.nodeName(n)) + '</option>';
            }).join('') + '</select></label>' +
            '<label>二级 <select class="ant-input" id="rcL2">' + l2Options(l1, l2) + '</select></label>' +
            '<label>分级 <select class="ant-input" id="rcRating"><option value="all">全年龄</option><option value="sensitive">敏感</option><option value="adult">18+</option></select></label>' +
            '</div>';
        function cancel() {
            if (M.close) M.close();
            if (opts.onCancel) opts.onCancel();
        }
        M.open({
            title: '重新分类 · ' + (opts.title || opts.id || ''),
            width: 460,
            body: body,
            onMount: function () {
                var ratingEl = document.getElementById('rcRating');
                if (ratingEl) ratingEl.value = rating;
                var l1El = document.getElementById('rcL1');
                if (l1El) l1El.onchange = function () {
                    document.getElementById('rcL2').innerHTML = l2Options(l1El.value, '');
                };
            },
            footer: [
                { text: '取消', onClick: cancel },
                {
                    text: '保存',
                    primary: true,
                    onClick: function () {
                        var nextL1 = document.getElementById('rcL1').value;
                        var nextL2 = document.getElementById('rcL2').value;
                        var nextRating = document.getElementById('rcRating').value;
                        if (!nextL1 || !nextL2) {
                            if (M.toast) M.toast('请选到二级分类', 'warning');
                            return;
                        }
                        all = read();
                        var before = (prev && prev.before) || {
                            primaryCategory: opts.primaryCategory || '',
                            categoryId: opts.categoryId || '',
                            rating: opts.rating || ''
                        };
                        var RANK = { all: 0, sensitive: 1, adult: 2 };
                        all[opts.id] = {
                            primaryCategory: nextL1,
                            categoryId: nextL2,
                            rating: nextRating,
                            before: before,
                            // 标错分级：运营把分级调高了（创作者标低了），供风控统计（规格 §12.3）
                            mislabel: !!(before.rating && RANK[nextRating] > RANK[before.rating]) || !!(prev && prev.mislabel),
                            operator: '运营',
                            at: new Date().toISOString()
                        };
                        write(all);
                        if (M.close) M.close();
                        if (M.toast) M.toast('已保存分类覆盖', 'success');
                        if (opts.onSave) opts.onSave(all[opts.id]);
                    }
                }
            ]
        });
    }
    global.FL_CONTENT_RECLASSIFY = { KEY: KEY, read: read, open: open, ratingLabel: ratingLabel };
})(window);
