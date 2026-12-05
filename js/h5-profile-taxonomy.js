/**
 * H5 我的 · 编辑资料里的「发现分类」，以及昵称下的分类行。与 Web 编辑资料同一行数据（FL_CREATOR_TAXONOMY.currentHandle）。
 */
(function () {
    var box = document.getElementById('pfTaxBox');
    var TX = window.FL_CONTENT_TAXONOMY;
    var C = window.FL_CREATOR_TAXONOMY;
    if (!TX || !C) return;
    var handle = C.currentHandle ? C.currentHandle() : '@lunamoon';

    var row = document.getElementById('pfCatRow');
    if (row && window.FL_CREATOR_TAX_BADGE) {
        FL_CREATOR_TAX_BADGE.mount(row, {
            handle: handle,
            self: true,
            plainName: true,
            discoverHref: 'discover.html',
            onEdit: function () {
                var btn = document.getElementById('pfEditProfileBtn');
                if (btn) btn.click();
            }
        });
    }

    if (!box) return;
    function options(selected, skip) {
        return '<option value="">未选择</option>' + TX.getContentL1().filter(function (n) {
            return !skip || skip.indexOf(n.id) < 0;
        }).map(function (n) {
            return '<option value="' + n.id + '"' + (n.id === selected ? ' selected' : '') + '>' + n.name + '</option>';
        }).join('');
    }
    function render() {
        var data = C.resolve ? C.resolve(handle) : (C.get(handle) || { primary: '', secondary: [], discoverable: true });
        var sec = data.secondary || [];
        box.innerHTML = '<label>发现分类</label>' +
            '<div class="pf-tax-line">主分类 <select id="pfTaxPrimary">' + options(data.primary) + '</select></div>' +
            (data.inferred ? '<div class="pf-tax-hint">按已发帖自动推算，改动后改为手动</div>' : '') +
            '<div class="pf-tax-line">副分类 1 <select id="pfTaxSec1">' + options(sec[0], [data.primary, sec[1]]) + '</select></div>' +
            '<div class="pf-tax-line">副分类 2 <select id="pfTaxSec2">' + options(sec[1], [data.primary, sec[0]]) + '</select></div>' +
            '<label class="pf-tax-check"><input type="checkbox" id="pfTaxDisc"' + (data.discoverable !== false ? ' checked' : '') + '><span>在发现页和搜索中展示我</span></label>';
        function save() {
            var primary = document.getElementById('pfTaxPrimary').value;
            var secondary = [document.getElementById('pfTaxSec1').value, document.getElementById('pfTaxSec2').value].filter(function (id, i, arr) {
                return id && id !== primary && arr.indexOf(id) === i;
            }).slice(0, 2);
            C.set(handle, { primary: primary, secondary: secondary, discoverable: document.getElementById('pfTaxDisc').checked, auto: false });
            render();
        }
        ['pfTaxPrimary', 'pfTaxSec1', 'pfTaxSec2', 'pfTaxDisc'].forEach(function (id) {
            document.getElementById(id).onchange = save;
        });
    }
    render();
})();
