/**
 * 广告落地 · 共用逻辑（H5、Web、后台共用；不依赖其他脚本）
 * 需求：docs/ad-source-landing-spec.md
 *
 * - 5 个落地选项与 landingType / landingAction 的映射（§5.1）、广告位过滤（§5.2）
 * - 演示主播目录（§5.3）：自助创编按昵称搜索，后台按「主播用户 UID」校验
 * - 投放位置 placement（§6.2）、外链 UTM 拼接（§6.3、§6.4）
 * - 站内来源参数 gf_* 与模拟下发凭证（§7）
 * - 落地页读取并清除 gf_*、落地到达、跳过记录（§8、§9、§13）
 * - 转化归因：24 小时、最后一次点击、凭证属于本观众、主播一致、去重（§12）
 *
 * 本地存储（Web、H5 共用）：
 *   fl_ad_dt_issued_v1   点击时下发的模拟凭证（模拟服务端记录）
 *   fl_ad_attr_v1        最近一次站内落地的归因记录 { adId, pos, dt, creatorId, ts, viewer }
 *   fl_ad_conv_v1        已计入的关注、订阅（去重）
 *   fl_ad_landing_day_v1 落地到达按天去重
 *   fl_ad_autosub_cd_v1  自动弹订阅冷却（观众 + 主播，24 小时）
 *   gf_creator_follow_v1 关注记录（H5 原有，Web 主页本期改为共用）
 *   fl_ad_events_v1      事件流水（与 ad-system-api.js 的 recordAdEvent 同一个键）
 *   fl_ad_system_v2      广告数据（stats 累加；页面有 FLAdStore 时走 FLAdStore）
 * 不读、不写、不删 ref。
 */
