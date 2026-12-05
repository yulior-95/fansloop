/**
 * Web 编辑资料 · 发现分类。默认编辑「我」（FL_CREATOR_TAXONOMY.currentHandle），与 H5 编辑资料同一行数据。
 * 「演示：切换创作者」只为在原型里验证别的作者关闭「展示我」的效果。
 */
(function () {
    var box = document.getElementById('creatorTaxBox');
    var TX = window.FL_CONTENT_TAXONOMY;
    var C = window.FL_CREATOR_TAXONOMY;
    var T = window.FL_DISCOVER_TAXONOMY;
    if (!box || !TX || !C) return;
    var me = C.currentHandle ? C.currentHandle() : '@lunamoon';
    var handles = {};
    handles[me] = '我（Luna 🌙）';
    (T && T.posts ? T.posts : []).forEach(function (p) {
        var h = C.normHandle ? C.normHandle(p.handle) : p.handle;
        if (h && !handles[h]) handles[h] = p.author || h;
    });
    var handle = me;
    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
        });
    }
    function options(selected, skip) {
        return '<option value="">未选择</option>' + TX.getContentL1().filter(function (n) {
            return !skip || skip.indexOf(n.id) < 0;
        }).map(function (n) {
            return '<option value="' + n.id + '"' + (n.id === selected ? ' selected' : '') + '>' + esc(TX.nodeName(n)) + '</option>';
        }).join('');
    }
    function render() {
        var data = C.resolve ? C.resolve(handle) : (C.get(handle) || { primary: '', secondary: [], discoverable: true });
        var sec = data.secondary || [];
        box.innerHTML =
            '<div style="margin-bottom:8px;font-size:12px;opacity:.75">演示：切换创作者 <select id="ctHandle">' + Object.keys(handles).map(function (h) {
                return '<option value="' + esc(h) + '"' + (h === handle ? ' selected' : '') + '>' + esc(handles[h]) + ' ' + esc(h) + '</option>';
            }).join('') + '</select></div>' +
            '<div style="margin-bottom:8px">主分类 <select id="ctPrimary">' + options(data.primary) + '</select>' +
            (data.inferred ? ' <span style="font-size:12px;opacity:.7">按已发帖自动推算，改动后改为手动</span>' : '') + '</div>' +
            '<div style="margin-bottom:8px">副分类 1 <select id="ctSec1">' + options(sec[0] || '', [data.primary, sec[1]]) + '</select></div>' +
            '<div style="margin-bottom:8px">副分类 2 <select id="ctSec2">' + options(sec[1] || '', [data.primary, sec[0]]) + '</select></div>' +
            '<label><input type="checkbox" id="ctDiscoverable"' + (data.discoverable !== false ? ' checked' : '') + '> 在发现页和搜索中展示我</label>';
        document.getElementById('ctHandle').onchange = function (e) { handle = e.target.value; render(); };
        function save() {
            var primary = document.getElementById('ctPrimary').value;
            var secondary = [document.getElementById('ctSec1').value, document.getElementById('ctSec2').value].filter(function (id, i, arr) {
                return id && id !== primary && arr.indexOf(id) === i;
            });
            C.set(handle, {
                primary: primary,
                secondary: secondary,
                discoverable: document.getElementById('ctDiscoverable').checked,
                auto: false
            });
            render();
        }
        ['ctPrimary', 'ctSec1', 'ctSec2', 'ctDiscoverable'].forEach(function (id) {
            document.getElementById(id).onchange = save;
        });
    }
    render();
})();
