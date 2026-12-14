/**
 * 用户内容偏好。与后台策略 fl_content_policy_v1 分开。
 * 敏感默认档：没有 sensitiveChosenAt（用户没在设置页点选过）时，进站确认为未成年的按 strict，其余按 standard，
 * 包括早先自动写入默认 strict 的本地数据。只有设置页点选时才写 sensitiveChosenAt。
 *
 * 18+ 进站年龄确认（docs/adult-content-optimization.md）：
 *   ageGateResult  'adult' | 'minor' | null   本设备的进站确认结果（「我已满 18 岁」/「我未满 18 岁」）；
 *                  老数据有 ageConfirmedAt 的视为 adult。未成年结果不会自动过期，用户可在设置里重新确认
 *   ageGateAt      进站确认时间
 *   showAdultChosenAt  用户手动切过 18+ 开关的时间；有值时默认规则不再改 showAdult
 *   kycStatus      KYC 结果的镜像（'approved' | 'reviewing' | 'none'），由 syncKyc 从 KYC 页的数据同步
 * 游客：确认成年后与登录用户同规则（18+ 可见、敏感按档位）；没确认成年的游客只看全年龄。
 *
 * 地区验证（§4.8）：用户当前 IP 所在国家在后台「需要证件年龄验证的国家」里时，没通过 KYC 就看不到 18+，
 * 开关的选择保留（showAdult 不改），离开这些国家后按原选择显示。游客没有账号，做不了 KYC，在这些国家看不到 18+。
 * 原型用 localStorage fl_demo_ip_region_v1（国家代码）模拟 IP 所在国家，页面带 ?ip=GB 也可切换。
 */
