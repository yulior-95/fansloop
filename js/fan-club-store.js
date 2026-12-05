/**
 * 粉丝团 · 本地原型（主播入团设置 / 亲密值 / 等级 / 权益）
 * localStorage: fl_fan_club_v1
 */
(function (global) {
    var KEY = "fl_fan_club_v1";
    var CFG_VER = 1;
    var BOARD_IDLE_MS = 7 * 24 * 60 * 60 * 1000;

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
        { id: "join", name: "加入粉丝团", points: 50, capType: "once", cap: 1, note: "入团奖励，每个主播只发 1 次；退团后再入不再发放" },
        { id: "watch_min", name: "观看直播（每满 1 分钟）", points: 1, capType: "daily", cap: 60, note: "单日最多计 60 分钟 = 60 亲密值" },
        { id: "chat", name: "直播间发言", points: 2, capType: "daily", cap: 20, note: "公屏发言，每日最多 20 次（40 亲密值）" },
        { id: "danmu", name: "发送弹幕", points: 2, capType: "daily", cap: 20, note: "弹幕模式发送，每日最多 20 次" },
        { id: "cheer", name: "喝彩 / 点赞", points: 1, capType: "daily", cap: 30, note: "每日最多 30 次" },
        { id: "gift_usdt", name: "赠送礼物（每 1 USDT）", points: 10, capType: "daily", cap: 500, note: "按实付 USDT 取整；单日该行为亲密值上限 500" },
        { id: "share", name: "分享直播间", points: 5, capType: "daily", cap: 2, note: "每日最多 2 次有效分享" }
    ];

    var DEFAULT_HOSTS = {
        novaplay: { paid: true, price: 9.9, welcome: "欢迎加入 NovaPlay 粉丝团，看播、发言、送礼涨亲密值，7 日内互动即点亮灯牌。" },
        yeyu: { paid: false, price: 0, welcome: "欢迎来到夜雨听弦粉丝团，今晚一起听琴。看播发言可涨亲密值。" },
        luna: { paid: true, price: 6.6, welcome: "欢迎加入 Luna 粉丝团，看播、发言、送礼涨亲密值，7 日内互动即点亮灯牌。" }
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
            if (!raw) {
                var fresh = emptyState();
                seedDemoMembers(fresh);
                fresh.demoSeeded = 1;
                try { localStorage.setItem(KEY, JSON.stringify(fresh)); } catch (e0) { /* ignore */ }
                return fresh;
            }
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
            else {
                o.rules = o.rules.map(function (r) {
                    var def = null;
                    for (var i = 0; i < DEFAULT_RULES.length; i++) {
                        if (DEFAULT_RULES[i].id === r.id) { def = DEFAULT_RULES[i]; break; }
                    }
                    if (def && r.id === "join" && /终身/.test(String(r.note || ""))) r.note = def.note;
                    return r;
                });
            }
            o.hostSettings = o.hostSettings || clone(DEFAULT_HOSTS);
            o.members = o.members || {};
            if (!o.demoSeeded) {
                seedDemoMembers(o);
                o.demoSeeded = 1;
                try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e3) { /* ignore */ }
            }
            return o;
        } catch (e) {
            return emptyState();
        }
    }

    function save(state) {
        try {
            localStorage.setItem(KEY, JSON.stringify(state));
        } catch (e) {
            return false;
        }
        try {
            global.dispatchEvent(new CustomEvent("fl-fan-club-changed"));
        } catch (e2) { /* ignore */ }
        return true;
    }

    function cloneAsset(a) {
        if (!a || !a.dataUrl) return null;
        return {
            name: String(a.name || "asset"),
            mime: String(a.mime || ""),
            dataUrl: String(a.dataUrl)
        };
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

    function knownHost(id) {
        return id === "luna" || id === "novaplay" || id === "yeyu";
    }

    function selfHostId() {
        var uid = viewerId();
        if (uid === "demo_uid_882910" || uid === "uid_edcd63ff") return "luna";
        var hid = "";
        try {
            var user = global.GoodfansAuth && GoodfansAuth.getUser ? GoodfansAuth.getUser() : null;
            var email = user && String(user.email || "").toLowerCase();
            if (email === "luna@goodfans.io" || email === "test01@qq.com") return "luna";
            var name = user && (user.displayName || user.name || user.nickname || user.handle);
            if (name && NAME_TO_HOST[name]) hid = NAME_TO_HOST[name];
            else if (name && NAME_TO_HOST[String(name).replace(/\s+/g, "")]) {
                hid = NAME_TO_HOST[String(name).replace(/\s+/g, "")];
            }
        } catch (e) { /* ignore */ }
        if (!hid && uid && HOST_ALIASES[normalizeHostKey(uid)]) hid = HOST_ALIASES[normalizeHostKey(uid)];
        if (knownHost(hid)) return hid;
        if (global.__FL_FC_HOST && knownHost(resolveHostId(global.__FL_FC_HOST))) {
            return resolveHostId(global.__FL_FC_HOST);
        }
        return "luna";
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
        if (!s) {
            var d0 = DEFAULT_HOSTS[hid] || {};
            return { paid: false, price: 0, welcome: String(d0.welcome || "") };
        }
        return {
            paid: !!s.paid,
            price: Math.max(0, Number(s.price) || 0),
            welcome: s.welcome != null
                ? String(s.welcome)
                : String((DEFAULT_HOSTS[hid] && DEFAULT_HOSTS[hid].welcome) || "")
        };
    }

    function setHostSettings(hostId, patch) {
        var st = load();
        var hid = resolveHostId(hostId);
        var cur = st.hostSettings[hid] || { paid: false, price: 0, welcome: "" };
        if (patch && patch.paid != null) cur.paid = !!patch.paid;
        if (patch && patch.price != null) cur.price = Math.max(0, Number(patch.price) || 0);
        if (patch && patch.welcome != null) cur.welcome = String(patch.welcome).slice(0, 80);
        if (!cur.paid) cur.price = 0;
        st.hostSettings[hid] = cur;
        save(st);
        return cur;
    }

    function getMember(uid, hostId) {
        var st = load();
        var hid = resolveHostId(hostId);
        var id = uid || viewerId();
        var mem = st.members[memberKey(id, hid)] || null;
        return isActiveMember(mem) ? mem : null;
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

    function isActiveMember(mem) {
        return !!(mem && mem.status !== "left");
    }

    function boardLitOf(mem) {
        if (!isActiveMember(mem)) return false;
        if (mem.lastInteractAt == null) return true;
        var t = Number(mem.lastInteractAt) || 0;
        if (!t) return true;
        return (Date.now() - t) < BOARD_IDLE_MS;
    }

    function join(hostId, opts) {
        opts = opts || {};
        var st = load();
        var hid = resolveHostId(hostId);
        var uid = opts.uid || viewerId();
        var mk = memberKey(uid, hid);
        var existing = st.members[mk];
        if (isActiveMember(existing)) {
            return { ok: true, already: true, member: existing };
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
        var rejoin = !!(existing && existing.status === "left");
        st.members[mk] = {
            uid: uid,
            hostId: hid,
            intimacy: rejoin ? (Number(existing.intimacy) || 0) : 0,
            joinedAt: now,
            lastInteractAt: now,
            paidAmount: (rejoin ? (Number(existing.paidAmount) || 0) : 0) + (Number(price) || 0),
            giftUsdt: rejoin ? (Number(existing.giftUsdt) || 0) : 0,
            displayName: (opts.name || (existing && existing.displayName) || "我"),
            status: "active",
            joinBonusGiven: rejoin ? !!existing.joinBonusGiven : false,
            mutedUntil: 0,
            daily: { date: todayKey(), counts: {}, awarded: {} }
        };
        save(st);
        if (!st.members[mk].joinBonusGiven) award("join", { hostId: hid, uid: uid });
        return { ok: true, member: getMember(uid, hid), paid: price, rejoin: rejoin };
    }

    function leave(hostId, uid) {
        var st = load();
        var hid = resolveHostId(hostId);
        var id = uid || viewerId();
        var mk = memberKey(id, hid);
        var mem = st.members[mk];
        if (!isActiveMember(mem)) return { ok: false, reason: "not_member" };
        mem.status = "left";
        mem.leftAt = Date.now();
        st.members[mk] = mem;
        save(st);
        return { ok: true, member: mem };
    }

    function muteUntilOf(mem) {
        var t = mem ? Number(mem.mutedUntil) || 0 : 0;
        return t > Date.now() ? t : 0;
    }

    function mute(hostId, uid, hours) {
        var h = Math.round(Number(hours) || 0);
        if (h < 1) h = 1;
        if (h > 24 * 30) h = 24 * 30;
        var st = load();
        var hid = resolveHostId(hostId);
        var id = uid || viewerId();
        var mk = memberKey(id, hid);
        var mem = st.members[mk];
        if (!isActiveMember(mem)) return { ok: false, reason: "not_member" };
        mem.mutedUntil = Date.now() + h * 3600000;
        mem.muteHours = h;
        st.members[mk] = mem;
        save(st);
        return { ok: true, member: mem, until: mem.mutedUntil, hours: h };
    }

    function unmute(hostId, uid) {
        var st = load();
        var hid = resolveHostId(hostId);
        var id = uid || viewerId();
        var mk = memberKey(id, hid);
        var mem = st.members[mk];
        if (!mem) return { ok: false };
        mem.mutedUntil = 0;
        st.members[mk] = mem;
        save(st);
        return { ok: true, member: mem };
    }

    function mutedUntil(hostId, uid) {
        var st = load();
        var hid = resolveHostId(hostId);
        var id = uid || viewerId();
        var mem = st.members[memberKey(id, hid)];
        return muteUntilOf(mem);
    }

    function dimBoard(hostId, uid) {
        var st = load();
        var hid = resolveHostId(hostId);
        var id = uid || viewerId();
        var mk = memberKey(id, hid);
        var mem = st.members[mk];
        if (!isActiveMember(mem)) return { ok: false };
        mem.lastInteractAt = Date.now() - BOARD_IDLE_MS - 1000;
        st.members[mk] = mem;
        save(st);
        return { ok: true, member: mem };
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
        if (!isActiveMember(mem)) return { ok: false, reason: "not_member", gained: 0 };
        if ((actionId === "chat" || actionId === "danmu") && muteUntilOf(mem)) {
            return { ok: false, reason: "muted", gained: 0, until: mem.mutedUntil };
        }
        var rule = getRule(st, actionId);
        if (!rule) return { ok: false, reason: "no_rule", gained: 0 };
        mem.lastInteractAt = Date.now();
        mem = ensureDaily(mem);
        if (actionId === "join") {
            if (mem.joinBonusGiven) {
                st.members[mk] = mem;
                save(st);
                return { ok: true, gained: 0, capped: true, member: mem };
            }
            mem.joinBonusGiven = true;
            mem.intimacy += Number(rule.points) || 0;
            st.members[mk] = mem;
            save(st);
            var lvJoin = levelFor(mem.intimacy, st.levels);
            return { ok: true, gained: Number(rule.points) || 0, member: mem, level: lvJoin };
        }
        var counts = mem.daily.counts;
        var awarded = mem.daily.awarded;
        counts[actionId] = counts[actionId] || 0;
        awarded[actionId] = awarded[actionId] || 0;

        var units = 1;
        if (actionId === "gift_usdt") {
            units = Math.max(0, Math.floor(Number(opts.amount) || 0));
            if (!units) return { ok: true, gained: 0, member: mem };
            mem.giftUsdt = (Number(mem.giftUsdt) || 0) + units;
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

    var HOST_LABEL = {
        novaplay: "NovaPlay",
        yeyu: "夜雨听弦",
        luna: "Luna"
    };

    var DEMO_MEMBERS = [
        { hostId: "luna", uid: "fan_aria", name: "Aria", intimacy: 1880, paid: 6.6, gift: 42, idleDays: 0 },
        { hostId: "luna", uid: "fan_block", name: "BlockTrader", intimacy: 4120, paid: 6.6, gift: 128, idleDays: 1 },
        { hostId: "luna", uid: "fan_mint", name: "Mint", intimacy: 860, paid: 6.6, gift: 18, idleDays: 0 },
        { hostId: "luna", uid: "fan_neo", name: "Neo", intimacy: 320, paid: 6.6, gift: 8, idleDays: 3 },
        { hostId: "luna", uid: "fan_kira", name: "Kira", intimacy: 90, paid: 6.6, gift: 0, idleDays: 9 },
        { hostId: "luna", uid: "fan_owl", name: "Owl", intimacy: 16400, paid: 6.6, gift: 260, idleDays: 0 },
        { hostId: "luna", uid: "fan_sage", name: "Sage", intimacy: 50, paid: 6.6, gift: 0, idleDays: 12 },
        { hostId: "luna", uid: "fan_yuki", name: "Yuki", intimacy: 2100, paid: 6.6, gift: 36, idleDays: 2 },
        { hostId: "novaplay", uid: "fan_whalex", name: "WhaleX", intimacy: 18600, paid: 9.9, gift: 420, idleDays: 0 },
        { hostId: "novaplay", uid: "fan_nova88", name: "Fan_88", intimacy: 340, paid: 9.9, gift: 6, idleDays: 1 },
        { hostId: "novaplay", uid: "fan_apex", name: "ApexKid", intimacy: 920, paid: 9.9, gift: 22, idleDays: 4 },
        { hostId: "novaplay", uid: "fan_riot", name: "Riot", intimacy: 55, paid: 9.9, gift: 0, idleDays: 10 },
        { hostId: "novaplay", uid: "fan_pixel", name: "Pixel", intimacy: 4100, paid: 9.9, gift: 88, idleDays: 0 },
        { hostId: "yeyu", uid: "fan_rain", name: "听雨人", intimacy: 780, paid: 0, gift: 12, idleDays: 0 },
        { hostId: "yeyu", uid: "fan_string", name: "弦上月", intimacy: 2400, paid: 0, gift: 40, idleDays: 1 },
        { hostId: "yeyu", uid: "fan_quiet", name: "Quiet", intimacy: 120, paid: 0, gift: 0, idleDays: 8 }
    ];

    function seedDemoMembers(st) {
        var now = Date.now();
        DEMO_MEMBERS.forEach(function (row) {
            var mk = memberKey(row.uid, row.hostId);
            if (st.members[mk]) return;
            var idle = Number(row.idleDays) || 0;
            st.members[mk] = {
                uid: row.uid,
                hostId: row.hostId,
                displayName: row.name,
                intimacy: Number(row.intimacy) || 0,
                paidAmount: Number(row.paid) || 0,
                giftUsdt: Number(row.gift) || 0,
                joinedAt: now - (idle + 18) * 86400000,
                lastInteractAt: idle ? now - idle * 86400000 : now,
                status: "active",
                joinBonusGiven: true,
                demo: true,
                daily: { date: todayKey(), counts: {}, awarded: {} }
            };
        });
    }

    function hostOverview(hostId) {
        var st = load();
        var hid = resolveHostId(hostId);
        var list = [];
        Object.keys(st.members).forEach(function (k) {
            var mem = st.members[k];
            if (!mem || mem.hostId !== hid) return;
            var lv = isActiveMember(mem) ? levelFor(mem.intimacy, st.levels) : null;
            list.push({
                uid: mem.uid,
                name: mem.displayName || mem.uid,
                intimacy: Number(mem.intimacy) || 0,
                paidAmount: Number(mem.paidAmount) || 0,
                giftUsdt: Number(mem.giftUsdt) || 0,
                status: isActiveMember(mem) ? "active" : "left",
                boardLit: boardLitOf(mem),
                joinedAt: mem.joinedAt,
                lastInteractAt: mem.lastInteractAt,
                level: lv,
                self: mem.uid === viewerId(),
                mutedUntil: muteUntilOf(mem)
            });
        });
        list.sort(function (a, b) {
            if (a.status !== b.status) return a.status === "active" ? -1 : 1;
            return (b.intimacy - a.intimacy) || (b.giftUsdt - a.giftUsdt);
        });
        var active = list.filter(function (m) { return m.status === "active"; });
        var joinIncome = 0;
        var giftIncome = 0;
        var intimacySum = 0;
        list.forEach(function (m) {
            joinIncome += m.paidAmount;
            giftIncome += m.giftUsdt;
        });
        active.forEach(function (m) { intimacySum += m.intimacy; });
        return {
            hostId: hid,
            hostName: HOST_LABEL[hid] || hid,
            activeCount: active.length,
            leftCount: list.length - active.length,
            litCount: active.filter(function (m) { return m.boardLit; }).length,
            joinIncome: Math.round(joinIncome * 100) / 100,
            giftIncome: Math.round(giftIncome * 100) / 100,
            intimacySum: intimacySum,
            members: list
        };
    }

    function snapshot(hostId, uid) {
        var st = load();
        var hid = resolveHostId(hostId);
        var id = uid || viewerId();
        var mem = getMember(id, hid);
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
            boardLit: boardLitOf(mem),
            mutedUntil: muteUntilOf(mem),
            boardIdleDays: 7,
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
                    skin: lv.skin || "none",
                    entranceAsset: cloneAsset(lv.entranceAsset),
                    giftFxAsset: cloneAsset(lv.giftFxAsset),
                    skinAsset: cloneAsset(lv.skinAsset)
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
        var ok = save(st);
        return { ok: ok !== false, state: st };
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
        selfHostId: selfHostId,
        getHostSettings: getHostSettings,
        setHostSettings: setHostSettings,
        getMember: getMember,
        hostOverview: hostOverview,
        sessionJoins: function (hostId, sinceTs) {
            var since = Number(sinceTs) || 0;
            return hostOverview(hostId).members.filter(function (m) {
                return m.status === "active" && Number(m.joinedAt || 0) >= since;
            }).sort(function (a, b) {
                return (Number(b.joinedAt) || 0) - (Number(a.joinedAt) || 0);
            });
        },
        snapshot: snapshot,
        join: join,
        leave: leave,
        hostRemoveMember: leave,
        mute: mute,
        unmute: unmute,
        mutedUntil: mutedUntil,
        dimBoard: dimBoard,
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
