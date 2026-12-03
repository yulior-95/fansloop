/**
 * 粉丝团 · 本地原型（主播入团设置 / 亲密值 / 等级 / 权益）
 * localStorage: fl_fan_club_v1
 */
(function (global) {
    var KEY = "fl_fan_club_v1";
    var CFG_VER = 1;

    var HOST_ALIASES = {
        nova: "novaplay",
        novaplay: "novaplay",
        yeyu: "yeyu",
        luna: "luna",
        luna_web3: "luna",
        shanye: "shanye",
        lens: "lens",
        codepoet: "codepoet",
        coffee: "coffee"
    };
    var NAME_TO_HOST = {
        NovaPlay: "novaplay",
        夜雨听弦: "yeyu",
        "Luna 🌙": "luna",
        Luna: "luna",
        山野食光: "shanye",
        "Lens 旅记": "lens",
        代码诗人: "codepoet",
        咖啡店主: "coffee",
        银盐时代: "yinyan",
        夜间速写: "nightsketch"
    };

    var DEFAULT_LEVELS = [
        { level: 1, intimacy: 0, name: "初心粉", danmu: "none", entrance: "none", giftFx: "none", skin: "none" },
        { level: 2, intimacy: 100, name: "活跃粉", danmu: "none", entrance: "none", giftFx: "none", skin: "none" },
        { level: 3, intimacy: 300, name: "铁杆粉", danmu: "gradient", entrance: "none", giftFx: "none", skin: "none" },
        { level: 4, intimacy: 800, name: "真爱粉", danmu: "gradient", entrance: "simple", giftFx: "none", skin: "none" },
        { level: 5, intimacy: 1800, name: "核心粉", danmu: "gold", entrance: "simple", giftFx: "trail", skin: "ember" },
        { level: 6, intimacy: 4000, name: "守护粉", danmu: "gold", entrance: "simple", giftFx: "trail", skin: "frost" },
        { level: 7, intimacy: 8000, name: "灯牌粉", danmu: "gold", entrance: "luxury", giftFx: "trail", skin: "neon" },
        { level: 8, intimacy: 16000, name: "荣耀粉", danmu: "rainbow", entrance: "luxury", giftFx: "burst", skin: "aurora" },
        { level: 9, intimacy: 32000, name: "殿堂粉", danmu: "rainbow", entrance: "luxury", giftFx: "burst", skin: "royal" },
        { level: 10, intimacy: 64000, name: "传说粉", danmu: "rainbow", entrance: "legendary", giftFx: "named", skin: "myth" }
    ];

    var DEFAULT_RULES = [
        { id: "join", name: "加入粉丝团", points: 50, capType: "once", cap: 1, note: "每个主播终身 1 次" },
        { id: "watch_min", name: "观看直播（每满 1 分钟）", points: 1, capType: "daily", cap: 60, note: "单日最多计 60 分钟 = 60 亲密值" },
        { id: "chat", name: "直播间发言", points: 2, capType: "daily", cap: 20, note: "公屏发言，每日最多 20 次（40 亲密值）" },
        { id: "danmu", name: "发送弹幕", points: 2, capType: "daily", cap: 20, note: "弹幕模式发送，每日最多 20 次" },
        { id: "cheer", name: "喝彩 / 点赞", points: 1, capType: "daily", cap: 30, note: "每日最多 30 次" },
        { id: "gift_usdt", name: "赠送礼物（每 1 USDT）", points: 10, capType: "daily", cap: 500, note: "按实付 USDT 取整；单日该行为亲密值上限 500" },
        { id: "share", name: "分享直播间", points: 5, capType: "daily", cap: 2, note: "每日最多 2 次有效分享" }
    ];

    var DEFAULT_HOSTS = {
        novaplay: { paid: true, price: 9.9 },
        yeyu: { paid: false, price: 0 },
        luna: { paid: true, price: 6.6 }
    };

    function todayKey() {
        var d = new Date();
        return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
    }

    function clone(o) {
        return JSON.parse(JSON.stringify(o));
    }

    function emptyState() {
        return {
            ver: CFG_VER,
            levels: clone(DEFAULT_LEVELS),
            rules: clone(DEFAULT_RULES),
            hostSettings: clone(DEFAULT_HOSTS),
            members: {}
        };
    }

    function load() {
        try {
            var raw = localStorage.getItem(KEY);
            if (!raw) return emptyState();
            var o = JSON.parse(raw);
            if (!o || typeof o !== "object") return emptyState();
            if (!Array.isArray(o.levels) || !o.levels.length) o.levels = clone(DEFAULT_LEVELS);
            else {
                o.levels = o.levels.map(function (lv) {
                    var def = null;
                    for (var i = 0; i < DEFAULT_LEVELS.length; i++) {
                        if (DEFAULT_LEVELS[i].level === lv.level) { def = DEFAULT_LEVELS[i]; break; }
                    }
                    if (def && !lv.skin) lv.skin = def.skin;
                    return lv;
                });
            }
            if (!Array.isArray(o.rules) || !o.rules.length) o.rules = clone(DEFAULT_RULES);
            o.hostSettings = o.hostSettings || clone(DEFAULT_HOSTS);
            o.members = o.members || {};
            return o;
        } catch (e) {
            return emptyState();
        }
    }

    function save(state) {
        try {
            localStorage.setItem(KEY, JSON.stringify(state));
        } catch (e) { /* ignore */ }
        try {
            global.dispatchEvent(new CustomEvent("fl-fan-club-changed"));
        } catch (e2) { /* ignore */ }
    }

    function viewerId() {
        try {
            if (global.GoodfansAuth && GoodfansAuth.getUserId) {
                var id = GoodfansAuth.getUserId();
                if (id) return String(id);
            }
        } catch (e) { /* ignore */ }
        return "demo_uid_882910";
    }

    function normalizeHostKey(hint) {
        return String(hint || "")
            .trim()
            .replace(/^@+/, "")
            .toLowerCase()
            .replace(/\s+/g, "_");
    }

    function resolveHostId(hint) {
        var raw = hint == null ? "" : String(hint).trim();
        var key = normalizeHostKey(raw);
        if (key && HOST_ALIASES[key]) return HOST_ALIASES[key];
        if (raw && NAME_TO_HOST[raw]) return NAME_TO_HOST[raw];
        if (key && NAME_TO_HOST[key]) return NAME_TO_HOST[key];
        if (raw) return key || "novaplay";
        try {
            if (global.LiveViewHost && LiveViewHost.getCurrent) {
                var cur = LiveViewHost.getCurrent();
                if (cur && cur.slug) return resolveHostId(cur.slug);
                if (cur && cur.name && NAME_TO_HOST[cur.name]) return NAME_TO_HOST[cur.name];
            }
        } catch (e) { /* ignore */ }
        try {
            var p = new URLSearchParams(location.search);
            var h = p.get("host") || p.get("creator");
            if (h) return resolveHostId(h);
        } catch (e2) { /* ignore */ }
        if (global.__FL_FC_HOST) return resolveHostId(global.__FL_FC_HOST);
        return "novaplay";
    }

    function memberKey(uid, hostId) {
        return uid + ":" + hostId;
    }

    function sortLevels(levels) {
        return (levels || []).slice().sort(function (a, b) {
            return (a.level || 0) - (b.level || 0);
        });
    }

    function levelFor(intimacy, levels) {
        var list = sortLevels(levels || load().levels);
        var hit = list[0] || DEFAULT_LEVELS[0];
        list.forEach(function (lv) {
            if (intimacy >= (lv.intimacy || 0)) hit = lv;
        });
        return hit;
    }

    function getRule(state, id) {
        var list = state.rules || [];
        for (var i = 0; i < list.length; i++) {
            if (list[i].id === id) return list[i];
        }
        return null;
    }

    function getHostSettings(hostId) {
        var st = load();
        var hid = resolveHostId(hostId);
        var s = st.hostSettings[hid];
        if (!s) return { paid: false, price: 0 };
        return {
            paid: !!s.paid,
            price: Math.max(0, Number(s.price) || 0)
        };
    }

    function setHostSettings(hostId, patch) {
        var st = load();
        var hid = resolveHostId(hostId);
        var cur = st.hostSettings[hid] || { paid: false, price: 0 };
        if (patch && patch.paid != null) cur.paid = !!patch.paid;
        if (patch && patch.price != null) cur.price = Math.max(0, Number(patch.price) || 0);
        if (!cur.paid) cur.price = 0;
        st.hostSettings[hid] = cur;
        save(st);
        return cur;
    }

    function getMember(uid, hostId) {
        var st = load();
        var hid = resolveHostId(hostId);
        var id = uid || viewerId();
        return st.members[memberKey(id, hid)] || null;
    }

    function deductWallet(price) {
        if (!price) return true;
        if (global.LiveWalletStore && LiveWalletStore.deduct) {
            return LiveWalletStore.deduct(price);
        }
        try {
            var k = "goodfans_wallet_usdt";
            var b = parseFloat(localStorage.getItem(k));
            if (isNaN(b)) b = 100;
            if (b < price) return false;
            localStorage.setItem(k, String(Math.round((b - price) * 100) / 100));
            return true;
        } catch (e) {
            return true;
        }
    }

    function walletBalance() {
        if (global.LiveWalletStore && LiveWalletStore.getBalance) {
            return LiveWalletStore.getBalance();
        }
        try {
            var b = parseFloat(localStorage.getItem("goodfans_wallet_usdt"));
            return isNaN(b) ? 100 : b;
        } catch (e) {
            return 100;
        }
    }

    function join(hostId, opts) {
        opts = opts || {};
        var st = load();
        var hid = resolveHostId(hostId);
        var uid = viewerId();
        var mk = memberKey(uid, hid);
        if (st.members[mk]) {
            return { ok: true, already: true, member: st.members[mk] };
        }
        var hs = getHostSettings(hid);
        var price = hs.paid ? hs.price : 0;
        if (price > 0 && !opts.skipPay) {
            if (walletBalance() < price) {
                return { ok: false, reason: "balance", need: price, balance: walletBalance() };
            }
            if (!deductWallet(price)) {
                return { ok: false, reason: "balance", need: price, balance: walletBalance() };
            }
        }
        var now = Date.now();
        st.members[mk] = {
            uid: uid,
            hostId: hid,
            intimacy: 0,
            joinedAt: now,
            paidAmount: price,
            daily: { date: todayKey(), counts: {}, awarded: {} }
        };
        save(st);
        award("join", { hostId: hid, uid: uid });
        return { ok: true, member: getMember(uid, hid), paid: price };
    }

    function ensureDaily(mem) {
        var d = todayKey();
        if (!mem.daily || mem.daily.date !== d) {
            mem.daily = { date: d, counts: {}, awarded: {} };
        }
        return mem;
    }

    function award(actionId, opts) {
        opts = opts || {};
        var st = load();
        var hid = resolveHostId(opts.hostId);
        var uid = opts.uid || viewerId();
        var mk = memberKey(uid, hid);
        var mem = st.members[mk];
        if (!mem) return { ok: false, reason: "not_member", gained: 0 };
        var rule = getRule(st, actionId);
        if (!rule) return { ok: false, reason: "no_rule", gained: 0 };
        mem = ensureDaily(mem);
        var counts = mem.daily.counts;
        var awarded = mem.daily.awarded;
        counts[actionId] = counts[actionId] || 0;
        awarded[actionId] = awarded[actionId] || 0;

        var units = 1;
        if (actionId === "gift_usdt") {
            units = Math.max(0, Math.floor(Number(opts.amount) || 0));
            if (!units) return { ok: true, gained: 0, member: mem };
        }
        if (actionId === "watch_min") {
            units = Math.max(1, Math.floor(Number(opts.minutes) || 1));
        }

        var roomLeft;
        if (rule.capType === "once") {
            if (counts[actionId] >= rule.cap) {
                st.members[mk] = mem;
                save(st);
                return { ok: true, gained: 0, capped: true, member: mem };
            }
            roomLeft = rule.cap - counts[actionId];
        } else {
            roomLeft = Math.max(0, (rule.cap || 0) - awarded[actionId]);
            if (roomLeft <= 0) {
                return { ok: true, gained: 0, capped: true, member: mem };
            }
        }

        var raw = units * (Number(rule.points) || 0);
        var gained = Math.min(raw, roomLeft);
        if (gained <= 0) return { ok: true, gained: 0, capped: true, member: mem };

        var prevLv = levelFor(mem.intimacy, st.levels).level;
        mem.intimacy += gained;
        counts[actionId] += actionId === "gift_usdt" || actionId === "watch_min" ? units : 1;
        awarded[actionId] += gained;
        st.members[mk] = mem;
        save(st);
        var nextLv = levelFor(mem.intimacy, st.levels);
        return {
            ok: true,
            gained: gained,
            member: mem,
            level: nextLv,
            leveledUp: nextLv.level > prevLv
        };
    }

    function snapshot(hostId, uid) {
        var st = load();
        var hid = resolveHostId(hostId);
        var id = uid || viewerId();
        var mem = st.members[memberKey(id, hid)] || null;
        var lv = mem ? levelFor(mem.intimacy, st.levels) : null;
        var list = sortLevels(st.levels);
        var next = null;
        if (lv) {
            for (var i = 0; i < list.length; i++) {
                if (list[i].level === lv.level + 1) next = list[i];
            }
        }
        return {
            hostId: hid,
            hostSettings: getHostSettings(hid),
            member: mem,
            level: lv,
            nextLevel: next,
            isMember: !!mem,
            rules: st.rules,
            levels: list
        };
    }

    function saveAdminConfig(levels, rules) {
        var st = load();
        if (Array.isArray(levels) && levels.length) {
            st.levels = levels.map(function (lv) {
                return {
                    level: Number(lv.level) || 1,
                    intimacy: Math.max(0, Number(lv.intimacy) || 0),
                    name: String(lv.name || "粉丝"),
                    danmu: lv.danmu || "none",
                    entrance: lv.entrance || "none",
                    giftFx: lv.giftFx || "none",
                    skin: lv.skin || "none"
                };
            });
        }
        if (Array.isArray(rules) && rules.length) {
            st.rules = rules.map(function (r) {
                return {
                    id: r.id,
                    name: r.name,
                    points: Math.max(0, Number(r.points) || 0),
                    capType: r.capType === "once" ? "once" : "daily",
                    cap: Math.max(0, Number(r.cap) || 0),
                    note: r.note || ""
                };
            });
        }
        save(st);
        return st;
    }

    function resetAll() {
        var st = emptyState();
        save(st);
        return st;
    }

    global.FLFanClubStore = {
        KEY: KEY,
        DEFAULT_LEVELS: DEFAULT_LEVELS,
        DEFAULT_RULES: DEFAULT_RULES,
        load: load,
        viewerId: viewerId,
        resolveHostId: resolveHostId,
        getHostSettings: getHostSettings,
        setHostSettings: setHostSettings,
        getMember: getMember,
        snapshot: snapshot,
        join: join,
        award: award,
        levelFor: function (intimacy) {
            return levelFor(intimacy, load().levels);
        },
        saveAdminConfig: saveAdminConfig,
        resetAll: resetAll,
        walletBalance: walletBalance,
        setContextHost: function (id) {
            global.__FL_FC_HOST = id;
        }
    };
})(typeof window !== "undefined" ? window : this);
