/**
 * 18+ 年龄确认与地区身份验证弹窗（docs/adult-content-optimization.md §4.1、§4.2、§4.8）。Web 与 H5 共用。
 *
 * 三种模式：
 *   entry     进站确认：每台设备一次，全屏遮罩、背后页面模糊，没有 ×，点遮罩、按 Esc 都不关。
 *             两个按钮「我未满 18 岁」「我已满 18 岁」。确认后就地刷新当前页面，不弹提示。
 *   settings  从「显示 18+ 内容」开关、发现页 18+ 标签打开（还没确认成年时）：沿用原来的出生日期弹窗，
 *             年 / 月 / 日三个下拉，选全才能点「确认」；有「取消」，Esc 也能关，点遮罩不关。
 *             满 18 周岁改为成年并打开 18+，所在国家要求证件验证时接着弹 region；
 *             未满 18 周岁在弹窗里提示「未满 18 周岁，无法开启」，什么都不写。出生日期只在本地判断，不保存。
 *   region    所在国家要求证件年龄验证、还没通过 KYC：说明后「去验证」进 KYC 页，通过后显示 18+。
 *             游客没有账号，按钮是「去登录」；KYC 审核中时按钮是「查看进度」。
 * 进站确认和出生日期弹窗底部是《用户服务协议》《隐私政策》《社区准则》链接，进条款与协议页对应文档（#service / #privacy / #community）。
 *
 * FL_AGE_GATE.autoEntry()              需要时弹进站确认（由 age-gate-boot.js 调用）
 * FL_AGE_GATE.requestEnable(fn, opts)  打开 18+：已确认成年且不受地区限制的直接打开；否则按需弹 settings / region。
 *                                      opts.onLogin：游客在 region 弹窗点「去登录」时调用（默认跳登录页）
 * FL_AGE_GATE.showRegion(opts)         直接弹 region（设置页开关下方的「去验证」、发现页空状态的「去验证」）
 * FL_AGE_GATE.checkPost(post, opts)    打开分享来的 18+ 帖：只因所在国家看不到时，先同步 KYC 结果再弹 region；
 *                                      返回 true 表示被拦。同步后发现已可见时调 opts.onDone
 */