(function (global) {
    if (global.FLAdLanding) return;

    var DAY = 86400000;
    var ATTR_WINDOW_MS = DAY;
    var URL_MAX = 2048;
    var URL_RAW_MAX = 1800;

    var KEY_ISSUED = 'fl_ad_dt_issued_v1';
    var KEY_ATTR = 'fl_ad_attr_v1';
    var KEY_CONV = 'fl_ad_conv_v1';
    var KEY_LAND_DAY = 'fl_ad_landing_day_v1';
    var KEY_AUTOSUB = 'fl_ad_autosub_cd_v1';
    var KEY_FOLLOW = 'gf_creator_follow_v1';
    var KEY_H5_SUB = 'gf_creator_sub_v1';
    var KEY_EVENTS = 'fl_ad_events_v1';
    var KEY_STORE = 'fl_ad_system_v2';
    /* sessionStorage：直播间落地改落主页的提示、每次落地只处理一次 */
    var SKEY_HINT = 'fl_ad_landing_hint_v1';
    var SKEY_ONCE = 'fl_ad_landing_once_v1';

    var GF_KEYS = ['gf_src', 'gf_sid', 'gf_pos', 'gf_act', 'gf_dt'];

    var PLACEMENTS = {
        web_banner: 'Web 首页横幅',
        h5_banner: 'H5 首页 Banner',
        feed_video: '信息流',
        live_room: '直播间推广条'
    };
    var PLACEMENT_ORDER = ['web_banner', 'h5_banner', 'feed_video', 'live_room'];
    /* H5 首页 Banner 位统一记 h5_banner（2026-12-25 定）：线上点图章只是重新打开弹框，点击都发生在弹框里，
       不再分 h5_chip / h5_popup。老数据、老链接里的这两个值按 h5_banner 读。 */
    var LEGACY_POS = { h5_chip: 'h5_banner', h5_popup: 'h5_banner' };
    function normalizePos(p) { return LEGACY_POS[p] || p; }

    /**
     * 创编下拉选项（v1.6 §5.1、§5.2）；value 只用于表单，数据存 landingType + landingAction。
     * 首页 Banner、信息流 5 项：外部网页、主播主页、自动弹出订阅、进入直播间（直播间加热）、数字商品。
     * 我的直播间推广 2 项：外部网页、创作者卡片（数据同「进入主播主页」，在直播间里以半屏卡片打开）。
     * 「主播主页 · 引导关注」已取消（2026-12-23），老数据按「进入主播主页」处理。
     */
    var LANDING_OPTIONS = [
        { value: 'external', landingType: 'external', landingAction: 'none', label: '打开外部网页', cta: '查看详情', hint: '观众点击广告后打开你填写的网页。' },
        { value: 'creator', landingType: 'creator', landingAction: 'none', label: '进入创作者主页', cta: '查看主页', hint: '进入主页后，观众可自行进入该创作者的直播间。' },
        { value: 'creator_subscribe', landingType: 'creator', landingAction: 'subscribe', label: '创作者主页 · 自动弹出订阅', cta: '订阅 TA', hint: '观众进入创作者主页后自动弹出订阅，并看到「订阅 TA」按钮。' },
        { value: 'live', landingType: 'live', landingAction: 'none', label: '进入直播间', cta: '进入直播间', hint: '直播间加热：只在创作者开播时投放，未开播时不展示、不计曝光。' },
        { value: 'product', landingType: 'product', landingAction: 'none', label: '数字商品', cta: '查看商品', hint: '观众点击后在当前页弹出商品，可直接购买。' },
        { value: 'creator_card', landingType: 'creator', landingAction: 'none', label: '创作者卡片', cta: '查看主页', hint: '观众在你的直播间里看到该创作者的半屏卡片，可关注、订阅；点「进入主页」才离开直播间。' }
    ];
    var FEED_BANNER_VALUES = ['external', 'creator', 'creator_subscribe', 'live', 'product'];
    var LIVE_ROOM_VALUES = ['external', 'creator_card'];
    var KEY_LIVE_QUAL = 'fl_ad_demo_live_qual_v1';
    /** 原型种子里的历史类型，保持原行为（§5.1） */
    var LEGACY_LABEL = { activity: '活动页', profile: '个人主页', wallet: '钱包页' };

    var U = 'https://images.unsplash.com/';
    function av(id) { return U + id + '?w=200'; }

    /**
     * 演示主播目录（原型示意，模拟全站主播）
     * id：主播用户 UID（后台填写、存 landingCreatorId）
     * handle：主页地址 ?u=；liveSlug：直播间地址 ?host=
     * isLive：是否在播（模拟开播状态，§8.3）；subEnabled：是否开通订阅（§10）
     * self：当前演示账号本人（§9「观众就是该主播本人」）
     */
    var CREATORS = [
        { id: 'C880101', handle: 'novaplay', liveSlug: 'novaplay', name: 'NovaPlay', role: '游戏主播', av: av('photo-1535713875002-d1d0cf377fde'), isLive: true, subEnabled: true, keywords: 'nova apex 游戏' },
        { id: 'C880102', handle: 'yeyu', liveSlug: 'yeyu', name: '夜雨听弦', role: '音乐主播', av: av('photo-1500648767791-00dcc994a43e'), isLive: true, subEnabled: true, keywords: '爵士 钢琴 音乐' },
        { id: 'C880103', handle: 'lens_travel', liveSlug: 'lens', name: 'Lens 旅记', role: '摄影主播', av: av('photo-1438761681033-6461ffad8d80'), isLive: false, subEnabled: true, keywords: 'lens 京都 摄影 旅行' },
        { id: 'C880104', handle: 'shanye_food', liveSlug: 'shanye', name: '山野食光', role: '美食主播', av: av('photo-1487412720507-e7ab37603c6f'), isLive: true, subEnabled: true, keywords: 'shanye 露营 美食' },
        { id: 'C880105', handle: 'code_poet', liveSlug: 'codepoet', name: '代码诗人', role: '科技主播', av: av('photo-1502685104226-ee32379fefbe'), isLive: false, subEnabled: true, keywords: 'codepoet web3 科技' },
        { id: 'C880106', handle: 'yinyan', liveSlug: 'yinyan', name: '银盐时代', role: '胶片摄影主播', av: av('photo-1544005313-94ddf0286df2'), isLive: false, subEnabled: false, keywords: 'yinyan 胶片 人像' },
        { id: 'C880107', handle: 'coffee', liveSlug: 'coffee', name: '咖啡店主', role: '生活主播', av: av('photo-1507003211169-0a1dd7228f2d'), isLive: true, subEnabled: true, keywords: 'coffee 手冲 生活' },
        { id: 'C880108', handle: 'nightsketch', liveSlug: 'nightsketch', name: '夜间速写', role: '绘画主播', av: av('photo-1535713875002-d1d0cf377fde'), isLive: false, subEnabled: true, keywords: 'nightsketch 速写 绘画' },
        { id: 'C880109', handle: 'luna_web3', liveSlug: 'luna', name: 'Luna', role: '摄影主播', av: av('photo-1494790108377-be9c29b29330'), isLive: false, subEnabled: true, self: true, productUid: 'demo_uid_882910', keywords: 'luna 摄影' },
        { id: 'C880110', handle: 'echodj', liveSlug: '', name: 'EchoDJ', role: '音乐主播', av: av('photo-1506794778202-cad84cf45f1d'), isLive: false, subEnabled: true, keywords: 'echo dj 电音' },
        { id: 'C880111', handle: 'mira', liveSlug: '', name: 'Mira 织梦', role: '生活主播', av: av('photo-1517841905240-472988babdf9'), isLive: false, subEnabled: true, keywords: 'mira 织梦 生活' },
        { id: 'C880112', handle: 'kaito', liveSlug: '', name: 'Kaito 海斗', role: '游戏主播', av: av('photo-1529156069898-49953e39b3ac'), isLive: false, subEnabled: true, keywords: 'kaito 海斗 游戏' },
        /* 数字商品演示：橱窗商品来自 js-web/digital-assets-store.js（productUid = 商品 creatorId） */
        { id: 'C880113', handle: 'test01', liveSlug: 'test01', name: 'Test01', role: '摄影创作者', av: av('photo-1544723795-3fb6469f5b39'), isLive: false, subEnabled: true, productUid: 'uid_edcd63ff', keywords: 'test01 外滩 城市 夜景' }
    ];

    /* ---------- 通用 ---------- */

    function readJson(store, key, fallback) {
        try {
            var raw = store.getItem(key);
            if (!raw) return fallback;
            var v = JSON.parse(raw);
            return v == null ? fallback : v;
        } catch (e) {
            return fallback;
        }
    }
    function writeJson(store, key, val) {
        try { store.setItem(key, JSON.stringify(val)); } catch (e) { /* ignore */ }
    }
    function ls() { return global.localStorage; }
    function ss() { try { return global.sessionStorage; } catch (e) { return null; } }

    function todayKey() {
        var d = new Date();
        return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    }

    /**
     * 当前观众：直接读两端共用的登录记录 goodfans_auth（js-web/auth-session.js 写入）。
     * 不依赖页面是否加载了 GoodfansAuth：有的页面加载晚或不加载，会导致发放与校验凭证时观众不一致。
     */
    function viewerId() {
        try {
            var raw = ls() && ls().getItem('goodfans_auth');
            var o = raw ? JSON.parse(raw) : null;
            if (o && o.loggedIn !== false && o.user && o.user.userId) return String(o.user.userId);
        } catch (e) { /* ignore */ }
        return 'demo-viewer';
    }

    /**
     * 访客（未登录）：只有登录记录明确写着 loggedIn:false 才算。
     * H5 原型多数页面不写登录记录，缺省按已登录处理，避免演示时所有人都成了访客。
     */
    function isGuest() {
        try {
            var raw = ls() && ls().getItem('goodfans_auth');
            if (!raw) return false;
            return JSON.parse(raw).loggedIn === false;
        } catch (e) { return false; }
    }

    function isWebContext() {
        try { return /\/pages-web\//.test(global.location.pathname || ''); } catch (e) { return false; }
    }

    /* ---------- 主播目录 ---------- */

    function listCreators() { return CREATORS.slice(); }

    function findCreator(key) {
        if (!key) return null;
        var k = String(key).trim().replace(/^@/, '');
        var low = k.toLowerCase();
        for (var i = 0; i < CREATORS.length; i++) {
            var c = CREATORS[i];
            if (c.id.toLowerCase() === low || c.handle.toLowerCase() === low || c.name === k) return c;
        }
        for (var j = 0; j < CREATORS.length; j++) {
            if (CREATORS[j].liveSlug && CREATORS[j].liveSlug === low) return CREATORS[j];
        }
        return null;
    }

    /** 后台「主播用户 UID」校验（§5.3、§11.2）：只认目录里的主播 UID */
    /** 「自动弹出订阅」的主播未开通订阅：创编时拦截（2026-12-24 定，§11.2） */
    var NO_SUB_MSG = '该主播尚未开通订阅，不能选「主播主页 · 自动弹出订阅」，请改选「进入主播主页」';
    function validateCreatorUid(uid, landingValue) {
        var v = String(uid || '').trim();
        if (!v) return { ok: false, message: '请填写主播用户 UID' };
        var hit = null;
        for (var i = 0; i < CREATORS.length; i++) {
            if (CREATORS[i].id.toLowerCase() === v.toLowerCase()) { hit = CREATORS[i]; break; }
        }
        if (!hit) return { ok: false, message: '该 UID 不是主播，请检查' };
        if (landingValue === 'creator_subscribe' && !hit.subEnabled) return { ok: false, message: NO_SUB_MSG, creator: hit };
        return { ok: true, creator: hit };
    }

    function selfCreator() {
        for (var i = 0; i < CREATORS.length; i++) if (CREATORS[i].self) return CREATORS[i];
        return null;
    }

    /** 老广告没有 landingCreatorId：从 landingUrl（?u= / host= / user=）或 creator 字段推断 */
    function creatorOfAd(ad) {
        if (!ad) return null;
        if (ad.landingCreatorId) return findCreator(ad.landingCreatorId);
        var raw = String(ad.landingUrl || '');
        var m = raw.match(/[?&](?:u|host|user)=([^&#]+)/);
        if (m) {
            var hit = findCreator(decodeURIComponent(m[1]));
            if (hit) return hit;
        }
        if (ad.creator) return findCreator(ad.creator);
        return null;
    }

    /* ---------- 落地选项与文案 ---------- */

    function optionByValue(value) {
        for (var i = 0; i < LANDING_OPTIONS.length; i++) if (LANDING_OPTIONS[i].value === value) return LANDING_OPTIONS[i];
        return null;
    }

    /** 广告 → 下拉值；历史类型返回原值。引导关注（follow）已取消，按「进入主播主页」处理 */
    function landingValue(ad) {
        if (!ad) return 'external';
        var t = ad.landingType || 'external';
        var act = ad.landingAction || 'none';
        if (t === 'creator') {
            if (ad.slotCode === 'live_room') return 'creator_card';
            if (act === 'subscribe') return 'creator_subscribe';
            return 'creator';
        }
        return t;
    }

    function landingLabel(ad) {
        var v = landingValue(ad);
        var opt = optionByValue(v);
        if (opt) return opt.label;
        return LEGACY_LABEL[v] || v || '—';
    }

    /** 信息流按钮文案（§5.8）；历史类型沿用「查看详情」 */
    function ctaLabel(ad) {
        var opt = optionByValue(landingValue(ad));
        return opt ? opt.cta : '查看详情';
    }

    /** 下拉值 → 数据字段 */
    function fieldsFromValue(value) {
        var opt = optionByValue(value) || LANDING_OPTIONS[1];
        return { landingType: opt.landingType, landingAction: opt.landingAction };
    }

    /**
     * 按广告位过滤（v1.6 §5.3）：
     * - 首页 Banner、信息流：外部网页、主播主页、自动弹出订阅、进入直播间、数字商品
     * - 我的直播间推广（主播自己买）：外部网页、创作者卡片
     * - 直播间内推广（opts.platform）：只有外部网页
     */
    function optionsForSlot(slotCode, opts) {
        var allow = slotCode === 'live_room'
            ? (opts && opts.platform ? ['external'] : LIVE_ROOM_VALUES)
            : FEED_BANNER_VALUES;
        return allow.map(optionByValue).filter(Boolean);
    }

    /** 后台多选：取各位都允许的落地（交集）；勾了直播间只剩「打开外部网页」（§11.4） */
    function optionsForSlots(codes, opts) {
        codes = (codes || []).filter(Boolean);
        if (!codes.length) return optionsForSlot('feed_video', opts);
        return LANDING_OPTIONS.filter(function (o) {
            return codes.every(function (c) {
                return optionsForSlot(c, opts).some(function (x) { return x.value === o.value; });
            });
        });
    }

    /** 我的直播间推广是否允许该落地（平台直播间内推广只允许外部网页） */
    function liveRoomAllows(value, opts) {
        return optionsForSlot('live_room', opts).some(function (o) { return o.value === value; });
    }

    function isInAppLanding(ad) {
        var v = landingValue(ad);
        return v === 'creator' || v === 'creator_subscribe' || v === 'live' || v === 'product' || v === 'creator_card';
    }

    /* ---------- 开播资格（我的直播间推广，§5.4） ---------- */

    /** 演示：当前账号是否有开播资格；默认有，可在创编页切换演示 */
    function liveQualified() {
        try { return ls().getItem(KEY_LIVE_QUAL) !== '0'; } catch (e) { return true; }
    }
    function setLiveQualified(on) {
        try { ls().setItem(KEY_LIVE_QUAL, on ? '1' : '0'); } catch (e) { /* ignore */ }
    }

    /* ---------- 数字商品（§5.6） ---------- */

    function productStore() { return global.DigitalAssetsStore || null; }

    function creatorOfProduct(p) {
        if (!p) return null;
        for (var i = 0; i < CREATORS.length; i++) if (CREATORS[i].productUid && CREATORS[i].productUid === p.creatorId) return CREATORS[i];
        return null;
    }

    /** 广告主账号对应的创作者（我的直播间推广挂在主播本人身上，§5.4）；原型按演示目录 productUid 对应 */
    var UID_ALIASES = { U102938: 'demo_uid_882910' };
    function hostCreatorForUid(uid) {
        var u = UID_ALIASES[uid] || uid;
        if (!u) return null;
        for (var i = 0; i < CREATORS.length; i++) if (CREATORS[i].productUid && CREATORS[i].productUid === u) return CREATORS[i];
        return null;
    }
    /** 直播间地址 ?host= → 创作者 */
    function creatorByLiveSlug(slug) {
        if (!slug) return null;
        var s = String(slug).toLowerCase();
        for (var i = 0; i < CREATORS.length; i++) if (CREATORS[i].liveSlug && CREATORS[i].liveSlug.toLowerCase() === s) return CREATORS[i];
        return findCreator(slug);
    }

    /** 创作者橱窗里的商品（含售罄，选择时售罄置灰）；页面没加载商品库时返回空 */
    function listProducts(creatorId) {
        var S = productStore();
        var c = findCreator(creatorId);
        if (!S || !c || !c.productUid) return [];
        return S.list({ creatorId: c.productUid, listedOnly: true });
    }

    function findProduct(id) {
        var S = productStore();
        return S && id ? S.getById(String(id).trim()) : null;
    }

    /** 商品是否可购买：已上架且未售罄 */
    function productBuyable(p) {
        if (!p || p.status !== 'listed' || p.removedFromShowcase) return false;
        var S = productStore();
        var left = S && S.remaining ? S.remaining(p) : null;
        return left == null || left > 0;
    }

    function productTypeLabel(p) {
        if (!p) return '';
        if (p.assetType === 'video') return '视频作品';
        if (p.assetType === 'bundle') return '图视合集';
        return '图片合集';
    }

    /**
     * 信息流商品条（§5.6）：素材下方系统生成，标题 + 实时价格。商品库没加载或商品找不到时不显示。
     * 整条可点，效果同「查看商品」按钮（data-ad-product）。
     */
    function productBarHtml(ad) {
        if (!ad || ad.landingType !== 'product') return '';
        var p = findProduct(ad.landingProductId);
        if (!p) return '';
        var e = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
        var c = creatorOfProduct(p);
        var price = Math.round(Number(p.priceUsdt || 0) * 100) / 100;
        return '<div class="ad-feed-product" data-ad-product="1" role="button" tabindex="0">' +
            '<span class="ad-feed-product-cover" style="background-image:url(\'' + e(p.coverUrl) + '\')"></span>' +
            '<span class="ad-feed-product-txt"><strong>' + e(p.title) + '</strong><em>' + e(productTypeLabel(p)) + (c ? ' · ' + e(c.name) : '') + '</em></span>' +
            '<span class="ad-feed-product-price">' + e(price) + ' <small>USDT</small></span></div>';
    }

    /* ---------- 投放位置 ---------- */

    /** 点击来源 → placement（§6.2）；source 为 chip / popup / banner / feed / live */
    function placementFor(ad, source) {
        var s = normalizePos(String(source || '').toLowerCase());
        if (PLACEMENTS[s]) return s;
        var slot = ad && ad.slotCode;
        if (slot === 'feed_video' || s === 'feed') return 'feed_video';
        if (slot === 'live_room' || s === 'live') return 'live_room';
        if (s === 'chip' || s === 'popup') return 'h5_banner';
        return isWebContext() ? 'web_banner' : 'h5_banner';
    }

    /* ---------- 外链 UTM（§6） ---------- */

    function appendUtm(url, adId, placement) {
        var raw = String(url || '');
        if (!/^https?:\/\//i.test(raw)) return { url: raw, skipped: true, reason: 'not_http' };
        var hashIdx = raw.indexOf('#');
        var hash = hashIdx >= 0 ? raw.slice(hashIdx) : '';
        var base = hashIdx >= 0 ? raw.slice(0, hashIdx) : raw;
        var qIdx = base.indexOf('?');
        var query = qIdx >= 0 ? base.slice(qIdx + 1) : '';
        var existing = {};
        if (query) {
            query.split('&').forEach(function (pair) {
                if (!pair) return;
                var k = pair.split('=')[0];
                try { k = decodeURIComponent(k); } catch (e) { /* keep */ }
                existing[k.toLowerCase()] = true;
            });
        }
        var want = [
            ['utm_source', 'goodfans'],
            ['utm_medium', 'ad'],
            ['utm_campaign', adId || ''],
            ['utm_content', placement || '']
        ];
        var add = want.filter(function (p) { return !existing[p[0]] && p[1]; })
            .map(function (p) { return p[0] + '=' + encodeURIComponent(p[1]); });
        if (!add.length) return { url: raw, skipped: false };
        var sep = qIdx >= 0 ? (base.charAt(base.length - 1) === '?' || base.charAt(base.length - 1) === '&' ? '' : '&') : '?';
        var next = base + sep + add.join('&') + hash;
        if (next.length > URL_MAX) return { url: raw, skipped: true, reason: 'too_long' };
        return { url: next, skipped: false };
    }

    /** 创编页、后台详情的预览（§6.5） */
    function utmPreview(url, adId, placement) {
        var u = String(url || '').trim() || 'https://example.com/';
        return appendUtm(u, adId || '<创建后生成>', placement || '<投放位置>').url;
    }

    /* ---------- 事件与统计 ---------- */

    function recordEvent(name, fields) {
        var row = { event: name, at: Date.now() };
        if (fields) Object.keys(fields).forEach(function (k) { row[k] = fields[k]; });
        var list = readJson(ls(), KEY_EVENTS, []);
        if (!Array.isArray(list)) list = [];
        list.push(row);
        if (list.length > 200) list = list.slice(list.length - 200);
        writeJson(ls(), KEY_EVENTS, list);
        return row;
    }

    function ensureStats(ad) {
        ad.stats = ad.stats || { impressions: 0, clicks: 0, spend: 0, conversions: 0 };
        var s = ad.stats;
        if (s.landings == null) s.landings = 0;
        if (s.follows == null) s.follows = 0;
        if (s.subscribes == null) s.subscribes = 0;
        if (!s.byPos || typeof s.byPos !== 'object') s.byPos = {};
        return s;
    }

    function bumpPos(stats, pos, field) {
        pos = normalizePos(pos);
        if (!pos || !PLACEMENTS[pos]) return;
        var row = stats.byPos[pos] = stats.byPos[pos] || { clicks: 0, landings: 0, follows: 0, subscribes: 0 };
        row[field] = (Number(row[field]) || 0) + 1;
    }

    /** 改广告 stats：有 FLAdStore 走 FLAdStore，否则直接改 fl_ad_system_v2 */
    function mutateAd(adId, fn) {
        if (!adId) return null;
        try {
            if (global.FLAdStore && global.FLAdStore.getAd && global.FLAdStore.upsertAd) {
                var ad = global.FLAdStore.getAd(adId);
                if (!ad) return null;
                fn(ad);
                global.FLAdStore.upsertAd(ad);
                return ad;
            }
            var data = readJson(ls(), KEY_STORE, null);
            if (!data || !Array.isArray(data.ads)) return null;
            var hit = null;
            for (var i = 0; i < data.ads.length; i++) if (data.ads[i] && data.ads[i].id === adId) { hit = data.ads[i]; break; }
            if (!hit) return null;
            fn(hit);
            writeJson(ls(), KEY_STORE, data);
            return hit;
        } catch (e) {
            return null;
        }
    }

    function findAd(adId) {
        try {
            if (global.FLAdStore && global.FLAdStore.getAd) return global.FLAdStore.getAd(adId);
            var data = readJson(ls(), KEY_STORE, null);
            if (!data || !Array.isArray(data.ads)) return null;
            for (var i = 0; i < data.ads.length; i++) if (data.ads[i] && data.ads[i].id === adId) return data.ads[i];
        } catch (e) { /* ignore */ }
        return null;
    }

    function recordClickPos(adId, placement) {
        mutateAd(adId, function (ad) { bumpPos(ensureStats(ad), placement, 'clicks'); });
    }

    /* ---------- 模拟下发凭证（§7.2） ---------- */

    function issueToken(adId, placement) {
        var now = Date.now();
        var dt = 'dt_' + adId + '_' + now;
        var map = readJson(ls(), KEY_ISSUED, {});
        map[dt] = { adId: adId, pos: placement, viewer: viewerId(), clickAt: now };
        var keys = Object.keys(map);
        if (keys.length > 100) {
            keys.sort(function (a, b) { return (map[a].clickAt || 0) - (map[b].clickAt || 0); });
            keys.slice(0, keys.length - 100).forEach(function (k) { delete map[k]; });
        }
        writeJson(ls(), KEY_ISSUED, map);
        return dt;
    }

    /** 模拟服务端校验：凭证存在、属于该广告、属于当前观众、在窗口内 */
    function checkToken(dt, adId) {
        if (!dt) return { ok: false, reason: 'no_token' };
        var rec = readJson(ls(), KEY_ISSUED, {})[dt];
        if (!rec) return { ok: false, reason: 'token_unknown' };
        if (rec.adId !== adId) return { ok: false, reason: 'token_ad_mismatch' };
        if (rec.viewer !== viewerId()) return { ok: false, reason: 'token_viewer_mismatch' };
        if (Date.now() - (rec.clickAt || 0) > ATTR_WINDOW_MS) return { ok: false, reason: 'token_expired' };
        return { ok: true, rec: rec };
    }

    /* ---------- 站内落地链接（§5.4、§7.1） ---------- */

    function gfQuery(adId, placement, action, dt) {
        var q = 'gf_src=ad&gf_sid=' + encodeURIComponent(adId) + '&gf_pos=' + encodeURIComponent(placement);
        /* gf_act 只认 subscribe（v1.6 §7.1）；follow 已取消 */
        if (action === 'subscribe') q += '&gf_act=' + action;
        if (dt) q += '&gf_dt=' + encodeURIComponent(dt);
        return q;
    }

    /**
     * 站内落地地址。end：'h5' | 'web'；路径相对 pages/ 或 pages-web/。
     * 直播间落地：主播在播进直播间；未开播落主页（fallback=profile，§8.3）。
     */
    function buildInAppUrl(ad, placement, end, dt) {
        var c = creatorOfAd(ad);
        if (!c) return null;
        var value = landingValue(ad);
        var action = value === 'creator_subscribe' ? 'subscribe' : 'none';
        var q = gfQuery(ad.id, placement, action, dt);
        if (value === 'product') {
            /* 数字商品：正常在当前页弹半屏（§8.5）；这里只给兜底地址——创作者橱窗并打开该商品 */
            return {
                path: 'creator-showcase.html?open=' + encodeURIComponent(ad.landingProductId || '') + '&' + q,
                kind: 'product', creator: c, fallback: ''
            };
        }
        if (value === 'live' && c.isLive && c.liveSlug) {
            /* 2026-12-23 定：直播间原型用方案 A（Web pages-web/live-detail.html，H5 pages/live-detail.html） */
            var livePath = 'live-detail.html' +
                '?host=' + encodeURIComponent(c.liveSlug) + '&creator=' + encodeURIComponent(c.name);
            return { path: livePath + '&' + q, kind: 'live', creator: c, fallback: '' };
        }
        return {
            path: 'creator-profile.html?u=' + encodeURIComponent(c.handle) + '&' + q,
            kind: 'creator',
            creator: c,
            fallback: value === 'live' ? 'profile' : ''
        };
    }

    /** 点击前记下「直播间落地改落主页」，落地页据此提示「主播暂未开播」 */
    function setFallbackHint(adId) {
        var s = ss();
        if (s) writeJson(s, SKEY_HINT, { sid: adId, fallback: 'profile', at: Date.now() });
    }
    function takeFallbackHint(adId) {
        var s = ss();
        if (!s) return '';
        var h = readJson(s, SKEY_HINT, null);
        try { s.removeItem(SKEY_HINT); } catch (e) { /* ignore */ }
        if (!h || h.sid !== adId || Date.now() - (h.at || 0) > 60000) return '';
        return h.fallback || '';
    }

    /* ---------- 落地页 ---------- */

    function readParams(search) {
        var p;
        try { p = new URLSearchParams(search == null ? global.location.search : search); } catch (e) { return null; }
        var src = p.get('gf_src');
        if (!src) return null;
        var act = p.get('gf_act');
        return {
            src: src,
            sid: p.get('gf_sid') || '',
            pos: p.get('gf_pos') || '',
            act: act === 'subscribe' ? act : '', /* follow 已取消，忽略（§7.1） */
            dt: p.get('gf_dt') || ''
        };
    }

    /** 从地址栏去掉全部 gf_*，其余参数（含 ref）原样保留 */
    function stripParams() {
        try {
            var loc = global.location;
            var p = new URLSearchParams(loc.search);
            var changed = false;
            GF_KEYS.forEach(function (k) { if (p.has(k)) { p.delete(k); changed = true; } });
            if (!changed) return;
            var qs = p.toString();
            global.history.replaceState(global.history.state, '', loc.pathname + (qs ? '?' + qs : '') + loc.hash);
        } catch (e) { /* ignore */ }
    }

    /** 每次落地只处理一次（刷新、后退不重复）：按凭证（没有凭证按广告 + 位置）记在会话里 */
    function onceKeyOf(params) {
        return params.dt || (params.sid + '|' + params.pos);
    }
    function markOnce(key) {
        var s = ss();
        if (!s) return true;
        var map = readJson(s, SKEY_ONCE, {});
        if (map[key]) return false;
        map[key] = Date.now();
        writeJson(s, SKEY_ONCE, map);
        return true;
    }

    function countLandingOncePerDay(adId) {
        var map = readJson(ls(), KEY_LAND_DAY, {});
        var v = viewerId();
        var day = todayKey();
        map[adId] = map[adId] || {};
        if (map[adId][v] === day) return false;
        map[adId][v] = day;
        writeJson(ls(), KEY_LAND_DAY, map);
        return true;
    }

    /**
     * 落地页调用：读取 gf_*、清除地址栏参数、记落地到达与归因记录。
     * opts.creatorKey：当前页面主播（handle / liveSlug / id）；opts.kind：'creator' | 'live'
     * 返回 null（不是广告来源）或 { adId, pos, act, fallback, creator, self, valid, fresh }
     */
    function consumeLanding(opts) {
        opts = opts || {};
        var params = readParams();
        if (!params) return null;
        stripParams();
        if (params.src !== 'ad' || !/^[A-Za-z0-9_-]{1,40}$/.test(params.sid)) return null;
        var fresh = markOnce(onceKeyOf(params));
        var pos = PLACEMENTS[normalizePos(params.pos)] ? normalizePos(params.pos) : '';
        var creator = findCreator(opts.creatorKey);
        var self = !!(creator && creator.self);
        var fallback = fresh ? takeFallbackHint(params.sid) : '';
        var ctx = {
            adId: params.sid,
            pos: pos,
            act: params.act,
            fallback: fallback,
            creator: creator,
            self: self,
            valid: false,
            fresh: fresh,
            kind: opts.kind || 'creator'
        };
        if (!fresh) return ctx;

        var landingType = opts.kind === 'live' ? 'live' : (fallback ? 'live' : 'creator');
        recordEvent('ad_landing_arrive', {
            adId: params.sid, placement: pos, landingType: landingType, landingAction: params.act || 'none',
            fallback: fallback || '', creatorId: creator ? creator.id : ''
        });
        if (countLandingOncePerDay(params.sid)) {
            mutateAd(params.sid, function (ad) {
                var s = ensureStats(ad);
                s.landings = (Number(s.landings) || 0) + 1;
                bumpPos(s, pos, 'landings');
            });
        }

        if (self) {
            recordEvent('ad_landing_skip', { adId: params.sid, reason: 'self' });
            return ctx;
        }
        var tk = checkToken(params.dt, params.sid);
        if (tk.ok && creator) {
            ctx.valid = true;
            writeJson(ls(), KEY_ATTR, {
                adId: params.sid,
                pos: pos || tk.rec.pos || '',
                dt: params.dt,
                creatorId: creator.id,
                ts: tk.rec.clickAt,
                viewer: viewerId()
            });
        } else {
            recordEvent('ad_attr_ignored', { adId: params.sid, reason: tk.reason || 'no_creator' });
        }
        return ctx;
    }

    /* ---------- 关注、订阅状态 ---------- */

    function isFollowed(creator) {
        if (!creator) return false;
        var map = readJson(ls(), KEY_FOLLOW, {});
        return !!map[creator.handle];
    }
    function setFollowed(creator, on) {
        if (!creator) return;
        var map = readJson(ls(), KEY_FOLLOW, {});
        if (on) map[creator.handle] = true;
        else delete map[creator.handle];
        writeJson(ls(), KEY_FOLLOW, map);
    }

    /** 生效中的订阅才算已订阅；已到期按未订阅（重新订阅） */
    function isSubscribed(creator) {
        if (!creator) return false;
        try {
            var S = global.FLSubscriptionStore;
            if (S && S.get) {
                var rec = S.get(creator.handle) || S.get(creator.name);
                if (rec) return !rec.isExpired;
            }
        } catch (e) { /* ignore */ }
        var h5 = readJson(ls(), KEY_H5_SUB, {});
        if (h5[creator.handle]) return true;
        try {
            var F = global.FLFanCreatorSubs;
            if (F && F.get && F.get(creator.id, creator.name)) return true;
        } catch (e2) { /* ignore */ }
        return false;
    }

    /* ---------- 自动弹订阅冷却（§8.2） ---------- */

    /* 2026-12-24 定：订阅落地每次点广告进主页都直接拉起订阅弹层，不再按「24 小时内对同一主播最多 1 次」冷却；
       同一次落地刷新、后退不重复弹（consumeLanding 的 markOnce 保证）。markAutoSub 仍记录时间，只作统计参考 */
    function autoSubAllowed(creator) {
        return !!creator;
    }
    function markAutoSub(creator) {
        if (!creator) return;
        var map = readJson(ls(), KEY_AUTOSUB, {});
        map[viewerId() + '|' + creator.id] = Date.now();
        writeJson(ls(), KEY_AUTOSUB, map);
    }

    /* ---------- 转化归因（§12） ---------- */

    /**
     * 关注、订阅成功后调用。event：'follow' | 'subscribe'；creatorKey：被关注 / 订阅的主播。
     * 返回 { counted, reason, adId }
     */
    function attribute(event, creatorKey, extra) {
        if (event !== 'follow' && event !== 'subscribe') return { counted: false, reason: 'bad_event' };
        var creator = findCreator(creatorKey);
        if (!creator) return { counted: false, reason: 'creator_unknown' };
        if (creator.self) return { counted: false, reason: 'self' };
        var attr = readJson(ls(), KEY_ATTR, null);
        if (!attr || !attr.adId) return { counted: false, reason: 'no_attr' };
        if (attr.viewer !== viewerId()) return { counted: false, reason: 'viewer_mismatch' };
        if (attr.creatorId !== creator.id) return { counted: false, reason: 'creator_mismatch' };
        if (Date.now() - (attr.ts || 0) > ATTR_WINDOW_MS) return { counted: false, reason: 'window_expired' };
        var tk = checkToken(attr.dt, attr.adId);
        if (!tk.ok) return { counted: false, reason: tk.reason };
        var ad = findAd(attr.adId);
        if (!ad) return { counted: false, reason: 'ad_missing' };
        var adCreator = creatorOfAd(ad);
        if (!adCreator || adCreator.id !== creator.id) return { counted: false, reason: 'creator_mismatch' };

        var conv = readJson(ls(), KEY_CONV, {});
        var key = attr.adId + '|' + viewerId() + '|' + event;
        if (conv[key]) return { counted: false, reason: 'duplicate', adId: attr.adId };
        conv[key] = Date.now();
        writeJson(ls(), KEY_CONV, conv);

        var field = event === 'follow' ? 'follows' : 'subscribes';
        mutateAd(attr.adId, function (row) {
            var s = ensureStats(row);
            s[field] = (Number(s[field]) || 0) + 1;
            bumpPos(s, attr.pos, field);
        });
        var fields = { adId: attr.adId, placement: attr.pos, creatorId: creator.id, adToken: attr.dt };
        if (extra) Object.keys(extra).forEach(function (k) { fields[k] = extra[k]; });
        recordEvent(event === 'follow' ? 'ad_follow' : 'ad_subscribe', fields);
        return { counted: true, adId: attr.adId };
    }

    /**
     * 半屏里的转化（v1.6 §7.1、§8.4、§8.5）：创作者卡片、数字商品半屏不跳转，
     * 点击时下发的凭证直接交给关注 / 订阅 / 购买，计入这条广告（同观众同广告同事件只计 1 次）。
     * event：'follow' | 'subscribe' | 'purchase'；extra.amount 为成交金额（购买）。
     * 观众就是所推创作者本人（或商品所属创作者）时不计。
     */
    function attributeInSheet(ad, placement, event, creator, dt, extra) {
        if (!ad || ['follow', 'subscribe', 'purchase'].indexOf(event) < 0) return { counted: false, reason: 'bad_event' };
        if (creator && creator.self) return { counted: false, reason: 'self' };
        var tk = checkToken(dt, ad.id);
        if (!tk.ok) return { counted: false, reason: tk.reason };
        var conv = readJson(ls(), KEY_CONV, {});
        var key = ad.id + '|' + viewerId() + '|' + event;
        if (conv[key]) return { counted: false, reason: 'duplicate' };
        conv[key] = Date.now();
        writeJson(ls(), KEY_CONV, conv);
        var field = event === 'follow' ? 'follows' : (event === 'subscribe' ? 'subscribes' : 'purchases');
        var amount = extra && extra.amount ? Number(extra.amount) : 0;
        mutateAd(ad.id, function (row) {
            var s = ensureStats(row);
            s[field] = (Number(s[field]) || 0) + 1;
            if (event === 'purchase') s.purchaseAmount = Math.round(((Number(s.purchaseAmount) || 0) + amount) * 100) / 100;
            bumpPos(s, placement, field);
        });
        var fields = { adId: ad.id, placement: placement, creatorId: creator ? creator.id : '', adToken: dt };
        if (extra) Object.keys(extra).forEach(function (k) { fields[k] = extra[k]; });
        recordEvent('ad_' + event, fields);
        return { counted: true, adId: ad.id };
    }

    /* ---------- 报表辅助 ---------- */

    function statsOf(ad) {
        var s = (ad && ad.stats) || {};
        return {
            impressions: Number(s.impressions) || 0,
            clicks: Number(s.clicks) || 0,
            landings: Number(s.landings) || 0,
            follows: Number(s.follows) || 0,
            subscribes: Number(s.subscribes) || 0,
            purchases: Number(s.purchases) || 0,
            purchaseAmount: Number(s.purchaseAmount) || 0,
            byPos: mergeLegacyPos(s.byPos || {})
        };
    }
    /** 老数据按 h5_chip / h5_popup 分开记的，读的时候合并进 h5_banner */
    function mergeLegacyPos(byPos) {
        var out = {};
        Object.keys(byPos).forEach(function (k) {
            var key = normalizePos(k);
            var src = byPos[k] || {};
            var row = out[key] = out[key] || {};
            Object.keys(src).forEach(function (f) { row[f] = (Number(row[f]) || 0) + (Number(src[f]) || 0); });
        });
        return out;
    }

    /** 该广告位可能出现的投放位置 */
    function placementsOfSlot(slotCode) {
        if (slotCode === 'home_banner') return ['web_banner', 'h5_banner'];
        if (slotCode === 'live_room') return ['live_room'];
        return ['feed_video'];
    }

    global.FLAdLanding = {
        PLACEMENTS: PLACEMENTS,
        PLACEMENT_ORDER: PLACEMENT_ORDER,
        LANDING_OPTIONS: LANDING_OPTIONS,
        URL_RAW_MAX: URL_RAW_MAX,
        listCreators: listCreators,
        findCreator: findCreator,
        validateCreatorUid: validateCreatorUid,
        selfCreator: selfCreator,
        creatorOfAd: creatorOfAd,
        optionByValue: optionByValue,
        landingValue: landingValue,
        landingLabel: landingLabel,
        ctaLabel: ctaLabel,
        fieldsFromValue: fieldsFromValue,
        optionsForSlot: optionsForSlot,
        optionsForSlots: optionsForSlots,
        liveRoomAllows: liveRoomAllows,
        liveQualified: liveQualified,
        hostCreatorForUid: hostCreatorForUid,
        creatorByLiveSlug: creatorByLiveSlug,
        setLiveQualified: setLiveQualified,
        listProducts: listProducts,
        findProduct: findProduct,
        productBarHtml: productBarHtml,
        productBuyable: productBuyable,
        productTypeLabel: productTypeLabel,
        creatorOfProduct: creatorOfProduct,
        isInAppLanding: isInAppLanding,
        placementFor: placementFor,
        appendUtm: appendUtm,
        utmPreview: utmPreview,
        recordEvent: recordEvent,
        recordClickPos: recordClickPos,
        issueToken: issueToken,
        buildInAppUrl: buildInAppUrl,
        setFallbackHint: setFallbackHint,
        readParams: readParams,
        stripParams: stripParams,
        consumeLanding: consumeLanding,
        isFollowed: isFollowed,
        setFollowed: setFollowed,
        isSubscribed: isSubscribed,
        autoSubAllowed: autoSubAllowed,
        markAutoSub: markAutoSub,
        attribute: attribute,
        attributeInSheet: attributeInSheet,
        bumpStat: function (adId, field, placement) { mutateAd(adId, function (row) { var s = ensureStats(row); s[field] = (Number(s[field]) || 0) + 1; if (placement) bumpPos(s, placement, field); }); },
        isWebContext: isWebContext,
        statsOf: statsOf,
        placementsOfSlot: placementsOfSlot,
        viewerId: viewerId,
        isGuest: isGuest
    };
})(typeof window !== 'undefined' ? window : this);