(function (global) {
    var KEY = 'fl_content_prefs_v1';
    var UNLOCK_KEY = 'fl_sensitive_unlock_v1';
    var REGION_KEY = 'fl_demo_ip_region_v1';
    var H5_KYC_KEY = 'h5_withdraw_kyc_passed';
    var listeners = [];

    function policy() {
        return global.FL_CONTENT_POLICY;
    }

    function defaults() {
        return {
            showAdult: false, ageConfirmedAt: null, sensitiveLevel: 'standard', sensitiveChosenAt: null,
            ageGateResult: null, ageGateAt: null, showAdultChosenAt: null, kycStatus: 'none'
        };
    }

    function gateResultOf(data) {
        if (data.ageGateResult === 'adult' || data.ageGateResult === 'minor') return data.ageGateResult;
        return data.ageConfirmedAt ? 'adult' : null;
    }

    function read() {
        try {
            var raw = localStorage.getItem(KEY);
            if (raw) {
                var data = Object.assign(defaults(), JSON.parse(raw));
                if (!data.sensitiveChosenAt) data.sensitiveLevel = gateResultOf(data) === 'minor' ? 'strict' : 'standard';
                return data;
            }
        } catch (e) { /* ignore */ }
        return defaults();
    }

    function write(data) {
        try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
        listeners.forEach(function (fn) { try { fn(data); } catch (err) { /* ignore */ } });
    }

    function isGuest() {
        var access = global.FL_DISCOVER_ACCESS;
        if (access && access.isGuest) return access.isGuest();
        try {
            return new URLSearchParams(location.search).get('guest') === '1';
        } catch (e) {
            return false;
        }
    }

    function policyData() {
        var pol = policy();
        return pol && pol.get ? pol.get() : {};
    }

    /** 页面带 ?ip=GB 时先记下（加载器 age-gate-boot.js 也会做，这里保证页面首次渲染就用上） */
    (function applyIpParam() {
        try {
            var q = new URLSearchParams(location.search);
            if (!q.has('ip')) return;
            var code = (q.get('ip') || '').toUpperCase();
            if (code) localStorage.setItem(REGION_KEY, code);
            else localStorage.removeItem(REGION_KEY);
        } catch (e) { /* ignore */ }
    })();

    /** 原型模拟的 IP 所在国家代码；空 = 不在可选列表里的其他地区 */
    function currentRegion() {
        try { return localStorage.getItem(REGION_KEY) || ''; } catch (e) { return ''; }
    }

    function setRegion(code) {
        try {
            if (code) localStorage.setItem(REGION_KEY, code);
            else localStorage.removeItem(REGION_KEY);
        } catch (e) { /* ignore */ }
        listeners.forEach(function (fn) { try { fn(read()); } catch (err) { /* ignore */ } });
    }

    function regionName() {
        var pol = policy();
        return pol && pol.regionName ? pol.regionName(currentRegion()) : '';
    }

    /** 当前所在国家要求证件年龄验证 */
    function regionNeedsKyc() {
        var pol = policy();
        return !!(pol && pol.regionNeedsKyc && pol.regionNeedsKyc(currentRegion()));
    }

    /** KYC 结果：'guest'（游客，没有账号）| 'approved' | 'reviewing' | 'none' */
    function kycStatus() {
        if (isGuest()) return 'guest';
        try { if (localStorage.getItem(H5_KYC_KEY) === '1') return 'approved'; } catch (e) { /* ignore */ }
        var KS = global.GoodfansKycStore;
        if (KS && KS.readKyc) {
            var a = KS.readKyc().authStatus;
            return a === 'approved' ? 'approved' : a === 'reviewing' ? 'reviewing' : 'none';
        }
        var k = read().kycStatus;
        return k === 'approved' || k === 'reviewing' ? k : 'none';
    }

    /** 把 Web KYC 页的结果同步进偏好（KYC 数据按账号存，不在分级脚本里） */
    function syncKyc() {
        var KS = global.GoodfansKycStore;
        if (!KS || !KS.readKyc) return;
        var a = KS.readKyc().authStatus;
        var next = a === 'approved' ? 'approved' : a === 'reviewing' ? 'reviewing' : 'none';
        var prev = read();
        if (prev.kycStatus !== next) write(Object.assign(prev, { kycStatus: next }));
    }

    /** 因所在国家要求证件验证而暂时看不到 18+ */
    function adultBlocked() {
        return regionNeedsKyc() && kycStatus() !== 'approved';
    }

    /**
     * 总开关开、确认过成年、18+ 开关开，且不因所在国家被拦。
     * 游客确认成年后同样可见（2026-12-12）；在需要证件验证的国家，游客看不到（没有账号做不了 KYC）。
     */
    function canSeeAdult() {
        if (policyData().adultEnabled === false) return false;
        var prefs = read();
        if (gateResultOf(prefs) === 'minor') return false;
        if (!(prefs.showAdult && prefs.ageConfirmedAt)) return false;
        return !adultBlocked();
    }

    /**
     * 这条 18+ 帖只因所在国家看不到（§4.8）：已确认成年、没有自己关掉 18+，
     * 但当前国家要求证件年龄验证且还没通过 KYC。分享链接、发现页空状态据此直接弹「需要身份验证」。
     */
    function blockedByRegion(post) {
        if (!post || post.rating !== 'adult') return false;
        if (policyData().adultEnabled === false) return false;
        var prefs = read();
        if (gateResultOf(prefs) === 'minor' || !prefs.ageConfirmedAt) return false;
        if (!prefs.showAdult && prefs.showAdultChosenAt) return false;
        return adultBlocked();
    }

    function gateResult() {
        return gateResultOf(read());
    }

    /** 是否要弹进站年龄确认：总开关和「进站年龄确认」都开，且本设备还没有确认结果 */
    function needsEntryGate() {
        var pol = policyData();
        if (pol.adultEnabled === false || pol.ageGateEnabled === false) return false;
        return !gateResultOf(read());
    }

    /**
     * 写入年龄确认结果。isAdult：点了「我已满 18 岁」。
     * mode：'entry' 进站确认；'settings' 从 18+ 开关 / 发现页 18+ 标签重新确认（只在成年时写入）。
     * 进站确认成年：默认打开 18+；所在国家要求证件验证（且没通过 KYC）时默认关；用户手动选过的沿用。
     * 返回 'adult' | 'minor'。
     */
    function confirmAge(isAdult, mode) {
        var prev = read();
        var now = Date.now();
        if (isAdult) {
            var showAdult;
            if (mode === 'settings') showAdult = true;
            else if (prev.showAdultChosenAt) showAdult = !!prev.showAdult;
            else showAdult = policyData().adultDefaultOn !== false && !adultBlocked();
            write(Object.assign(prev, {
                ageGateResult: 'adult', ageGateAt: now, ageConfirmedAt: now,
                showAdult: showAdult,
                showAdultChosenAt: mode === 'settings' ? now : prev.showAdultChosenAt
            }));
            return 'adult';
        }
        if (mode === 'entry') {
            write(Object.assign(prev, {
                ageGateResult: 'minor', ageGateAt: now, ageConfirmedAt: null, showAdult: false
            }));
        }
        return 'minor';
    }

    /** 用户手动切 18+ 开关（关闭；打开走 FL_AGE_GATE.requestEnable） */
    function chooseAdult(on) {
        var next = Object.assign(read(), { showAdult: !!on, showAdultChosenAt: Date.now() });
        write(next);
        return next;
    }

    function sensitiveLevel() {
        return read().sensitiveLevel || 'standard';
    }

    function unlocked(postId) {
        try {
            var raw = sessionStorage.getItem(UNLOCK_KEY);
            var list = raw ? JSON.parse(raw) : [];
            return list.indexOf(postId) >= 0;
        } catch (e) {
            return false;
        }
    }

    function unlock(postId) {
        try {
            var raw = sessionStorage.getItem(UNLOCK_KEY);
            var list = raw ? JSON.parse(raw) : [];
            if (list.indexOf(postId) < 0) list.push(postId);
            sessionStorage.setItem(UNLOCK_KEY, JSON.stringify(list));
        } catch (e) { /* ignore */ }
    }

    /**
     * 严格档隐藏 sensitive；adult 另由 canSeeAdult 决定。
     * 游客（opts.guest 为真，或页面带 ?guest=1）没确认成年时只看全年龄。
     */
    function hiddenByRating(post, opts) {
        if (!post) return false;
        var rating = post.rating || 'all';
        if (rating === 'all') return false;
        var guest = opts && opts.guest != null ? !!opts.guest : isGuest();
        if (guest && gateResult() !== 'adult') return true;
        if (rating === 'adult') return !canSeeAdult();
        if (rating === 'sensitive') return sensitiveLevel() === 'strict';
        return false;
    }

    function maskSensitive(post) {
        if (!post || post.rating !== 'sensitive') return false;
        if (sensitiveLevel() !== 'standard') return false;
        return !unlocked(post.id);
    }

    global.FL_CONTENT_PREFS = {
        KEY: KEY,
        get: read,
        set: function (partial) {
            var next = Object.assign(read(), partial || {});
            write(next);
            return next;
        },
        /** 设置页点选敏感档：同时记下 sensitiveChosenAt */
        chooseSensitive: function (level) {
            var next = Object.assign(read(), { sensitiveLevel: level, sensitiveChosenAt: new Date().toISOString() });
            write(next);
            return next;
        },
        canSeeAdult: canSeeAdult,
        gateResult: gateResult,
        needsEntryGate: needsEntryGate,
        confirmAge: confirmAge,
        currentRegion: currentRegion,
        setRegion: setRegion,
        regionName: regionName,
        regionNeedsKyc: regionNeedsKyc,
        kycStatus: kycStatus,
        syncKyc: syncKyc,
        adultBlocked: adultBlocked,
        blockedByRegion: blockedByRegion,
        chooseAdult: chooseAdult,
        sensitiveLevel: sensitiveLevel,
        hiddenByRating: hiddenByRating,
        maskSensitive: maskSensitive,
        unlockSensitive: unlock,
        onChange: function (fn) { if (typeof fn === 'function') listeners.push(fn); }
    };

    if (global.addEventListener) {
        global.addEventListener('storage', function (e) {
            if (e && (e.key === KEY || e.key === REGION_KEY || e.key === H5_KYC_KEY)) listeners.forEach(function (fn) { try { fn(read()); } catch (err) { /* ignore */ } });
        });
    }
})(typeof window !== 'undefined' ? window : this);
