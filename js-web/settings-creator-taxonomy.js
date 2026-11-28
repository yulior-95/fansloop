(function () {
    var box = document.getElementById('creatorTaxBox');
    var TX = window.FL_CONTENT_TAXONOMY;
    var C = window.FL_CREATOR_TAXONOMY;
    var T = window.FL_DISCOVER_TAXONOMY;
    if (!box || !TX || !C) return;
    var handles = {};
    (T && T.posts ? T.posts : []).forEach(function (p) { if (p.handle) handles[p.handle] = p.author || p.handle; });
    if (!handles['@luna']) handles['@luna'] = 'Luna';
    var handle = Object.keys(handles)[0];
    function row() { return C.get(handle) || { primary: '', secondary: [], discoverable: true }; }
    function options(selected) {
        return '<option value="">未选择</option>' + TX.getContentL1().map(function (n) {
            return '<option value="' + n.id + '"' + (n.id === selected ? ' selected' : '') + '>' + TX.nodeName(n) + '</option>';
        }).join('');
    }
    function render() {
        var data = row();
        box.innerHTML =
            '<div style="margin-bottom:8px">创作者 <select id="ctHandle">' + Object.keys(handles).map(function (h) {
                return '<option value="' + h + '"' + (h === handle ? ' selected' : '') + '>' + handles[h] + ' ' + h + '</option>';
            }).join('') + '</select></div>' +
            '<div style="margin-bottom:8px">主分类 <select id="ctPrimary">' + options(data.primary) + '</select></div>' +
            '<label><input type="checkbox" id="ctDiscoverable"' + (data.discoverable !== false ? ' checked' : '') + '> 在发现页和搜索中展示我</label>';
        document.getElementById('ctHandle').onchange = function (e) { handle = e.target.value; render(); };
        function save() {
            C.set(handle, {
                primary: document.getElementById('ctPrimary').value,
                discoverable: document.getElementById('ctDiscoverable').checked,
                auto: false
            });
        }
        document.getElementById('ctPrimary').onchange = save;
        document.getElementById('ctDiscoverable').onchange = save;
    }
    render();
})();
