/**
 * 年龄确认。出生年粒度：当前年 - 出生年 >= 18。已确认过再次打开不再弹窗。
 */
(function (global) {
    function t(key, fallback) {
        if (global.FLI18n && global.FLI18n.t && global.FLI18n.getLangCode) {
            var v = global.FLI18n.t(global.FLI18n.getLangCode(), key);
            if (v) return v;
        }
        return fallback;
    }

    function years() {
        var now = new Date().getFullYear();
        var html = '';
        for (var y = now; y >= now - 80; y--) html += '<option value="' + y + '">' + y + '</option>';
        return html;
    }

    function ensure() {
        if (document.getElementById('flAgeGate')) return;
        var wrap = document.createElement('div');
        wrap.id = 'flAgeGate';
        wrap.className = 'fl-age-gate';
        wrap.hidden = true;
        wrap.innerHTML =
            '<div class="fl-age-gate-card" role="dialog" aria-modal="true">' +
            '<h3>' + t('ag_title', '年龄确认') + '</h3>' +
            '<p>' + t('ag_desc', '18+ 内容仅限已满 18 周岁的用户查看。这是原型里的自我声明，不是证件校验。') + '</p>' +
            '<label>' + t('ag_birth_year', '出生年份') +
            '<select id="flAgeYear">' + years() + '</select></label>' +
            '<label class="fl-age-check"><input type="checkbox" id="flAgeAgree"> ' +
            t('ag_agree', '我确认已年满 18 周岁，并同意《内容政策》') + '</label>' +
            '<p class="fl-age-err" id="flAgeErr" hidden></p>' +
            '<div class="fl-age-actions">' +
            '<button type="button" id="flAgeCancel">' + t('ag_cancel', '取消') + '</button>' +
            '<button type="button" id="flAgeOk">' + t('ag_confirm', '确认') + '</button>' +
            '</div></div>';
        document.body.appendChild(wrap);
    }

    function open(onOk) {
        ensure();
        var root = document.getElementById('flAgeGate');
        var err = document.getElementById('flAgeErr');
        root.hidden = false;
        err.hidden = true;
        function close() { root.hidden = true; }
        document.getElementById('flAgeCancel').onclick = close;
        document.getElementById('flAgeOk').onclick = function () {
            var year = parseInt(document.getElementById('flAgeYear').value, 10);
            var agree = document.getElementById('flAgeAgree').checked;
            var age = new Date().getFullYear() - year;
            if (!agree || !(age >= 18)) {
                err.hidden = false;
                err.textContent = age >= 18 ? t('ag_need_agree', '请勾选确认') : t('ag_underage', '未满 18 周岁，无法开启');
                return;
            }
            if (global.FL_CONTENT_PREFS) {
                global.FL_CONTENT_PREFS.set({ showAdult: true, ageConfirmedAt: Date.now() });
            }
            close();
            if (onOk) onOk();
        };
    }

    /** 已有 ageConfirmedAt 时直接打开开关，不再弹窗 */
    function requestEnable(onDone) {
        var prefs = global.FL_CONTENT_PREFS && global.FL_CONTENT_PREFS.get();
        if (prefs && prefs.ageConfirmedAt) {
            global.FL_CONTENT_PREFS.set({ showAdult: true });
            if (onDone) onDone();
            return;
        }
        open(onDone);
    }

    global.FL_AGE_GATE = { open: open, requestEnable: requestEnable };
})(typeof window !== 'undefined' ? window : this);
