/**
 * 后台内容策略。与用户偏好分开存放。
 * 18+ 进站年龄确认与地区验证（docs/adult-content-optimization.md §4.7、§4.8）：
 *   ageGateEnabled   进站年龄确认，默认开；关掉后不弹，回到「18+ 默认关、自己去设置里开」
 *   adultDefaultOn   成年用户默认显示 18+，默认开；关掉后确认成年也不自动打开 18+，游客也看不到 18+
 *   ageVerifyRegions 需要证件年龄验证的国家（中文名）。用户当前 IP 在这些国家时，看 18+ 前须通过 KYC。
 *                    原型默认给示例国家，上线名单由法务确认。
 *
 * REGIONS：原型里可模拟的 IP 所在国家（代码 → 中文名）。正式版按 IP 识别，不需要这张表。
 */
(function (global) {
    var KEY = 'fl_content_policy_v1';
    var listeners = [];

    var EXAMPLE_VERIFY_REGIONS = ['英国', '法国', '意大利', '德国', '巴西', '澳大利亚'];

    var REGIONS = [
        { code: 'GB', name: '英国' },
        { code: 'FR', name: '法国' },
        { code: 'IT', name: '意大利' },
        { code: 'DE', name: '德国' },
        { code: 'BR', name: '巴西' },
        { code: 'AU', name: '澳大利亚' },
        { code: 'HK', name: '中国香港' },
        { code: 'TW', name: '中国台湾' },
        { code: 'SG', name: '新加坡' },
        { code: 'JP', name: '日本' },
        { code: 'US', name: '美国' }
    ];

    function defaults() {
        return {
            adultEnabled: true, newCreatorDays: 30, tagMax: 10, audience18Enabled: false,
            ageGateEnabled: true, adultDefaultOn: true, ageVerifyRegions: EXAMPLE_VERIFY_REGIONS.slice()
        };
    }

    function read() {
        try {
            var raw = localStorage.getItem(KEY);
            if (raw) return Object.assign(defaults(), JSON.parse(raw));
        } catch (e) { /* ignore */ }
        return defaults();
    }

    function write(data) {
        try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
        listeners.forEach(function (fn) { try { fn(data); } catch (err) { /* ignore */ } });
    }

    function regionName(code) {
        var hit = REGIONS.filter(function (r) { return r.code === code; })[0];
        return hit ? hit.name : '';
    }

    /** 该国家是否要求证件年龄验证（按国家中文名匹配后台名单） */
    function regionNeedsKyc(code) {
        var name = regionName(code);
        if (!name) return false;
        var data = read();
        if (data.adultEnabled === false) return false;
        return (data.ageVerifyRegions || []).indexOf(name) >= 0;
    }

    global.FL_CONTENT_POLICY = {
        KEY: KEY,
        REGIONS: REGIONS,
        EXAMPLE_VERIFY_REGIONS: EXAMPLE_VERIFY_REGIONS,
        get: read,
        set: function (partial) {
            var next = Object.assign(read(), partial || {});
            write(next);
            return next;
        },
        regionName: regionName,
        regionNeedsKyc: regionNeedsKyc,
        onChange: function (fn) { if (typeof fn === 'function') listeners.push(fn); }
    };

    if (global.addEventListener) {
        global.addEventListener('storage', function (e) {
            if (e && e.key === KEY) listeners.forEach(function (fn) { try { fn(read()); } catch (err) { /* ignore */ } });
        });
    }
})(typeof window !== 'undefined' ? window : this);
