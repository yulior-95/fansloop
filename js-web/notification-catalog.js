/**
 * 通知分类与通知偏好 · 两端共用配置（Web / H5）
 * 方案：docs/notification-preferences-optimization.md（第五～八节）
 *
 * - TABS：通知中心标签（地址参数 ?tab=）
 * - GROUPS：设置 › 通知偏好的分组；每组对应通知中心的一个或两个标签，事件带默认值和强制开启（lock）
 * - 偏好存储：localStorage `fl_notify_prefs_v2`（Web / H5 共用）
 *   { groups: { <groupKey>: bool }, events: { <eventKey>: { inapp, email, push } }, dnd: { on, start, end } }
 *   通知中心快捷设置、「通知设置」弹窗、设置页分组总开关读写同一个 groups。
 */
(function (global) {
    var STORE_KEY = 'fl_notify_prefs_v2';
    var LEGACY_KEY = 'fl_nf_settings_v1';

    var TABS = [
        { key: 'all', label: '全部' },
        { key: 'like', label: '赞和收藏' },
        { key: 'comment', label: '评论 @' },
        { key: 'follow', label: '新粉丝' },
        { key: 'review', label: '内容审核' },
        { key: 'live', label: '直播通知' },
        { key: 'subscription', label: '订阅提醒' },
        { key: 'income', label: '收益通知' },
        { key: 'system', label: '系统通知' }
    ];
    // 旧地址兼容：?tab=unread → 全部 + 仅看未读；?tab=expiry → 订阅提醒（到期提醒已并入）
    var TAB_ALIAS = { unread: 'all', expiry: 'subscription' };

    // 文案可按端区分：{ web: '…', h5: '…' }，与线上测试环境两端各自的文案一致（2026-12-11 查看）
    function surface() {
        var b = document.body;
        return b && (b.classList.contains('page-settings-h5') || b.classList.contains('page-notifications-h5')) ? 'h5' : 'web';
    }
    function txt(v) { return v && typeof v === 'object' ? v[surface()] : v; }

    // 事件：k 键名 / t 名称 / d 说明 / c 图标色 / i 图标 / def [站内, 邮件, 推送] 默认值 / lock [站内, 邮件, 推送] 强制开启 / adOnly 仅广告主可见
    // 默认值与强制开启沿用线上：只有「账户安全提醒」的邮件强制开启
    function ev(k, t, d, c, i, def, opt) {
        opt = opt || {};
        return { key: k, title: t, desc: d, color: c, icon: i, def: def, lock: opt.lock || [0, 0, 0], adOnly: !!opt.adOnly };
    }

    var GROUPS = [
        {
            key: 'interaction', title: '互动通知',
            desc: { web: '评论、点赞、@我、关注等社交互动', h5: '评论、点赞、@我、关注等社交互动' },
            icon: 'fa-solid fa-heart', grad: 'linear-gradient(135deg,#F472B6,#EC4899)', quickIcon: 'fa-solid fa-heart', quickColor: 'rose',
            tabs: ['like', 'comment', 'follow'],
            sections: [{ events: [
                ev('like', '点赞', { web: '有人点赞了你的内容', h5: '有人为你的内容点赞' }, 'rose', 'fa-solid fa-heart', [1, 0, 0]),
                ev('comment', '评论与回复', { web: '你的内容收到新评论或回复', h5: '你的内容收到新评论或他人回复你' }, 'blue', 'fa-solid fa-comment', [1, 1, 1]),
                ev('mention', '@我', { web: '有人在评论或动态中提到了你', h5: '他人在评论或动态中提到了你' }, 'violet', 'fa-solid fa-at', [1, 1, 1]),
                ev('follow', { web: '新关注者', h5: '新关注' }, '有用户关注了你', 'emerald', 'fa-solid fa-user-plus', [1, 0, 0]),
                ev('dm', '私信', { web: '收到新的私信或聊天消息', h5: '收到新私信或聊天消息' }, 'cyan', 'fa-regular fa-comments', [1, 0, 1])
            ] }]
        },
        {
            key: 'live', title: '直播通知', desc: '关注的创作者开播、直播预告，以及直播间的连麦、PK、上麦邀请',
            icon: 'fa-solid fa-tower-broadcast', grad: 'linear-gradient(135deg,#DC2626,#F59E0B)', quickIcon: 'fa-solid fa-tower-broadcast', quickColor: 'red',
            tabs: ['live'],
            note: '「连麦与 PK 邀请」「观众上麦申请」单独开关，关掉「关注的创作者开播」不影响它们。',
            sections: [{ events: [
                ev('live_start', '关注的创作者开播', '直播开始时立即推送', 'red', 'fa-solid fa-tower-broadcast', [1, 0, 1]),
                ev('live_preview', '直播预告', '关注的创作者发布直播预告', 'blue', 'fa-regular fa-calendar', [1, 0, 0]),
                ev('live_reserve', '直播预告开播提醒', '已预约的预告到点开播时提醒你', 'indigo', 'fa-regular fa-calendar-check', [0, 0, 0]),
                ev('live_invite', '连麦与 PK 邀请', '其他主播邀请你连麦或 PK', 'violet', 'fa-solid fa-people-arrows', [1, 0, 1]),
                ev('live_mic', '观众上麦申请', '直播中观众申请上麦', 'cyan', 'fa-solid fa-microphone', [1, 0, 1])
            ] }]
        },
        {
            key: 'subscription', title: '订阅提醒', desc: '订阅交易与订阅到期提醒',
            icon: 'fa-solid fa-crown', grad: 'linear-gradient(135deg,#A855F7,#EC4899)', quickIcon: 'fa-solid fa-crown', quickColor: 'violet',
            tabs: ['subscription'],
            sections: [{ events: [
                ev('sub_success', '订阅成功', '你订阅创作者成功', 'violet', 'fa-solid fa-circle-check', [1, 1, 0]),
                ev('sub_expiry', '订阅到期提醒', '你订阅的创作者即将到期时提醒续费', 'amber', 'fa-solid fa-hourglass-half', [0, 0, 0])
            ] }]
        },
        {
            key: 'income', title: '创作者收益通知',
            desc: { web: '打赏、订阅、提现等收益事件，强烈建议保持开启', h5: '打赏、订阅、提现等收益相关事件 · 强烈建议保持开启' },
            icon: 'fa-solid fa-coins', grad: 'linear-gradient(135deg,#F59E0B,#EC4899)', quickIcon: 'fa-solid fa-coins', quickColor: 'amber',
            // 「新订阅 / 续费」「订阅取消」归在本组，通知中心也显示在「收益通知」标签（第四轮）
            tabs: ['income'],
            sections: [{ events: [
                ev('tip', '打赏与礼物', { web: '粉丝向你打赏或送出礼物', h5: '有粉丝向你打赏或赠送礼物' }, 'amber', 'fa-solid fa-gift', [1, 1, 1]),
                ev('sub_new', '新订阅 / 续费', { web: '用户订阅或续费成功', h5: '用户订阅了你或自动续费成功' }, 'violet', 'fa-solid fa-crown', [1, 1, 1]),
                ev('sub_cancel', '订阅取消', { web: '用户取消了订阅', h5: '用户取消了对你的订阅' }, 'red', 'fa-solid fa-circle-xmark', [1, 0, 0]),
                ev('withdraw', '提现状态', { web: '从申请到到账的每一步', h5: '提现申请、处理、到账每一步' }, 'emerald', 'fa-solid fa-arrow-up-from-bracket', [1, 1, 1]),
                ev('recharge', '充值到账', '钱包充值成功提醒', 'blue', 'fa-solid fa-download', [0, 0, 0]),
                ev('income_report', '每周收益报告', { web: '打赏、订阅与增长周报', h5: '本周打赏 / 订阅 / 增长汇总' }, 'indigo', 'fa-solid fa-chart-line', [1, 1, 0])
            ] }]
        },
        {
            key: 'review', title: '内容审核', desc: '你发布的内容和广告的审核结果，以及内容分类调整',
            icon: 'fa-solid fa-clipboard-check', grad: 'linear-gradient(135deg,#6366F1,#A855F7)', quickIcon: 'fa-solid fa-clipboard-check', quickColor: 'indigo',
            tabs: ['review'],
            sections: [{ events: [
                ev('review_result', '内容审核结果', '投稿通过、拒绝或进入人工复审', 'indigo', 'fa-solid fa-clipboard-check', [0, 0, 0]),
                ev('cat_adjust', '内容分类调整', '平台调整了你内容的分类', 'violet', 'fa-solid fa-scale-balanced', [1, 0, 0]),
                ev('cat_appeal', '分类申诉结果', '你的分类申诉有了结果', 'blue', 'fa-solid fa-gavel', [1, 1, 0]),
                ev('ad_review', '广告审核', '广告审核通过或未通过', 'amber', 'fa-solid fa-rectangle-ad', [1, 1, 0], { adOnly: true })
            ] }]
        },
        {
            key: 'system', title: '系统通知',
            desc: { web: '账户安全、登录、活动公告等平台消息', h5: '账户安全、登录、活动公告等系统级消息' },
            icon: 'fa-solid fa-shield-halved', grad: 'linear-gradient(135deg,#3B82F6,#A855F7)', quickIcon: 'fa-solid fa-bullhorn', quickColor: 'blue',
            tabs: ['system'],
            sections: [
                { title: '账号与公告', events: [
                    ev('security', { web: '账户安全提醒', h5: '账户安全警报' },
                        { web: '异常登录、密码修改和 2FA 变更', h5: '异常登录、密码修改、2FA 变更（强制开启邮件）' },
                        'red', 'fa-solid fa-shield-halved', [0, 1, 0], { lock: [0, 1, 0] }),
                    ev('announce', 'GOODFANS 公告', { web: '功能上线、政策更新与系统维护', h5: '新功能上线、政策调整、系统维护' }, 'indigo', 'fa-solid fa-bullhorn', [1, 0, 1])
                ] },
                { title: '广告服务', events: [
                    ev('ad', '广告投放', '广告开始、暂停、恢复、结束投放', 'amber', 'fa-solid fa-rectangle-ad', [1, 1, 0], { adOnly: true }),
                    ev('ad_refund', '广告退款', '广告退款申请、未通过、已解冻', 'amber', 'fa-solid fa-money-bill-transfer', [1, 1, 0], { adOnly: true })
                ] },
                { title: '内容推送', events: [
                    ev('new_content', { web: '关注创作者的新内容', h5: '关注 / 订阅创作者发新内容' }, { web: '会员专属内容将优先提醒', h5: '付费会员专享内容会优先推送' }, 'violet', 'fa-solid fa-pen-to-square', [1, 0, 1]),
                    ev('trending', '热门趋势', { web: '每日、每周、每月趋势更新', h5: '每日热榜、周榜、月榜推送' }, 'emerald', 'fa-solid fa-fire', [1, 1, 0]),
                    ev('promo', { web: '活动与促销', h5: '活动与营销' }, { web: '空投、新人福利与限时优惠', h5: '空投、新人福利、限时优惠' }, 'amber', 'fa-solid fa-gift', [1, 0, 0])
                ] }
            ]
        }
    ];

    var CHANNELS = ['inapp', 'email', 'push'];

    function tabLabel(key) {
        for (var i = 0; i < TABS.length; i++) if (TABS[i].key === key) return TABS[i].label;
        return key;
    }

    function eachEvent(fn) {
        GROUPS.forEach(function (g) {
            g.sections.forEach(function (s) {
                s.events.forEach(function (e) { fn(e, g, s); });
            });
        });
    }

    function defaults() {
        var p = { groups: {}, events: {}, dnd: { on: true, start: '22:00', end: '08:00' } };
        GROUPS.forEach(function (g) { p.groups[g.key] = true; });
        eachEvent(function (e) {
            p.events[e.key] = { inapp: !!e.def[0], email: !!e.def[1], push: !!e.def[2] };
        });
        return p;
    }

    function load() {
        var p = defaults();
        var saved = null;
        try { saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch (e) { saved = null; }
        if (saved && typeof saved === 'object') {
            Object.keys(saved.groups || {}).forEach(function (k) { if (k in p.groups) p.groups[k] = !!saved.groups[k]; });
            Object.keys(saved.events || {}).forEach(function (k) {
                if (!p.events[k]) return;
                CHANNELS.forEach(function (c) { if (c in saved.events[k]) p.events[k][c] = !!saved.events[k][c]; });
            });
            if (saved.dnd) {
                if (saved.dnd.start) p.dnd.start = saved.dnd.start;
                if (saved.dnd.end) p.dnd.end = saved.dnd.end;
                if ('on' in saved.dnd) p.dnd.on = !!saved.dnd.on;
            }
        } else {
            // 旧版弹窗只存了免打扰时段
            try {
                var legacy = JSON.parse(localStorage.getItem(LEGACY_KEY) || '{}');
                if (legacy.dndStart) p.dnd.start = legacy.dndStart;
                if (legacy.dndEnd) p.dnd.end = legacy.dndEnd;
            } catch (e) { /* ignore */ }
        }
        // 强制开启的渠道永远为开
        eachEvent(function (e) {
            CHANNELS.forEach(function (c, i) { if (e.lock[i]) p.events[e.key][c] = true; });
        });
        return p;
    }

    function save(p) {
        try { localStorage.setItem(STORE_KEY, JSON.stringify(p)); } catch (e) { /* ignore */ }
        try { global.dispatchEvent(new CustomEvent('fl-notify-prefs-changed')); } catch (e) { /* ignore */ }
    }

    function reset() {
        try { localStorage.removeItem(STORE_KEY); } catch (e) { /* ignore */ }
        try { global.dispatchEvent(new CustomEvent('fl-notify-prefs-changed')); } catch (e) { /* ignore */ }
    }

    function setGroup(key, on) {
        var p = load();
        p.groups[key] = !!on;
        save(p);
    }

    // 演示账号是广告主；?ads=0 模拟没创建过广告的用户
    function isAdvertiser() {
        try { return new URLSearchParams(location.search).get('ads') !== '0'; } catch (e) { return true; }
    }

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    /** 渲染 6 个分组总开关（通知中心快捷设置 / 「通知设置」弹窗共用），只显示分组名，rowClass 由页面决定行样式 */
    function renderGroupSwitches(host, opts) {
        if (!host) return;
        opts = opts || {};
        var p = opts.draft || load();
        host.innerHTML = GROUPS.map(function (g) {
            return '<div class="' + (opts.rowClass || 'nf-setting-row') + '" data-nf-group-row="' + g.key + '">' +
                '<div class="lb"><i class="' + g.quickIcon + ' nfc-q-ic nfc-c-' + g.quickColor + '"></i> ' + esc(g.title) + '</div>' +
                '<div class="switch' + (p.groups[g.key] ? ' on' : '') + '" role="switch" tabindex="0" aria-checked="' + (p.groups[g.key] ? 'true' : 'false') +
                '" aria-label="' + esc(g.title) + '" data-nf-group="' + g.key + '"></div></div>';
        }).join('');
    }

    global.FLNotifyCatalog = {
        STORE_KEY: STORE_KEY,
        TABS: TABS,
        TAB_ALIAS: TAB_ALIAS,
        GROUPS: GROUPS,
        CHANNELS: CHANNELS,
        tabLabel: tabLabel,
        eachEvent: eachEvent,
        defaults: defaults,
        load: load,
        save: save,
        reset: reset,
        setGroup: setGroup,
        isAdvertiser: isAdvertiser,
        renderGroupSwitches: renderGroupSwitches,
        esc: esc,
        txt: txt,
        surface: surface,
        DND_COPY: '免打扰时段内只发送资金、账号安全类通知，其他通知仍会记录在通知中心，但不发邮件和推送。'
    };
})(window);
