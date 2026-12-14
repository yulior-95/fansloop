/**
 * 我的订阅 · 共用订阅数据（Web / H5 共用）
 * localStorage：fl_subscriptions_v1
 *
 * 每条记录：creatorId、name、slug、av、plan、price、subscribedAt、expireAt、autoRenew
 * 状态不存，由 expireAt 实时算：
 *   active   生效中（剩余 > 7 天）
 *   expiring 即将到期（生效中且剩余 ≤ 7 天，剩余天数向上取整）
 *   expired  已到期（当前时间 ≥ expireAt）
 *
 * 同步的旧键：
 *   fl_sub_auto_renew_v1  Web 管理订阅的自动续费开关（昵称 → 布尔）
 *   gf_creator_sub_v1     H5 订阅档（slug → { tier, at }）
 *
 * 原型演示：演示数据按「今天」生成；隔天打开时整体平移到新的今天，
 * 保证「3 天后到期」「已到期 5 天」等状态在任何一天打开都一样。
 */
(function (global) {
    var KEY = 'fl_subscriptions_v1';
    var AUTO_RENEW_KEY = 'fl_sub_auto_renew_v1';
    var H5_SUB_KEY = 'gf_creator_sub_v1';
    var DAY = 86400000;
    var EXPIRING_DAYS = 7;
    var PERIOD_DAYS = { monthly: 30, quarterly: 90, annual: 365 };
    var PLAN_LABEL = { monthly: '月度', quarterly: '季度', annual: '年度' };

    var U = 'https://images.unsplash.com/';
    // offset：到期日距今天的天数（负数 = 已到期）
    var SEED = [
        { creatorId: 'c_yeyu', name: '夜雨听弦', slug: 'yeyu', av: U + 'photo-1500648767791-00dcc994a43e?w=200', price: 28, offset: 3, autoRenew: false, subscribedAt: 1746000000 },
        { creatorId: 'c_nightsketch', name: '夜间速写', slug: 'nightsketch', av: U + 'photo-1535713875002-d1d0cf377fde?w=200', price: 22, offset: 26, autoRenew: true, subscribedAt: 1745000000 },
        { creatorId: 'c_lens', name: 'Lens 旅记', slug: 'lens_travel', av: U + 'photo-1438761681033-6461ffad8d80?w=200', price: 28, offset: -5, autoRenew: false, subscribedAt: 1744000000 },
        { creatorId: 'c_shanye', name: '山野食光', slug: 'shanye_food', av: U + 'photo-1487412720507-e7ab37603c6f?w=200', price: 18, offset: 12, autoRenew: true, subscribedAt: 1743000000 },
        { creatorId: 'c_minimal', name: '极简料理', slug: 'minimal_cook', av: U + 'photo-1531123897727-8f129e1688ce?w=200', price: 18, offset: 20, autoRenew: true, subscribedAt: 1742000000 },
        { creatorId: 'c_codepoet', name: '代码诗人', slug: 'code_poet', av: U + 'photo-1502685104226-ee32379fefbe?w=200', price: 38, offset: 15, autoRenew: false, subscribedAt: 1741000000 },
        { creatorId: 'c_silver', name: '银盐时代', slug: 'silver_salt', av: U + 'photo-1544005313-94ddf0286df2?w=200', price: 28, offset: -75, autoRenew: false, subscribedAt: 1740000000 },
        { creatorId: 'c_beyond', name: '声音之外', slug: 'beyond_sound', av: U + 'photo-1506794778202-cad84cf45f1d?w=200', price: 28, offset: -40, autoRenew: false, subscribedAt: 1739000000 },
        { creatorId: 'c_tokyorun', name: '东京夜跑团', slug: 'tokyo_run', av: U + 'photo-1529156069898-49953e39b3ac?w=200', price: 24, offset: 36, autoRenew: true, subscribedAt: 1738000000 },
        { creatorId: 'c_filmgirl', name: '胶片少女', slug: 'film_girl', av: U + 'photo-1524504388940-b1c1722653e1?w=200', price: 32, offset: -120, autoRenew: false, subscribedAt: 1737000000 },
        { creatorId: 'c_seabreeze', name: '海风日记', slug: 'sea_breeze', av: U + 'photo-1517841905240-472988babdf9?w=200', price: 18, offset: 57, autoRenew: true, subscribedAt: 1736000000 },
        { creatorId: 'c_fawn', name: '小鹿订阅', slug: 'fawn_sub', av: U + 'photo-1494790108377-be9c29b29330?w=200', price: 28, offset: 64, autoRenew: true, subscribedAt: 1735000000 },
        { creatorId: 'c_novafan', name: 'NovaFan', slug: 'novafan', av: U + 'photo-1507003211169-0a1dd7228f2d?w=200', price: 16, offset: 70, autoRenew: false, subscribedAt: 1734000000 },
        { creatorId: 'c_cloudbook', name: '云端书客', slug: 'cloud_book', av: U + 'photo-1500648767791-00dcc994a43e?w=200', price: 42, offset: 84, autoRenew: true, subscribedAt: 1733000000 },
        { creatorId: 'c_morning', name: '晨间咖啡', slug: 'morning_coffee', av: U + 'photo-1544005313-94ddf0286df2?w=200', price: 16, offset: 93, autoRenew: true, subscribedAt: 1732000000 }
    ];

    function todayStart(ts) {
        var d = new Date(ts == null ? Date.now() : ts);
        d.setHours(0, 0, 0, 0);
        return d.getTime();
    }

    function readJson(key, fallback) {
        try {
            var raw = localStorage.getItem(key);
            if (!raw) return fallback;
            var v = JSON.parse(raw);
            return v == null ? fallback : v;
        } catch (e) {
            return fallback;
        }
    }

    function writeJson(key, val) {
        try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* ignore */ }
    }

    function seedData() {
        var day0 = todayStart();
        return {
            v: 1,
            anchorDay: day0,
            items: SEED.map(function (s) {
                return {
                    creatorId: s.creatorId,
                    name: s.name,
                    slug: s.slug,
                    av: s.av,
                    plan: 'monthly',
                    price: s.price,
                    subscribedAt: s.subscribedAt,
                    expireAt: day0 + s.offset * DAY,
                    autoRenew: !!s.autoRenew
                };
            })
        };
    }

    function load() {
        var data = readJson(KEY, null);
        if (!data || data.v !== 1 || !Array.isArray(data.items)) {
            data = seedData();
        } else {
            // 演示数据整体平移到今天
            var day0 = todayStart();
            var shift = day0 - (data.anchorDay || day0);
            if (shift) {
                data.items.forEach(function (it) { it.expireAt += shift; });
                data.anchorDay = day0;
            }
        }
        // 昵称 / 头像 / slug 以演示种子为准（只存订阅状态，不存资料）
        var seedById = {};
        SEED.forEach(function (sd) { seedById[sd.creatorId] = sd; });
        data.items.forEach(function (it) {
            var sd = seedById[it.creatorId];
            if (!sd) return;
            it.name = sd.name;
            it.slug = sd.slug;
            it.av = sd.av;
        });
        syncFromLegacy(data);
        writeJson(KEY, data);
        return data;
    }

    /** 读旧键：Web 自动续费开关、H5 订阅档 */
    function syncFromLegacy(data) {
        var autoMap = readJson(AUTO_RENEW_KEY, {});
        var h5Map = readJson(H5_SUB_KEY, {});
        var h5Dirty = false;
        var now = Date.now();
        data.items.forEach(function (it) {
            if (Object.prototype.hasOwnProperty.call(autoMap, it.name)) it.autoRenew = !!autoMap[it.name];
            var h5 = it.slug && h5Map[it.slug];
            if (!h5) return;
            var at = Number(h5.at) || 0;
            if (it.expireAt <= now) {
                if (at > it.expireAt) {
                    // H5 订阅弹层在到期后重新订阅过：按重新订阅处理
                    var tier = PERIOD_DAYS[h5.tier] ? h5.tier : 'monthly';
                    it.plan = tier;
                    it.subscribedAt = Math.floor(at / 1000);
                    it.expireAt = at + PERIOD_DAYS[tier] * DAY;
                    it.autoRenew = true;
                } else {
                    // 到期前留下的订阅档已失效
                    delete h5Map[it.slug];
                    h5Dirty = true;
                }
            }
        });
        if (h5Dirty) writeJson(H5_SUB_KEY, h5Map);
    }

    function save(data) {
        writeJson(KEY, data);
        var autoMap = readJson(AUTO_RENEW_KEY, {});
        data.items.forEach(function (it) { autoMap[it.name] = !!it.autoRenew; });
        writeJson(AUTO_RENEW_KEY, autoMap);
        try {
            global.dispatchEvent(new CustomEvent('fl-subscriptions-changed'));
        } catch (e) { /* ignore */ }
    }

    function pad(n) { return n < 10 ? '0' + n : String(n); }

    function formatDate(ts) {
        var d = new Date(ts);
        return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    }

    function decorate(it) {
        var now = Date.now();
        var o = {};
        Object.keys(it).forEach(function (k) { o[k] = it[k]; });
        o.expireDate = formatDate(it.expireAt);
        o.planLabel = PLAN_LABEL[it.plan] || '月度';
        if (it.expireAt <= now) {
            o.status = 'expired';
            o.daysLeft = 0;
            o.statusText = '已于 ' + o.expireDate + ' 到期';
        } else {
            o.daysLeft = Math.ceil((it.expireAt - now) / DAY);
            o.status = o.daysLeft <= EXPIRING_DAYS ? 'expiring' : 'active';
            o.statusText = o.daysLeft + ' 天后到期';
        }
        o.isExpired = o.status === 'expired';
        return o;
    }

    function find(data, key) {
        if (!key) return null;
        var k = String(key).trim();
        for (var i = 0; i < data.items.length; i++) {
            var it = data.items[i];
            if (it.name === k || it.slug === k || it.creatorId === k) return it;
        }
        return null;
    }

    var api = {
        KEY: KEY,
        EXPIRING_DAYS: EXPIRING_DAYS,
        formatDate: formatDate,
        all: function () {
            return load().items.map(decorate);
        },
        get: function (key) {
            var it = find(load(), key);
            return it ? decorate(it) : null;
        },
        isExpired: function (key) {
            var it = api.get(key);
            return !!(it && it.isExpired);
        },
        /** 即将到期：剩余 ≤ 7 天，按剩余天数升序 */
        expiring: function () {
            return api.all().filter(function (it) { return it.status === 'expiring'; })
                .sort(function (a, b) { return a.expireAt - b.expireAt; });
        },
        /** 已到期：全部，不限时长，最近到期的在前 */
        expired: function () {
            return api.all().filter(function (it) { return it.isExpired; })
                .sort(function (a, b) { return b.expireAt - a.expireAt; });
        },
        expiredNames: function () {
            return api.expired().map(function (it) { return it.name; });
        },
        setAutoRenew: function (key, on) {
            var data = load();
            var it = find(data, key);
            if (!it) return null;
            it.autoRenew = !!on;
            save(data);
            return decorate(it);
        },
        /** 续费：从原到期时间往后延长一个周期 */
        renew: function (key, plan) {
            var data = load();
            var it = find(data, key);
            if (!it) return null;
            var p = PERIOD_DAYS[plan] ? plan : 'monthly';
            var base = Math.max(it.expireAt, Date.now());
            it.plan = p;
            it.expireAt = base + PERIOD_DAYS[p] * DAY;
            save(data);
            return decorate(it);
        },
        /** 重新订阅：新周期从支付成功时开始算，自动续费默认开启 */
        resubscribe: function (key, plan, price) {
            var data = load();
            var it = find(data, key);
            if (!it) return null;
            var p = PERIOD_DAYS[plan] ? plan : 'monthly';
            var now = Date.now();
            it.plan = p;
            if (price && p === 'monthly') it.price = Number(price) || it.price;
            it.subscribedAt = Math.floor(now / 1000);
            it.expireAt = now + PERIOD_DAYS[p] * DAY;
            it.autoRenew = true;
            save(data);
            if (it.slug) {
                var h5Map = readJson(H5_SUB_KEY, {});
                h5Map[it.slug] = { tier: p, at: now };
                writeJson(H5_SUB_KEY, h5Map);
            }
            return decorate(it);
        },
        /** 原型：恢复演示数据 */
        reset: function () {
            try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
            var h5Map = readJson(H5_SUB_KEY, {});
            var autoMap = readJson(AUTO_RENEW_KEY, {});
            SEED.forEach(function (s) { delete h5Map[s.slug]; delete autoMap[s.name]; });
            writeJson(H5_SUB_KEY, h5Map);
            writeJson(AUTO_RENEW_KEY, autoMap);
            var data = seedData();
            save(data);
            return data.items.map(decorate);
        }
    };

    global.FLSubscriptionStore = api;

    /**
     * Web 订阅弹层（subscribe-modal.js）支付成功会派发 fl-subscribe-paid。
     * 已到期的订阅：按重新订阅处理（不论弹层是从哪个入口打开）；生效中的续费：顺延一个周期。
     * 写入后派发 fl-subscriptions-changed，页面据此刷新。
     */
    if (global.addEventListener) {
        global.addEventListener('fl-subscribe-paid', function (e) {
            var d = (e && e.detail) || {};
            var it = d.creator ? api.get(d.creator) : null;
            if (!it) return;
            if (it.isExpired || d.mode === 'resubscribe') api.resubscribe(it.name, d.planType, d.price);
            else if (d.mode === 'renew') api.renew(it.name, d.planType);
        });
    }
})(typeof window !== 'undefined' ? window : this);
