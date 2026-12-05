/**
 * H5 发布图文 / 视频：语言与地区（规格 §3.5，P2）。选填，不计入标签上限。
 * 选项取标签库 locale 族里启用的项（FL_CONTENT_TAGS，kind 为 lang / region），插在标签输入框下面。
 * 发布时用 FL_H5_CREATE_LOCALE.get() 取 { lang, region }，值为标签名，未选为空串。
 */
(function (global) {
    var TG = global.FL_CONTENT_TAGS;
    var anchor = document.getElementById('h5TagInput');
    if (!TG || !anchor) return;
    var all = TG.getTags({ family: 'locale' });
    var langs = all.filter(function (t) { return t.kind === 'lang'; });
    var regions = all.filter(function (t) { return t.kind === 'region'; });
    if (!langs.length && !regions.length) return;

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
        });
    }

    function sel(id, label, list) {
        return '<select id="' + id + '" aria-label="' + label + '" style="flex:1;min-width:0;padding:8px;border-radius:8px">' +
            '<option value="">' + label + '（不限）</option>' +
            list.map(function (t) { return '<option value="' + esc(t.name) + '">' + esc(t.name) + '</option>'; }).join('') +
            '</select>';
    }

    var box = document.createElement('div');
    box.innerHTML =
        '<div class="lb" style="margin:12px 0 4px"><span>语言与地区</span><span style="font-size:12px;color:rgba(255,255,255,.45)">选填</span></div>' +
        '<p style="margin:0 0 8px;font-size:12px;color:rgba(255,255,255,.5)">帮平台推给对应语言和地区的观众，不计入标签数。</p>' +
        '<div style="display:flex;gap:8px">' + sel('h5Lang', '语言', langs) + sel('h5Region', '地区', regions) + '</div>';
    anchor.insertAdjacentElement('afterend', box);

    global.FL_H5_CREATE_LOCALE = {
        get: function () {
            return {
                lang: (document.getElementById('h5Lang') || {}).value || '',
                region: (document.getElementById('h5Region') || {}).value || ''
            };
        }
    };
})(window);
