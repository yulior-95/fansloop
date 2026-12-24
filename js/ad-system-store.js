/**
 * 广告系统 · 三端统一模拟数据与状态（localStorage）
 * 原型演示用，非真实投放/支付结果。
 */
(function (global) {
    var STORAGE_KEY = 'fl_ad_system_v2';
    var LEGACY_KEY = 'fl_ad_system_v1';
    /** 演示账号 Luna 在广告系统内的投放主体 ID（与 goodfans_auth.userId 映射） */
    var DEMO_UID = 'U102938';
    var DEMO_AUTH_UID = 'demo_uid_882910';
    var DEMO_AUTH_EMAIL = 'luna@goodfans.io';
    var DEMO_ACCOUNT_SCOPE_VERSION = 1;

    /**
     * 上架/内容审核（与退款审核独立）
     * 对外展示口径：未提交(空) · 待审核 · 审核通过 · 审核失败
     * draft / none / revoked 在列表中均视为「未提交」
     */
    var AUDIT_STATUS = {
        none: '未提交',
        draft: '未提交',
        pending_review: '待审核',
        approved: '审核通过',
        rejected: '审核失败',
        revoked: '未提交'
    };

    var REFUND_AUDIT_STATUS = {
        pending: '退款待审',
        approved: '退款已通过',
        rejected: '退款已驳回',
        processing: '退款处理中',
        done: '已退款'
    };

    var PAY_STATUS = {
        unpaid: '待支付',
        processing: '支付处理中',
        paid: '支付成功',
        failed: '支付失败',
        refund_processing: '退款处理中',
        partial_refunded: '部分退款',
        refunded: '已退款',
        refund_failed: '退款失败',
        none: '无需支付'
    };

    var DELIVERY_STATUS = {
        pending_start: '待开始',
        delivering: '投放中',
        paused: '已暂停',
        ended: '已结束',
        removed: '已下架',
        pending: '待开始',
        active: '投放中'
    };

    var ADVERTISER_STATUS = {
        pending: '待审核',
        approved: '已通过',
        rejected: '已驳回',
        restricted: '受限',
        disabled: '禁用'
    };

    var SOURCE = { user: '用户自主投放', platform: '平台运营投放' };

    var SLOTS = [
        {
            code: 'feed_video', name: '短视频信息流', page: '首页 / 订阅 Feed', types: ['品牌曝光', '应用推广'],
            spec: '最多 6 张图或 1 段视频',
            insertEvery: 5, maxPerSession: 3, dailyCap: 3, fallbackMode: 'skip',
            interval: '至少隔 5 条内容插 1 条；单次浏览最多 3 条',
            cap: '同用户同广告每日最多 3 次', fallback: '跳过，不留空位',
            enabled: true, userAllowed: true
        },
        {
            code: 'home_banner', name: '首页 Banner', page: '首页顶部（WEB 横幅 / H5 图章 + 弹框）', types: ['品牌曝光', '活动推广'],
            spec: '三套图必传：Web 横幅 2400×300（≤500KB）、H5 图章 168×84（≤50KB）、H5 弹框 840×1120（≤300KB）；JPG/PNG/WebP，禁视频，尺寸不符报错',
            rotateSec: 5, maxPerSession: 5, dailyCap: 8, fallbackMode: 'hide', closable: true,
            popupEnabled: true, popupStaySec: 5, popupMaskCloses: true, popupPerAdDaily: 3,
            popupMinIntervalHours: 1, popupSkipSearch: true, chipSlideMs: 300,
            interval: 'Web 横幅与 H5 图章轮播 5s；同屏最多 5 条；可关闭。H5 推荐页弹框 5 秒后缩回图章',
            cap: '同用户同广告每日最多 8 次', fallback: '隐藏广告位区域',
            enabled: true, userAllowed: true
        },
        {
            code: 'live_room', name: '直播间内广告', page: '直播间（主播自己的直播间：我的直播间推广；平台：直播间内推广）', types: ['品牌曝光', '直播引流'],
            spec: '仅 1 张图（禁视频）；标准出图 1440×160（9:1，不符报错；小屏等比缩小）',
            intervalMin: 15, maxPerSession: 4, dailyCap: 4, fallbackMode: 'none',
            interval: '每 15 分钟可展示 1 次',
            cap: '单场次最多 4 次 · 每日最多 4 次', fallback: '不展示推广',
            enabled: true, userAllowed: true
        }
    ];

    function nowIso() { return new Date().toISOString(); }

    function defaultTargeting() {
        return {
            regions: [
                { id: 'all', name: '全部' },
                { id: 'cn', name: '中国大陆' },
                { id: 'sg', name: '新加坡' },
                { id: 'jp', name: '日本' },
                { id: 'us', name: '美国' }
            ],
            langs: [
                { id: 'zh-CN', name: '简体中文' },
                { id: 'en', name: 'English' },
                { id: 'ja', name: '日本語' }
            ]
        };
    }

    function defaultFreqCaps() {
        return { feed_video: 3, home_banner: 8, live_room: 4 };
    }

    function defaultRbac() {
        return {
            reviewer: { menus: ['ads-review', 'ads-list'], ops: ['view', 'review'] },
            operator: {
                menus: ['ads-overview', 'ads-list', 'ads-ops-create', 'ads-slots', 'ads-packages', 'ads-advertisers', 'ads-stats', 'ads-risk'],
                ops: ['view', 'pause']
            },
            finance: { menus: ['ads-orders', 'ads-refunds', 'users-ledger'], ops: ['view', 'refund', 'reconcile'] },
            super: { menus: '*', ops: ['view', 'review', 'pause', 'refund', 'package', 'publish_skip_audit', 'reconcile', 'rbac'] }
        };
    }

    function ensureExtras(data) {
        if (!data.targeting) data.targeting = defaultTargeting();
        if (!data.freqCaps) data.freqCaps = defaultFreqCaps();
        if (!data.rbac || !data.rbacRevision || data.rbacRevision < 2) {
            data.rbac = defaultRbac();
            data.rbacRevision = 2;
        }
        if (!data.notices) data.notices = [];
        if (!data.refunds) data.refunds = [];
        if (!data.reconcileLogs) data.reconcileLogs = [];
        return data;
    }

    var DEMO_CATALOG_VERSION = 7;
    /** 旧演示广告补齐套餐字段；v2 = 天数 + 有效曝光次数一口价 */
    var DEMO_PACKAGE_MODEL_VERSION = 2;
    /** 首页可展示的投放中样例（信息流 + Banner） */
    var DEMO_HOME_AD_SHOWCASE_VERSION = 15;
    /** 上架审核与投放状态自洽 + 双轨审核口径 */
    var DEMO_AUDIT_CONSISTENCY_VERSION = 2;
    /** 演示账号 U102938 默认「未申请广告主」；升级后从旧 localStorage 移除其资质记录 */
    var DEMO_QUAL_WALKTHROUGH_VERSION = 1;
    /** 详情底栏按钮矩阵演示样例：待审核/待开始/已暂停（无退款锁） */
    var DEMO_DETAIL_BTN_MATRIX_VERSION = 2;
    /** test01@qq.com 广告主 + 多状态样例广告 */
    var TEST01_AUTH_UID = 'uid_edcd63ff';
    var TEST01_EMAIL = 'test01@qq.com';
    var DEMO_TEST01_AD_SEED_VERSION = 4;
    /** 广告通知：每种业务情况各一条样例 */
    var DEMO_NOTICE_CATALOG_VERSION = 1;
    /** Banner/直播间素材规范文案（单图、禁视频、推荐尺寸） */
    var DEMO_SLOT_SPEC_VERSION = 6;
    /** 广告落地类型与来源参数（docs/ad-source-landing-spec.md）：直播间推广对用户开放、5 种落地样例 */
    var DEMO_LANDING_SOURCE_VERSION = 8;
    /** 首页 Banner 演示素材补上 H5 图章 / 弹框角色图 */
    var DEMO_H5_BANNER_MATERIAL_VERSION = 6;

    function syntheticAdvertisers() {
        return [
            { uid: 'U220011', accountStatus: 'approved', applyAt: '2026-01-12T08:00:00+08:00', companyName: 'Nova Digital Pte Ltd', contact: 'ops@nova.sg', rejectReason: '', violationCount: 0, totalRecharge: 12000, totalSpend: 8420.5 },
            { uid: 'U330022', accountStatus: 'approved', applyAt: '2026-02-03T11:20:00+08:00', companyName: '星链互动科技', contact: 'bd@starlink.cn', rejectReason: '', violationCount: 1, totalRecharge: 8000, totalSpend: 5100 },
            { uid: 'U440033', accountStatus: 'restricted', applyAt: '2026-02-20T09:00:00+08:00', companyName: 'QuickPromo LLC', contact: 'legal@quickpromo.com', rejectReason: '', violationCount: 3, totalRecharge: 2000, totalSpend: 1980 },
            { uid: 'U550044', accountStatus: 'pending', applyAt: '2026-03-16T15:30:00+08:00', companyName: '蓝海传媒', contact: '13800138000', rejectReason: '', violationCount: 0 },
            { uid: 'U660055', accountStatus: 'pending', applyAt: '2026-03-17T10:05:00+08:00', companyName: 'Tokyo Live Lab', contact: 'hello@tokyolive.jp', rejectReason: '', violationCount: 0 },
            { uid: 'U770066', accountStatus: 'rejected', applyAt: '2026-03-05T14:00:00+08:00', companyName: '未命名工作室', contact: 'spam@test.local', rejectReason: '主体资质材料不完整', violationCount: 0 },
            { uid: 'U880077', accountStatus: 'approved', applyAt: '2025-12-01T10:00:00+08:00', companyName: 'Global Wallet Ads', contact: 'finance@gwa.io', rejectReason: '', violationCount: 0, totalRecharge: 25000, totalSpend: 22100 }
        ];
    }

    function syntheticAds() {
        var types = ['品牌曝光', '活动推广', '直播引流', '应用推广'];
        var slots = ['feed_video', 'home_banner', 'live_room'];
        var pkgBySlot = {
            feed_video: { id: 'PKG-FEED-7', name: '信息流·7天·有效曝光次数100次', days: 7, impressions: 100, price: 10 },
            home_banner: { id: 'PKG-BANNER-7', name: '首页Banner·7天·有效曝光次数500次', days: 7, impressions: 500, price: 39 },
            live_room: { id: 'PKG-LIVE-7', name: '直播间·7天·有效曝光次数200次', days: 7, impressions: 200, price: 49 }
        };
            /* 上架审核与投放状态必须自洽：已下架/已结束不可仍为待审核；未提交≠草稿展示 */
            var audits = ['approved', 'approved', 'pending_review', 'pending_review', 'none', 'rejected', 'approved', 'approved'];
        var list = [];
        var titles = ['Web3 创作者峰会', '链上音乐节', 'VIP 订阅季', 'GameFi 新手礼包', '跨境直播带货', 'DEX 手续费返现', 'KOL 联合专场', '数字藏品发售'];
        for (var i = 0; i < 24; i++) {
            var n = 100 + i;
            var audit = audits[i % audits.length];
            var slot = slots[i % slots.length];
            var pkg = pkgBySlot[slot];
            /* 种子数据：直播间推广样例挂在平台下（线上用户和平台都能投） */
            var source = (slot === 'live_room' || i % 5 === 0) ? 'platform' : 'user';
            var uid = source === 'platform' ? 'PLATFORM' : (i % 3 === 0 ? 'U220011' : i % 3 === 1 ? 'U330022' : DEMO_UID);
            /* 用户广告须支付成功后才存在，种子数据不再造 unpaid */
            var pay = source === 'platform' ? 'none' : 'paid';
            if (source === 'user' && (audit === 'none' || audit === 'draft')) {
                audit = 'pending_review';
            }
            var del = 'pending_start';
            if (audit === 'approved') {
                del = ['delivering', 'delivering', 'paused', 'ended', 'pending_start', 'removed'][i % 6];
            } else if (audit === 'pending_review') {
                del = 'pending_start';
            } else if (audit === 'rejected') {
                del = 'pending_start';
            } else {
                del = 'pending_start';
            }
            var startAt = '2026-03-' + String(10 + (i % 18)).padStart(2, '0') + 'T10:00:00+08:00';
            var endAt = new Date(new Date(startAt).getTime() + pkg.days * 86400000).toISOString();
            list.push({
                id: 'AD202603' + n,
                name: titles[i % titles.length] + ' · 批次 ' + (i + 1),
                source: source,
                advertiserUid: uid,
                type: types[i % types.length],
                slotCode: slot,
                packageId: source === 'platform' ? (slot === 'live_room' ? pkg.id : '') : pkg.id,
                packageName: source === 'platform' ? (slot === 'live_room' ? pkg.name : '') : pkg.name,
                priceUsdt: source === 'platform' ? (slot === 'live_room' ? pkg.price : 0) : pkg.price,
                title: titles[i % titles.length],
                copy: '限时活动，点击查看详情与落地页规则说明（演示文案 #' + n + '）',
                materialUrl: 'https://picsum.photos/seed/ad-syn-' + n + '/720/1280',
                materialType: 'image',
                landingType: 'external',
                landingUrl: 'https://goodfans.io/campaign/' + n,
                startAt: startAt,
                endAt: endAt,
                audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                budgetTotal: source === 'platform' ? (100 + i * 20) : pkg.price,
                budgetDaily: 0,
                billing: 'package',
                payStatus: pay,
                auditStatus: audit,
                deliveryStatus: del,
                contentVersion: 1,
                versions: [],
                rejectReason: audit === 'rejected' ? '素材文案夸大宣传，请修改后重提' : '',
                priority: (i % 9) + 1,
                stats: {
                    impressions: 1200 * (i + 1),
                    clicks: 35 * (i + 1),
                    spend: Math.round((i + 1) * 12.5 * 10) / 10,
                    conversions: Math.floor(i * 1.7)
                },
                createdAt: '2026-03-' + String(10 + (i % 18)).padStart(2, '0') + 'T' + String(8 + (i % 10)).padStart(2, '0') + ':00:00+08:00',
                auditLog: audit === 'rejected'
                    ? [{ at: '2026-03-16T12:00:00+08:00', by: '审核员', action: '审核驳回', note: '素材文案夸大宣传，请修改后重提' }]
                    : []
            });
        }
        return list;
    }

    function syntheticFinance() {
        var rows = [];
        var types = ['recharge', 'pay', 'spend', 'refund', 'freeze'];
        for (var i = 0; i < 18; i++) {
            rows.push({
                id: 'FIN-D' + String(200 + i),
                uid: i % 2 ? DEMO_UID : 'U220011',
                type: types[i % types.length],
                amount: Math.round((50 + i * 37.5) * 10) / 10,
                status: i % 7 === 0 ? 'processing' : 'success',
                at: '2026-03-' + String(1 + (i % 28)).padStart(2, '0') + 'T' + String(9 + (i % 8)).padStart(2, '0') + ':15:00+08:00',
                orderNo: 'AD-FIN-' + (202603000 + i)
            });
        }
        return rows;
    }

    function syntheticRisk() {
        return [
            { id: 'RK-101', type: 'domain_block', adId: 'AD202603110', uid: 'U330022', reason: '落地页命中黑名单域名 malware.demo', at: '2026-03-17T06:22:00+08:00', status: 'open' },
            { id: 'RK-102', type: 'report', adId: 'AD202603112', uid: 'U883311', reason: '用户举报素材低俗', at: '2026-03-16T21:10:00+08:00', status: 'open' },
            { id: 'RK-103', type: 'abnormal_click', adId: 'AD202603115', detail: '5 分钟内点击率 > 18%', at: '2026-03-16T03:40:00+08:00', status: 'reviewed' },
            { id: 'RK-104', type: 'freq_cap', adId: 'AD202603118', detail: '单用户日 cap 触发 126 次', at: '2026-03-15T18:00:00+08:00', status: 'reviewed' },
            { id: 'RK-105', type: 'report', adId: 'AD202603120', uid: 'U102001', reason: '虚假宣传收益', at: '2026-03-14T12:33:00+08:00', status: 'open' },
            { id: 'RK-106', type: 'manual', adId: 'AD202603122', reason: '运营人工标记复核', at: '2026-03-13T09:00:00+08:00', status: 'closed' },
            { id: 'RK-107', type: 'abnormal_click', adId: 'AD202603125', detail: '同 IP 段集中点击', at: '2026-03-12T01:12:00+08:00', status: 'open' },
            { id: 'RK-108', type: 'domain_block', adId: 'AD202603128', reason: 'javascript: 协议拦截', at: '2026-03-11T16:45:00+08:00', status: 'reviewed' }
        ];
    }

    function mergeDemoRichness(data) {
        if (!data) return data;
        var need = (data.demoCatalogVersion || 0) < DEMO_CATALOG_VERSION || (data.ads || []).length < 25;
        if (!need) return data;
        var tpl = seed();
        var adIds = {};
        (data.ads || []).forEach(function (a) { adIds[a.id] = 1; });
        tpl.ads.forEach(function (a) {
            if (!adIds[a.id]) {
                data.ads.push(normalizeAd(JSON.parse(JSON.stringify(a))));
                adIds[a.id] = 1;
            }
        });
        var uids = {};
        (data.advertisers || []).forEach(function (a) { uids[a.uid] = 1; });
        tpl.advertisers.forEach(function (a) {
            if (!uids[a.uid]) { data.advertisers.push(JSON.parse(JSON.stringify(a))); uids[a.uid] = 1; }
        });
        var finIds = {};
        (data.finance || []).forEach(function (f) { finIds[f.id] = 1; });
        tpl.finance.forEach(function (f) {
            if (!finIds[f.id]) { data.finance.push(JSON.parse(JSON.stringify(f))); finIds[f.id] = 1; }
        });
        var rkIds = {};
        (data.risk || []).forEach(function (r) { rkIds[r.id] = 1; });
        tpl.risk.forEach(function (r) {
            if (!rkIds[r.id]) { data.risk.push(JSON.parse(JSON.stringify(r))); rkIds[r.id] = 1; }
        });
        var pkgIds = {};
        (data.packages || []).forEach(function (p) { pkgIds[p.id] = 1; });
        tpl.packages.forEach(function (p) {
            if (!pkgIds[p.id]) { data.packages.push(JSON.parse(JSON.stringify(p))); pkgIds[p.id] = 1; }
        });
        var ordIds = {};
        (data.orders || []).forEach(function (o) { ordIds[o.id] = 1; });
        data.orders = data.orders || [];
        (tpl.orders || []).forEach(function (o) {
            if (!ordIds[o.id]) { data.orders.push(JSON.parse(JSON.stringify(o))); ordIds[o.id] = 1; }
        });
        var rfIds = {};
        data.refunds = data.refunds || [];
        data.refunds.forEach(function (r) { rfIds[r.id] = 1; });
        (tpl.refunds || []).forEach(function (r) {
            if (!rfIds[r.id]) { data.refunds.push(JSON.parse(JSON.stringify(r))); rfIds[r.id] = 1; }
        });
        data.demoCatalogVersion = DEMO_CATALOG_VERSION;
        save(data);
        return data;
    }

    /**
     * 当前登录用户 → 广告主体 UID。
     * Luna 演示账号映射到种子 DEMO_UID；其它账号用各自 auth userId，互不串数据。
     */
    function currentAdUid() {
        try {
            if (global.GoodfansAuth && global.GoodfansAuth.getUserId) {
                var authId = global.GoodfansAuth.getUserId();
                if (authId) {
                    if (authId === DEMO_AUTH_UID || authId === DEMO_UID) return DEMO_UID;
                    var acc = global.FLUserRegistry && global.FLUserRegistry.getByUserId
                        ? global.FLUserRegistry.getByUserId(authId)
                        : null;
                    if (acc && String(acc.email || '').toLowerCase() === DEMO_AUTH_EMAIL) return DEMO_UID;
                    return String(authId);
                }
            }
        } catch (e) { /* ignore */ }
        return DEMO_UID;
    }

    function isDemoAdUid(uid) {
        return !uid || uid === DEMO_UID || uid === DEMO_AUTH_UID;
    }

    function emptyAccountPocket(uid) {
        return {
            uid: uid,
            balance: 0,
            frozen: 0,
            spent: 0,
            refunded: 0,
            totalRecharge: 0
        };
    }

    function demoAccountPocket() {
        return {
            uid: DEMO_UID,
            balance: 1280.5,
            frozen: 1943,
            spent: 897.6,
            refunded: 120,
            totalRecharge: 5000
        };
    }

    /** 按账号取广告钱包；新账号自动建空口袋，不继承演示余额 */
    function ensureAccountPocket(data, uid) {
        uid = uid || currentAdUid();
        data = data || load();
        data.accounts = data.accounts || {};
        if (!data.accounts[uid]) {
            data.accounts[uid] = isDemoAdUid(uid) ? demoAccountPocket() : emptyAccountPocket(uid);
        }
        data.accounts[uid].uid = uid;
        /* 兼容旧代码仍读 data.account：指向当前操作账号口袋 */
        data.account = data.accounts[uid];
        return data.accounts[uid];
    }

    function getAccountPocket(uid) {
        var data = load();
        return ensureAccountPocket(data, uid || currentAdUid());
    }

    function applyAccountScopeMigration(data) {
        if (!data) return data;
        data.accounts = data.accounts || {};
        if (data.account && data.account.uid) {
            var legacyUid = data.account.uid || DEMO_UID;
            if (!data.accounts[legacyUid]) {
                data.accounts[legacyUid] = Object.assign({}, emptyAccountPocket(legacyUid), data.account, { uid: legacyUid });
            }
        }
        if (!data.accounts[DEMO_UID]) {
            data.accounts[DEMO_UID] = data.account && (data.account.uid === DEMO_UID || !data.account.uid)
                ? Object.assign({}, demoAccountPocket(), data.account, { uid: DEMO_UID })
                : demoAccountPocket();
        }
        if ((data.demoAccountScopeVersion || 0) < DEMO_ACCOUNT_SCOPE_VERSION) {
            data.demoAccountScopeVersion = DEMO_ACCOUNT_SCOPE_VERSION;
        }
        /* 保持 data.account 为演示口袋，避免后台未传 uid 时读到空 */
        data.account = data.accounts[DEMO_UID];
        return data;
    }

    function seed() {
        var packages = [
            { id: 'PKG-FEED-7', slotCode: 'feed_video', name: '信息流·7天·有效曝光次数100次', durationDays: 7, effectiveImpressions: 100, priceUsdt: 10, enabled: true, version: 2 },
            { id: 'PKG-FEED-14', slotCode: 'feed_video', name: '信息流·14天·有效曝光次数300次', durationDays: 14, effectiveImpressions: 300, priceUsdt: 25, enabled: true, version: 2 },
            { id: 'PKG-FEED-30', slotCode: 'feed_video', name: '信息流·30天·有效曝光次数1000次', durationDays: 30, effectiveImpressions: 1000, priceUsdt: 69, enabled: true, version: 2 },
            { id: 'PKG-BANNER-7', slotCode: 'home_banner', name: '首页Banner·7天·有效曝光次数500次', durationDays: 7, effectiveImpressions: 500, priceUsdt: 39, enabled: true, version: 2 },
            { id: 'PKG-BANNER-30', slotCode: 'home_banner', name: '首页Banner·30天·有效曝光次数2000次', durationDays: 30, effectiveImpressions: 2000, priceUsdt: 119, enabled: true, version: 2 },
            { id: 'PKG-LIVE-7', slotCode: 'live_room', name: '直播间·7天·有效曝光次数200次', durationDays: 7, effectiveImpressions: 200, priceUsdt: 49, enabled: true, version: 2 },
            { id: 'PKG-LIVE-30', slotCode: 'live_room', name: '直播间·30天·有效曝光次数800次', durationDays: 30, effectiveImpressions: 800, priceUsdt: 149, enabled: false, version: 2 }
        ];
        var demoPocket = demoAccountPocket();
        return {
            version: 2,
            demoUid: DEMO_UID,
            demoAccountScopeVersion: DEMO_ACCOUNT_SCOPE_VERSION,
            account: demoPocket,
            accounts: (function () {
                var map = {};
                map[DEMO_UID] = demoPocket;
                return map;
            })(),
            advertisers: [
                { uid: 'U778899', accountStatus: 'pending', applyAt: '2026-03-17T09:00:00+08:00', companyName: 'Test Co', contact: 'a@test.com', rejectReason: '', violationCount: 0 },
                /* 演示用户投放主体：信息流顶栏展示 companyName，不是广告名称 */
                { uid: DEMO_UID, accountStatus: 'approved', applyAt: '2026-11-01T10:00:00+08:00', companyName: '星海互动传媒', contact: 'ads@xinghai.demo', rejectReason: '', violationCount: 0, totalRecharge: 5000, totalSpend: 897.6 }
            ].concat(syntheticAdvertisers()),
            packages: packages,
            orders: [
                { id: 'ORD20260315001', adId: 'AD20260315002', uid: DEMO_UID, packageId: 'PKG-FEED-7', packageName: '信息流 · 7 天', slotCode: 'feed_video', priceSnapshot: 199, durationDays: 7, payStatus: 'paid', paidAmount: 199, refundedAmount: 0, refundableAmount: 199, paidAt: '2026-03-17T14:30:00+08:00', frozen: 199 },
                { id: 'ORD20260225001', adId: 'AD20260228004', uid: DEMO_UID, packageId: 'PKG-FEED-30', packageName: '信息流 · 30 天', slotCode: 'feed_video', priceSnapshot: 699, durationDays: 30, payStatus: 'paid', paidAmount: 699, refundedAmount: 0, refundableAmount: 0, paidAt: '2026-02-25T12:00:00+08:00', frozen: 0 },
                { id: 'ORD20260312001', adId: 'AD20260312003', uid: DEMO_UID, packageId: 'PKG-FEED-7', packageName: '信息流 · 7 天', slotCode: 'feed_video', priceSnapshot: 199, durationDays: 7, payStatus: 'paid', paidAmount: 199, refundedAmount: 0, refundableAmount: 199, paidAt: '2026-03-12T09:20:00+08:00', frozen: 199 },
                /* 测试矩阵订单（各状态） */
                { id: 'ORD20261109001', adId: 'AD20261109001', uid: DEMO_UID, packageId: 'PKG-FEED-7', packageName: '信息流 · 7 天', slotCode: 'feed_video', priceSnapshot: 199, durationDays: 7, payStatus: 'paid', paidAmount: 199, refundedAmount: 0, refundableAmount: 120, paidAt: '2026-11-04T10:00:00+08:00', frozen: 199 },
                { id: 'ORD20261110001', adId: 'AD20261110001', uid: DEMO_UID, packageId: 'PKG-FEED-7', packageName: '信息流 · 7 天', slotCode: 'feed_video', priceSnapshot: 199, durationDays: 7, payStatus: 'paid', paidAmount: 199, refundedAmount: 0, refundableAmount: 199, paidAt: '2026-11-05T09:05:00+08:00', frozen: 199 },
                { id: 'ORD20261110002', adId: 'AD20261110002', uid: DEMO_UID, packageId: 'PKG-FEED-14', packageName: '信息流 · 14 天', slotCode: 'feed_video', priceSnapshot: 349, durationDays: 14, payStatus: 'paid', paidAmount: 349, refundedAmount: 0, refundableAmount: 349, paidAt: '2026-11-06T14:05:00+08:00', frozen: 349 },
                { id: 'ORD20261110003', adId: 'AD20261110003', uid: DEMO_UID, packageId: 'PKG-FEED-7', packageName: '信息流 · 7 天', slotCode: 'feed_video', priceSnapshot: 199, durationDays: 7, payStatus: 'paid', paidAmount: 199, refundedAmount: 0, refundableAmount: 199, paidAt: '2026-11-07T11:05:00+08:00', frozen: 199 },
                { id: 'ORD20261109002', adId: 'AD20261109002', uid: DEMO_UID, packageId: 'PKG-BANNER-7', packageName: '首页 Banner · 7 天', slotCode: 'home_banner', priceSnapshot: 399, durationDays: 7, payStatus: 'paid', paidAmount: 399, refundedAmount: 0, refundableAmount: 200, paidAt: '2026-11-02T11:00:00+08:00', frozen: 399 },
                { id: 'ORD20261109004', adId: 'AD20261109004', uid: DEMO_UID, packageId: 'PKG-FEED-14', packageName: '信息流 · 14 天', slotCode: 'feed_video', priceSnapshot: 349, durationDays: 14, payStatus: 'paid', paidAmount: 349, refundedAmount: 0, refundableAmount: 349, paidAt: '2026-11-07T12:00:00+08:00', frozen: 349 },
                { id: 'ORD20261109005', adId: 'AD20261109005', uid: DEMO_UID, packageId: 'PKG-BANNER-7', packageName: '首页 Banner · 7 天', slotCode: 'home_banner', priceSnapshot: 399, durationDays: 7, payStatus: 'paid', paidAmount: 399, refundedAmount: 0, refundableAmount: 399, paidAt: '2026-11-06T10:00:00+08:00', frozen: 399 },
                { id: 'ORD20261109006', adId: 'AD20261109006', uid: DEMO_UID, packageId: 'PKG-FEED-7', packageName: '信息流 · 7 天', slotCode: 'feed_video', priceSnapshot: 199, durationDays: 7, payStatus: 'paid', paidAmount: 199, refundedAmount: 0, refundableAmount: 80, paidAt: '2026-11-01T08:00:00+08:00', frozen: 199 },
                { id: 'ORD20261109007', adId: 'AD20261109007', uid: DEMO_UID, packageId: 'PKG-FEED-7', packageName: '信息流 · 7 天', slotCode: 'feed_video', priceSnapshot: 199, durationDays: 7, payStatus: 'paid', paidAmount: 199, refundedAmount: 0, refundableAmount: 90, paidAt: '2026-11-03T09:00:00+08:00', frozen: 199, refundTicketId: 'RF20261109001' },
                { id: 'ORD20261109008', adId: 'AD20261109008', uid: DEMO_UID, packageId: 'PKG-FEED-30', packageName: '信息流 · 30 天', slotCode: 'feed_video', priceSnapshot: 699, durationDays: 30, payStatus: 'paid', paidAmount: 699, refundedAmount: 0, refundableAmount: 0, paidAt: '2026-10-01T10:00:00+08:00', frozen: 0 },
                { id: 'ORD20261109009', adId: 'AD20261109009', uid: DEMO_UID, packageId: 'PKG-FEED-30', packageName: '信息流 · 30 天', slotCode: 'feed_video', priceSnapshot: 699, durationDays: 30, payStatus: 'paid', paidAmount: 699, refundedAmount: 0, refundableAmount: 540, paidAt: '2026-11-18T09:10:00+08:00', frozen: 699 }
            ],
            targeting: defaultTargeting(),
            freqCaps: defaultFreqCaps(),
            rbac: defaultRbac(),
            rbacRevision: 2,
            notices: noticeCatalogFor(DEMO_UID, {
                payOkAd: 'AD20260315002', payOkOrder: 'ORD20260315001',
                deliverAd: 'AD20261109001',
                reviewAd: 'AD20261109004',
                rejectAd: 'AD202603113',
                expireAd: 'AD20261109004',
                pauseAd: 'AD20261109009',
                refundAd: 'AD20261109007', refundOrder: 'ORD20261109007',
                endedAd: 'AD20261109008',
                removedAd: 'AD20261109006'
            }),
            refunds: [
                {
                    id: 'RF20261109001',
                    orderId: 'ORD20261109007',
                    adId: 'AD20261109007',
                    uid: DEMO_UID,
                    amount: 90.55,
                    reason: '活动临时取消，剩余天数暂不投放，申请按规则退回可退金额。',
                    status: 'pending',
                    formulaText: '实付 199 × (4÷7) × (1-5%)',
                    consumedDays: 3,
                    remainingDays: 4,
                    durationDays: 7,
                    createdAt: '2026-11-08T16:00:00+08:00'
                }
            ],
            reconcileLogs: [],
            slots: SLOTS.slice(),
            ads: [
                {
                    id: 'AD20260318001',
                    name: 'Creator Pro 春季推广',
                    source: 'platform',
                    advertiserUid: 'PLATFORM',
                    type: '品牌曝光',
                    slotCode: 'home_banner',
                    title: '升级 Creator Pro',
                    copy: '解锁高级数据与优先推流，限时 8 折',
                    materialUrl: 'https://picsum.photos/seed/ad-banner-pro/2400/300',
                    materialType: 'image',
                    materials: [
                        { type: 'image', role: 'web_banner', url: 'https://picsum.photos/seed/ad-banner-pro/2400/300' },
                        { type: 'image', role: 'h5_chip', url: 'https://picsum.photos/seed/ad-banner-pro-chip/168/84' },
                        { type: 'image', role: 'h5_popup', url: 'https://picsum.photos/seed/ad-banner-pro-pop/840/1120' }
                    ],
                    landingType: 'activity',
                    landingUrl: 'pages-web/settings-subscription.html',
                    startAt: '2026-03-18T00:00:00+08:00',
                    endAt: '2026-04-18T23:59:00+08:00',
                    audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                    budgetTotal: 0,
                    budgetDaily: 0,
                    billing: 'fixed',
                    payStatus: 'none',
                    auditStatus: 'approved',
                    deliveryStatus: 'delivering',
                    contentVersion: 1,
                    versions: [],
                    rejectReason: '',
                    priority: 10,
                    stats: { impressions: 48200, clicks: 1928, spend: 0, conversions: 86 },
                    createdAt: '2026-03-10T10:00:00+08:00',
                    auditLog: [{ at: '2026-03-10T11:00:00+08:00', by: '运营·Mia', action: '审核通过', note: '平台自营' }]
                },
                {
                    id: 'AD20260315002',
                    name: '爵士直播引流',
                    source: 'user',
                    advertiserUid: DEMO_UID,
                    type: '直播引流',
                    slotCode: 'feed_video',
                    title: '今晚即兴爵士直播',
                    copy: '点击预约提醒，进房领 USDT 红包',
                    materialUrl: 'https://picsum.photos/seed/ad-jazz-feed/720/1280',
                    materialType: 'image',
                    landingType: 'live',
                    landingUrl: 'live-detail.html',
                    startAt: '2026-03-20T21:00:00+08:00',
                    endAt: '2026-03-27T23:59:00+08:00',
                    audience: { regions: ['日本', '新加坡'], langs: ['zh-CN', 'en'], minAge: 18 },
                    budgetTotal: 500,
                    budgetDaily: 80,
                    billing: 'cpm',
                    payStatus: 'paid',
                    auditStatus: 'pending_review',
                    deliveryStatus: 'pending_start',
                    orderId: 'ORD20260315001',
                    packageId: 'PKG-FEED-7',
                    packageName: '信息流 · 7 天',
                    priceUsdt: 199,
                    contentVersion: 1,
                    versions: [],
                    rejectReason: '',
                    priority: 5,
                    stats: { impressions: 0, clicks: 0, spend: 0, conversions: 0 },
                    createdAt: '2026-03-17T14:22:00+08:00',
                    auditLog: []
                },
                {
                    id: 'AD20260312003',
                    name: '摄影课程按篇推广',
                    source: 'user',
                    advertiserUid: DEMO_UID,
                    type: '应用推广',
                    slotCode: 'feed_video',
                    title: '胶片人像课限时 5 折',
                    copy: '18 节实战课，支持 USDT 支付',
                    materialUrl: 'https://picsum.photos/seed/ad-photo-course/720/1280',
                    materialType: 'image',
                    landingType: 'profile',
                    landingUrl: 'creator-profile.html',
                    startAt: '2026-03-01T00:00:00+08:00',
                    endAt: '2026-03-31T23:59:00+08:00',
                    audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                    budgetTotal: 200,
                    budgetDaily: 30,
                    billing: 'cpc',
                    payStatus: 'paid',
                    auditStatus: 'rejected',
                    deliveryStatus: 'pending_start',
                    orderId: 'ORD20260312001',
                    packageId: 'PKG-FEED-7',
                    priceUsdt: 199,
                    contentVersion: 2,
                    versions: [{ version: 2, at: '2026-03-13T10:00:00+08:00', fields: ['materialUrl'], auditStatus: 'rejected' }],
                    rejectReason: '素材含未授权人像，请替换为自有版权图片后重新提交。',
                    priority: 3,
                    stats: { impressions: 0, clicks: 0, spend: 0, conversions: 0 },
                    createdAt: '2026-03-12T09:10:00+08:00',
                    auditLog: [{ at: '2026-03-13T16:40:00+08:00', by: '审核·Ken', action: '审核拒绝', note: '素材含未授权人像' }]
                },
                {
                    id: 'AD20260228004',
                    name: '钱包充值活动',
                    source: 'user',
                    advertiserUid: DEMO_UID,
                    type: '品牌曝光',
                    slotCode: 'feed_video',
                    title: '充值满 100 送 5 U',
                    copy: '活动详情见钱包页，数量有限',
                    materialUrl: 'https://picsum.photos/seed/ad-wallet/720/1280',
                    materialType: 'image',
                    landingType: 'wallet',
                    landingUrl: 'wallet.html',
                    startAt: '2026-02-28T00:00:00+08:00',
                    endAt: '2026-03-15T23:59:00+08:00',
                    audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                    budgetTotal: 300,
                    budgetDaily: 50,
                    billing: 'cpm',
                    payStatus: 'paid',
                    auditStatus: 'approved',
                    deliveryStatus: 'ended',
                    orderId: 'ORD20260225001',
                    packageId: 'PKG-FEED-30',
                    priceUsdt: 699,
                    contentVersion: 1,
                    versions: [],
                    rejectReason: '',
                    priority: 4,
                    stats: { impressions: 120400, clicks: 3612, spend: 298.6, conversions: 412 },
                    createdAt: '2026-02-25T11:00:00+08:00',
                    auditLog: [{ at: '2026-02-26T09:00:00+08:00', by: '审核·Ken', action: '审核通过', note: '' }]
                },
                {
                    id: 'AD20261109001',
                    name: '玻尿酸修护精华',
                    source: 'user',
                    advertiserUid: DEMO_UID,
                    type: '品牌曝光',
                    slotCode: 'feed_video',
                    title: '玻尿酸修护精华',
                    copy: '深层补水 · 修护屏障，点击查看活动详情',
                    brandLogoUrl: 'https://images.unsplash.com/photo-1620916562616-fb8c11a6f5d6?auto=format&fit=crop&w=200&h=200&q=80',
                    materialUrl: '../assets/ads/ad-banner-serum-ha.jpg',
                    materialType: 'image',
                    materials: [
                        { type: 'image', url: '../assets/ads/ad-banner-serum-ha.jpg' }
                    ],
                    landingType: 'external',
                    landingUrl: 'https://goodfans.io/campaign/skincare-serum',
                    startAt: '2026-11-01T00:00:00+08:00',
                    endAt: '2026-12-31T23:59:00+08:00',
                    audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                    budgetTotal: 199,
                    budgetDaily: 30,
                    billing: 'package',
                    payStatus: 'paid',
                    auditStatus: 'approved',
                    deliveryStatus: 'delivering',
                    orderId: 'ORD20261109001',
                    packageId: 'PKG-FEED-7',
                    packageName: '信息流 · 7 天',
                    priceUsdt: 199,
                    contentVersion: 1,
                    versions: [],
                    rejectReason: '',
                    priority: 8,
                    stats: { impressions: 12680, clicks: 412, spend: 0, conversions: 28 },
                    createdAt: '2026-11-04T10:05:00+08:00',
                    auditLog: [{ at: '2026-11-04T15:00:00+08:00', by: '审核·Ken', action: '审核通过', note: '测试投放中样例' }]
                },
                {
                    id: 'AD20261110001',
                    name: '夏日创作者激励计划',
                    source: 'user',
                    advertiserUid: DEMO_UID,
                    type: '活动推广',
                    slotCode: 'feed_video',
                    title: '夏日创作者激励计划',
                    copy: '报名即领流量券 · 点击查看活动详情（外链打开系统浏览器）',
                    brandLogoUrl: 'https://picsum.photos/seed/ad-brand-logo-summer/200/200',
                    materialUrl: 'https://picsum.photos/seed/ad-summer-feed/720/1280',
                    materialType: 'image',
                    materials: [
                        { type: 'image', url: 'https://picsum.photos/seed/ad-summer-feed/720/1280' },
                        { type: 'image', url: 'https://picsum.photos/seed/ad-summer-feed-b/720/1280' }
                    ],
                    landingType: 'external',
                    landingUrl: 'https://goodfans.io/campaign/summer-boost',
                    startAt: '2026-11-01T00:00:00+08:00',
                    endAt: '2026-12-31T23:59:00+08:00',
                    audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                    budgetTotal: 199,
                    budgetDaily: 30,
                    billing: 'package',
                    payStatus: 'paid',
                    auditStatus: 'approved',
                    deliveryStatus: 'delivering',
                    orderId: 'ORD20261110001',
                    packageId: 'PKG-FEED-7',
                    packageName: '信息流 · 7 天',
                    priceUsdt: 199,
                    contentVersion: 1,
                    versions: [],
                    rejectReason: '',
                    priority: 9,
                    stats: { impressions: 4210, clicks: 188, spend: 0, conversions: 14 },
                    createdAt: '2026-11-05T09:00:00+08:00',
                    auditLog: [{ at: '2026-11-05T12:00:00+08:00', by: '审核·Ken', action: '审核通过', note: '外链信息流样例' }]
                },
                {
                    id: 'AD20261110002',
                    name: '爵士夜场 · 直播预告',
                    source: 'user',
                    advertiserUid: DEMO_UID,
                    type: '直播引流',
                    slotCode: 'feed_video',
                    title: '今晚 21:00 开播',
                    copy: '爵士夜场彩排直击 · 点详情进主播主页围观',
                    brandLogoUrl: 'https://picsum.photos/seed/ad-brand-logo-jazz/200/200',
                    materialUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
                    materialType: 'video',
                    materials: [
                        {
                            type: 'video',
                            url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
                            poster: 'https://picsum.photos/seed/ad-jazz-live-nov/720/1280'
                        }
                    ],
                    landingType: 'creator',
                    landingUrl: 'creator-profile.html',
                    startAt: '2026-11-01T00:00:00+08:00',
                    endAt: '2026-12-31T23:59:00+08:00',
                    audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                    budgetTotal: 25,
                    budgetDaily: 50,
                    billing: 'package',
                    payStatus: 'paid',
                    auditStatus: 'approved',
                    deliveryStatus: 'delivering',
                    orderId: 'ORD20261110002',
                    packageId: 'PKG-FEED-14',
                    packageName: '信息流 · 14 天',
                    priceUsdt: 349,
                    contentVersion: 1,
                    versions: [],
                    rejectReason: '',
                    priority: 8,
                    stats: { impressions: 9800, clicks: 520, spend: 0, conversions: 41 },
                    createdAt: '2026-11-06T14:00:00+08:00',
                    auditLog: [{ at: '2026-11-06T18:00:00+08:00', by: '审核·Ken', action: '审核通过', note: '直播引流信息流样例' }]
                },
                {
                    id: 'AD20261110003',
                    name: '旅拍器材种草清单',
                    source: 'user',
                    advertiserUid: DEMO_UID,
                    type: '品牌曝光',
                    slotCode: 'feed_video',
                    title: '轻便机身 · 夜景也清晰',
                    copy: '旅拍党本周种草清单已更新，点详情看完整图文',
                    brandLogoUrl: 'https://picsum.photos/seed/ad-brand-logo-lens/200/200',
                    materialUrl: 'https://picsum.photos/seed/ad-lens-gear/720/1280',
                    materialType: 'image',
                    materials: [
                        { type: 'image', url: 'https://picsum.photos/seed/ad-lens-gear/720/1280' }
                    ],
                    landingType: 'external',
                    landingUrl: 'https://goodfans.io/campaign/lens-gear',
                    startAt: '2026-11-01T00:00:00+08:00',
                    endAt: '2026-12-31T23:59:00+08:00',
                    audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                    budgetTotal: 199,
                    budgetDaily: 30,
                    billing: 'package',
                    payStatus: 'paid',
                    auditStatus: 'approved',
                    deliveryStatus: 'delivering',
                    orderId: 'ORD20261110003',
                    packageId: 'PKG-FEED-7',
                    packageName: '信息流 · 7 天',
                    priceUsdt: 199,
                    contentVersion: 1,
                    versions: [],
                    rejectReason: '',
                    priority: 7,
                    stats: { impressions: 6100, clicks: 240, spend: 0, conversions: 19 },
                    createdAt: '2026-11-07T11:00:00+08:00',
                    auditLog: [{ at: '2026-11-07T16:00:00+08:00', by: '审核·Ken', action: '审核通过', note: '图文种草信息流样例' }]
                },
                {
                    id: 'AD20261109002',
                    name: '玻尿酸修护精华 Banner',
                    source: 'user',
                    advertiserUid: DEMO_UID,
                    type: '品牌曝光',
                    slotCode: 'home_banner',
                    title: '玻尿酸修护精华',
                    copy: '玻尿酸修护精华（Banner 位仅展示标题与素材图）',
                    brandLogoUrl: 'https://images.unsplash.com/photo-1620916562616-fb8c11a6f5d6?auto=format&fit=crop&w=200&h=200&q=80',
                    materialUrl: '../assets/ads/ad-banner-serum-ha.jpg',
                    materialType: 'image',
                    materials: [
                        { type: 'image', role: 'web_banner', url: '../assets/ads/ad-banner-serum-ha.jpg' },
                        { type: 'image', role: 'h5_chip', url: 'https://picsum.photos/seed/ad-banner-serum-chip/168/84' },
                        { type: 'image', role: 'h5_popup', url: 'https://picsum.photos/seed/ad-banner-serum-pop/840/1120' }
                    ],
                    landingType: 'external',
                    landingUrl: 'https://goodfans.io/campaign/skincare-serum',
                    startAt: '2026-11-01T00:00:00+08:00',
                    endAt: '2026-12-31T23:59:00+08:00',
                    audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                    budgetTotal: 399,
                    budgetDaily: 60,
                    billing: 'package',
                    payStatus: 'paid',
                    auditStatus: 'approved',
                    deliveryStatus: 'delivering',
                    pausedAt: '',
                    pauseReason: '',
                    orderId: 'ORD20261109002',
                    packageId: 'PKG-BANNER-7',
                    packageName: '首页 Banner · 7 天',
                    priceUsdt: 399,
                    contentTags: ['美妆', '护肤', '种草', '品牌'],
                    contentVersion: 1,
                    versions: [],
                    rejectReason: '',
                    priority: 7,
                    stats: { impressions: 8420, clicks: 196, spend: 0, conversions: 11 },
                    createdAt: '2026-11-02T11:10:00+08:00',
                    auditLog: [{ at: '2026-11-02T16:20:00+08:00', by: '审核·Ken', action: '审核通过', note: '护肤 Banner 样例' }]
                },
                {
                    id: 'AD20261109004',
                    name: '周末电竞公开赛引流',
                    source: 'user',
                    advertiserUid: DEMO_UID,
                    type: '直播引流',
                    slotCode: 'feed_video',
                    title: '周末电竞公开赛',
                    copy: '报名观赛赢周边，点详情进主播主页',
                    materialUrl: 'https://picsum.photos/seed/ad-review-nov/720/1280',
                    materialType: 'image',
                    landingType: 'creator',
                    landingUrl: 'creator-profile.html',
                    startAt: '2026-12-10T00:00:00+08:00',
                    endAt: '2026-12-24T23:59:00+08:00',
                    audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                    budgetTotal: 25,
                    budgetDaily: 25,
                    billing: 'fixed',
                    payStatus: 'paid',
                    auditStatus: 'pending_review',
                    deliveryStatus: 'pending_start',
                    orderId: 'ORD20261109004',
                    packageId: 'PKG-FEED-14',
                    packageName: '信息流 · 14 天',
                    priceUsdt: 349,
                    contentVersion: 1,
                    versions: [],
                    rejectReason: '',
                    priority: 6,
                    stats: { impressions: 0, clicks: 0, spend: 0, conversions: 0 },
                    createdAt: '2026-11-07T12:05:00+08:00',
                    auditLog: []
                },
                {
                    id: 'AD20261109005',
                    name: '双十一会员日 Banner',
                    source: 'user',
                    advertiserUid: DEMO_UID,
                    type: '品牌曝光',
                    slotCode: 'home_banner',
                    title: '会员日专属礼遇',
                    copy: '',
                    materialUrl: 'https://picsum.photos/seed/ad-pending-nov/1200/675',
                    materialType: 'image',
                    landingType: 'external',
                    landingUrl: 'https://goodfans.io/campaign/pending-start',
                    startAt: '2026-12-05T00:00:00+08:00',
                    endAt: '2026-12-12T23:59:00+08:00',
                    audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                    budgetTotal: 399,
                    budgetDaily: 60,
                    billing: 'fixed',
                    payStatus: 'paid',
                    auditStatus: 'approved',
                    deliveryStatus: 'pending_start',
                    orderId: 'ORD20261109005',
                    packageId: 'PKG-BANNER-7',
                    packageName: '首页 Banner · 7 天',
                    priceUsdt: 399,
                    contentVersion: 1,
                    versions: [],
                    rejectReason: '',
                    priority: 5,
                    stats: { impressions: 0, clicks: 0, spend: 0, conversions: 0 },
                    createdAt: '2026-11-06T10:10:00+08:00',
                    auditLog: [{ at: '2026-11-06T18:00:00+08:00', by: '审核·Ken', action: '审核通过', note: '待开始样例' }]
                },
                {
                    id: 'AD20261109006',
                    name: '秋季穿搭灵感合集',
                    source: 'user',
                    advertiserUid: DEMO_UID,
                    type: '品牌曝光',
                    slotCode: 'feed_video',
                    title: '秋季穿搭灵感',
                    copy: '本季流行色与搭配公式一次看懂',
                    materialUrl: 'https://picsum.photos/seed/ad-removed-nov/720/1280',
                    materialType: 'image',
                    landingType: 'external',
                    landingUrl: 'https://goodfans.io/campaign/removed',
                    startAt: '2026-11-01T00:00:00+08:00',
                    endAt: '2026-11-08T23:59:00+08:00',
                    audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                    budgetTotal: 199,
                    budgetDaily: 30,
                    billing: 'fixed',
                    payStatus: 'paid',
                    auditStatus: 'approved',
                    deliveryStatus: 'removed',
                    removedAt: '2026-11-07T11:00:00+08:00',
                    removedBy: 'user',
                    removedFeeAction: 'user',
                    removedReason: '用户主动下架',
                    orderId: 'ORD20261109006',
                    packageId: 'PKG-FEED-7',
                    packageName: '信息流 · 7 天',
                    priceUsdt: 199,
                    contentVersion: 1,
                    versions: [],
                    rejectReason: '',
                    priority: 3,
                    stats: { impressions: 5200, clicks: 140, spend: 0, conversions: 9 },
                    createdAt: '2026-11-01T08:10:00+08:00',
                    auditLog: [{ at: '2026-11-01T12:00:00+08:00', by: '审核·Ken', action: '审核通过', note: '下架样例' }]
                },
                {
                    id: 'AD20261109007',
                    name: '咖啡馆联名杯套装',
                    source: 'user',
                    advertiserUid: DEMO_UID,
                    type: '品牌曝光',
                    slotCode: 'feed_video',
                    title: '联名杯套装开售',
                    copy: '限量联名周边，点击查看购买页',
                    materialUrl: 'https://picsum.photos/seed/ad-refund-nov/720/1280',
                    materialType: 'image',
                    landingType: 'external',
                    landingUrl: 'https://goodfans.io/campaign/refund',
                    startAt: '2026-11-03T00:00:00+08:00',
                    endAt: '2026-11-10T23:59:00+08:00',
                    audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                    budgetTotal: 199,
                    budgetDaily: 30,
                    billing: 'fixed',
                    payStatus: 'paid',
                    auditStatus: 'approved',
                    deliveryStatus: 'paused',
                    pausedAt: '2026-11-08T10:00:00+08:00',
                    pauseReason: '申请退款前暂停',
                    orderId: 'ORD20261109007',
                    packageId: 'PKG-FEED-7',
                    packageName: '信息流 · 7 天',
                    priceUsdt: 199,
                    contentVersion: 1,
                    versions: [],
                    rejectReason: '',
                    priority: 4,
                    stats: { impressions: 6100, clicks: 180, spend: 0, conversions: 12 },
                    createdAt: '2026-11-03T09:10:00+08:00',
                    auditLog: [{ at: '2026-11-03T14:00:00+08:00', by: '审核·Ken', action: '审核通过', note: '退款待审样例' }]
                },
                {
                    id: 'AD20261109008',
                    name: '国庆出行攻略合集',
                    source: 'user',
                    advertiserUid: DEMO_UID,
                    type: '品牌曝光',
                    slotCode: 'feed_video',
                    title: '国庆出行攻略',
                    copy: '热门目的地与行李清单已整理好',
                    materialUrl: 'https://picsum.photos/seed/ad-ended-nov/720/1280',
                    materialType: 'image',
                    landingType: 'external',
                    landingUrl: 'https://goodfans.io/campaign/ended',
                    startAt: '2026-10-01T00:00:00+08:00',
                    endAt: '2026-10-31T23:59:00+08:00',
                    audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                    budgetTotal: 699,
                    budgetDaily: 25,
                    billing: 'fixed',
                    payStatus: 'paid',
                    auditStatus: 'approved',
                    deliveryStatus: 'ended',
                    orderId: 'ORD20261109008',
                    packageId: 'PKG-FEED-30',
                    packageName: '信息流 · 30 天',
                    priceUsdt: 699,
                    contentVersion: 1,
                    versions: [],
                    rejectReason: '',
                    priority: 2,
                    stats: { impressions: 88000, clicks: 2400, spend: 699, conversions: 310 },
                    createdAt: '2026-09-28T10:00:00+08:00',
                    auditLog: [{ at: '2026-09-29T11:00:00+08:00', by: '审核·Ken', action: '审核通过', note: '已结束样例' }]
                },
                {
                    /* 已暂停样例（无退款锁）：底栏应为 数据、恢复、修改、申请退款 */
                    id: 'AD20261109009',
                    name: '冬季护肤礼盒预售',
                    source: 'user',
                    advertiserUid: DEMO_UID,
                    type: '品牌曝光',
                    slotCode: 'feed_video',
                    title: '冬季护肤礼盒预售',
                    copy: '限时组合价，点击查看套装详情',
                    materialUrl: 'https://picsum.photos/seed/ad-paused-clean/720/1280',
                    materialType: 'image',
                    landingType: 'external',
                    landingUrl: 'https://goodfans.io/campaign/winter-kit',
                    startAt: '2026-11-20T00:00:00+08:00',
                    endAt: '2026-12-20T23:59:00+08:00',
                    audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                    budgetTotal: 199,
                    budgetDaily: 20,
                    billing: 'fixed',
                    payStatus: 'paid',
                    auditStatus: 'approved',
                    deliveryStatus: 'paused',
                    pausedAt: '2026-11-25T15:00:00+08:00',
                    pauseReason: '临时调整素材',
                    orderId: 'ORD20261109009',
                    packageId: 'PKG-FEED-30',
                    packageName: '信息流 · 30 天',
                    priceUsdt: 699,
                    contentVersion: 1,
                    versions: [],
                    rejectReason: '',
                    priority: 4,
                    stats: { impressions: 4200, clicks: 96, spend: 0, conversions: 8 },
                    createdAt: '2026-11-18T09:00:00+08:00',
                    auditLog: [{ at: '2026-11-18T14:00:00+08:00', by: '审核·Ken', action: '审核通过', note: '已暂停样例（可退款）' }]
                }
            ].concat(syntheticAds()),
            finance: [
                { id: 'FIN-R001', uid: DEMO_UID, type: 'recharge', amount: 2000, status: 'success', at: '2026-03-01T10:00:00+08:00', orderNo: 'RC20260301001' },
                { id: 'FIN-F001', uid: DEMO_UID, type: 'freeze', amount: 199, status: 'success', at: '2026-03-17T14:25:00+08:00', orderNo: 'ORD20260315001' },
                { id: 'FIN-S001', uid: DEMO_UID, type: 'spend', amount: 298.6, status: 'success', at: '2026-03-15T23:59:00+08:00', orderNo: 'AD20260228004' },
                { id: 'FIN-F011', uid: DEMO_UID, type: 'freeze', amount: 199, status: 'success', at: '2026-11-04T10:00:00+08:00', orderNo: 'ORD20261109001' },
                { id: 'FIN-F012', uid: DEMO_UID, type: 'freeze', amount: 399, status: 'success', at: '2026-11-02T11:00:00+08:00', orderNo: 'ORD20261109002' },
                { id: 'FIN-F013', uid: DEMO_UID, type: 'freeze', amount: 349, status: 'success', at: '2026-11-07T12:00:00+08:00', orderNo: 'ORD20261109004' },
                { id: 'FIN-F014', uid: DEMO_UID, type: 'freeze', amount: 399, status: 'success', at: '2026-11-06T10:00:00+08:00', orderNo: 'ORD20261109005' },
                { id: 'FIN-F015', uid: DEMO_UID, type: 'freeze', amount: 199, status: 'success', at: '2026-11-01T08:00:00+08:00', orderNo: 'ORD20261109006' },
                { id: 'FIN-F016', uid: DEMO_UID, type: 'freeze', amount: 199, status: 'success', at: '2026-11-03T09:00:00+08:00', orderNo: 'ORD20261109007' }
            ].concat(syntheticFinance()),
            risk: [
                { id: 'RK-001', type: 'report', adId: 'AD20260318001', uid: 'U883311', reason: '频繁出现', at: '2026-03-18T08:12:00+08:00', status: 'open' },
                { id: 'RK-002', type: 'abnormal_click', adId: 'AD20260228004', detail: '短时点击率异常偏高', at: '2026-03-10T02:00:00+08:00', status: 'reviewed' }
            ].concat(syntheticRisk()),
            demoCatalogVersion: DEMO_CATALOG_VERSION,
            demoPackageModelVersion: DEMO_PACKAGE_MODEL_VERSION,
            demoHomeAdShowcaseVersion: DEMO_HOME_AD_SHOWCASE_VERSION,
            demoDetailBtnMatrixVersion: DEMO_DETAIL_BTN_MATRIX_VERSION,
            opLogs: []
        };
    }

    function normalizeAd(ad) {
        if (!ad) return ad;
        if (ad.deliveryStatus === 'active') ad.deliveryStatus = 'delivering';
        if (ad.deliveryStatus === 'pending') ad.deliveryStatus = 'pending_start';
        if (ad.auditStatus === 'rejected') ad.auditStatus = 'rejected';
        if (ad.auditStatus !== 'rejected') ad.rejectReason = '';
        if (!ad.contentVersion) ad.contentVersion = 1;
        if (!ad.versions) ad.versions = [];
        if (!ad.createdAt) ad.createdAt = new Date().toISOString();
        return ad;
    }

    /** 保证首页 Banner + 信息流能看到投放中样例（每次 bump 版本强制刷新到 delivering） */
    function applyHomeAdShowcaseMigration(data) {
        if (!data || (data.demoHomeAdShowcaseVersion || 0) >= DEMO_HOME_AD_SHOWCASE_VERSION) return data;
        var byId = {};
        (data.ads || []).forEach(function (a) { byId[a.id] = a; });
        function forceDelivering(ad) {
            if (!ad) return;
            ad.userDeleted = false;
            ad.auditStatus = 'approved';
            ad.payStatus = 'paid';
            ad.deliveryStatus = 'delivering';
            ad.startAt = '2026-11-01T00:00:00+08:00';
            ad.endAt = '2026-12-31T23:59:00+08:00';
            ad.pausedAt = '';
            ad.pauseReason = '';
            ad.removedReason = '';
            ad.removedAt = '';
            ad.removedBy = '';
        }
        var feed = byId.AD20261109001;
        if (feed) {
            forceDelivering(feed);
            feed.slotCode = 'feed_video';
            feed.name = '玻尿酸修护精华';
            feed.title = '玻尿酸修护精华';
            delete feed.advertiserName;
            feed.copy = '深层补水 · 修护屏障，点击查看活动详情';
            feed.brandLogoUrl = 'https://images.unsplash.com/photo-1620916562616-fb8c11a6f5d6?auto=format&fit=crop&w=200&h=200&q=80';
            feed.materialType = 'image';
            feed.materialUrl = '../assets/ads/ad-banner-serum-ha.jpg';
            feed.materials = [
                { type: 'image', url: '../assets/ads/ad-banner-serum-ha.jpg' }
            ];
            feed.landingType = 'external';
            feed.landingUrl = 'https://goodfans.io/campaign/skincare-serum';
            feed.contentTags = ['美妆', '护肤', '种草', '品牌'];
        }
        /* 演示广告名称改为正常投放文案，勿用「待支付/投放中」等状态当名称 */
        var nameMap = {
            AD20261110001: { name: '夏日创作者激励计划', title: '夏日创作者激励计划' },
            AD20261110002: { name: '爵士夜场 · 直播预告', title: '今晚 21:00 开播' },
            AD20261110003: { name: '旅拍器材种草清单', title: '轻便机身 · 夜景也清晰' },
            AD20261109003: { name: '新品耳机试听会推广', title: '新品耳机线下试听', copy: '本周末门店试听，限量礼包先到先得' },
            AD20261109004: { name: '周末电竞公开赛引流', title: '周末电竞公开赛', copy: '报名观赛赢周边，点详情进主播主页' },
            AD20261109005: { name: '双十一会员日 Banner', title: '会员日专属礼遇' },
            AD20261109006: { name: '秋季穿搭灵感合集', title: '秋季穿搭灵感', copy: '本季流行色与搭配公式一次看懂' },
            AD20261109007: { name: '咖啡馆联名杯套装', title: '联名杯套装开售', copy: '限量联名周边，点击查看购买页' },
            AD20261109008: { name: '国庆出行攻略合集', title: '国庆出行攻略', copy: '热门目的地与行李清单已整理好' }
        };
        Object.keys(nameMap).forEach(function (id) {
            var ad = byId[id];
            var patch = nameMap[id];
            if (!ad || !patch) return;
            ad.name = patch.name;
            if (patch.title) ad.title = patch.title;
            if (patch.copy) ad.copy = patch.copy;
        });
        data.advertisers = data.advertisers || [];
        var demoAdv = data.advertisers.filter(function (a) { return a.uid === DEMO_UID; })[0];
        if (!demoAdv) {
            data.advertisers.push({
                uid: DEMO_UID,
                accountStatus: 'approved',
                applyAt: '2026-11-01T10:00:00+08:00',
                companyName: '星海互动传媒',
                contact: 'ads@xinghai.demo',
                rejectReason: '',
                violationCount: 0,
                totalRecharge: 5000,
                totalSpend: 897.6
            });
        } else if (!demoAdv.companyName) {
            demoAdv.companyName = '星海互动传媒';
        }
        /* 补充多条投放中信息流，供 WEB 竖滑每隔几条插入 */
        var extraFeed = (seed().ads || []).filter(function (a) {
            return a.id === 'AD20261110001' || a.id === 'AD20261110002' || a.id === 'AD20261110003';
        });
        data.ads = data.ads || [];
        extraFeed.forEach(function (tpl) {
            if (byId[tpl.id]) {
                Object.assign(byId[tpl.id], {
                    slotCode: 'feed_video',
                    auditStatus: 'approved',
                    payStatus: 'paid',
                    deliveryStatus: 'delivering',
                    startAt: tpl.startAt,
                    endAt: tpl.endAt,
                    name: tpl.name,
                    title: tpl.title,
                    copy: tpl.copy,
                    brandLogoUrl: tpl.brandLogoUrl,
                    materialUrl: tpl.materialUrl,
                    materialType: tpl.materialType,
                    materials: tpl.materials,
                    landingType: tpl.landingType,
                    landingUrl: tpl.landingUrl,
                    packageId: tpl.packageId,
                    packageName: tpl.packageName,
                    priceUsdt: tpl.priceUsdt,
                    pausedAt: '',
                    pauseReason: '',
                    removedReason: '',
                    removedAt: '',
                    removedBy: '',
                    userDeleted: false
                });
            } else {
                data.ads.push(JSON.parse(JSON.stringify(tpl)));
            }
        });
        data.orders = data.orders || [];
        var ordIds = {};
        data.orders.forEach(function (o) { ordIds[o.id] = 1; });
        [
            { id: 'ORD20261110001', adId: 'AD20261110001', packageId: 'PKG-FEED-7', packageName: '信息流 · 7 天', priceSnapshot: 199, durationDays: 7, paidAt: '2026-11-05T09:05:00+08:00' },
            { id: 'ORD20261110002', adId: 'AD20261110002', packageId: 'PKG-FEED-14', packageName: '信息流 · 14 天', priceSnapshot: 349, durationDays: 14, paidAt: '2026-11-06T14:05:00+08:00' },
            { id: 'ORD20261110003', adId: 'AD20261110003', packageId: 'PKG-FEED-7', packageName: '信息流 · 7 天', priceSnapshot: 199, durationDays: 7, paidAt: '2026-11-07T11:05:00+08:00' }
        ].forEach(function (o) {
            if (ordIds[o.id]) return;
            data.orders.push({
                id: o.id,
                adId: o.adId,
                uid: DEMO_UID,
                packageId: o.packageId,
                packageName: o.packageName,
                slotCode: 'feed_video',
                priceSnapshot: o.priceSnapshot,
                durationDays: o.durationDays,
                payStatus: 'paid',
                paidAmount: o.priceSnapshot,
                refundedAmount: 0,
                refundableAmount: o.priceSnapshot,
                paidAt: o.paidAt,
                frozen: o.priceSnapshot
            });
        });
        var banner = byId.AD20261109002;
        if (banner) {
            forceDelivering(banner);
            banner.slotCode = 'home_banner';
            banner.name = '玻尿酸修护精华 Banner';
            banner.title = '玻尿酸修护精华';
            banner.copy = '玻尿酸修护精华（Banner 位仅展示标题与素材图）';
            banner.brandLogoUrl = 'https://images.unsplash.com/photo-1620916562616-fb8c11a6f5d6?auto=format&fit=crop&w=200&h=200&q=80';
            banner.materialUrl = '../assets/ads/ad-banner-serum-ha.jpg';
            banner.materialType = 'image';
            /* 多图轮播：本地首帧 + 补充横幅样例 */
            banner.materials = [
                { type: 'image', role: 'web_banner', url: '../assets/ads/ad-banner-serum-ha.jpg' },
                { type: 'image', role: 'h5_chip', url: 'https://picsum.photos/seed/ad-banner-serum-chip/168/84' },
                { type: 'image', role: 'h5_popup', url: 'https://picsum.photos/seed/ad-banner-serum-pop/840/1120' }
            ];
            banner.landingType = 'external';
            banner.landingUrl = 'https://goodfans.io/campaign/skincare-serum';
            banner.contentTags = ['美妆', '护肤', '种草', '品牌'];
            banner.packageId = 'PKG-BANNER-7';
            banner.packageName = '首页 Banner · 7 天';
            banner.priceUsdt = 399;
            banner.priority = 10;
        }
        var banner2 = byId.AD20261109005;
        if (banner2) {
            forceDelivering(banner2);
            banner2.slotCode = 'home_banner';
            banner2.name = '双十一会员日 Banner';
            banner2.title = '会员日专属礼遇';
            banner2.copy = '首页 Banner 轮播样例 · 会员日礼遇';
            banner2.brandLogoUrl = 'https://picsum.photos/seed/ad-brand-logo-member/200/200';
            banner2.materialUrl = 'https://picsum.photos/seed/ad-banner-member-day/1200/150';
            banner2.materialType = 'image';
            banner2.materials = [
                { type: 'image', role: 'web_banner', url: 'https://picsum.photos/seed/ad-banner-member-day/2400/300' },
                { type: 'image', role: 'h5_chip', url: 'https://picsum.photos/seed/ad-banner-member-chip/168/84' },
                { type: 'image', role: 'h5_popup', url: 'https://picsum.photos/seed/ad-banner-member-pop/840/1120' }
            ];
            banner2.materialUrl = 'https://picsum.photos/seed/ad-banner-member-day/2400/300';
            banner2.landingType = 'external';
            banner2.landingUrl = 'https://goodfans.io/campaign/member-day';
            banner2.contentTags = ['会员', '活动', '品牌'];
            banner2.packageId = 'PKG-BANNER-7';
            banner2.packageName = '首页 Banner · 7 天';
            banner2.priceUsdt = 399;
            banner2.priority = 9;
        }
        var platformBanner = byId.AD20260318001;
        if (platformBanner) {
            forceDelivering(platformBanner);
            platformBanner.slotCode = 'home_banner';
            platformBanner.payStatus = 'none';
            platformBanner.source = 'platform';
        }
        /* v12：取消广告主「待支付」态 — 清理历史 unpaid/failed 用户广告与未付订单 */
        var dropUnpaid = {};
        (data.ads || []).forEach(function (a) {
            if (a && a.source === 'user' && (a.payStatus === 'unpaid' || a.payStatus === 'failed')) {
                dropUnpaid[a.id] = true;
            }
        });
        if (Object.keys(dropUnpaid).length) {
            data.ads = (data.ads || []).filter(function (a) { return !dropUnpaid[a.id]; });
        }
        data.orders = (data.orders || []).filter(function (o) {
            if (!o) return false;
            if (dropUnpaid[o.adId] && (o.payStatus === 'unpaid' || o.payStatus === 'failed' || o.payStatus === 'processing')) {
                return false;
            }
            if (!dropUnpaid[o.adId] && (o.payStatus === 'unpaid' || o.payStatus === 'failed') &&
                !(data.ads || []).some(function (a) { return a.id === o.adId; })) {
                return false;
            }
            return true;
        });

        data.demoHomeAdShowcaseVersion = DEMO_HOME_AD_SHOWCASE_VERSION;
        save(data);
        try { localStorage.removeItem('fl_ad_impressions_v1'); } catch (e) { /* ignore */ }
        try { sessionStorage.removeItem('fl_ad_banner_closed'); } catch (e) { /* ignore */ }
        return data;
    }

    /** 标准套餐目录（天数 + 有效曝光次数一口价） */
    function catalogPackages() {
        return [
            { id: 'PKG-FEED-7', slotCode: 'feed_video', name: '信息流·7天·有效曝光次数100次', durationDays: 7, effectiveImpressions: 100, priceUsdt: 10, enabled: true, version: 2 },
            { id: 'PKG-FEED-14', slotCode: 'feed_video', name: '信息流·14天·有效曝光次数300次', durationDays: 14, effectiveImpressions: 300, priceUsdt: 25, enabled: true, version: 2 },
            { id: 'PKG-FEED-30', slotCode: 'feed_video', name: '信息流·30天·有效曝光次数1000次', durationDays: 30, effectiveImpressions: 1000, priceUsdt: 69, enabled: true, version: 2 },
            { id: 'PKG-BANNER-7', slotCode: 'home_banner', name: '首页Banner·7天·有效曝光次数500次', durationDays: 7, effectiveImpressions: 500, priceUsdt: 39, enabled: true, version: 2 },
            { id: 'PKG-BANNER-30', slotCode: 'home_banner', name: '首页Banner·30天·有效曝光次数2000次', durationDays: 30, effectiveImpressions: 2000, priceUsdt: 119, enabled: true, version: 2 },
            { id: 'PKG-LIVE-7', slotCode: 'live_room', name: '直播间·7天·有效曝光次数200次', durationDays: 7, effectiveImpressions: 200, priceUsdt: 49, enabled: true, version: 2 },
            { id: 'PKG-LIVE-30', slotCode: 'live_room', name: '直播间·30天·有效曝光次数800次', durationDays: 30, effectiveImpressions: 800, priceUsdt: 149, enabled: false, version: 2 }
        ];
    }

    /** 旧演示广告补齐套餐 / 排期；v2 起同步有效曝光字段 */
    function applyPackageModelMigration(data) {
        if (!data || (data.demoPackageModelVersion || 0) >= DEMO_PACKAGE_MODEL_VERSION) return data;
        var catalog = catalogPackages();
        var catalogById = {};
        catalog.forEach(function (p) { catalogById[p.id] = p; });
        /* 用标准目录覆盖同 ID 套餐，保留运营自定义额外套餐 */
        var merged = [];
        var seen = {};
        catalog.forEach(function (p) {
            merged.push(Object.assign({}, p));
            seen[p.id] = 1;
        });
        (data.packages || []).forEach(function (p) {
            if (!p || !p.id || seen[p.id]) return;
            if (p.effectiveImpressions == null) p.effectiveImpressions = Math.max(50, (Number(p.durationDays) || 7) * 20);
            if (p.name && p.name.indexOf('有效曝光') < 0) {
                var slotShort = p.slotCode === 'home_banner' ? '首页Banner' : (p.slotCode === 'live_room' ? '直播间' : '信息流');
                p.name = slotShort + '·' + (p.durationDays || 7) + '天·有效曝光次数' + p.effectiveImpressions + '次';
            }
            merged.push(p);
            seen[p.id] = 1;
        });
        data.packages = merged;

        var pkgs = data.packages || [];
        var pkgById = {};
        var pkgBySlot = {};
        pkgs.forEach(function (p) {
            pkgById[p.id] = p;
            if (p.enabled !== false && !pkgBySlot[p.slotCode]) pkgBySlot[p.slotCode] = p;
        });
        var ordersByAd = {};
        (data.orders || []).forEach(function (o) {
            if (!o || !o.adId) return;
            if (!ordersByAd[o.adId]) ordersByAd[o.adId] = [];
            ordersByAd[o.adId].push(o);
            if (o.packageId && catalogById[o.packageId]) {
                var cp = catalogById[o.packageId];
                if (o.effectiveImpressions == null) o.effectiveImpressions = cp.effectiveImpressions;
                if (o.packageName && o.packageName.indexOf('有效曝光') < 0) o.packageName = cp.name;
            } else if (o.effectiveImpressions == null) {
                o.effectiveImpressions = Math.max(50, (Number(o.durationDays) || 7) * 20);
            }
        });
        (data.ads || []).forEach(function (ad) {
            var ordList = ordersByAd[ad.id] || [];
            var bestOrd = ordList.filter(function (o) {
                return o.payStatus === 'paid' || o.payStatus === 'partial_refunded' || o.payStatus === 'unpaid';
            })[0] || ordList[0];
            if (bestOrd) {
                if (!ad.packageId && bestOrd.packageId) ad.packageId = bestOrd.packageId;
                if (!ad.packageName && bestOrd.packageName) ad.packageName = bestOrd.packageName;
                if (ad.priceUsdt == null && bestOrd.priceSnapshot != null) ad.priceUsdt = bestOrd.priceSnapshot;
                if (!ad.orderId) ad.orderId = bestOrd.id;
            }
            if (!ad.packageId && ad.slotCode && pkgBySlot[ad.slotCode] && ad.source !== 'platform') {
                var fallback = pkgBySlot[ad.slotCode];
                ad.packageId = fallback.id;
                ad.packageName = fallback.name;
                ad.priceUsdt = fallback.priceUsdt;
            }
            if (ad.packageId && pkgById[ad.packageId]) {
                var pkg = pkgById[ad.packageId];
                ad.packageName = pkg.name;
                if (ad.priceUsdt == null) ad.priceUsdt = pkg.priceUsdt;
                if (ad.effectiveImpressions == null) ad.effectiveImpressions = pkg.effectiveImpressions;
            } else if (ad.effectiveImpressions == null && ad.source !== 'platform') {
                ad.effectiveImpressions = Math.max(50, 100);
            }
            if (ad.auditStatus !== 'rejected') ad.rejectReason = '';
            if (!ad.billing || ad.billing === 'cpm') ad.billing = ad.source === 'platform' ? 'ops' : 'package';
        });
        data.demoPackageModelVersion = DEMO_PACKAGE_MODEL_VERSION;
        save(data);
        return data;
    }

    function load() {
        try {
            var raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) {
                try { localStorage.removeItem(LEGACY_KEY); } catch (e2) {}
                var s = seed();
                save(s);
                return applyDemoAdvParam(applyLiveDemoMigration(applyBatchDemoMigration(applyLandingSourceMigration(applyH5BannerMaterialMigration(applyTest01AdSeedMigration(s))))));
            }
            var data = JSON.parse(raw);
            if (!data.ads || !data.slots) return seed();
            if (!data.packages) data.packages = seed().packages;
            if (!data.advertisers) data.advertisers = seed().advertisers;
            if (!data.orders) data.orders = seed().orders;
            data = ensureExtras(data);
            data.ads.forEach(normalizeAd);
            data = applyDemoQualWalkthroughMigration(data);
            data = mergeDemoRichness(data);
            data = applyPackageModelMigration(data);
            data = applyHomeAdShowcaseMigration(data);
            data = applyAuditConsistencyMigration(data);
            data = applyDetailBtnMatrixMigration(data);
            data = applyAccountScopeMigration(data);
            data = applySlotSpecMigration(data);
            data = applyNoticeCatalogMigration(data);
            return applyDemoAdvParam(applyLiveDemoMigration(applyBatchDemoMigration(applyLandingSourceMigration(applyH5BannerMaterialMigration(applyTest01AdSeedMigration(data))))));
        } catch (e) {
            return seed();
        }
    }

    /**
     * 原型验收参数（线上没有）：地址带 ?adAdv=approved 时，把当前登录账号直接设为「已通过」的广告主，
     * 不用走申请、后台审核；?adAdv=none 清除资质，回到申请流程。写入后从地址栏去掉该参数，每次打开页面只处理一次。
     */
    var demoAdvParamDone = false;
    function applyDemoAdvParam(data) {
        if (demoAdvParamDone || !data) return data;
        demoAdvParamDone = true;
        var v = '';
        try { v = new URLSearchParams(global.location.search).get('adAdv') || ''; } catch (e) { v = ''; }
        if (v !== 'approved' && v !== 'none') return data;
        var uid = currentAdUid();
        data.advertisers = (data.advertisers || []).filter(function (a) { return a.uid !== uid; });
        if (v === 'approved') {
            data.advertisers.push({
                uid: uid,
                accountStatus: 'approved',
                applyAt: '2026-11-01T10:00:00+08:00',
                companyName: uid === DEMO_UID ? '星海互动传媒' : '演示广告主',
                contact: 'ads@xinghai.demo',
                rejectReason: '',
                violationCount: 0,
                totalRecharge: 5000,
                totalSpend: 897.6,
                reviewedAt: '2026-11-02T12:00:00+08:00'
            });
        }
        save(data);
        try {
            var sp = new URLSearchParams(global.location.search);
            sp.delete('adAdv');
            var qs = sp.toString();
            global.history.replaceState(global.history.state, '', global.location.pathname + (qs ? '?' + qs : '') + global.location.hash);
        } catch (e2) { /* ignore */ }
        return data;
    }

    function save(data) {
        if (data) {
            data.accounts = data.accounts || {};
            if (data.account && data.account.uid) {
                data.accounts[data.account.uid] = data.account;
            }
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }

    function resetDemo() {
        try { localStorage.removeItem('fl_ad_proto_created_v1'); } catch (e) { /* ignore */ }
        save(seed());
        return load();
    }

    function clearAdvertiserQual(uid) {
        uid = uid || (typeof currentAdUid === 'function' ? currentAdUid() : DEMO_UID);
        var data = load();
        data.advertisers = (data.advertisers || []).filter(function (a) { return a.uid !== uid; });
        save(data);
        try {
            global.dispatchEvent(new CustomEvent('fl-ad-store-changed'));
        } catch (e) { /* ignore */ }
        return data;
    }

    function applyDemoQualWalkthroughMigration(data) {
        if (!data || (data.demoQualWalkthroughVersion || 0) >= DEMO_QUAL_WALKTHROUGH_VERSION) return data;
        data.advertisers = (data.advertisers || []).filter(function (a) { return a.uid !== DEMO_UID; });
        data.demoQualWalkthroughVersion = DEMO_QUAL_WALKTHROUGH_VERSION;
        save(data);
        return data;
    }

    /**
     * 上架审核对外键：已下架/已结束时，待审与未提交统一视为未提交（不可再审上架）
     */
    function contentAuditKey(ad) {
        if (!ad) return 'none';
        var raw = ad.auditStatus || 'none';
        var closed = ad.deliveryStatus === 'removed' || ad.deliveryStatus === 'ended';
        if (closed && (raw === 'pending_review' || raw === 'draft' || raw === 'none' || raw === 'revoked' || !raw)) {
            return 'none';
        }
        if (raw === 'draft' || raw === 'revoked' || !raw) return 'none';
        return raw;
    }

    function applyAuditConsistencyMigration(data) {
        if (!data || (data.demoAuditConsistencyVersion || 0) >= DEMO_AUDIT_CONSISTENCY_VERSION) return data;
        (data.ads || []).forEach(function (ad) {
            if (!ad) return;
            if (ad.auditStatus === 'draft') ad.auditStatus = 'none';
            var closed = ad.deliveryStatus === 'removed' || ad.deliveryStatus === 'ended';
            if (closed && ad.auditStatus === 'pending_review') {
                /* 下架/结束后上架审核队列关闭；若从未通过则回未提交，已通过则保留通过记录 */
                ad.auditStatus = 'none';
                ad.auditLog = ad.auditLog || [];
                ad.auditLog.push({
                    at: new Date().toISOString(),
                    by: '系统',
                    action: '关闭上架审核',
                    note: '广告已下架或已结束，待审队列自动关闭'
                });
            }
            /* 未通过上架审核的广告不应处于投放中 */
            if (ad.auditStatus !== 'approved' &&
                (ad.deliveryStatus === 'delivering' || ad.deliveryStatus === 'active' || ad.deliveryStatus === 'paused')) {
                ad.deliveryStatus = 'pending_start';
            }
            /* 历史迁移：早期原型直播间推广仅平台运营（已按线上开放给用户，见 applyLandingSourceMigration） */
            if (ad.slotCode === 'live_room' && ad.source !== 'platform' && !ad.hostCreatorId && ad.id !== 'AD-T01-LIVE') {
                ad.source = 'platform';
                ad.advertiserUid = 'PLATFORM';
                ad.payStatus = ad.payStatus === 'paid' ? 'none' : (ad.payStatus || 'none');
            }
        });
        data.demoAuditConsistencyVersion = DEMO_AUDIT_CONSISTENCY_VERSION;
        save(data);
        return data;
    }

    /**
     * 对齐详情底栏按钮矩阵演示态：
     * - 待审核 / 待开始：排期推到「今天」之后，避免超时未审自动取消
     * - 已暂停（无退款锁）：独立样例，底栏 数据+恢复+修改+申请退款
     * - 退款审核中样例（AD20261109007）保持不变
     */
    function applyDetailBtnMatrixMigration(data) {
        if (!data || (data.demoDetailBtnMatrixVersion || 0) >= DEMO_DETAIL_BTN_MATRIX_VERSION) return data;
        var fresh = seed();
        var byId = {};
        (data.ads || []).forEach(function (a) { byId[a.id] = a; });
        var orderById = {};
        (data.orders || []).forEach(function (o) { orderById[o.id] = o; });

        function upsertAdFromSeed(id) {
            var tpl = (fresh.ads || []).filter(function (a) { return a.id === id; })[0];
            if (!tpl) return;
            if (byId[id]) {
                Object.keys(tpl).forEach(function (k) { byId[id][k] = tpl[k]; });
            } else {
                data.ads = data.ads || [];
                data.ads.push(JSON.parse(JSON.stringify(tpl)));
                byId[id] = data.ads[data.ads.length - 1];
            }
        }
        function upsertOrderFromSeed(id) {
            var tpl = (fresh.orders || []).filter(function (o) { return o.id === id; })[0];
            if (!tpl) return;
            if (orderById[id]) {
                Object.keys(tpl).forEach(function (k) { orderById[id][k] = tpl[k]; });
            } else {
                data.orders = data.orders || [];
                data.orders.push(JSON.parse(JSON.stringify(tpl)));
                orderById[id] = data.orders[data.orders.length - 1];
            }
        }

        upsertAdFromSeed('AD20261109004');
        upsertAdFromSeed('AD20261109005');
        upsertAdFromSeed('AD20261109009');
        upsertOrderFromSeed('ORD20261109004');
        upsertOrderFromSeed('ORD20261109005');
        upsertOrderFromSeed('ORD20261109009');

        /* 清掉超时未审自动退给「待审核」样例留下的票，避免再次锁死 */
        data.refunds = (data.refunds || []).filter(function (t) {
            if (!t) return false;
            if (t.adId === 'AD20261109004' && t.auto) return false;
            if (t.adId === 'AD20261109005' && t.auto) return false;
            return true;
        });
        if (orderById.ORD20261109004) {
            orderById.ORD20261109004.payStatus = 'paid';
            orderById.ORD20261109004.refundedAmount = 0;
            orderById.ORD20261109004.frozen = orderById.ORD20261109004.paidAmount || 349;
            delete orderById.ORD20261109004.refundTicketId;
        }

        /* 不在此强制写入广告主资质，便于 clearAdvertiserQual() 走申请流程 */

        data.demoDetailBtnMatrixVersion = DEMO_DETAIL_BTN_MATRIX_VERSION;
        save(data);
        return data;
    }

    function test01AdTemplates() {
        var uid = TEST01_AUTH_UID;
        return {
            advertiser: {
                uid: uid,
                accountStatus: 'approved',
                applyAt: '2026-11-15T10:00:00+08:00',
                companyName: '测试广告主 Test01',
                contact: TEST01_EMAIL,
                rejectReason: '',
                violationCount: 0,
                totalRecharge: 5000,
                totalSpend: 420,
                reviewedAt: '2026-11-16T12:00:00+08:00'
            },
            account: {
                uid: uid,
                balance: 3200,
                frozen: 1729,
                spent: 420,
                refunded: 80,
                totalRecharge: 5000
            },
            ads: [
                {
                    id: 'AD-T01-DELIVER',
                    name: '【投放中】春季新品信息流',
                    source: 'user',
                    advertiserUid: uid,
                    type: '品牌曝光',
                    slotCode: 'feed_video',
                    title: '春季新品上线',
                    copy: '限时折扣，点击查看详情',
                    materialUrl: 'https://picsum.photos/seed/t01-deliver/720/1280',
                    materialType: 'image',
                    landingType: 'external',
                    landingUrl: 'https://goodfans.io/campaign/t01-spring',
                    startAt: '2026-11-01T00:00:00+08:00',
                    endAt: '2026-12-31T23:59:00+08:00',
                    audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                    budgetTotal: 199,
                    billing: 'fixed',
                    payStatus: 'paid',
                    auditStatus: 'approved',
                    deliveryStatus: 'delivering',
                    orderId: 'ORD-T01-DELIVER',
                    packageId: 'PKG-FEED-7',
                    packageName: '信息流 · 7 天',
                    priceUsdt: 199,
                    contentVersion: 1,
                    versions: [],
                    rejectReason: '',
                    priority: 9,
                    stats: { impressions: 12600, clicks: 340, spend: 0, conversions: 28 },
                    createdAt: '2026-11-18T09:00:00+08:00',
                    auditLog: [{ at: '2026-11-18T14:00:00+08:00', by: '审核·Ken', action: '审核通过', note: 'test01 投放中样例' }]
                },
                {
                    id: 'AD-T01-DELIVER-2',
                    name: '【投放中】旅行器材种草',
                    source: 'user',
                    advertiserUid: uid,
                    type: '品牌曝光',
                    slotCode: 'feed_video',
                    title: '轻便机身 · 夜景也清晰',
                    copy: '旅拍必备清单，点击查看',
                    materialUrl: 'https://picsum.photos/seed/t01-deliver2/720/1280',
                    materialType: 'image',
                    landingType: 'external',
                    landingUrl: 'https://goodfans.io/campaign/t01-gear',
                    startAt: '2026-11-01T00:00:00+08:00',
                    endAt: '2026-12-31T23:59:00+08:00',
                    audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                    budgetTotal: 199,
                    billing: 'fixed',
                    payStatus: 'paid',
                    auditStatus: 'approved',
                    deliveryStatus: 'delivering',
                    orderId: 'ORD-T01-DELIVER-2',
                    packageId: 'PKG-FEED-7',
                    packageName: '信息流 · 7 天',
                    priceUsdt: 199,
                    contentVersion: 1,
                    versions: [],
                    rejectReason: '',
                    priority: 8,
                    stats: { impressions: 8600, clicks: 210, spend: 0, conversions: 15 },
                    createdAt: '2026-11-19T09:00:00+08:00',
                    auditLog: [{ at: '2026-11-19T14:00:00+08:00', by: '审核·Ken', action: '审核通过', note: 'test01 投放中样例 2' }]
                },
                {
                    id: 'AD-T01-BANNER',
                    name: '【投放中】首页 Banner 会员日',
                    source: 'user',
                    advertiserUid: uid,
                    type: '品牌曝光',
                    slotCode: 'home_banner',
                    title: '会员日专属礼遇',
                    copy: '',
                    materialUrl: 'https://picsum.photos/seed/t01-banner/2400/300',
                    materialType: 'image',
                    materials: [
                        { type: 'image', role: 'web_banner', url: 'https://picsum.photos/seed/t01-banner/2400/300' },
                        { type: 'image', role: 'h5_chip', url: 'https://picsum.photos/seed/t01-banner-chip/168/84' },
                        { type: 'image', role: 'h5_popup', url: 'https://picsum.photos/seed/t01-banner-pop/840/1120' }
                    ],
                    landingType: 'external',
                    landingUrl: 'https://goodfans.io/campaign/t01-banner',
                    startAt: '2026-11-01T00:00:00+08:00',
                    endAt: '2026-12-31T23:59:00+08:00',
                    audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                    budgetTotal: 399,
                    billing: 'fixed',
                    payStatus: 'paid',
                    auditStatus: 'approved',
                    deliveryStatus: 'delivering',
                    orderId: 'ORD-T01-BANNER',
                    packageId: 'PKG-BANNER-7',
                    packageName: '首页 Banner · 7 天',
                    priceUsdt: 399,
                    contentVersion: 1,
                    versions: [],
                    rejectReason: '',
                    priority: 10,
                    stats: { impressions: 15200, clicks: 420, spend: 0, conversions: 33 },
                    createdAt: '2026-11-17T09:00:00+08:00',
                    auditLog: [{ at: '2026-11-17T15:00:00+08:00', by: '审核·Ken', action: '审核通过', note: 'test01 Banner 投放中' }]
                },
                {
                    id: 'AD-T01-LIVE',
                    name: '【投放中】直播间品牌条',
                    source: 'user',
                    advertiserUid: uid,
                    type: '直播引流',
                    slotCode: 'live_room',
                    title: '',
                    copy: '',
                    materialUrl: 'https://picsum.photos/seed/t01-live/1440/160',
                    materialType: 'image',
                    landingType: 'external',
                    landingUrl: 'https://goodfans.io/campaign/t01-live',
                    startAt: '2026-11-01T00:00:00+08:00',
                    endAt: '2026-12-31T23:59:00+08:00',
                    audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                    budgetTotal: 49,
                    billing: 'fixed',
                    payStatus: 'paid',
                    auditStatus: 'approved',
                    deliveryStatus: 'delivering',
                    orderId: 'ORD-T01-LIVE',
                    packageId: 'PKG-LIVE-7',
                    packageName: '直播间·7天·有效曝光次数200次',
                    priceUsdt: 49,
                    contentVersion: 1,
                    versions: [],
                    rejectReason: '',
                    priority: 20,
                    stats: { impressions: 1200, clicks: 86, spend: 0, conversions: 11 },
                    createdAt: '2026-11-20T09:00:00+08:00',
                    auditLog: [{ at: '2026-11-20T15:00:00+08:00', by: '审核·Ken', action: '审核通过', note: 'test01 直播间投放中样例' }]
                },
                {
                    id: 'AD-T01-PAUSE',
                    name: '品牌 Banner 已暂停',
                    source: 'user',
                    advertiserUid: uid,
                    type: '品牌曝光',
                    slotCode: 'home_banner',
                    title: '会员日专属礼遇',
                    copy: '',
                    materialUrl: 'https://picsum.photos/seed/t01-pause/1200/675',
                    materialType: 'image',
                    landingType: 'external',
                    landingUrl: 'https://goodfans.io/campaign/t01-pause',
                    startAt: '2026-11-22T00:00:00+08:00',
                    endAt: '2026-12-22T23:59:00+08:00',
                    audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                    budgetTotal: 399,
                    billing: 'fixed',
                    payStatus: 'paid',
                    auditStatus: 'approved',
                    deliveryStatus: 'paused',
                    pausedAt: '2026-11-26T11:00:00+08:00',
                    pauseReason: '调整素材',
                    orderId: 'ORD-T01-PAUSE',
                    packageId: 'PKG-BANNER-7',
                    packageName: '首页 Banner · 7 天',
                    priceUsdt: 399,
                    contentVersion: 1,
                    versions: [],
                    rejectReason: '',
                    priority: 6,
                    stats: { impressions: 5200, clicks: 88, spend: 0, conversions: 6 },
                    createdAt: '2026-11-21T10:00:00+08:00',
                    auditLog: [{ at: '2026-11-21T16:00:00+08:00', by: '审核·Ken', action: '审核通过', note: 'test01 已暂停样例' }]
                },
                {
                    id: 'AD-T01-REFUND',
                    name: '退款审核中样例',
                    source: 'user',
                    advertiserUid: uid,
                    type: '活动推广',
                    slotCode: 'feed_video',
                    title: '周末快闪活动',
                    copy: '到店领取限定周边',
                    materialUrl: 'https://picsum.photos/seed/t01-refund/720/1280',
                    materialType: 'image',
                    landingType: 'external',
                    landingUrl: 'https://goodfans.io/campaign/t01-refund',
                    startAt: '2026-11-10T00:00:00+08:00',
                    endAt: '2026-12-10T23:59:00+08:00',
                    audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                    budgetTotal: 199,
                    billing: 'fixed',
                    payStatus: 'paid',
                    auditStatus: 'approved',
                    deliveryStatus: 'paused',
                    pausedAt: '2026-11-24T09:00:00+08:00',
                    pauseReason: '申请退款前暂停',
                    orderId: 'ORD-T01-REFUND',
                    packageId: 'PKG-FEED-7',
                    packageName: '信息流 · 7 天',
                    priceUsdt: 199,
                    contentVersion: 1,
                    versions: [],
                    rejectReason: '',
                    priority: 5,
                    stats: { impressions: 4100, clicks: 70, spend: 0, conversions: 4 },
                    createdAt: '2026-11-09T11:00:00+08:00',
                    auditLog: [{ at: '2026-11-09T15:00:00+08:00', by: '审核·Ken', action: '审核通过', note: 'test01 退款待审样例' }]
                },
                {
                    id: 'AD-T01-REVIEW',
                    name: '待审核 · 新品预告',
                    source: 'user',
                    advertiserUid: uid,
                    type: '品牌曝光',
                    slotCode: 'feed_video',
                    title: '新品预告片',
                    copy: '下周上线，提前预约',
                    materialUrl: 'https://picsum.photos/seed/t01-review/720/1280',
                    materialType: 'image',
                    landingType: 'external',
                    landingUrl: 'https://goodfans.io/campaign/t01-review',
                    startAt: '2026-12-08T00:00:00+08:00',
                    endAt: '2026-12-22T23:59:00+08:00',
                    audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                    budgetTotal: 25,
                    billing: 'fixed',
                    payStatus: 'paid',
                    auditStatus: 'pending_review',
                    deliveryStatus: 'pending_start',
                    orderId: 'ORD-T01-REVIEW',
                    packageId: 'PKG-FEED-14',
                    packageName: '信息流 · 14 天',
                    priceUsdt: 349,
                    contentVersion: 1,
                    versions: [],
                    rejectReason: '',
                    priority: 7,
                    stats: { impressions: 0, clicks: 0, spend: 0, conversions: 0 },
                    createdAt: '2026-11-27T13:00:00+08:00',
                    auditLog: []
                },
                {
                    id: 'AD-T01-START',
                    name: '待开始 · 年末大促',
                    source: 'user',
                    advertiserUid: uid,
                    type: '活动推广',
                    slotCode: 'home_banner',
                    title: '年末大促 Banner',
                    copy: '',
                    materialUrl: 'https://picsum.photos/seed/t01-start/1200/675',
                    materialType: 'image',
                    landingType: 'external',
                    landingUrl: 'https://goodfans.io/campaign/t01-start',
                    startAt: '2026-12-05T00:00:00+08:00',
                    endAt: '2026-12-12T23:59:00+08:00',
                    audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                    budgetTotal: 399,
                    billing: 'fixed',
                    payStatus: 'paid',
                    auditStatus: 'approved',
                    deliveryStatus: 'pending_start',
                    orderId: 'ORD-T01-START',
                    packageId: 'PKG-BANNER-7',
                    packageName: '首页 Banner · 7 天',
                    priceUsdt: 399,
                    contentVersion: 1,
                    versions: [],
                    rejectReason: '',
                    priority: 6,
                    stats: { impressions: 0, clicks: 0, spend: 0, conversions: 0 },
                    createdAt: '2026-11-26T10:00:00+08:00',
                    auditLog: [{ at: '2026-11-26T18:00:00+08:00', by: '审核·Ken', action: '审核通过', note: 'test01 待开始样例' }]
                },
                {
                    id: 'AD-T01-REJECT',
                    name: '审核失败 · 素材需替换',
                    source: 'user',
                    advertiserUid: uid,
                    type: '应用推广',
                    slotCode: 'feed_video',
                    title: '课程推广',
                    copy: '限时 5 折报名',
                    materialUrl: 'https://picsum.photos/seed/t01-reject/720/1280',
                    materialType: 'image',
                    landingType: 'external',
                    landingUrl: 'https://goodfans.io/campaign/t01-reject',
                    startAt: '2026-12-01T00:00:00+08:00',
                    endAt: '2026-12-08T23:59:00+08:00',
                    audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                    budgetTotal: 199,
                    billing: 'fixed',
                    payStatus: 'paid',
                    auditStatus: 'rejected',
                    deliveryStatus: 'pending_start',
                    orderId: 'ORD-T01-REJECT',
                    packageId: 'PKG-FEED-7',
                    packageName: '信息流 · 7 天',
                    priceUsdt: 199,
                    contentVersion: 2,
                    versions: [],
                    rejectReason: '素材含未授权人像，请替换后重新提交。',
                    priority: 4,
                    stats: { impressions: 0, clicks: 0, spend: 0, conversions: 0 },
                    createdAt: '2026-11-25T09:00:00+08:00',
                    auditLog: [{ at: '2026-11-25T17:00:00+08:00', by: '审核·Ken', action: '审核拒绝', note: '素材含未授权人像' }]
                },
                {
                    id: 'AD-T01-ENDED',
                    name: '已结束 · 国庆活动',
                    source: 'user',
                    advertiserUid: uid,
                    type: '品牌曝光',
                    slotCode: 'feed_video',
                    title: '国庆出行合集',
                    copy: '热门目的地清单',
                    materialUrl: 'https://picsum.photos/seed/t01-ended/720/1280',
                    materialType: 'image',
                    landingType: 'external',
                    landingUrl: 'https://goodfans.io/campaign/t01-ended',
                    startAt: '2026-10-01T00:00:00+08:00',
                    endAt: '2026-10-31T23:59:00+08:00',
                    audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                    budgetTotal: 699,
                    billing: 'fixed',
                    payStatus: 'paid',
                    auditStatus: 'approved',
                    deliveryStatus: 'ended',
                    orderId: 'ORD-T01-ENDED',
                    packageId: 'PKG-FEED-30',
                    packageName: '信息流 · 30 天',
                    priceUsdt: 699,
                    contentVersion: 1,
                    versions: [],
                    rejectReason: '',
                    priority: 3,
                    stats: { impressions: 88000, clicks: 2400, spend: 699, conversions: 310 },
                    createdAt: '2026-09-28T10:00:00+08:00',
                    auditLog: [{ at: '2026-09-29T11:00:00+08:00', by: '审核·Ken', action: '审核通过', note: 'test01 已结束样例' }]
                },
                {
                    id: 'AD-T01-REMOVED',
                    name: '已下架 · 穿搭合集',
                    source: 'user',
                    advertiserUid: uid,
                    type: '品牌曝光',
                    slotCode: 'feed_video',
                    title: '秋季穿搭灵感',
                    copy: '本季流行色与搭配',
                    materialUrl: 'https://picsum.photos/seed/t01-removed/720/1280',
                    materialType: 'image',
                    landingType: 'external',
                    landingUrl: 'https://goodfans.io/campaign/t01-removed',
                    startAt: '2026-11-01T00:00:00+08:00',
                    endAt: '2026-11-15T23:59:00+08:00',
                    audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                    budgetTotal: 199,
                    billing: 'fixed',
                    payStatus: 'paid',
                    auditStatus: 'approved',
                    deliveryStatus: 'removed',
                    removedAt: '2026-11-12T11:00:00+08:00',
                    removedBy: 'user',
                    removedFeeAction: 'user',
                    removedReason: '用户主动下架',
                    orderId: 'ORD-T01-REMOVED',
                    packageId: 'PKG-FEED-7',
                    packageName: '信息流 · 7 天',
                    priceUsdt: 199,
                    contentVersion: 1,
                    versions: [],
                    rejectReason: '',
                    priority: 2,
                    stats: { impressions: 5200, clicks: 140, spend: 0, conversions: 9 },
                    createdAt: '2026-11-01T08:10:00+08:00',
                    auditLog: [{ at: '2026-11-01T12:00:00+08:00', by: '审核·Ken', action: '审核通过', note: 'test01 下架样例' }]
                }
            ],
            orders: [
                { id: 'ORD-T01-DELIVER', adId: 'AD-T01-DELIVER', uid: uid, packageId: 'PKG-FEED-7', packageName: '信息流 · 7 天', slotCode: 'feed_video', priceSnapshot: 199, durationDays: 7, payStatus: 'paid', paidAmount: 199, refundedAmount: 0, refundableAmount: 120, paidAt: '2026-11-18T09:10:00+08:00', frozen: 199 },
                { id: 'ORD-T01-DELIVER-2', adId: 'AD-T01-DELIVER-2', uid: uid, packageId: 'PKG-FEED-7', packageName: '信息流 · 7 天', slotCode: 'feed_video', priceSnapshot: 199, durationDays: 7, payStatus: 'paid', paidAmount: 199, refundedAmount: 0, refundableAmount: 150, paidAt: '2026-11-19T09:10:00+08:00', frozen: 199 },
                { id: 'ORD-T01-BANNER', adId: 'AD-T01-BANNER', uid: uid, packageId: 'PKG-BANNER-7', packageName: '首页 Banner · 7 天', slotCode: 'home_banner', priceSnapshot: 399, durationDays: 7, payStatus: 'paid', paidAmount: 399, refundedAmount: 0, refundableAmount: 280, paidAt: '2026-11-17T09:10:00+08:00', frozen: 399 },
                { id: 'ORD-T01-LIVE', adId: 'AD-T01-LIVE', uid: uid, packageId: 'PKG-LIVE-7', packageName: '直播间·7天·有效曝光次数200次', slotCode: 'live_room', priceSnapshot: 49, durationDays: 7, payStatus: 'paid', paidAmount: 49, refundedAmount: 0, refundableAmount: 36, paidAt: '2026-11-20T09:10:00+08:00', frozen: 49 },
                { id: 'ORD-T01-PAUSE', adId: 'AD-T01-PAUSE', uid: uid, packageId: 'PKG-BANNER-7', packageName: '首页 Banner · 7 天', slotCode: 'home_banner', priceSnapshot: 399, durationDays: 7, payStatus: 'paid', paidAmount: 399, refundedAmount: 0, refundableAmount: 280, paidAt: '2026-11-21T10:10:00+08:00', frozen: 399 },
                { id: 'ORD-T01-REFUND', adId: 'AD-T01-REFUND', uid: uid, packageId: 'PKG-FEED-7', packageName: '信息流 · 7 天', slotCode: 'feed_video', priceSnapshot: 199, durationDays: 7, payStatus: 'paid', paidAmount: 199, refundedAmount: 0, refundableAmount: 90, paidAt: '2026-11-09T11:10:00+08:00', frozen: 199, refundTicketId: 'RF-T01-001' },
                { id: 'ORD-T01-REVIEW', adId: 'AD-T01-REVIEW', uid: uid, packageId: 'PKG-FEED-14', packageName: '信息流 · 14 天', slotCode: 'feed_video', priceSnapshot: 349, durationDays: 14, payStatus: 'paid', paidAmount: 349, refundedAmount: 0, refundableAmount: 349, paidAt: '2026-11-27T13:10:00+08:00', frozen: 349 },
                { id: 'ORD-T01-START', adId: 'AD-T01-START', uid: uid, packageId: 'PKG-BANNER-7', packageName: '首页 Banner · 7 天', slotCode: 'home_banner', priceSnapshot: 399, durationDays: 7, payStatus: 'paid', paidAmount: 399, refundedAmount: 0, refundableAmount: 399, paidAt: '2026-11-26T10:10:00+08:00', frozen: 399 },
                { id: 'ORD-T01-REJECT', adId: 'AD-T01-REJECT', uid: uid, packageId: 'PKG-FEED-7', packageName: '信息流 · 7 天', slotCode: 'feed_video', priceSnapshot: 199, durationDays: 7, payStatus: 'paid', paidAmount: 199, refundedAmount: 0, refundableAmount: 199, paidAt: '2026-11-25T09:10:00+08:00', frozen: 199 },
                { id: 'ORD-T01-ENDED', adId: 'AD-T01-ENDED', uid: uid, packageId: 'PKG-FEED-30', packageName: '信息流 · 30 天', slotCode: 'feed_video', priceSnapshot: 699, durationDays: 30, payStatus: 'paid', paidAmount: 699, refundedAmount: 0, refundableAmount: 0, paidAt: '2026-09-28T10:10:00+08:00', frozen: 0 },
                { id: 'ORD-T01-REMOVED', adId: 'AD-T01-REMOVED', uid: uid, packageId: 'PKG-FEED-7', packageName: '信息流 · 7 天', slotCode: 'feed_video', priceSnapshot: 199, durationDays: 7, payStatus: 'paid', paidAmount: 199, refundedAmount: 0, refundableAmount: 80, paidAt: '2026-11-01T08:20:00+08:00', frozen: 199 }
            ],
            refunds: [
                {
                    id: 'RF-T01-001',
                    orderId: 'ORD-T01-REFUND',
                    adId: 'AD-T01-REFUND',
                    uid: uid,
                    amount: 90.55,
                    reason: '活动临时取消，申请按规则退回可退金额。',
                    status: 'pending',
                    formulaText: '实付 199 × (4÷7) × (1-5%)',
                    consumedDays: 3,
                    remainingDays: 4,
                    durationDays: 7,
                    createdAt: '2026-11-24T16:00:00+08:00'
                }
            ],
            notices: noticeCatalogFor(uid, {
                payOkAd: 'AD-T01-DELIVER', payOkOrder: 'ORD-T01-DELIVER',
                deliverAd: 'AD-T01-DELIVER',
                reviewAd: 'AD-T01-REVIEW',
                rejectAd: 'AD-T01-REJECT',
                expireAd: 'AD-T01-REVIEW',
                pauseAd: 'AD-T01-PAUSE',
                refundAd: 'AD-T01-REFUND', refundOrder: 'ORD-T01-REFUND',
                endedAd: 'AD-T01-ENDED',
                removedAd: 'AD-T01-REMOVED'
            })
        };
    }

    /**
     * 广告通知样例：每种业务情况各一条（支付 / 审核 / 投放 / 退款 / 下架）
     */
    function noticeCatalogFor(uid, ids) {
        ids = ids || {};
        var prefix = uid === DEMO_UID ? 'NT-DEMO' : 'NT-T01';
        return [
            { id: prefix + '-PAY-OK', uid: uid, type: 'pay_ok', title: '支付成功', body: '订单已支付并冻结套餐费用，可提交上架审核', adId: ids.payOkAd || '', orderId: ids.payOkOrder || '', at: '2026-11-27T10:00:00+08:00', read: true },
            { id: prefix + '-PAY-FAIL', uid: uid, type: 'pay_fail', title: '支付失败', body: '余额不足或通道异常，广告未创建成功，可重试支付', adId: '', orderId: '', at: '2026-11-26T18:20:00+08:00', read: true },
            { id: prefix + '-AUDIT-PENDING', uid: uid, type: 'audit_pending', title: '已提交审核', body: '广告已进入待审核，请等待平台上架审核', adId: ids.reviewAd || '', at: '2026-11-27T13:15:00+08:00', read: false },
            { id: prefix + '-AUDIT-PASS', uid: uid, type: 'audit_pass', title: '广告审核通过', body: '广告已通过审核，将按排期自动投放', adId: ids.deliverAd || '', at: '2026-11-18T14:00:00+08:00', read: false },
            { id: prefix + '-AUDIT-REJECT', uid: uid, type: 'audit_reject', title: '广告审核未通过', body: '素材或落地页不符合规范，请修改后重新提交上架审核', adId: ids.rejectAd || '', at: '2026-11-25T11:30:00+08:00', read: false },
            { id: prefix + '-AUDIT-EXPIRE', uid: uid, type: 'audit_expire', title: '广告已自动取消', body: '超过开始时间仍未审核通过，系统已自动取消该广告', adId: ids.expireAd || '', at: '2026-11-23T00:05:00+08:00', read: true },
            { id: prefix + '-DELIVERY-START', uid: uid, type: 'delivery_start', title: '投放已开始', body: '广告已开始展示，可在投放数据中查看曝光与点击', adId: ids.deliverAd || '', at: '2026-11-19T00:00:00+08:00', read: true },
            { id: prefix + '-DELIVERY-END', uid: uid, type: 'delivery_end', title: '投放已结束', body: '投放周期结束，冻结资金已按规则结算', adId: ids.endedAd || '', at: '2026-10-28T23:59:00+08:00', read: true },
            { id: prefix + '-REFUND-APPLY', uid: uid, type: 'refund_apply', title: '退款申请已提交', body: '退款审核中样例 · 90.55 USDT 待财务审核', adId: ids.refundAd || '', orderId: ids.refundOrder || '', at: '2026-11-24T16:05:00+08:00', read: false },
            { id: prefix + '-REFUND-OK', uid: uid, type: 'refund_result', title: '退款已到账', body: '80.00 USDT 已退回广告账户，可在账户明细中查看', adId: ids.removedAd || '', at: '2026-11-20T15:40:00+08:00', read: true },
            { id: prefix + '-REFUND-REJECT', uid: uid, type: 'refund_result', title: '退款申请未通过', body: '财务驳回：材料不完整，请补充说明后重新申请', adId: ids.pauseAd || '', at: '2026-11-22T09:12:00+08:00', read: false },
            { id: prefix + '-REMOVED', uid: uid, type: 'delivery_end', title: '广告已被平台下架', body: '因违规或风控，广告已停止展示且不可恢复；如需继续请新建广告', adId: ids.removedAd || '', at: '2026-11-12T11:05:00+08:00', read: false }
        ];
    }

    function svgData(w, h, inner) {
        var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' + inner + '</svg>';
        return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
    }

    function demoChipSvg(spec) {
        return svgData(168, 84,
            '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0" stop-color="' + spec.c1 + '"/>' +
            '<stop offset="1" stop-color="' + spec.c2 + '"/></linearGradient></defs>' +
            '<rect width="168" height="84" fill="url(#g)"/>' +
            '<circle cx="140" cy="70" r="28" fill="#fff" fill-opacity=".14"/>' +
            '<text x="18" y="56" fill="' + spec.ink + '" font-size="30" font-weight="700" font-family="PingFang SC, sans-serif">' + spec.chipTitle + '</text>');
    }

    function demoPopSvg(spec) {
        return svgData(840, 1120,
            '<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0" stop-color="' + spec.c1 + '"/>' +
            '<stop offset="0.48" stop-color="' + spec.c2 + '"/>' +
            '<stop offset="1" stop-color="' + spec.c3 + '"/></linearGradient></defs>' +
            '<rect width="840" height="1120" fill="url(#g)"/>' +
            '<circle cx="690" cy="160" r="210" fill="#fff" fill-opacity=".12"/>' +
            '<circle cx="120" cy="980" r="160" fill="#000" fill-opacity=".06"/>' +
            spec.popMark +
            '<text x="72" y="860" fill="' + spec.ink + '" font-size="58" font-weight="700" font-family="PingFang SC, sans-serif">' + spec.popTitle + '</text>' +
            '<text x="72" y="924" fill="' + spec.ink + '" fill-opacity=".78" font-size="30" font-family="PingFang SC, sans-serif">' + spec.popSub + '</text>');
    }

    var CHIP_BOTTLE =
        '<g fill="none">' +
        '<rect x="22" y="16" width="10" height="7" rx="2" fill="#fff"/>' +
        '<rect x="16" y="24" width="22" height="40" rx="8" fill="#fff"/>' +
        '<rect x="16" y="40" width="22" height="12" fill="#f9a8d4"/>' +
        '</g>';
    var POP_BOTTLE =
        '<g>' +
        '<rect x="372" y="210" width="96" height="54" rx="16" fill="#fff"/>' +
        '<path d="M330 280h180c8 90 28 150 28 230 0 90-46 150-118 150s-118-60-118-150c0-80 20-140 28-230z" fill="#fff"/>' +
        '<path d="M348 430h144c4 40 10 70 10 100 0 50-28 86-82 86s-82-36-82-86c0-30 6-60 10-100z" fill="#f9a8d4"/>' +
        '<circle cx="420" cy="360" r="16" fill="#e23d9a"/>' +
        '</g>';
    var CHIP_GIFT =
        '<g>' +
        '<rect x="14" y="28" width="34" height="28" rx="4" fill="#fff"/>' +
        '<rect x="14" y="20" width="34" height="12" rx="3" fill="#fff" fill-opacity=".9"/>' +
        '<rect x="28" y="20" width="6" height="36" fill="#e23d9a"/>' +
        '<path d="M31 20c-8-12-18-4-8 4M31 20c8-12 18-4 8 4" fill="none" stroke="#fff" stroke-width="2"/>' +
        '</g>';
    var POP_GIFT =
        '<g>' +
        '<rect x="250" y="340" width="340" height="250" rx="28" fill="#fff"/>' +
        '<rect x="250" y="250" width="340" height="100" rx="24" fill="#fff" fill-opacity=".92"/>' +
        '<rect x="394" y="250" width="52" height="340" fill="#e23d9a"/>' +
        '<path d="M420 250c-70-120-170-30-70 40M420 250c70-120 170-30 70 40" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round"/>' +
        '</g>';
    var CHIP_STAR =
        '<g transform="translate(16,18)">' +
        '<path d="M18 2l4.5 10 11 .8-8.4 7 2.6 10.6L18 25l-9.7 5.4 2.6-10.6L2.5 12.8l11-.8z" fill="#fff"/>' +
        '</g>';
    var POP_STAR =
        '<g transform="translate(250,180)">' +
        '<path d="M170 20l42 96 104 8-80 66 24 102L170 240 80 292l24-102L24 124l104-8z" fill="#fff"/>' +
        '</g>';

    function applyH5BannerMaterialMigration(data) {
        if (!data || (data.demoH5BannerMaterialVersion || 0) >= DEMO_H5_BANNER_MATERIAL_VERSION) return data;
        var seeds = {
            AD20260318001: {
                key: 'ad-banner-pro', ink: '#fff', c1: '#312e81', c2: '#7c5cff', c3: '#e23d9a',
                chipTitle: 'Pro', chipSub: 'Pro', chipMark: CHIP_STAR,
                popTitle: '升级 Creator Pro', popSub: '高级数据与优先推流', popMark: POP_STAR
            },
            AD20261109002: {
                key: 'ad-banner-serum', ink: '#831843', c1: '#fff5f8', c2: '#f7c6d8', c3: '#e7a0b8',
                chipTitle: '精华', chipSub: '玻尿酸', chipMark: CHIP_BOTTLE,
                popTitle: '玻尿酸修护精华', popSub: '深层补水 · 敏肌可用', popMark: POP_BOTTLE
            },
            AD20261109005: {
                key: 'ad-banner-member', ink: '#fff', c1: '#4a044e', c2: '#db2777', c3: '#fb7185',
                chipTitle: '会员', chipSub: '专属礼遇', chipMark: CHIP_GIFT,
                popTitle: '会员日专属礼遇', popSub: '限定权益已开放', popMark: POP_GIFT
            },
            'AD-T01-BANNER': {
                key: 't01-banner', ink: '#fff', c1: '#3b0764', c2: '#a21caf', c3: '#f59e0b',
                chipTitle: '礼遇', chipSub: '限时开启', chipMark: CHIP_GIFT,
                popTitle: '会员日专属礼遇', popSub: '限定权益已开放', popMark: POP_GIFT
            },
            'AD-T01-PAUSE': {
                key: 't01-pause', ink: '#fff', c1: '#1e293b', c2: '#475569', c3: '#94a3b8',
                chipTitle: '精选', chipSub: '当季主推', chipMark: CHIP_STAR,
                popTitle: '品牌精选', popSub: '当季主推已上线', popMark: POP_STAR
            },
            'AD-T01-START': {
                key: 't01-start', ink: '#fff', c1: '#052e16', c2: '#15803d', c3: '#86efac',
                chipTitle: '新品', chipSub: '即将呈现', chipMark: CHIP_STAR,
                popTitle: '新品开场', popSub: '即将与你见面', popMark: POP_STAR
            }
        };
        (data.ads || []).forEach(function (ad) {
            if (!ad || ad.slotCode !== 'home_banner' || !seeds[ad.id]) return;
            var spec = seeds[ad.id];
            var mats = Array.isArray(ad.materials) ? ad.materials.slice() : [];
            var web = '';
            mats.forEach(function (m) {
                if (!web && m && m.url && m.role !== 'h5_chip' && m.role !== 'h5_popup') web = m.url;
            });
            web = web || ad.materialUrl || ('https://picsum.photos/seed/' + spec.key + '/2400/300');
            var next = [{ type: 'image', role: 'web_banner', url: web }];
            next.push({ type: 'image', role: 'h5_chip', url: demoChipSvg(spec) });
            next.push({ type: 'image', role: 'h5_popup', url: demoPopSvg(spec) });
            ad.materials = next;
            ad.materialUrl = web;
            ad.materialType = 'image';
        });
        data.demoH5BannerMaterialVersion = DEMO_H5_BANNER_MATERIAL_VERSION;
        save(data);
        return data;
    }

    function applySlotSpecMigration(data) {
        if (!data || (data.demoSlotSpecVersion || 0) >= DEMO_SLOT_SPEC_VERSION) return data;
        var byCode = {};
        SLOTS.forEach(function (s) { byCode[s.code] = s; });
        data.slots = (data.slots || []).map(function (s) {
            var fresh = byCode[s.code];
            if (!fresh) return s;
            var patch = {
                spec: fresh.spec,
                name: fresh.name,
                page: fresh.page
            };
            if (fresh.popupStaySec != null) patch.popupStaySec = fresh.popupStaySec;
            if (s.code === 'home_banner' && fresh.interval) patch.interval = fresh.interval;
            return Object.assign({}, s, patch);
        });
        data.demoSlotSpecVersion = DEMO_SLOT_SPEC_VERSION;
        save(data);
        return data;
    }

    /**
     * 落地类型样例（docs/ad-source-landing-spec.md §5、§13）：
     * - 直播间推广位对用户开放（线上用户和平台都能投）
     * - AD20261110002 信息流「今晚 21:00 开播」改为「进入直播间」· 夜雨听弦（在播）
     * - 新增 AD20261215001 信息流「主播主页 · 自动弹出订阅」· NovaPlay（本账号，带订单）
     * - 新增 AD20261215002 首页 Banner「主播主页 · 引导关注」· Lens 旅记（平台）
     * - v2 新增 AD20261215003 信息流「主播主页 · 引导关注」· EchoDJ（平台）
     * - v3 首页 Banner：Lens 换成画有「关注 TA」的素材；新增 AD20261215004「自动弹出订阅」· Kaito 海斗、AD20261215005「进入直播间」· 山野食光（平台）
     * - v4 直播间推广位只能落地外部网页：AD-T01-LIVE 直播间品牌条从「咖啡店主主页」改回外链
     * - AD-T01-LIVE 直播间推广改为「进入主播主页」· 咖啡店主
     * stats 补 landings / follows / subscribes / byPos
     */
    function applyLandingSourceMigration(data) {
        if (!data || (data.demoLandingSourceVersion || 0) >= DEMO_LANDING_SOURCE_VERSION) return data;
        (data.slots || []).forEach(function (s) {
            if (s && s.code === 'live_room') {
                s.userAllowed = true;
                if (s.spec && s.spec.indexOf('仅平台') >= 0) s.spec = s.spec.replace(/（?仅平台运营）?/g, '');
            }
        });
        var byId = {};
        (data.ads || []).forEach(function (a) { if (a) byId[a.id] = a; });
        function emptyPos() { return { clicks: 0, landings: 0, follows: 0, subscribes: 0 }; }
        function ensureStats(ad, extra) {
            ad.stats = ad.stats || { impressions: 0, clicks: 0, spend: 0, conversions: 0 };
            if (ad.stats.landings == null) ad.stats.landings = 0;
            if (ad.stats.follows == null) ad.stats.follows = 0;
            if (ad.stats.subscribes == null) ad.stats.subscribes = 0;
            if (!ad.stats.byPos) ad.stats.byPos = {};
            if (extra) Object.keys(extra).forEach(function (k) { ad.stats[k] = extra[k]; });
        }

        var jazz = byId.AD20261110002;
        if (jazz) {
            jazz.landingType = 'live';
            jazz.landingAction = 'none';
            jazz.landingCreatorId = 'C880102';
            jazz.creator = '夜雨听弦';
            jazz.landingUrl = '';
            jazz.copy = '爵士夜场彩排直击 · 点进直播间一起听';
            ensureStats(jazz, {
                landings: 388, follows: 36, subscribes: 9,
                byPos: { feed_video: { clicks: 520, landings: 388, follows: 36, subscribes: 9 } }
            });
        }

        /* v4：直播间推广位只能落地外部网页（§5.2，2026-12-16 定），直播间品牌条改回外链 */
        var liveAd = byId['AD-T01-LIVE'];
        if (liveAd) {
            liveAd.landingType = 'external';
            liveAd.landingAction = 'none';
            liveAd.landingCreatorId = '';
            liveAd.creator = '';
            liveAd.landingUrl = 'https://goodfans.io/campaign/t01-live';
            ensureStats(liveAd);
        }

        var serum = byId.AD20261109001;
        if (serum) ensureStats(serum);

        data.ads = data.ads || [];
        data.orders = data.orders || [];
        if (!byId.AD20261215001) {
            data.ads.unshift({
                id: 'AD20261215001',
                name: 'NovaPlay 订阅推广',
                source: 'user',
                advertiserUid: DEMO_UID,
                type: '直播引流',
                slotCode: 'feed_video',
                title: 'NovaPlay · 周五开黑上分',
                copy: '订阅后解锁开黑车队专属直播与回放',
                brandLogoUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200',
                materialUrl: 'https://picsum.photos/seed/ad-novaplay-feed/720/1280',
                materialType: 'image',
                materials: [{ type: 'image', kind: 'image', url: 'https://picsum.photos/seed/ad-novaplay-feed/720/1280', width: 720, height: 1280 }],
                landingType: 'creator',
                landingAction: 'subscribe',
                landingCreatorId: 'C880101',
                creator: 'NovaPlay',
                landingUrl: '',
                startAt: '2026-12-01T00:00:00+08:00',
                endAt: '2027-01-31T23:59:00+08:00',
                audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                budgetTotal: 25,
                budgetDaily: 50,
                billing: 'package',
                payStatus: 'paid',
                auditStatus: 'approved',
                deliveryStatus: 'delivering',
                orderId: 'ORD20261215001',
                packageId: 'PKG-FEED-14',
                packageName: '信息流·14天·有效曝光次数300次',
                priceUsdt: 25,
                effectiveImpressions: 300,
                contentTags: ['直播', '创作者', '游戏'],
                contentVersion: 1,
                versions: [],
                rejectReason: '',
                priority: 9,
                stats: {
                    impressions: 4210, clicks: 263, spend: 0, conversions: 0,
                    landings: 231, follows: 0, subscribes: 17,
                    byPos: { feed_video: { clicks: 263, landings: 231, follows: 0, subscribes: 17 } }
                },
                createdAt: '2026-12-01T10:00:00+08:00',
                auditLog: [{ at: '2026-12-01T12:00:00+08:00', by: '审核·Ken', action: '审核通过', note: '自动弹出订阅样例；已核对未冒充主播' }]
            });
            if (!data.orders.some(function (o) { return o && o.id === 'ORD20261215001'; })) {
                data.orders.unshift({ id: 'ORD20261215001', adId: 'AD20261215001', uid: DEMO_UID, packageId: 'PKG-FEED-14', packageName: '信息流·14天·有效曝光次数300次', slotCode: 'feed_video', priceSnapshot: 25, durationDays: 14, payStatus: 'paid', paidAmount: 25, refundedAmount: 0, refundableAmount: 25, paidAt: '2026-12-01T10:05:00+08:00', frozen: 25 });
            }
        }
        if (!byId.AD20261215002) {
            data.ads.unshift({
                id: 'AD20261215002',
                name: 'Lens 旅记 · 关注引导',
                source: 'platform',
                advertiserUid: 'PLATFORM',
                type: '品牌曝光',
                slotCode: 'home_banner',
                title: 'Lens 旅记 · 京都街拍',
                copy: '',
                materialUrl: 'https://picsum.photos/seed/ad-lens-banner/2400/300',
                materialType: 'image',
                materials: [
                    { type: 'image', role: 'web_banner', url: 'https://picsum.photos/seed/ad-lens-banner/2400/300', width: 2400, height: 300 },
                    { type: 'image', role: 'h5_chip', url: 'https://picsum.photos/seed/ad-lens-chip/168/84', width: 168, height: 84 },
                    { type: 'image', role: 'h5_popup', url: 'https://picsum.photos/seed/ad-lens-pop/840/1120', width: 840, height: 1120 }
                ],
                landingType: 'creator',
                landingAction: 'follow',
                landingCreatorId: 'C880103',
                creator: 'Lens 旅记',
                landingUrl: '',
                startAt: '2026-12-01T00:00:00+08:00',
                endAt: '2027-01-31T23:59:00+08:00',
                audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                budgetTotal: 0,
                budgetDaily: 0,
                billing: 'ops',
                payStatus: 'none',
                auditStatus: 'approved',
                deliveryStatus: 'delivering',
                contentVersion: 1,
                versions: [],
                rejectReason: '',
                priority: 9,
                stats: {
                    impressions: 6120, clicks: 214, spend: 0, conversions: 0,
                    landings: 188, follows: 41, subscribes: 3,
                    byPos: {
                        web_banner: { clicks: 96, landings: 84, follows: 17, subscribes: 1 },
                        h5_chip: { clicks: 52, landings: 45, follows: 9, subscribes: 0 },
                        h5_popup: { clicks: 66, landings: 59, follows: 15, subscribes: 2 }
                    }
                },
                createdAt: '2026-12-01T09:00:00+08:00',
                auditLog: [{ at: '2026-12-01T09:30:00+08:00', by: '运营·Mia', action: '审核通过', note: '引导关注样例（平台自营）' }]
            });
        }
        /* v2：信息流也放一条「引导关注」，和「自动弹出订阅」「进入直播间」并排可验 */
        if (!byId.AD20261215003) {
            data.ads.unshift({
                id: 'AD20261215003',
                name: 'EchoDJ · 关注引导',
                source: 'platform',
                advertiserUid: 'PLATFORM',
                type: '品牌曝光',
                slotCode: 'feed_video',
                title: 'EchoDJ · 周末电音现场',
                copy: '关注 EchoDJ，开播第一时间提醒你',
                brandLogoUrl: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=200',
                materialUrl: 'https://picsum.photos/seed/ad-echodj-feed/720/1280',
                materialType: 'image',
                materials: [{ type: 'image', kind: 'image', url: 'https://picsum.photos/seed/ad-echodj-feed/720/1280', width: 720, height: 1280 }],
                landingType: 'creator',
                landingAction: 'follow',
                landingCreatorId: 'C880110',
                creator: 'EchoDJ',
                landingUrl: '',
                contentTags: ['直播', '创作者', '音乐'],
                startAt: '2026-12-01T00:00:00+08:00',
                endAt: '2027-01-31T23:59:00+08:00',
                audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                budgetTotal: 0,
                budgetDaily: 0,
                billing: 'ops',
                payStatus: 'none',
                auditStatus: 'approved',
                deliveryStatus: 'delivering',
                contentVersion: 1,
                versions: [],
                rejectReason: '',
                priority: 9,
                stats: {
                    impressions: 4280, clicks: 236, spend: 0, conversions: 0,
                    landings: 201, follows: 58, subscribes: 2,
                    byPos: { feed_video: { clicks: 236, landings: 201, follows: 58, subscribes: 2 } }
                },
                createdAt: '2026-12-01T10:00:00+08:00',
                auditLog: [{ at: '2026-12-01T10:30:00+08:00', by: '运营·Mia', action: '审核通过', note: '信息流引导关注样例（平台自营）' }]
            });
        }

        /* v3：首页 Banner 位三种站内落地都有样例。Banner 只有图片，引导文字、按钮画在素材里 */
        function bannerMats(key) {
            var base = '../assets/ads/';
            return [
                { type: 'image', role: 'web_banner', url: base + 'ad-banner-' + key + '.svg', width: 2400, height: 300 },
                { type: 'image', role: 'h5_chip', url: base + 'ad-chip-' + key + '.svg', width: 168, height: 84 },
                { type: 'image', role: 'h5_popup', url: base + 'ad-popup-' + key + '.svg', width: 840, height: 1120 }
            ];
        }
        function bannerAd(o) {
            return {
                id: o.id, name: o.name, source: 'platform', advertiserUid: 'PLATFORM', type: o.type,
                slotCode: 'home_banner', title: o.title, copy: '',
                materialUrl: '../assets/ads/ad-banner-' + o.key + '.svg', materialType: 'image', materials: bannerMats(o.key),
                landingType: o.landingType, landingAction: o.landingAction, landingCreatorId: o.creatorId, creator: o.creator,
                landingUrl: '', startAt: '2026-12-01T00:00:00+08:00', endAt: '2027-01-31T23:59:00+08:00',
                audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                budgetTotal: 0, budgetDaily: 0, billing: 'ops', payStatus: 'none', auditStatus: 'approved', deliveryStatus: 'delivering',
                contentVersion: 1, versions: [], rejectReason: '', priority: 9, stats: o.stats,
                createdAt: '2026-12-02T09:00:00+08:00',
                auditLog: [{ at: '2026-12-02T09:30:00+08:00', by: '运营·Mia', action: '审核通过', note: o.note }]
            };
        }
        var lensAd = data.ads.filter(function (a) { return a && a.id === 'AD20261215002'; })[0];
        if (lensAd && String(lensAd.materialUrl || '').indexOf('follow-lens') < 0 && String(lensAd.materialUrl || '').indexOf('profile-lens') < 0) {
            lensAd.materials = bannerMats('profile-lens');
            lensAd.materialUrl = lensAd.materials[0].url;
        }
        if (!byId.AD20261215004) {
            data.ads.unshift(bannerAd({
                id: 'AD20261215004', key: 'subscribe-kaito', name: 'Kaito 海斗 · 订阅推广', type: '品牌曝光',
                title: 'Kaito 海斗 · 会员专属开黑', landingType: 'creator', landingAction: 'subscribe',
                creatorId: 'C880112', creator: 'Kaito 海斗', note: '首页 Banner 自动弹出订阅样例（平台自营）',
                stats: {
                    impressions: 5360, clicks: 188, spend: 0, conversions: 0, landings: 162, follows: 6, subscribes: 21,
                    byPos: {
                        web_banner: { clicks: 82, landings: 71, follows: 3, subscribes: 9 },
                        h5_chip: { clicks: 46, landings: 40, follows: 1, subscribes: 5 },
                        h5_popup: { clicks: 60, landings: 51, follows: 2, subscribes: 7 }
                    }
                }
            }));
        }
        if (!byId.AD20261215005) {
            data.ads.unshift(bannerAd({
                id: 'AD20261215005', key: 'live-shanye', name: '山野食光 · 直播引流', type: '直播引流',
                title: '山野食光 · 露营篝火晚餐', landingType: 'live', landingAction: 'none',
                creatorId: 'C880104', creator: '山野食光', note: '首页 Banner 进入直播间样例（平台自营）',
                stats: {
                    impressions: 7020, clicks: 305, spend: 0, conversions: 0, landings: 271, follows: 33, subscribes: 4,
                    byPos: {
                        web_banner: { clicks: 128, landings: 115, follows: 14, subscribes: 2 },
                        h5_chip: { clicks: 77, landings: 68, follows: 8, subscribes: 1 },
                        h5_popup: { clicks: 100, landings: 88, follows: 11, subscribes: 1 }
                    }
                }
            }));
        }
        applyLandingV16Demo(data, bannerAd);
        data.demoLandingSourceVersion = DEMO_LANDING_SOURCE_VERSION;
        save(data);
        return data;
    }

    /**
     * v5（方案 v1.6，2026-12-23）：
     * - 去掉「引导关注」：Lens 旅记 Banner → 进入主播主页；EchoDJ 信息流 → 进入主播主页
     * - 数字商品广告：首页 Banner、信息流各一条（Test01 的商品）
     * - 我的直播间推广：AD-T01-LIVE 挂在 Test01 本人直播间（外部网页）；新增夜雨听弦自己的直播间广告（创作者卡片）
     * - 平台直播间内推广一条（只跳外部网页）；其它投放中的直播间广告暂停，避免干扰演示
     */
    function applyLandingV16Demo(data, bannerAd) {
        var byId = {};
        (data.ads || []).forEach(function (a) { if (a) byId[a.id] = a; });
        var A = '../assets/ads/';
        function liveMats(key) {
            return [
                { type: 'image', role: 'live_web', url: A + 'ad-live-web-' + key + '.svg', width: 1440, height: 160 },
                { type: 'image', role: 'live_entry', url: A + 'ad-live-entry-' + key + '.svg', width: 640, height: 800 },
                { type: 'image', role: 'live_detail', url: A + 'ad-live-detail-' + key + '.svg', width: 750, height: 1500 }
            ];
        }
        function stats(o) {
            return Object.assign({ impressions: 0, clicks: 0, spend: 0, conversions: 0, landings: 0, follows: 0, subscribes: 0, purchases: 0, purchaseAmount: 0, byPos: {} }, o || {});
        }
        var lens = byId.AD20261215002;
        if (lens) {
            lens.name = 'Lens 旅记 · 主页推广';
            lens.landingAction = 'none';
            lens.materials = [
                { type: 'image', role: 'web_banner', url: A + 'ad-banner-profile-lens.svg', width: 2400, height: 300 },
                { type: 'image', role: 'h5_chip', url: A + 'ad-chip-profile-lens.svg', width: 168, height: 84 },
                { type: 'image', role: 'h5_popup', url: A + 'ad-popup-profile-lens.svg', width: 840, height: 1120 }
            ];
            lens.materialUrl = lens.materials[0].url;
            lens.auditLog = [{ at: '2026-12-01T09:30:00+08:00', by: '运营·Mia', action: '审核通过', note: '进入主播主页样例（平台自营）' }];
        }
        var echo = byId.AD20261215003;
        if (echo) {
            echo.name = 'EchoDJ · 主页推广';
            echo.landingAction = 'none';
            echo.copy = 'EchoDJ 周末电音现场 · 主页收录全部混音作品';
            echo.auditLog = [{ at: '2026-12-01T10:30:00+08:00', by: '运营·Mia', action: '审核通过', note: '信息流进入主播主页样例（平台自营）' }];
        }
        var t01 = byId['AD-T01-LIVE'];
        if (t01) {
            t01.name = '【投放中】我的直播间推广 · 外滩夜拍报名';
            t01.title = 'Test01 · 外滩夜拍报名';
            t01.brandName = 'Test01';
            t01.brandLogoUrl = 'https://images.unsplash.com/photo-1544723795-3fb6469f5b39?w=200';
            t01.hostCreatorId = 'C880113';
            t01.source = 'user';
            t01.advertiserUid = TEST01_AUTH_UID;
            t01.payStatus = 'paid';
            t01.landingType = 'external';
            t01.landingAction = 'none';
            t01.landingUrl = 'https://goodfans.io/campaign/t01-live';
            t01.materials = liveMats('test01');
            t01.materialUrl = t01.materials[0].url;
            t01.effectiveImpressions = t01.effectiveImpressions || 200;
        }
        var list = data.ads;
        var T01 = TEST01_AUTH_UID;
        if (!byId.AD20261223L01) {
            list.unshift({
                id: 'AD20261223L01', name: '夜雨听弦 · 我的直播间推广', title: '夜雨听弦 · 深夜电台', brandName: '夜雨听弦',
                brandLogoUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200',
                source: 'user', advertiserUid: 'U_YEYU_DEMO', type: '直播引流', slotCode: 'live_room', slotCodes: ['live_room'],
                hostCreatorId: 'C880102', copy: '',
                materials: liveMats('yeyu'), materialUrl: A + 'ad-live-web-yeyu.svg', materialType: 'image',
                landingType: 'creator', landingAction: 'none', landingCreatorId: 'C880102', creator: '夜雨听弦', landingUrl: '',
                startAt: '2026-12-20T00:00:00+08:00', endAt: '2027-01-20T23:59:00+08:00',
                audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                budgetTotal: 49, billing: 'package', payStatus: 'paid', auditStatus: 'approved', deliveryStatus: 'delivering',
                orderId: 'ORD20261223L01', packageId: 'PKG-LIVE-7', packageName: '直播间·7天·有效曝光次数200次', priceUsdt: 49, effectiveImpressions: 200,
                contentVersion: 1, versions: [], rejectReason: '', priority: 9,
                stats: stats({ impressions: 860, clicks: 74, landings: 0, follows: 19, subscribes: 6, byPos: { live_room: { clicks: 74, landings: 0, follows: 19, subscribes: 6 } } }),
                createdAt: '2026-12-20T10:00:00+08:00',
                auditLog: [{ at: '2026-12-20T11:00:00+08:00', by: '审核·Ken', action: '审核通过', note: '主播本人直播间 · 创作者卡片' }]
            });
            data.orders.unshift({ id: 'ORD20261223L01', adId: 'AD20261223L01', uid: 'U_YEYU_DEMO', packageId: 'PKG-LIVE-7', packageName: '直播间·7天·有效曝光次数200次', slotCode: 'live_room', priceSnapshot: 49, durationDays: 7, payStatus: 'paid', paidAmount: 49, refundedAmount: 0, refundableAmount: 49, paidAt: '2026-12-20T10:05:00+08:00', frozen: 49 });
        }
        if (!byId.AD20261223P01) {
            list.unshift({
                id: 'AD20261223P01', name: '新年直播季 · 直播间内推广', title: '新年直播季 · 打赏翻倍', brandName: 'GOODFANS',
                brandLogoUrl: '', source: 'platform', advertiserUid: 'PLATFORM', type: '品牌曝光', slotCode: 'live_room', slotCodes: ['live_room'],
                copy: '', materials: liveMats('platform'), materialUrl: A + 'ad-live-web-platform.svg', materialType: 'image',
                landingType: 'external', landingAction: 'none', landingUrl: 'https://goodfans.io/events/new-year-live',
                startAt: '2026-12-20T00:00:00+08:00', endAt: '2027-01-05T23:59:00+08:00',
                audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                budgetTotal: 0, billing: 'ops', payStatus: 'none', auditStatus: 'approved', deliveryStatus: 'delivering',
                contentVersion: 1, versions: [], rejectReason: '', priority: 10,
                stats: stats({ impressions: 12400, clicks: 530, landings: 498 }),
                createdAt: '2026-12-20T09:00:00+08:00',
                auditLog: [{ at: '2026-12-20T09:30:00+08:00', by: '运营·Mia', action: '审核通过', note: '平台直播间内推广（只跳外部网页）' }]
            });
        }
        if (!byId.AD20261223D01) {
            var d1 = bannerAd({
                id: 'AD20261223D01', key: 'product-bund', name: '外滩花絮 · 数字商品推广', type: '品牌曝光',
                title: '外滩花絮 · 图视作品包', landingType: 'product', landingAction: 'none',
                creatorId: 'C880113', creator: 'Test01', note: '首页 Banner 数字商品样例',
                stats: stats({ impressions: 3880, clicks: 162, landings: 0, purchases: 14, purchaseAmount: 49,
                    byPos: { web_banner: { clicks: 70, purchases: 6 }, h5_chip: { clicks: 38, purchases: 3 }, h5_popup: { clicks: 54, purchases: 5 } } })
            });
            Object.assign(d1, { source: 'user', advertiserUid: T01, landingProductId: 'da_t01_bundle_06', brandName: 'Test01',
                brandLogoUrl: 'https://images.unsplash.com/photo-1544723795-3fb6469f5b39?w=200',
                billing: 'package', payStatus: 'paid', orderId: 'ORD20261223D01', packageId: 'PKG-BANNER-7', packageName: '首页Banner·7天·有效曝光次数500次', priceUsdt: 39, effectiveImpressions: 500,
                startAt: '2026-12-18T00:00:00+08:00', endAt: '2027-01-18T23:59:00+08:00' });
            list.unshift(d1);
            data.orders.unshift({ id: 'ORD20261223D01', adId: 'AD20261223D01', uid: T01, packageId: 'PKG-BANNER-7', packageName: '首页Banner·7天·有效曝光次数500次', slotCode: 'home_banner', priceSnapshot: 39, durationDays: 7, payStatus: 'paid', paidAmount: 39, refundedAmount: 0, refundableAmount: 39, paidAt: '2026-12-18T10:05:00+08:00', frozen: 39 });
        }
        if (!byId.AD20261223D02) {
            list.unshift({
                id: 'AD20261223D02', name: '外滩夜色 · 数字商品推广', title: '外滩夜色 · 城市夜景合集', brandName: 'Test01',
                brandLogoUrl: 'https://images.unsplash.com/photo-1544723795-3fb6469f5b39?w=200',
                source: 'user', advertiserUid: T01, type: '品牌曝光', slotCode: 'feed_video', slotCodes: ['feed_video'],
                copy: '黄浦江沿岸夜景图片合集，限量发售',
                materials: [{ type: 'image', kind: 'image', url: 'https://images.unsplash.com/photo-1474181487882-5abf3f0ba6c2?w=720&h=1280&fit=crop', width: 720, height: 1280 }],
                materialUrl: 'https://images.unsplash.com/photo-1474181487882-5abf3f0ba6c2?w=720&h=1280&fit=crop', materialType: 'image',
                landingType: 'product', landingAction: 'none', landingProductId: 'da_t01_img_01', landingCreatorId: 'C880113', creator: 'Test01', landingUrl: '',
                contentTags: ['创作者', '摄影', '旅行'],
                startAt: '2026-12-18T00:00:00+08:00', endAt: '2027-01-18T23:59:00+08:00',
                audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                budgetTotal: 25, billing: 'package', payStatus: 'paid', auditStatus: 'approved', deliveryStatus: 'delivering',
                orderId: 'ORD20261223D02', packageId: 'PKG-FEED-14', packageName: '信息流·14天·有效曝光次数300次', priceUsdt: 25, effectiveImpressions: 300,
                contentVersion: 1, versions: [], rejectReason: '', priority: 9,
                stats: stats({ impressions: 2960, clicks: 141, purchases: 9, purchaseAmount: 49.5, byPos: { feed_video: { clicks: 141, purchases: 9 } } }),
                createdAt: '2026-12-18T10:00:00+08:00',
                auditLog: [{ at: '2026-12-18T11:00:00+08:00', by: '审核·Ken', action: '审核通过', note: '信息流数字商品样例；商品已上架' }]
            });
            data.orders.unshift({ id: 'ORD20261223D02', adId: 'AD20261223D02', uid: T01, packageId: 'PKG-FEED-14', packageName: '信息流·14天·有效曝光次数300次', slotCode: 'feed_video', priceSnapshot: 25, durationDays: 14, payStatus: 'paid', paidAmount: 25, refundedAmount: 0, refundableAmount: 25, paidAt: '2026-12-18T10:05:00+08:00', frozen: 25 });
        }
        var keep = { 'AD-T01-LIVE': 1, AD20261223L01: 1, AD20261223P01: 1 };
        list.forEach(function (ad) {
            if (!ad || ad.slotCode !== 'live_room' || keep[ad.id]) return;
            if (ad.deliveryStatus === 'delivering' || ad.deliveryStatus === 'active') {
                ad.deliveryStatus = 'paused';
                ad.pausedAt = ad.pausedAt || '2026-12-20T16:00:00+08:00';
                ad.pauseReason = ad.pauseReason || '原型演示：直播间只留 v1.6 样例';
            }
        });
        /* 数据页演示：样例广告的已用有效曝光（§13.2），让已结算金额、回报率有合理数值 */
        var effSeed = { AD20261223D01: 260, AD20261223D02: 180, AD20261223L01: 120, 'AD-T01-LIVE': 90 };
        list.forEach(function (ad) {
            if (!ad || effSeed[ad.id] == null) return;
            ad.stats = ad.stats || {};
            ad.stats.effectiveImpressions = Math.max(Number(ad.stats.effectiveImpressions) || 0, effSeed[ad.id]);
        });
    }

    /**
     * 后台批量广告演示（方案 v1.6 §11.4，2026-12-24 补）：平台多选广告位按位拆成多条、同一 batchId。
     * - BATCH20261224NYE：元旦跨年夜，三个广告位都待审核 → 广告审核页「批次」行、整批审核
     * - BATCH20261220WIN：冬日点亮计划，首页 Banner 投放中、信息流已暂停 → 广告列表整批暂停 / 恢复
     */
    /* 直播间演示（2026-12-24）：两端默认直播间都能看到全部落地——
       Web 默认夜雨听弦：创作者卡片（已有 L01）+ 外部网页（L02）；H5 默认 Luna：创作者卡片（推荐 Mira，L03）+ 外部网页（L04）；
       再加平台直播间内推广 P01 */
    /* v3（2026-12-24 晚）：
       - Luna 是原型当前账号（U102938）对应的主播，Luna 直播间的两条就是当前账号的「我的直播间推广」，广告主改回 U102938；
       - 当前账号补「数字商品」「进入主播主页」各 1 条投放中（我的广告里各落地都有示意）；
       - 首页 Banner 数字商品样例 AD20261223D01 改推未购买的「外滩花絮 · 图视作品包」，和信息流 D02（已购买）形成两种状态 */
    var DEMO_LIVE_VERSION = 6; /* v4：U01、U02 换成对题的素材图并补有效曝光人数；v5：信息流 D02 改推两端演示观众都已购的「外滩夜色」；v6：U01 改为已暂停 */
    function applyLiveDemoV3(data) {
        var MINE = { AD20261224L03: 1, AD20261224L04: 1 };
        (data.ads || []).forEach(function (a) {
            if (!a) return;
            if (MINE[a.id]) a.advertiserUid = DEMO_UID;
            if (a.id === 'AD20261223D02' && a.landingProductId === 'da_t01_vid_02') {
                a.landingProductId = 'da_t01_img_01';
                a.title = '外滩夜色 · 城市夜景合集';
                a.name = '外滩夜色 · 数字商品推广';
                a.copy = '黄浦江沿岸夜景图片合集，限量发售';
                a.materials = [{ type: 'image', kind: 'image', url: 'https://images.unsplash.com/photo-1474181487882-5abf3f0ba6c2?w=720&h=1280&fit=crop', width: 720, height: 1280 }];
                a.materialUrl = 'https://images.unsplash.com/photo-1474181487882-5abf3f0ba6c2?w=720&h=1280&fit=crop';
            }
            if (a.id === 'AD20261223D01' && a.landingProductId === 'da_t01_img_01') {
                a.landingProductId = 'da_t01_bundle_06';
                a.title = '外滩花絮 · 图视作品包';
                a.name = '外滩花絮 · 数字商品推广';
            }
        });
        (data.orders || []).forEach(function (o) { if (o && MINE[o.adId]) o.uid = DEMO_UID; });
        var have = {};
        (data.ads || []).forEach(function (a) { if (a) have[a.id] = true; });
        function feed(o) {
            return Object.assign({
                source: 'user', advertiserUid: DEMO_UID, type: '品牌曝光', slotCode: 'feed_video', slotCodes: ['feed_video'], materialType: 'image',
                brandName: 'Luna', brandLogoUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200',
                landingAction: 'none', landingUrl: '', contentTags: ['创作者', '摄影'],
                startAt: '2026-12-20T00:00:00+08:00', endAt: '2027-01-03T23:59:00+08:00',
                audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                budgetTotal: 25, billing: 'package', payStatus: 'paid', auditStatus: 'approved', deliveryStatus: 'delivering',
                packageId: 'PKG-FEED-14', packageName: '信息流·14天·有效曝光次数300次', priceUsdt: 25, effectiveImpressions: 300,
                contentVersion: 1, versions: [], rejectReason: '', priority: 5
            }, o);
        }
        var add = [
            feed({ id: 'AD20261224U01', name: '富士山日出 · 数字商品推广', title: '富士山日出 · 4K 写真合集', copy: '河口湖畔等来的那一刻，4K 原图限量发售',
                materials: [{ type: 'image', kind: 'image', url: 'https://images.unsplash.com/photo-1490806843957-31f4c9a91c65?w=720&h=1280&fit=crop', width: 720, height: 1280 }],
                materialUrl: 'https://images.unsplash.com/photo-1490806843957-31f4c9a91c65?w=720&h=1280&fit=crop',
                landingType: 'product', landingProductId: 'da_seed_img_01', landingCreatorId: 'C880109', creator: 'Luna', orderId: 'ORD20261224U01',
                /* 已暂停：不和信息流里的「已购买」示意 D02 抢同一种落地的位置 */
                deliveryStatus: 'paused', pausedAt: '2026-12-23T20:00:00+08:00',
                stats: { impressions: 1860, effectiveImpressions: 172, clicks: 96, spend: 0, conversions: 0, landings: 0, follows: 0, subscribes: 0, purchases: 6, purchaseAmount: 59.4, productOpens: 92, byPos: { feed_video: { clicks: 96, purchases: 6 } } },
                createdAt: '2026-12-20T09:00:00+08:00', paidAt: '2026-12-20T09:05:00+08:00',
                auditLog: [{ at: '2026-12-20T10:00:00+08:00', by: '审核·Ken', action: '审核通过', note: '推广自己的数字商品' }] }),
            feed({ id: 'AD20261224U02', name: 'Luna · 主页推广', title: 'Luna · 京都街拍新作', copy: '这周更新了一组京都街拍，来主页看看',
                materials: [{ type: 'image', kind: 'image', url: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=720&h=1280&fit=crop', width: 720, height: 1280 }],
                materialUrl: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=720&h=1280&fit=crop',
                landingType: 'creator', landingCreatorId: 'C880109', creator: 'Luna', orderId: 'ORD20261224U02',
                stats: { impressions: 2140, effectiveImpressions: 196, clicks: 118, spend: 0, conversions: 0, landings: 109, follows: 21, subscribes: 4, purchases: 0, purchaseAmount: 0, byPos: { feed_video: { clicks: 118, landings: 109, follows: 21, subscribes: 4 } } },
                createdAt: '2026-12-20T11:00:00+08:00', paidAt: '2026-12-20T11:05:00+08:00',
                auditLog: [{ at: '2026-12-20T12:00:00+08:00', by: '审核·Ken', action: '审核通过', note: '推广自己的主页' }] })
        ];
        var fresh = {};
        add.forEach(function (r) { fresh[r.id] = r; });
        data.ads.forEach(function (a) {
            var r = a && fresh[a.id];
            if (!r) return;
            if (String(a.materialUrl || '').indexOf('picsum.photos/seed/ad-luna-') >= 0) { a.materials = r.materials; a.materialUrl = r.materialUrl; }
            if (a.stats && a.stats.effectiveImpressions == null) a.stats.effectiveImpressions = r.stats.effectiveImpressions;
            if (a.id === 'AD20261224U01' && a.deliveryStatus === 'delivering' && !a.pausedAt) { a.deliveryStatus = 'paused'; a.pausedAt = r.pausedAt; }
        });
        add.forEach(function (r) {
            if (have[r.id]) return;
            data.ads.unshift(r);
            data.orders.unshift({ id: r.orderId, adId: r.id, uid: DEMO_UID, packageId: r.packageId, packageName: r.packageName, slotCode: 'feed_video', priceSnapshot: 25, durationDays: 14, payStatus: 'paid', paidAmount: 25, refundedAmount: 0, refundableAmount: 25, paidAt: r.paidAt, frozen: 25 });
        });
    }
    function applyLiveDemoMigration(data) {
        if (!data || (data.demoLiveVersion || 0) >= DEMO_LIVE_VERSION) return data;
        data.ads = data.ads || [];
        data.orders = data.orders || [];
        if ((data.demoLiveVersion || 0) >= 1) {
            applyLiveDemoV3(data);
            data.demoLiveVersion = DEMO_LIVE_VERSION;
            save(data);
            return data;
        }
        var A = '../assets/ads/';
        var have = {};
        (data.ads || []).forEach(function (a) { if (a) have[a.id] = true; });
        function mats(key) {
            return [
                { type: 'image', role: 'live_web', url: A + 'ad-live-web-' + key + '.svg', width: 1440, height: 160 },
                { type: 'image', role: 'live_entry', url: A + 'ad-live-entry-' + key + '.svg', width: 640, height: 800 },
                { type: 'image', role: 'live_detail', url: A + 'ad-live-detail-' + key + '.svg', width: 750, height: 1500 }
            ];
        }
        function row(o) {
            return Object.assign({
                source: 'user', type: '直播引流', slotCode: 'live_room', slotCodes: ['live_room'], copy: '', materialType: 'image',
                landingAction: 'none', landingCreatorId: '', landingUrl: '',
                startAt: '2026-12-20T00:00:00+08:00', endAt: '2027-01-20T23:59:00+08:00',
                audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                billing: 'package', payStatus: 'paid', auditStatus: 'approved', deliveryStatus: 'delivering',
                packageId: 'PKG-LIVE-7', packageName: '直播间·7天·有效曝光次数200次', priceUsdt: 49, budgetTotal: 49, effectiveImpressions: 200,
                contentVersion: 1, versions: [], rejectReason: '', priority: 9,
                stats: { impressions: 0, clicks: 0, spend: 0, conversions: 0, landings: 0, follows: 0, subscribes: 0, purchases: 0, purchaseAmount: 0, byPos: {} }
            }, o);
        }
        function order(id, adId, uid, at) {
            return { id: id, adId: adId, uid: uid, packageId: 'PKG-LIVE-7', packageName: '直播间·7天·有效曝光次数200次', slotCode: 'live_room', priceSnapshot: 49, durationDays: 7, payStatus: 'paid', paidAmount: 49, refundedAmount: 0, refundableAmount: 49, paidAt: at, frozen: 49 };
        }
        var rows = [
            row({ id: 'AD20261224L02', name: '夜雨听弦 · 我的直播间推广（黑胶预售）', title: '《雨夜十二章》黑胶预售', brandName: '夜雨听弦',
                brandLogoUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200', advertiserUid: 'U_YEYU_DEMO', hostCreatorId: 'C880102',
                materials: mats('yeyu-album'), materialUrl: A + 'ad-live-web-yeyu-album.svg',
                landingType: 'external', landingUrl: 'https://goodfans.io/campaign/yeyu-vinyl', orderId: 'ORD20261224L02',
                stats: { impressions: 620, clicks: 41, spend: 0, conversions: 0, landings: 38, follows: 0, subscribes: 0, purchases: 0, purchaseAmount: 0, byPos: { live_room: { clicks: 41, landings: 38 } } },
                createdAt: '2026-12-21T10:00:00+08:00', paidAt: '2026-12-21T10:05:00+08:00',
                auditLog: [{ at: '2026-12-21T11:00:00+08:00', by: '审核·Ken', action: '审核通过', note: '主播本人直播间 · 外部网页' }] }),
            row({ id: 'AD20261224L03', name: 'Luna · 我的直播间推广（推荐 Mira）', title: 'Mira 织梦 · 手作直播', brandName: 'Luna',
                brandLogoUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200', advertiserUid: DEMO_UID, hostCreatorId: 'C880109',
                materials: mats('luna-card'), materialUrl: A + 'ad-live-web-luna-card.svg',
                landingType: 'creator', landingCreatorId: 'C880111', creator: 'Mira 织梦', orderId: 'ORD20261224L03',
                stats: { impressions: 540, clicks: 52, spend: 0, conversions: 0, landings: 0, follows: 14, subscribes: 3, purchases: 0, purchaseAmount: 0, byPos: { live_room: { clicks: 52, follows: 14, subscribes: 3 } } },
                createdAt: '2026-12-21T12:00:00+08:00', paidAt: '2026-12-21T12:05:00+08:00',
                auditLog: [{ at: '2026-12-21T13:00:00+08:00', by: '审核·Ken', action: '审核通过', note: '主播直播间 · 创作者卡片（推荐其他主播）' }] }),
            row({ id: 'AD20261224L04', name: 'Luna · 我的直播间推广（周边上新）', title: '月光系列摄影周边', brandName: 'Luna',
                brandLogoUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200', advertiserUid: DEMO_UID, hostCreatorId: 'C880109',
                materials: mats('luna-merch'), materialUrl: A + 'ad-live-web-luna-merch.svg',
                landingType: 'external', landingUrl: 'https://goodfans.io/campaign/luna-moonlight', orderId: 'ORD20261224L04',
                stats: { impressions: 480, clicks: 33, spend: 0, conversions: 0, landings: 30, follows: 0, subscribes: 0, purchases: 0, purchaseAmount: 0, byPos: { live_room: { clicks: 33, landings: 30 } } },
                createdAt: '2026-12-21T14:00:00+08:00', paidAt: '2026-12-21T14:05:00+08:00',
                auditLog: [{ at: '2026-12-21T15:00:00+08:00', by: '审核·Ken', action: '审核通过', note: '主播本人直播间 · 外部网页' }] })
        ];
        data.ads = data.ads || [];
        data.orders = data.orders || [];
        rows.forEach(function (r) {
            if (have[r.id]) return;
            data.ads.unshift(r);
            data.orders.unshift(order(r.orderId, r.id, r.advertiserUid, r.paidAt));
        });
        applyLiveDemoV3(data);
        data.demoLiveVersion = DEMO_LIVE_VERSION;
        save(data);
        return data;
    }

    /* v2（2026-12-24）：冬日点亮计划整批默认暂停，不占首页 Banner 轮播位（轮播最多 5 条，平台广告优先，会挤掉数字商品等演示广告） */
    var DEMO_BATCH_VERSION = 2;
    function applyBatchDemoMigration(data) {
        if (!data || (data.demoBatchVersion || 0) >= DEMO_BATCH_VERSION) return data;
        if ((data.demoBatchVersion || 0) === 1) {
            (data.ads || []).forEach(function (a) {
                if (a && a.id === 'AD20261220B01' && a.deliveryStatus === 'delivering') {
                    a.deliveryStatus = 'paused'; a.pausedAt = '2026-12-22T09:00:00+08:00'; a.pauseReason = '运营暂停';
                }
            });
            data.demoBatchVersion = DEMO_BATCH_VERSION;
            save(data);
            return data;
        }
        var A = '../assets/ads/';
        var have = {};
        (data.ads || []).forEach(function (a) { if (a) have[a.id] = true; });
        function base(o) {
            return Object.assign({
                source: 'platform', advertiserUid: 'PLATFORM', type: '品牌曝光', brandName: 'GOODFANS',
                brandLogoUrl: A + 'ad-chip-' + o.key + '.svg', contentTags: ['平台活动'],
                landingType: 'external', landingAction: 'none', landingCreatorId: '', landingProductId: '',
                audience: { regions: ['全部'], langs: ['zh-CN'], minAge: 18 },
                budgetTotal: 0, budgetDaily: 0, billing: 'ops', payStatus: 'none', priority: 99,
                contentVersion: 1, versions: [], rejectReason: '', slotCodes: [o.slotCode],
                stats: { impressions: 0, clicks: 0, spend: 0, conversions: 0, landings: 0, follows: 0, subscribes: 0, purchases: 0, purchaseAmount: 0, byPos: {} }
            }, o);
        }
        function bannerSet(key) {
            return [
                { type: 'image', kind: 'image', role: 'web_banner', clientType: 1, url: A + 'ad-banner-' + key + '.svg', width: 2400, height: 300 },
                { type: 'image', kind: 'image', role: 'h5_chip', clientType: 2, url: A + 'ad-chip-' + key + '.svg', width: 336, height: 168 },
                { type: 'image', kind: 'image', role: 'h5_popup', clientType: 2, url: A + 'ad-popup-' + key + '.svg', width: 840, height: 1120 }
            ];
        }
        var rows = [];
        var nye = { batchId: 'BATCH20261224NYE', key: 'nye', title: '元旦跨年夜 · 一起倒数', landingUrl: 'https://goodfans.io/events/new-year-eve',
            startAt: '2026-12-31T20:00:00+08:00', endAt: '2027-01-01T23:59:00+08:00', auditStatus: 'pending_review', deliveryStatus: 'pending_start',
            createdAt: '2026-12-24T10:20:00+08:00', submittedAt: '2026-12-24T10:20:00+08:00',
            auditLog: [{ at: '2026-12-24T10:20:00+08:00', by: '运营·Mia', action: '提交审核', note: '新建平台广告 · 多选 3 个广告位' }] };
        rows.push(base(Object.assign({}, nye, { id: 'AD20261224B01', slotCode: 'home_banner', name: '元旦跨年夜 · 一起倒数 · 首页 Banner',
            materials: bannerSet('nye'), materialUrl: A + 'ad-banner-nye.svg', materialType: 'image', copy: '' })));
        rows.push(base(Object.assign({}, nye, { id: 'AD20261224B02', slotCode: 'feed_video', name: '元旦跨年夜 · 一起倒数 · 短视频信息流',
            copy: '12 月 31 日 20:00 起，跨年直播、限定福利，一起倒数迎接 2027。',
            materials: [{ type: 'image', kind: 'image', role: '', clientType: 0, url: A + 'ad-feed-nye.svg', width: 720, height: 1280 }], materialUrl: A + 'ad-feed-nye.svg', materialType: 'image' })));
        rows.push(base(Object.assign({}, nye, { id: 'AD20261224B03', slotCode: 'live_room', name: '元旦跨年夜 · 一起倒数 · 直播间内推广', copy: '',
            materials: [
                { type: 'image', kind: 'image', role: 'live_web', clientType: 1, url: A + 'ad-live-web-nye.svg', width: 1440, height: 160 },
                { type: 'image', kind: 'image', role: 'live_entry', clientType: 2, url: A + 'ad-live-entry-nye.svg', width: 640, height: 800 },
                { type: 'image', kind: 'image', role: 'live_detail', clientType: 2, url: A + 'ad-live-detail-nye.svg', width: 750, height: 1500 }
            ], materialUrl: A + 'ad-live-web-nye.svg', materialType: 'image' })));
        var win = { batchId: 'BATCH20261220WIN', key: 'winter', title: '冬日点亮计划', landingUrl: 'https://goodfans.io/events/winter-light',
            startAt: '2026-12-20T00:00:00+08:00', endAt: '2027-01-20T23:59:00+08:00', auditStatus: 'approved',
            createdAt: '2026-12-19T15:00:00+08:00', submittedAt: '2026-12-19T15:00:00+08:00', auditedAt: '2026-12-19T16:10:00+08:00',
            auditLog: [{ at: '2026-12-19T16:10:00+08:00', by: '审核·Ken', action: '审核通过', note: '批次整批通过' }] };
        rows.push(base(Object.assign({}, win, { id: 'AD20261220B01', slotCode: 'home_banner', name: '冬日点亮计划 · 首页 Banner', deliveryStatus: 'paused', pausedAt: '2026-12-22T09:00:00+08:00', pauseReason: '运营暂停', copy: '',
            materials: bannerSet('winter'), materialUrl: A + 'ad-banner-winter.svg', materialType: 'image', actualStartAt: '2026-12-20T00:00:00+08:00',
            stats: { impressions: 4210, clicks: 156, spend: 0, conversions: 0, landings: 141, follows: 0, subscribes: 0, purchases: 0, purchaseAmount: 0, byPos: {} } })));
        rows.push(base(Object.assign({}, win, { id: 'AD20261220B02', slotCode: 'feed_video', name: '冬日点亮计划 · 短视频信息流', deliveryStatus: 'paused',
            pausedAt: '2026-12-22T09:00:00+08:00', pauseReason: '运营暂停', copy: '连续开播 7 天，解锁冬日限定徽章。',
            materials: [{ type: 'image', kind: 'image', role: '', clientType: 0, url: A + 'ad-feed-winter.svg', width: 720, height: 1280 }], materialUrl: A + 'ad-feed-winter.svg', materialType: 'image', actualStartAt: '2026-12-20T00:00:00+08:00',
            stats: { impressions: 2380, clicks: 97, spend: 0, conversions: 0, landings: 88, follows: 0, subscribes: 0, purchases: 0, purchaseAmount: 0, byPos: {} } })));
        rows.forEach(function (r) { delete r.key; if (!have[r.id]) data.ads.unshift(r); });
        data.demoBatchVersion = DEMO_BATCH_VERSION;
        save(data);
        return data;
    }

    function applyTest01AdSeedMigration(data) {
        if (!data || (data.demoTest01AdSeedVersion || 0) >= DEMO_TEST01_AD_SEED_VERSION) return data;
        var pack = test01AdTemplates();
        var uid = TEST01_AUTH_UID;
        data.accounts = data.accounts || {};
        data.accounts[uid] = Object.assign({}, emptyAccountPocket(uid), pack.account);

        data.advertisers = data.advertisers || [];
        var adv = data.advertisers.filter(function (a) { return a.uid === uid; })[0];
        if (adv) Object.assign(adv, pack.advertiser);
        else data.advertisers.push(Object.assign({}, pack.advertiser));

        function upsertById(listKey, rows) {
            data[listKey] = data[listKey] || [];
            rows.forEach(function (row) {
                var idx = -1;
                for (var i = 0; i < data[listKey].length; i++) {
                    if (data[listKey][i] && data[listKey][i].id === row.id) { idx = i; break; }
                }
                if (idx >= 0) data[listKey][idx] = Object.assign({}, data[listKey][idx], row);
                else data[listKey].unshift(JSON.parse(JSON.stringify(row)));
            });
        }
        upsertById('ads', pack.ads);
        upsertById('orders', pack.orders);
        upsertById('refunds', pack.refunds);
        /* 直播间一期仅平台运营；test01 样例仍挂在本账号下便于中心列表演示。
         * 其它投放中的 live_room 让路，保证直播详情页优先出 AD-T01-LIVE。 */
        (data.ads || []).forEach(function (ad) {
            if (!ad || ad.slotCode !== 'live_room') return;
            if (ad.id === 'AD-T01-LIVE') {
                ad.source = 'user';
                ad.advertiserUid = uid;
                ad.payStatus = 'paid';
                ad.auditStatus = 'approved';
                ad.deliveryStatus = 'delivering';
                ad.userDeleted = false;
                return;
            }
            if (ad.deliveryStatus === 'delivering' || ad.deliveryStatus === 'active' ||
                ad.deliveryStatus === 'pending_start' || ad.deliveryStatus === 'pending') {
                ad.deliveryStatus = 'paused';
                ad.pausedAt = ad.pausedAt || '2026-11-20T16:00:00+08:00';
                ad.pauseReason = ad.pauseReason || '为 test01 直播间样例让路';
            }
        });
        /* 通知：该账号只保留「每种情况一条」样例，去掉历史重复 */
        data.notices = (data.notices || []).filter(function (n) { return !n || n.uid !== uid; });
        pack.notices.forEach(function (row) {
            data.notices.unshift(JSON.parse(JSON.stringify(row)));
        });

        data.demoTest01AdSeedVersion = DEMO_TEST01_AD_SEED_VERSION;
        save(data);
        return data;
    }

    function applyNoticeCatalogMigration(data) {
        if (!data || (data.demoNoticeCatalogVersion || 0) >= DEMO_NOTICE_CATALOG_VERSION) return data;
        var catalog = noticeCatalogFor(DEMO_UID, {
            payOkAd: 'AD20260315002', payOkOrder: 'ORD20260315001',
            deliverAd: 'AD20261109001',
            reviewAd: 'AD20261109004',
            rejectAd: 'AD202603113',
            expireAd: 'AD20261109004',
            pauseAd: 'AD20261109009',
            refundAd: 'AD20261109007', refundOrder: 'ORD20261109007',
            endedAd: 'AD20261109008',
            removedAd: 'AD20261109006'
        });
        data.notices = (data.notices || []).filter(function (n) {
            if (!n) return false;
            if (n.uid !== DEMO_UID) return true;
            /* 清掉旧 DEMO 通知与运行期堆叠的同类型重复，改由目录统一提供 */
            return false;
        });
        catalog.slice().reverse().forEach(function (row) {
            data.notices.unshift(JSON.parse(JSON.stringify(row)));
        });
        data.demoNoticeCatalogVersion = DEMO_NOTICE_CATALOG_VERSION;
        save(data);
        return data;
    }

    function getAds(filter) {
        filter = filter || {};
        var list = load().ads.slice();
        if (filter.uid) list = list.filter(function (a) { return a.advertiserUid === filter.uid || filter.uid === 'ALL'; });
        /* 用户列表软删：excludeUserDeleted=true 时隐藏；后台默认不传，仍可见留档 */
        if (filter.excludeUserDeleted) list = list.filter(function (a) { return !a.userDeleted; });
        if (filter.source) list = list.filter(function (a) { return a.source === filter.source; });
        if (filter.auditStatus) {
            var want = filter.auditStatus;
            list = list.filter(function (a) {
                var key = contentAuditKey(a);
                if (want === 'none' || want === 'draft' || want === 'unsubmitted') {
                    return key === 'none';
                }
                return key === want || a.auditStatus === want;
            });
        }
        if (filter.deliveryStatus) {
            list = list.filter(function (a) {
                return a.deliveryStatus === filter.deliveryStatus ||
                    (filter.deliveryStatus === 'delivering' && a.deliveryStatus === 'active') ||
                    (filter.deliveryStatus === 'pending_start' && a.deliveryStatus === 'pending');
            });
        }
        if (filter.payStatus) list = list.filter(function (a) { return a.payStatus === filter.payStatus; });
        if (filter.slotCode) list = list.filter(function (a) { return a.slotCode === filter.slotCode; });
        if (filter.q) {
            var q = filter.q.toLowerCase();
            list = list.filter(function (a) {
                /* 也可按批次 ID 筛（后台多选批量创建，v1.6 §11.4） */
                return a.id.toLowerCase().indexOf(q) >= 0 || a.name.toLowerCase().indexOf(q) >= 0 || String(a.advertiserUid).toLowerCase().indexOf(q) >= 0 ||
                    String(a.batchId || '').toLowerCase().indexOf(q) >= 0;
            });
        }
        return list.sort(function (a, b) {
            var ba = String((b && b.createdAt) || '');
            var aa = String((a && a.createdAt) || '');
            if (ba === aa) return String((b && b.id) || '').localeCompare(String((a && a.id) || ''));
            return ba.localeCompare(aa);
        });
    }

    function getAd(id) {
        return load().ads.filter(function (a) { return a.id === id; })[0] || null;
    }

    function pushOpLog(entry) {
        var data = load();
        data.opLogs.unshift({
            id: 'LOG-' + Date.now(),
            at: nowIso(),
            by: entry.by || '运营·Alex',
            action: entry.action,
            target: entry.target,
            reason: entry.reason || ''
        });
        if (data.opLogs.length > 200) data.opLogs.length = 200;
        save(data);
    }

    function upsertAd(ad) {
        normalizeAd(ad);
        var data = load();
        var idx = data.ads.findIndex(function (a) { return a.id === ad.id; });
        if (idx >= 0) data.ads[idx] = ad;
        else data.ads.unshift(ad);
        save(data);
        try {
            global.dispatchEvent(new CustomEvent('fl-ad-store-changed'));
        } catch (e) { /* ignore */ }
        return ad;
    }

    function nextAdId() {
        var n = load().ads.length + 1;
        var id = 'AD' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + String(100 + n).slice(-3);
        markProtoCreated(id);
        return id;
    }

    /* 原型：记下在原型里新建的广告 ID。种子演示广告不受每日次数上限（见 FLAdService.underFreqCap），新建的照常受限 */
    var PROTO_CREATED_KEY = 'fl_ad_proto_created_v1';
    function protoCreatedIds() {
        try { return JSON.parse(localStorage.getItem(PROTO_CREATED_KEY) || '[]') || []; } catch (e) { return []; }
    }
    function markProtoCreated(id) {
        try {
            var list = protoCreatedIds();
            if (list.indexOf(id) < 0) { list.push(id); localStorage.setItem(PROTO_CREATED_KEY, JSON.stringify(list)); }
        } catch (e) { /* ignore */ }
    }
    function isProtoCreated(id) { return protoCreatedIds().indexOf(String(id)) >= 0; }

    function getDeliveringAds(slotCode) {
        return getAds().filter(function (a) {
            normalizeAd(a);
            if (a.auditStatus !== 'approved') return false;
            if (a.deliveryStatus !== 'delivering' && a.deliveryStatus !== 'active') return false;
            if (a.source === 'user' && a.payStatus !== 'paid' && a.payStatus !== 'none') return false;
            if (slotCode && a.slotCode !== slotCode) return false;
            return true;
        });
    }

    function accountSummary(uid) {
        uid = uid || currentAdUid();
        var data = load();
        var pocket = ensureAccountPocket(data, uid);
        var ads = (data.ads || []).filter(function (a) { return a.advertiserUid === uid && !a.userDeleted; });
        return {
            uid: uid,
            balance: pocket.balance || 0,
            frozen: pocket.frozen || 0,
            available: pocket.balance || 0,
            total: (pocket.balance || 0) + (pocket.frozen || 0),
            pendingPay: 0,
            activeCount: ads.filter(function (a) { return a.deliveryStatus === 'delivering' || a.deliveryStatus === 'active'; }).length,
            advertiserStatus: (function () {
                var adv = (data.advertisers || []).filter(function (x) { return x.uid === uid; })[0];
                return adv ? adv.accountStatus : 'none';
            })(),
            pendingAudit: ads.filter(function (a) {
                return a.auditStatus === 'pending_review' &&
                    a.deliveryStatus !== 'removed' &&
                    a.deliveryStatus !== 'ended';
            }).length,
            impressions: ads.reduce(function (s, a) { return s + ((a.stats && a.stats.impressions) || 0); }, 0),
            clicks: ads.reduce(function (s, a) { return s + ((a.stats && a.stats.clicks) || 0); }, 0),
            spend: pocket.spent || ads.reduce(function (s, a) { return s + ((a.stats && a.stats.spend) || 0); }, 0)
        };
    }

    function adminOverview() {
        var ads = load().ads;
        var today = new Date().toISOString().slice(0, 10);
        var imp = 0; var clk = 0; var spend = 0;
        ads.forEach(function (a) {
            imp += a.stats.impressions || 0;
            clk += a.stats.clicks || 0;
            spend += a.stats.spend || 0;
        });
        return {
            total: ads.length,
            pendingAudit: ads.filter(function (a) {
                return a.auditStatus === 'pending_review' &&
                    a.deliveryStatus !== 'removed' &&
                    a.deliveryStatus !== 'ended';
            }).length,
            ended: ads.filter(function (a) { return a.deliveryStatus === 'ended'; }).length,
            advertisers: (load().advertisers || []).filter(function (a) { return a.accountStatus === 'approved'; }).length,
            active: ads.filter(function (a) { return a.deliveryStatus === 'delivering' || a.deliveryStatus === 'active'; }).length,
            todayImpressions: Math.round(imp * 0.08),
            todayClicks: Math.round(clk * 0.06),
            todaySpend: Math.round(spend * 0.05 * 100) / 100,
            userShare: ads.filter(function (a) { return a.source === 'user'; }).length,
            platformShare: ads.filter(function (a) { return a.source === 'platform'; }).length,
            date: today
        };
    }

    global.FLAdStore = {
        DEMO_UID: DEMO_UID,
        DEMO_AUTH_UID: DEMO_AUTH_UID,
        TEST01_AUTH_UID: TEST01_AUTH_UID,
        TEST01_EMAIL: TEST01_EMAIL,
        currentAdUid: currentAdUid,
        isDemoAdUid: isDemoAdUid,
        ensureAccountPocket: ensureAccountPocket,
        getAccountPocket: getAccountPocket,
        AUDIT_STATUS: AUDIT_STATUS,
        REFUND_AUDIT_STATUS: REFUND_AUDIT_STATUS,
        contentAuditKey: contentAuditKey,
        PAY_STATUS: PAY_STATUS,
        DELIVERY_STATUS: DELIVERY_STATUS,
        ADVERTISER_STATUS: ADVERTISER_STATUS,
        SOURCE: SOURCE,
        getPackages: function () { return load().packages.slice(); },
        getOrders: function (uid) {
            var o = load().orders || [];
            return uid ? o.filter(function (x) { return x.uid === uid; }) : o.slice();
        },
        getAdvertisers: function () { return (load().advertisers || []).slice(); },
        load: load,
        save: save,
        resetDemo: resetDemo,
        clearAdvertiserQual: clearAdvertiserQual,
        getAds: getAds,
        getAd: getAd,
        upsertAd: upsertAd,
        nextAdId: nextAdId,
        isProtoCreated: isProtoCreated,
        getDeliveringAds: getDeliveringAds,
        accountSummary: accountSummary,
        adminOverview: adminOverview,
        pushOpLog: pushOpLog,
        getSlots: function () { return load().slots.slice(); },
        getTargeting: function () { return JSON.parse(JSON.stringify(ensureExtras(load()).targeting)); },
        getFreqCaps: function () { return Object.assign({}, ensureExtras(load()).freqCaps); },
        getRbac: function () { return JSON.parse(JSON.stringify(ensureExtras(load()).rbac)); },
        getNotices: function (uid) {
            var list = ensureExtras(load()).notices || [];
            return uid ? list.filter(function (n) { return n.uid === uid; }) : list.slice();
        },
        getRefunds: function () { return (ensureExtras(load()).refunds || []).slice(); },
        getReconcileLogs: function () { return (ensureExtras(load()).reconcileLogs || []).slice(); },
        DEFAULT_RBAC: defaultRbac()
    };
})(typeof window !== 'undefined' ? window : this);
