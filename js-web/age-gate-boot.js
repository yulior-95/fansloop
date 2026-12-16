/**
 * 18+ 进站年龄确认 · 加载器（docs/adult-content-optimization.md §4.1、§4.6）。
 * 由 js-web/fl-theme-boot.js（Web）和 js/h5-theme-boot.js（H5）注入，覆盖所有用户端页面；
 * 没有引主题启动脚本的页面直接引本文件。
 * 只在需要时（本设备还没有确认结果）才加载分级脚本和弹窗。
 * 不弹：页面在 iframe 里（总览页、嵌入弹层）、条款与协议页、登录注册页、KYC 页、总览页。
 *
 * 另外两件事（§4.8）：
 * - 页面带 ?ip=GB 时记下原型模拟的 IP 所在国家（fl_demo_ip_region_v1）；?ip= 留空则清掉。
 * - 所在国家要求证件年龄验证时，加载 Web KYC 数据，把结果同步进偏好（kycStatus）。
 */
(function (global) {
    if (global.__flAgeGateBoot) return;
    global.__flAgeGateBoot = true;

    var EXCLUDED = /^(settings-terms|modal-|login|register|goodfans-welcome|index|yanshi|fl2-sign|flw-signature|kyc)/i;
    var REGION_KEY = 'fl_demo_ip_region_v1';
    var VER = '20261214';

    var ROOT = (function () {
        var cs = document.currentScript;
        var src = cs && cs.src ? cs.src : '';
        var i = src.indexOf('js-web/age-gate-boot.js');
        return i > 0 ? src.slice(0, i) : '../';
    })();

    function inFrame() {
        try { return global.self !== global.top; } catch (e) { return true; }
    }

    function pageFile() {
        return (location.pathname.split('/').pop() || '').toLowerCase();
    }

    function readJson(key) {
        try { return JSON.parse(localStorage.getItem(key) || 'null') || {}; } catch (e) { return {}; }
    }

    /** 与 FL_CONTENT_PREFS.needsEntryGate 同口径的快速判断，避免每页都加载分级脚本 */
    function quickNeeds() {
        var pol = readJson('fl_content_policy_v1');
        if (pol.adultEnabled === false || pol.ageGateEnabled === false) return false;
        var p = readJson('fl_content_prefs_v1');
        var r = p.ageGateResult === 'adult' || p.ageGateResult === 'minor' ? p.ageGateResult : (p.ageConfirmedAt ? 'adult' : null);
        return !r;
    }

    /** ?ip=GB：原型模拟 IP 所在国家 */
    function applyIpParam() {
        try {
            var q = new URLSearchParams(location.search);
            if (!q.has('ip')) return;
            var code = (q.get('ip') || '').toUpperCase();
            if (code) localStorage.setItem(REGION_KEY, code);
            else localStorage.removeItem(REGION_KEY);
        } catch (e) { /* ignore */ }
    }

    /** 所在国家在后台名单里：同步一次 KYC 结果（通过、审核中、被重置都要跟上） */
    function needsKycSync() {
        var pol = readJson('fl_content_policy_v1');
        if (pol.adultEnabled === false) return false;
        var code = '';
        try { code = localStorage.getItem(REGION_KEY) || ''; } catch (e) { /* ignore */ }
        if (!code) return false;
        var names = { GB: '英国', FR: '法国', IT: '意大利', DE: '德国', BR: '巴西', AU: '澳大利亚' };
        var list = pol.ageVerifyRegions || ['英国', '法国', '意大利', '德国', '巴西', '澳大利亚'];
        return !!names[code] && list.indexOf(names[code]) >= 0;
    }

    function loadScript(path, done) {
        var s = document.createElement('script');
        s.src = ROOT + path + '?v=' + VER;
        s.onload = done;
        s.onerror = done;
        document.body.appendChild(s);
    }

    function ensureCss() {
        if (document.querySelector('link[href*="age-gate-modal.css"]')) return;
        var l = document.createElement('link');
        l.rel = 'stylesheet';
        l.href = ROOT + 'css-web/age-gate-modal.css?v=' + VER;
        document.head.appendChild(l);
    }

    function runSteps(steps, done) {
        (function next() {
            if (!steps.length) { done(); return; }
            loadScript(steps.shift(), next);
        })();
    }

    function syncKyc() {
        var steps = [];
        if (!global.FL_CONTENT_POLICY) steps.push('js-web/content-policy-store.js');
        if (!global.FL_CONTENT_PREFS) steps.push('js-web/content-prefs-store.js');
        if (!global.GoodfansKycStore) steps.push('js-web/kyc-store.js');
        runSteps(steps, function () {
            if (global.FL_CONTENT_PREFS && global.FL_CONTENT_PREFS.syncKyc) global.FL_CONTENT_PREFS.syncKyc();
        });
    }

    function run() {
        applyIpParam();
        if (inFrame()) return;
        if (needsKycSync()) syncKyc();
        if (EXCLUDED.test(pageFile()) || !quickNeeds()) return;
        ensureCss();
        var steps = [];
        if (!global.FL_CONTENT_POLICY) steps.push('js-web/content-policy-store.js');
        if (!global.FL_CONTENT_PREFS) steps.push('js-web/content-prefs-store.js');
        if (!global.FL_AGE_GATE) steps.push('js-web/age-gate-modal.js');
        runSteps(steps, function () {
            if (global.FL_AGE_GATE && global.FL_AGE_GATE.autoEntry) global.FL_AGE_GATE.autoEntry();
        });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
    else run();
})(window);