(function (global) {
    var EXCLUDED = /^(settings-terms|modal-|login|register|goodfans-welcome|index|yanshi|fl2-sign|flw-signature|kyc)/i;

    function t(key, fallback) {
        if (global.FLI18n && global.FLI18n.t && global.FLI18n.getLangCode) {
            var v = global.FLI18n.t(global.FLI18n.getLangCode(), key);
            if (v) return v;
        }
        return fallback;
    }

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
        });
    }

    function isH5() {
        return /\/pages\//.test(location.pathname) && !/\/pages-web\//.test(location.pathname);
    }

    function pageFile() {
        return (location.pathname.split('/').pop() || '').toLowerCase();
    }

    /** 同一端的页面地址：按本脚本位置算仓库根目录 */
    var ROOT = (function () {
        var cs = document.currentScript;
        var src = cs && cs.src ? cs.src : '';
        var i = src.indexOf('js-web/age-gate-modal.js');
        return i > 0 ? src.slice(0, i) : '';
    })();

    function pageHref(file) {
        var base = ROOT ? ROOT + (isH5() ? 'pages/' : 'pages-web/') : '';
        return base + file;
    }

    /** 当前页（同目录相对地址），给 KYC 完成后返回用 */
    function currentPageRel() {
        return (location.pathname.split('/').pop() || 'home.html') + location.search + location.hash;
    }

    function prefs() { return global.FL_CONTENT_PREFS; }

    function legalHtml(lead) {
        var a = function (doc, label) {
            var attrs = isH5() ? '' : ' target="_blank" rel="noopener"';
            return '<a href="' + esc(pageHref('settings-terms.html#' + doc)) + '"' + attrs + ' data-age-terms="' + doc + '">' + esc(label) + '</a>';
        };
        return esc(lead) + a('service', t('ag_doc_service', '《用户服务协议》')) +
            a('privacy', t('ag_doc_privacy', '《隐私政策》')) + esc(t('ag_and', '和')) +
            a('community', t('ag_doc_community', '《社区准则》')) + esc(t('ag_period', '。'));
    }

    /* ---------- settings 模式：出生日期 ---------- */
    function ymd(d) {
        var m = d.getMonth() + 1;
        var day = d.getDate();
        return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
    }

    /** 按实际周岁：满 18 周岁生日当天起算成年（2 月 29 日出生的，平年按 3 月 1 日） */
    function isAdultBirth(y, m, d) {
        return ymd(new Date()) >= ymd(new Date(y + 18, m - 1, d));
    }

    function daysIn(y, m) {
        if (!y || !m) return 31;
        return new Date(y, m, 0).getDate();
    }

    function yearOptions() {
        var now = new Date().getFullYear();
        var html = '<option value="">' + esc(t('ag_year', '年')) + '</option>';
        for (var y = now; y >= now - 100; y--) html += '<option value="' + y + '">' + y + '</option>';
        return html;
    }

    function monthOptions() {
        var html = '<option value="">' + esc(t('ag_month', '月')) + '</option>';
        for (var m = 1; m <= 12; m++) html += '<option value="' + m + '">' + m + '</option>';
        return html;
    }

    function dayOptions(n, keep) {
        var html = '<option value="">' + esc(t('ag_day', '日')) + '</option>';
        for (var d = 1; d <= n; d++) html += '<option value="' + d + '"' + (d === keep ? ' selected' : '') + '>' + d + '</option>';
        return html;
    }

    function dobValues() {
        return {
            y: parseInt(document.getElementById('flAgeY').value, 10) || 0,
            m: parseInt(document.getElementById('flAgeM').value, 10) || 0,
            d: parseInt(document.getElementById('flAgeD').value, 10) || 0
        };
    }

    function refreshDob() {
        var v = dobValues();
        var daySel = document.getElementById('flAgeD');
        var max = daysIn(v.y, v.m);
        if (daySel.options.length - 1 !== max) daySel.innerHTML = dayOptions(max, v.d && v.d <= max ? v.d : 0);
        v = dobValues();
        var complete = !!(v.y && v.m && v.d);
        document.getElementById('flAgeOk').disabled = !complete;
        document.getElementById('flAgeHint').hidden = complete;
        document.getElementById('flAgeErr').hidden = true;
    }

    var state = { mode: null, onDone: null, opts: null };

    function root() { return document.getElementById('flAgeGate'); }

    function card(inner, closable) {
        return '<div class="fl-age-gate-card" role="dialog" aria-modal="true" aria-labelledby="flAgeTitle" aria-describedby="flAgeDesc">' +
            (closable ? '<button type="button" class="fl-age-x" id="flAgeX" aria-label="' + esc(t('ag_close', '关闭')) + '"><i class="fa-solid fa-xmark"></i></button>' : '') +
            inner + '</div>';
    }

    /** 进站确认：「我未满 18 岁」「我已满 18 岁」 */
    function entryHtml() {
        return card(
            '<div class="fl-age-gate-ic" aria-hidden="true"><i class="fa-solid fa-user-shield"></i></div>' +
            '<h3 id="flAgeTitle">' + esc(t('ag_title', '年龄确认')) + '</h3>' +
            '<p id="flAgeDesc">' + esc(t('ag_desc_entry', 'GOODFANS 含有仅限成年人观看的内容。请确认你是否已年满 18 周岁，我们会据此为你调整可见内容。')) + '</p>' +
            '<div class="fl-age-actions">' +
            '<button type="button" class="fl-age-btn fl-age-btn--ghost" id="flAgeNo">' + esc(t('ag_no', '我未满 18 岁')) + '</button>' +
            '<button type="button" class="fl-age-btn fl-age-btn--primary" id="flAgeYes">' + esc(t('ag_yes', '我已满 18 岁')) + '</button>' +
            '</div>' +
            '<p class="fl-age-legal">' + legalHtml(t('ag_legal_yes', '点击「我已满 18 岁」即表示你确认已年满 18 周岁，并同意')) + '</p>',
            false);
    }

    /** 从设置 / 发现页打开 18+ 时的年龄确认：原来的出生日期弹窗 */
    function dobHtml() {
        return card(
            '<div class="fl-age-gate-ic" aria-hidden="true"><i class="fa-solid fa-user-shield"></i></div>' +
            '<h3 id="flAgeTitle">' + esc(t('ag_title', '年龄确认')) + '</h3>' +
            '<p id="flAgeDesc">' + esc(t('ag_desc_settings', '开启 18+ 内容前，请填写你的出生日期。')) + '</p>' +
            '<div class="fl-age-dob" role="group" aria-label="' + esc(t('ag_birth', '出生日期')) + '">' +
            '<div class="fl-age-dob-lb">' + esc(t('ag_birth', '出生日期')) + '</div>' +
            '<div class="fl-age-dob-row">' +
            '<select id="flAgeY" aria-label="' + esc(t('ag_year', '年')) + '">' + yearOptions() + '</select>' +
            '<select id="flAgeM" aria-label="' + esc(t('ag_month', '月')) + '">' + monthOptions() + '</select>' +
            '<select id="flAgeD" aria-label="' + esc(t('ag_day', '日')) + '">' + dayOptions(31) + '</select>' +
            '</div></div>' +
            '<p class="fl-age-hint" id="flAgeHint">' + esc(t('ag_need_date', '请选择完整的出生日期')) + '</p>' +
            '<p class="fl-age-err" id="flAgeErr" role="alert" hidden></p>' +
            '<div class="fl-age-actions">' +
            '<button type="button" class="fl-age-btn fl-age-btn--ghost" id="flAgeCancel">' + esc(t('ag_cancel', '取消')) + '</button>' +
            '<button type="button" class="fl-age-btn fl-age-btn--primary" id="flAgeOk" disabled>' + esc(t('ag_confirm', '确认')) + '</button>' +
            '</div>' +
            '<p class="fl-age-legal">' + legalHtml(t('ag_legal_settings', '点击确认即表示你确认填写的出生日期真实，并同意')) + '</p>',
            false);
    }

    function regionHtml() {
        var P = prefs();
        var name = (P && P.regionName && P.regionName()) || t('rg_unknown', '你所在的地区');
        var status = P && P.kycStatus ? P.kycStatus() : 'none';
        var desc;
        var primary;
        if (status === 'guest') {
            desc = t('rg_desc_guest', '你所在的地区（{region}）要求完成身份验证（KYC）后才能查看 18+ 内容。身份验证需要账号，请先登录或注册。');
            primary = '<button type="button" class="fl-age-btn fl-age-btn--primary" id="flRgLogin">' + esc(t('rg_login', '去登录')) + '</button>';
        } else if (status === 'reviewing') {
            desc = t('rg_desc_reviewing', '你所在的地区（{region}）要求完成身份验证（KYC）后才能查看 18+ 内容。你的身份验证正在审核中，通过后即可查看。');
            primary = '<button type="button" class="fl-age-btn fl-age-btn--primary" id="flRgProgress">' + esc(t('rg_progress', '查看进度')) + '</button>';
        } else {
            desc = t('rg_desc', '你所在的地区（{region}）要求完成身份验证（KYC）后才能查看 18+ 内容。验证通过后即可显示。');
            primary = '<button type="button" class="fl-age-btn fl-age-btn--primary" id="flRgGo">' + esc(t('rg_go', '去验证')) + '</button>';
        }
        return card(
            '<div class="fl-age-gate-ic fl-age-gate-ic--kyc" aria-hidden="true"><i class="fa-solid fa-id-card"></i></div>' +
            '<h3 id="flAgeTitle">' + esc(t('rg_title', '需要身份验证')) + '</h3>' +
            '<p id="flAgeDesc">' + esc(desc.replace('{region}', name)) + '</p>' +
            '<div class="fl-age-actions">' +
            '<button type="button" class="fl-age-btn fl-age-btn--ghost" id="flRgCancel">' + esc(t('ag_cancel', '取消')) + '</button>' +
            primary +
            '</div>' +
            '<p class="fl-age-legal">' + esc(t('rg_note', '验证由第三方服务完成，平台只保存「是否已满 18 周岁」的结果。')) + '</p>',
            true);
    }

    function build(mode) {
        var old = root();
        if (old) old.remove();
        var wrap = document.createElement('div');
        wrap.id = 'flAgeGate';
        wrap.className = 'fl-age-gate fl-age-gate--' + mode + (isH5() ? ' fl-age-gate--h5' : '');
        wrap.innerHTML = mode === 'region' ? regionHtml() : mode === 'entry' ? entryHtml() : dobHtml();
        document.body.appendChild(wrap);
        // H5 页面 body 是 375×812 手机框；个别 H5 页 body 不是手机框时退回整屏固定
        if (isH5() && document.body.getBoundingClientRect().height < 400) wrap.classList.remove('fl-age-gate--h5');
        return wrap;
    }

    function lockScroll(on) {
        document.documentElement.classList.toggle('fl-age-gate-lock', !!on);
    }

    function close() {
        var el = root();
        if (el) el.remove();
        lockScroll(false);
        document.removeEventListener('keydown', onKey, true);
        state.mode = null;
    }

    function onKey(e) {
        if (!root()) return;
        if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            if (state.mode !== 'entry') close();
        }
    }

    function finish() {
        var done = state.onDone;
        close();
        if (done) done();
    }

    /** Web 的 KYC 结果按账号存在 kyc-store 里；没加载时先加载并同步，避免拿旧结果弹窗 */
    function syncKycThen(done) {
        var P = prefs();
        if (isH5() || global.GoodfansKycStore || !ROOT || (P && P.kycStatus && P.kycStatus() === 'guest')) {
            if (P && P.syncKyc && global.GoodfansKycStore) P.syncKyc();
            done();
            return;
        }
        var s = document.createElement('script');
        s.src = ROOT + 'js-web/kyc-store.js';
        s.onload = s.onerror = function () {
            if (P && P.syncKyc) P.syncKyc();
            done();
        };
        document.body.appendChild(s);
    }

    function checkPost(post, opts) {
        var P = prefs();
        opts = opts || {};
        if (!P || !P.blockedByRegion || !P.blockedByRegion(post)) return false;
        syncKycThen(function () {
            if (!P.blockedByRegion(post)) {
                if (opts.onDone) opts.onDone();
                return;
            }
            show('region', opts.onDone, opts);
        });
        return true;
    }

    /** 进站确认的两个按钮：写结果后就地刷新当前页面（不跳转、不弹提示） */
    function onEntry(isAdult) {
        var P = prefs();
        if (!P) return;
        P.confirmAge(isAdult, 'entry');
        close();
        location.reload();
    }

    /** 出生日期弹窗点「确认」：满 18 周岁才改为成年并打开 18+，再看所在国家 */
    function onDobOk() {
        var P = prefs();
        var v = dobValues();
        if (!P || !(v.y && v.m && v.d)) return;
        if (!isAdultBirth(v.y, v.m, v.d)) {
            var err = document.getElementById('flAgeErr');
            err.textContent = t('ag_underage', '未满 18 周岁，无法开启');
            err.hidden = false;
            return;
        }
        P.confirmAge(true, 'settings');
        if (P.adultBlocked && P.adultBlocked()) {
            show('region', state.onDone, state.opts);
            return;
        }
        finish();
    }

    function goLogin() {
        var opts = state.opts || {};
        close();
        if (opts.onLogin) { opts.onLogin(); return; }
        if (!isH5() && global.FL_openInteractionModal) { global.FL_openInteractionModal('modal-login-main.html'); return; }
        location.href = pageHref('login.html');
    }

    /** 去验证：记下「想看 18+」，验证通过后直接显示；进 KYC 页，完成后回到当前页 */
    function goKyc(progressOnly) {
        var P = prefs();
        if (P && !progressOnly) P.set({ showAdult: true, showAdultChosenAt: Date.now() });
        var ret = encodeURIComponent(currentPageRel());
        close();
        if (isH5()) location.href = pageHref('kyc.html?from=adult&return=' + ret);
        else location.href = pageHref((progressOnly ? 'kyc-doc-pending.html' : 'kyc-intro.html') + '?return=' + ret);
    }

    function show(mode, onDone, opts) {
        state.mode = mode;
        state.onDone = onDone || null;
        state.opts = opts || null;
        var el = build(mode);
        lockScroll(true);
        var bind = function (id, fn) {
            var b = document.getElementById(id);
            if (b) b.addEventListener('click', fn);
        };
        bind('flAgeYes', function () { onEntry(true); });
        bind('flAgeNo', function () { onEntry(false); });
        bind('flAgeOk', onDobOk);
        bind('flAgeCancel', close);
        ['flAgeY', 'flAgeM', 'flAgeD'].forEach(function (id) {
            var sel = document.getElementById(id);
            if (sel) sel.addEventListener('change', refreshDob);
        });
        bind('flAgeX', close);
        bind('flRgCancel', close);
        bind('flRgGo', function () { goKyc(false); });
        bind('flRgProgress', function () { goKyc(true); });
        bind('flRgLogin', goLogin);
        el.addEventListener('click', function (e) {
            // 点遮罩不关；只拦截冒泡，避免触发页面上的点击
            if (e.target === el) e.stopPropagation();
        });
        document.addEventListener('keydown', onKey, true);
        var first = document.getElementById(mode === 'region' ? 'flRgCancel' : mode === 'entry' ? 'flAgeYes' : 'flAgeY');
        try { if (first) first.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
    }

    function inFrame() {
        try { return global.self !== global.top; } catch (e) { return true; }
    }

    function autoEntry() {
        var P = prefs();
        if (!P || !P.needsEntryGate || !P.needsEntryGate()) return false;
        if (inFrame() || EXCLUDED.test(pageFile())) return false;
        if (root()) return true;
        show('entry');
        return true;
    }

    /**
     * 打开 18+：
     * - 进站确认为成年：不再确认年龄；所在国家要求证件验证且没通过 KYC 时弹 region，否则直接打开。
     * - 没确认过或未成年：先弹年龄确认（settings），点「我已满 18 岁」后再看地区。
     */
    function requestEnable(onDone, opts) {
        var P = prefs();
        if (!P) return;
        if (P.gateResult() === 'adult' && P.get().ageConfirmedAt) {
            if (P.adultBlocked && P.adultBlocked()) {
                show('region', onDone, opts);
                return;
            }
            P.chooseAdult(true);
            if (onDone) onDone();
            return;
        }
        show('settings', onDone, opts);
    }

    global.FL_AGE_GATE = {
        autoEntry: autoEntry,
        requestEnable: requestEnable,
        showRegion: function (opts) { show('region', opts && opts.onDone, opts); },
        checkPost: checkPost,
        open: function (onDone) { show('settings', onDone); },
        close: close,
        EXCLUDED: EXCLUDED
    };
})(typeof window !== 'undefined' ? window : this);
