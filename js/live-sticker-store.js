/**
 * 直播贴纸 · fl_live_stickers_v1
 * 四种形态：图片 / 特效文字 / 表情+文字（静态） / 表情+文字（轮播）
 * 均可自定义位置；创建时配置，开播后仍可编辑。
 */
(function (global) {
    var KEY = "fl_live_stickers_v1";
    var VER = 5;
    var MAX = 8;

    var IMAGE_PRESETS = [
        {
            key: "promo",
            label: "活动海报",
            title: "年底冲刺大作战",
            sub: "倒计时第 53 天",
            extra: "19:30–20:30",
            tone: "promo",
            hrefWeb: "creator-showcase.html",
            hrefH5: "creator-showcase.html"
        },
        {
            key: "product",
            label: "商品主视觉",
            title: "小米最强空净",
            sub: "旗舰新品预售",
            extra: "去购买",
            tone: "product",
            src: "https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=800&q=80",
            hrefWeb: "creator-showcase.html",
            hrefH5: "creator-showcase.html"
        },
        {
            key: "novel",
            label: "作品横条",
            title: "晋百作者 · 水一天",
            sub: "",
            extra: "",
            tone: "novel",
            hrefWeb: "creator-showcase.html",
            hrefH5: "creator-showcase.html"
        }
    ];

    var TEXT_STYLES = [
        { key: "poster", label: "海报字" },
        { key: "caption", label: "描边字" },
        { key: "badge", label: "胶囊标签" },
        { key: "outline", label: "霓虹字" }
    ];

    var EMOJIS = ["🎵", "💎", "🚀", "🐱", "❤️", "🎤", "🎁", "⭐", "🔥", "👑", "🐾", "🥛", "🍪", "🍲", "🍖", "🍚", "🌹", "🍺", "🎉", "👍", "💕", "🌸", "🦋", "💜"];

    function uid() {
        return "ls_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    }

    function hostId() {
        if (global.FLFanClubStore && FLFanClubStore.resolveHostId) {
            return FLFanClubStore.resolveHostId();
        }
        return "luna";
    }

    function defaultsFor(hid) {
        return [
            {
                id: "ls_img_" + hid,
                type: "image",
                visible: true,
                x: 82,
                y: 16,
                w: 24,
                preset: "promo",
                title: "年底冲刺大作战",
                sub: "倒计时第 53 天",
                extra: "19:30–20:30",
                tone: "promo",
                fontSize: 12,
                hrefWeb: "creator-showcase.html",
                hrefH5: "creator-showcase.html"
            },
            {
                id: "ls_txt_" + hid,
                type: "text",
                visible: true,
                x: 82,
                y: 34,
                w: 22,
                style: "caption",
                fontSize: 14,
                text: "小幅度跑跳"
            },
            {
                id: "ls_st_" + hid,
                type: "static",
                visible: true,
                x: 12,
                y: 36,
                w: 15,
                fontSize: 10,
                heading: "点歌",
                items: [
                    { emoji: "🎵", text: "整首点歌", giftName: "玫瑰" },
                    { emoji: "💎", text: "会员点歌", giftName: "钻石" },
                    { emoji: "🚀", text: "主播弹钢琴", giftName: "火箭" }
                ]
            },
            {
                id: "ls_ca_" + hid,
                type: "carousel",
                visible: true,
                x: 12,
                y: 68,
                w: 15,
                fontSize: 10,
                heading: "",
                items: [
                    { emoji: "🐾", text: "握爪爪", giftName: "玫瑰" },
                    { emoji: "🥛", text: "酸奶冻干", giftName: "啤酒" },
                    { emoji: "🍪", text: "变脸小饼干", giftName: "荧光棒" },
                    { emoji: "🍲", text: "喝椰子鸡汤", giftName: "星光" },
                    { emoji: "🍖", text: "吃肉罐头", giftName: "火箭" },
                    { emoji: "🍚", text: "真漂亮饭", giftName: "钻石" }
                ]
            }
        ];
    }

    function loadAll() {
        try {
            var raw = JSON.parse(localStorage.getItem(KEY) || "null");
            if (raw && raw.v === VER && raw.byHost) return raw;
        } catch (e) { /* ignore */ }
        return { v: VER, byHost: {} };
    }

    function saveAll(data) {
        try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
    }

    function migrateItem(s) {
        if (!s) return s;
        if (s.type === "gift") {
            return {
                id: s.id,
                type: "static",
                visible: s.visible !== false,
                x: s.x || 18,
                y: s.y || 42,
                w: s.w || 28,
                heading: "礼物动作",
                items: [{ emoji: s.giftEmoji || "🎁", text: "主播" + (s.actionText || "互动"), giftName: s.giftName || "火箭" }]
            };
        }
        if (s.type === "shop") {
            return {
                id: s.id,
                type: "image",
                visible: s.visible !== false,
                x: s.x || 68,
                y: s.y || 48,
                w: s.w || 28,
                preset: "product",
                title: s.title || "商品",
                sub: s.price || "",
                extra: "去购买",
                tone: "product",
                src: s.cover || "",
                hrefWeb: s.hrefWeb,
                hrefH5: s.hrefH5
            };
        }
        if (s.type === "decor") {
            return {
                id: s.id,
                type: "text",
                visible: s.visible !== false,
                x: s.x || 50,
                y: s.y || 20,
                w: 22,
                style: "badge",
                text: s.label || "LIVE"
            };
        }
        if (typeof s.items === "string") s.items = parseItems(s.items);
        if (!s.items) s.items = [];
        if (!s.fontSize) {
            s.fontSize = s.type === "text" ? 14 : s.type === "image" ? 12 : 10;
        }
        return s;
    }

    function list(hid) {
        hid = hid || hostId();
        var all = loadAll();
        if (!all.byHost[hid] || !all.byHost[hid].length) {
            all.byHost[hid] = defaultsFor(hid);
            saveAll(all);
        } else {
            all.byHost[hid] = all.byHost[hid].map(migrateItem);
        }
        return all.byHost[hid].slice();
    }

    function setList(hid, arr) {
        hid = hid || hostId();
        var all = loadAll();
        all.byHost[hid] = (arr || []).slice(0, MAX);
        saveAll(all);
        return all.byHost[hid].slice();
    }

    function upsert(sticker, hid) {
        hid = hid || hostId();
        var arr = list(hid);
        var i = arr.findIndex(function (s) { return s.id === sticker.id; });
        if (i >= 0) arr[i] = sticker;
        else {
            if (arr.length >= MAX) return { ok: false, reason: "最多 " + MAX + " 个贴纸" };
            if (!sticker.id) sticker.id = uid();
            arr.push(sticker);
        }
        setList(hid, arr);
        return { ok: true, list: arr, sticker: sticker };
    }

    function remove(id, hid) {
        hid = hid || hostId();
        var arr = list(hid).filter(function (s) { return s.id !== id; });
        setList(hid, arr);
        return arr;
    }

    function patch(id, fields, hid) {
        hid = hid || hostId();
        var arr = list(hid);
        var i = arr.findIndex(function (s) { return s.id === id; });
        if (i < 0) return null;
        Object.keys(fields || {}).forEach(function (k) { arr[i][k] = fields[k]; });
        setList(hid, arr);
        return arr[i];
    }

    function parseItems(raw) {
        return String(raw || "").split(/\n+/).map(function (line) {
            var t = line.trim();
            if (!t) return null;
            var parts = t.split("|");
            if (parts.length >= 2) {
                return { emoji: parts[0].trim() || "⭐", text: parts[1].trim(), giftName: (parts[2] || "").trim() };
            }
            var m = t.match(/^(\S+)\s+(.+)$/);
            if (m) return { emoji: m[1], text: m[2], giftName: "" };
            return { emoji: "⭐", text: t, giftName: "" };
        }).filter(Boolean).slice(0, 12);
    }

    function itemsToText(items) {
        return (items || []).map(function (it) {
            return (it.emoji || "⭐") + "|" + (it.text || "") + (it.giftName ? "|" + it.giftName : "");
        }).join("\n");
    }

    function makeImage(key) {
        var p = IMAGE_PRESETS.filter(function (x) { return x.key === key; })[0] || IMAGE_PRESETS[0];
        return {
            id: uid(),
            type: "image",
            visible: true,
            x: 82,
            y: 16,
            w: 24,
            preset: p.key,
            title: p.title,
            sub: p.sub,
            extra: p.extra,
            tone: p.tone,
            src: p.src || "",
            fontSize: 12,
            hrefWeb: p.hrefWeb,
            hrefH5: p.hrefH5
        };
    }

    function makeText() {
        return {
            id: uid(),
            type: "text",
            visible: true,
            x: 72,
            y: 36,
            w: 28,
            style: "caption",
            fontSize: 14,
            text: "特效字幕"
        };
    }

    function makeStatic() {
        return {
            id: uid(),
            type: "static",
            visible: true,
            x: 12,
            y: 36,
            w: 15,
            fontSize: 10,
            heading: "点歌",
            items: [
                { emoji: "🎵", text: "整首点歌", giftName: "玫瑰" },
                { emoji: "💎", text: "会员点歌", giftName: "钻石" }
            ]
        };
    }

    function makeCarousel() {
        return {
            id: uid(),
            type: "carousel",
            visible: true,
            x: 12,
            y: 68,
            w: 15,
            fontSize: 10,
            heading: "",
            items: [
                { emoji: "🐾", text: "握爪爪", giftName: "玫瑰" },
                { emoji: "🥛", text: "酸奶冻干", giftName: "啤酒" },
                { emoji: "🍪", text: "变脸小饼干", giftName: "荧光棒" },
                { emoji: "🍲", text: "喝椰子鸡汤", giftName: "星光" }
            ]
        };
    }

    global.FLLiveStickerStore = {
        KEY: KEY,
        MAX: MAX,
        IMAGE_PRESETS: IMAGE_PRESETS,
        TEXT_STYLES: TEXT_STYLES,
        EMOJIS: EMOJIS,
        hostId: hostId,
        list: list,
        upsert: upsert,
        remove: remove,
        patch: patch,
        parseItems: parseItems,
        itemsToText: itemsToText,
        makeImage: makeImage,
        makeText: makeText,
        makeStatic: makeStatic,
        makeCarousel: makeCarousel
    };
})(window);
