/**
 * 通知中心 · 演示通知数据与渲染（Web / H5 共用）
 * 方案：docs/notification-preferences-optimization.md 5.1（标签）、5.2（每种通知所在标签与角标）
 *
 * 依赖 notification-catalog.js。必须放在 #nfFilter、#nfListRoot 之后，
 * 并在 content-ops-notices.js、notifications-filter.js 之前加载（它们启动时收集 .nf-item）。
 * 每条通知：tab 所在标签 / badge 条目角标 / ic 图标底色类 / fa 图标 / day 日期分组 / text 正文（静态演示 HTML）
 * href / acts[].href 可按端区分：{ web: 'x.html', h5: 'y.html' }。
 * expiresIn 待处理邀请的剩余秒数：列表显示走动的「邀请剩余 m:ss」，到 0 变「已失效」并去掉按钮（照线上 Web）。
 * state 直播互动与开播的状态：expired「已失效」/ handled「已处理」/ ended「直播已结束」，以胶囊跟在角标后，且不再给按钮（方案 5.6）。
 * liveState 预告 / 预约对应直播的状态：upcoming 未开播 / live 直播中 / ended 已结束（方案 5.7）。
 */
(function (global) {
    var C = global.FLNotifyCatalog;
    var listRoot = document.getElementById('nfListRoot');
    var filterHost = document.getElementById('nfFilter');
    if (!C || !listRoot) return;

    var SURFACE = document.body.classList.contains('page-notifications-h5') ? 'h5' : 'web';
    function pick(v) { return v && typeof v === 'object' ? v[SURFACE] : v; }

    var IMG = function (id, w) { return 'https://images.unsplash.com/' + id + '?w=' + (w || 200); };
    var LIVE_HOST = { web: 'create-live-host.html', h5: 'live-host.html' };

    // Web 与线上 Web 一致：只分「今天 · 日期」和「更早」，更早的条目时间显示「5月26日」；H5 保持今天 / 昨天 / 本周早些时候
    var DAYS = SURFACE === 'web'
        ? [
            { key: 'today', label: '今天 · 2026年5月27日', days: ['today'] },
            { key: 'earlier', label: '更早', days: ['yesterday', 'week'] }
        ]
        : [
            { key: 'today', label: '今天 · 2026年5月27日', days: ['today'] },
            { key: 'yesterday', label: '昨天 · 2026年5月26日', days: ['yesterday'] },
            { key: 'week', label: '本周早些时候', days: ['week'] }
        ];

    function timeText(n) {
        if (SURFACE !== 'web' || n.day === 'today') return n.time;
        return n.date || String(n.time).replace(/\s+/g, '');
    }

    // 在直播预告页点了「预约」才出现（fl_live_preview_reminds 含该预告 id，见 home.html），点「取消提醒」同步移除
    var PREVIEW_LS = 'fl_live_preview_reminds';
    var PREVIEW_ID = 'lp-jazz';
    function loadReminds() {
        try { return JSON.parse(localStorage.getItem(PREVIEW_LS) || '[]'); } catch (e) { return []; }
    }
    function previewPostReminded(n) {
        var T = global.FL_DISCOVER_TAXONOMY;
        var id = n && n.post && n.post.id;
        var post = id && T && T.getPost ? T.getPost(id) : null;
        if (post && T.isPreviewReminded) return T.isPreviewReminded(post);
        if (!id) return false;
        var list = loadReminds();
        if (list.indexOf(id) >= 0) return true;
        if (list.indexOf('off:' + id) >= 0) return false;
        return false;
    }
    function syncPreviewActs(n) {
        if (!n || n.badge !== '预告' || n.liveState !== 'upcoming') return;
        if (previewPostReminded(n)) n.acts = [];
        else n.acts = [{ label: '开播提醒', primary: 1 }];
    }

    var ITEMS = [
        /* —— 今天 —— */
        { day: 'today', unread: 1, tab: 'live', badge: '预约', ic: 't-preview', fa: 'fa-regular fa-calendar-check', av: 'photo-1500648767791-00dcc994a43e', role: 'creator',
            id: 'nfLivePreviewRemind', liveState: 'upcoming',
            text: '你已预约 <b>夜雨听弦</b> 的直播「周末爵士夜」· <b>明天 21:00</b> 开播，开播前会提醒你', time: '刚刚',
            acts: [{ label: '取消提醒', id: 'btnCancelPreviewRemind' }], thumb: 'photo-1516280440614-37939bbacd81',
            preview: { reserved: 1, creator: '夜雨听弦', title: '周末爵士夜 · 直播预告', desc: '一场轻松的爵士夜直播，开播后将为你发送提醒。', time: '明天 21:00' },
            post: { id: 'lp-jazz', title: '周末爵士夜', image: 'photo-1516280440614-37939bbacd81' } },
        { day: 'today', unread: 1, tab: 'live', badge: '预告', ic: 't-preview', fa: 'fa-regular fa-calendar', av: 'photo-1529626455594-4ff0802cfb7e', role: 'creator',
            liveState: 'upcoming',
            text: '<b>山野食光</b> 发布了直播预告「春日野餐直播」· <b>明天 19:30</b> 开播', time: '12 分钟前',
            acts: [{ label: '开播提醒', id: 'btnPreviewRemindPicnic', primary: 1 }], thumb: 'photo-1461749280684-dccba630e2f6',
            preview: { creator: '山野食光', title: '春日野餐直播', desc: '春日野餐便当现场制作，欢迎来聊天。', time: '明天 19:30' },
            post: { id: 'lp-picnic', title: '春日野餐直播', image: 'photo-1461749280684-dccba630e2f6' } },
        { day: 'today', unread: 1, tab: 'live', badge: '预告', ic: 't-preview', fa: 'fa-regular fa-calendar', av: 'photo-1535713875002-d1d0cf377fde', role: 'creator',
            liveState: 'upcoming',
            text: '<b>Game connoisseur</b> 发布了直播预告「Live preview」· <b>后天 16:55</b> 开播', time: '18 分钟前',
            acts: [{ label: '开播提醒', primary: 1 }], thumb: 'photo-1542751371-adc38448a05e',
            preview: { creator: 'Game connoisseur', title: 'Live preview', desc: '周末开黑前的直播预告，开播后会提醒已预约的观众。', time: '后天 16:55' },
            post: { id: 'lp-game', title: 'Live preview', image: 'photo-1542751371-adc38448a05e' } },
        { day: 'today', unread: 1, tab: 'live', badge: '预约', ic: 't-preview', fa: 'fa-regular fa-calendar-check', av: 'photo-1502767089025-6572583495b9', role: 'creator',
            liveState: 'live',
            text: '<b>声音之外</b> 正在直播：「卧室录音棚搭建」', time: '8 分钟前',
            extra: ['<span class="nfc-live-state"><span class="nfc-pulse-dot"></span>直播中</span>'],
            acts: [{ label: '立即观看', primary: 1 }], thumb: 'photo-1511379938547-c1f69419868d',
            preview: { reserved: 1, creator: '声音之外', title: '卧室录音棚搭建', desc: '从隔音到监听，把卧室改成能录音的空间。', time: '今天 21:00' },
            post: { title: '卧室录音棚搭建', image: 'photo-1511379938547-c1f69419868d' } },
        { day: 'today', unread: 1, tab: 'live', badge: '连麦', ic: 't-live', fa: 'fa-solid fa-people-arrows', av: 'photo-1500648767791-00dcc994a43e', role: 'creator',
            text: '<b>夜雨听弦</b> 与你匹配成功，邀请你连麦：「周末爵士夜 · 双人合奏」', time: '刚刚', expiresIn: 300,
            acts: [{ label: '去直播间', primary: 1, href: LIVE_HOST }], detail: { title: '连麦邀请' } },
        { day: 'today', unread: 1, tab: 'live', badge: 'PK', ic: 't-live', fa: 'fa-solid fa-bolt', av: 'photo-1531123897727-8f129e1688ce', role: 'creator',
            text: '<b>NovaPlay</b> 邀请你参加 PK「Apex 周五开黑 · 5 分钟礼物赛」', time: '刚刚',
            acts: [{ label: '去直播间', primary: 1, href: LIVE_HOST }], detail: { title: 'PK 邀请' } },
        { day: 'today', unread: 1, tab: 'live', badge: '上麦', ic: 't-live', fa: 'fa-solid fa-microphone', av: 'photo-1463453091185-61582044d556', role: 'member',
            text: '观众 <b>Kenji</b> 申请上麦：「想请教夜景长曝光参数」', time: '1 分钟前', extra: ['你的直播间 · 富士山夜拍'],
            acts: [{ label: '去直播间', primary: 1, href: LIVE_HOST }] },
        { day: 'today', unread: 1, tab: 'review', badge: '人工复审', ic: 't-review', fa: 'fa-solid fa-clipboard-check', role: 'platform',
            text: '<b>内容审核</b> 作品「胶片人像 · 午后窗光」已提交人工审核，预计 <b>24 小时内</b> 完成；通过后将公开展示。', time: '15 分钟前', extra: ['图文动态'],
            thumb: 'photo-1517841905240-472988babdf9' },
        { day: 'today', unread: 1, tab: 'review', badge: '审核通过', ic: 't-review', fa: 'fa-solid fa-circle-check', role: 'platform',
            text: '<b>内容审核通过</b> 您的内容「春日胶片 · 镰仓海边」已通过审核，正在发布。', time: '12 分钟前', extra: ['图文动态'],
            acts: [{ label: '查看详情', primary: 1 }], thumb: 'photo-1528164344705-47542687000d' },
        { day: 'today', unread: 1, tab: 'income', badge: '打赏', ic: 't-tip', fa: 'fa-solid fa-gift', av: 'photo-1535713875002-d1d0cf377fde',
            text: '<b>BlockTrader</b> 给你打赏了 <span class="amt">+50 USDT</span>「玫瑰」', time: '2 分钟前',
            acts: [{ label: '感谢', primary: 1 }, { label: '查看动态', post: 1 }], thumb: 'photo-1490806843957-31f4c9a91c65', post: { title: '富士山日出', image: 'photo-1490806843957-31f4c9a91c65' } },
        { day: 'today', unread: 1, tab: 'income', badge: '打赏', ic: 't-tip', fa: 'fa-solid fa-gift', av: 'photo-1494790108377-be9c29b29330',
            text: '<b>Sophie 🌸</b> 给你打赏了 <span class="amt">+28 USDT</span>「咖啡」', time: '6 分钟前',
            acts: [{ label: '感谢', primary: 1 }, { label: '查看动态', post: 1 }], post: { title: '咖啡馆胶片人像', image: 'photo-1495474472287-4d71bcdd2085' } },
        { day: 'today', unread: 1, tab: 'income', badge: '新订阅', ic: 't-sub', fa: 'fa-solid fa-crown', av: 'photo-1599566150163-29194dcaad36', role: 'subscriber',
            text: '<b>NeoMaster</b> 订阅了你的「专属内容」频道 <span class="nfc-plus">月费 28 USDT</span>', time: '8 分钟前', extra: ['第 1287 位订阅者'],
            acts: [{ label: '发欢迎私信', primary: 1 }, { label: '查看主页' }] },
        { day: 'today', unread: 1, tab: 'comment', badge: '评论', ic: 't-comment', fa: 'fa-solid fa-comment', av: 'photo-1438761681033-6461ffad8d80', role: 'member',
            text: '<b>Aria</b> 评论了你的动态「富士山日出」：', quote: '"这个角度的富士山真是绝了，能问下用的什么镜头吗？想求一份 RAW 文件参考一下色彩处理 🙏"', time: '18 分钟前',
            acts: [{ label: '回复', primary: 1 }, { label: '点赞' }, { label: '查看动态', post: 1 }], thumb: 'photo-1490806843957-31f4c9a91c65', post: { title: '富士山日出', image: 'photo-1490806843957-31f4c9a91c65' } },
        { day: 'today', unread: 1, tab: 'like', badge: '点赞', ic: 't-like', fa: 'fa-solid fa-heart', role: 'member',
            text: '<b>Aria 等 24 位用户</b> 赞了你的动态「富士山五合目 · 零下 4℃ 的清晨」', time: '36 分钟前', thumb: 'photo-1490806843957-31f4c9a91c65' },
        { day: 'today', unread: 1, tab: 'like', badge: '点赞', ic: 't-like', fa: 'fa-solid fa-heart', av: 'photo-1502685104226-ee32379fefbe', role: 'member',
            text: '<b>Maya</b> 赞了你的评论：「三脚架记得挂沙袋，山顶风大」', time: '40 分钟前' },
        { day: 'today', unread: 1, tab: 'like', badge: '收藏', ic: 't-like', fa: 'fa-solid fa-bookmark', av: 'photo-1544005313-94ddf0286df2', role: 'member',
            text: '<b>Mia</b> 收藏了你的动态「京都夜樱 · 祇园白川」', time: '42 分钟前', thumb: 'photo-1522383225653-ed111181a951' },
        { day: 'today', unread: 1, tab: 'follow', badge: '关注', ic: 't-follow', fa: 'fa-solid fa-user-plus', av: 'photo-1517841905240-472988babdf9', role: 'member',
            text: '<b>Echo</b> 关注了你', time: '45 分钟前', acts: [{ label: '查看主页', primary: 1 }] },
        { day: 'today', unread: 1, tab: 'live', badge: '开播', ic: 't-live', fa: 'fa-solid fa-tower-broadcast', av: 'photo-1531123897727-8f129e1688ce', role: 'creator',
            text: '<b>NovaPlay</b> 正在直播：「Apex 周五开黑 · 准点上分到大师」', time: '1 小时前', extra: ['<span class="nfc-live-state"><span class="nfc-pulse-dot"></span>直播中</span>'],
            acts: [{ label: '立即观看', primary: 1 }], thumb: 'photo-1542751371-adc38448a05e' },
        { day: 'today', unread: 1, tab: 'live', badge: '连麦', ic: 't-follow', fa: 'fa-solid fa-circle-check', av: 'photo-1494790108377-be9c29b29330', role: 'creator',
            text: '<b>声音之外</b> 连麦邀请已接受「富士山夜拍」', time: '1 小时前',
            acts: [{ label: '去直播间', primary: 1, href: LIVE_HOST }],
            detail: { title: '连麦邀请已接受', icon: 'fa-solid fa-circle-check', accent: 'success', text: '连麦邀请已接受：「富士山夜拍」' } },
        { day: 'today', unread: 1, tab: 'live', badge: '连麦', ic: 't-like', fa: 'fa-solid fa-circle-xmark', av: 'photo-1529626455594-4ff0802cfb7e', role: 'creator',
            text: '<b>山野食光</b> 连麦邀请已拒绝「富士山夜拍」', time: '1 小时前',
            detail: { title: '连麦邀请已拒绝', icon: 'fa-solid fa-circle-xmark', accent: 'danger', text: '连麦邀请已拒绝：「富士山夜拍」' } },
        { day: 'today', unread: 1, tab: 'live', badge: 'PK', ic: 't-live', fa: 'fa-solid fa-bolt', av: 'photo-1472099645785-5658abf4ff4e', role: 'creator',
            text: '<b>CipherLab</b> 邀请你参加 PK「摄影 vs 数码 · 15 分钟人气赛」', time: '1 小时前', state: 'expired', detail: { title: 'PK 邀请' } },
        { day: 'today', tab: 'live', badge: '连麦', ic: 't-live', fa: 'fa-solid fa-people-arrows', av: 'photo-1494790108377-be9c29b29330', role: 'creator',
            text: '<b>声音之外</b> 邀请你连麦：「卧室录音棚 · 和声练习」', time: '2 小时前', state: 'handled', detail: { title: '连麦邀请' } },
        { day: 'today', tab: 'live', badge: 'PK', ic: 't-live', fa: 'fa-solid fa-bolt', av: 'photo-1500648767791-00dcc994a43e', role: 'creator',
            text: '<b>夜雨听弦</b> 邀请你参加 PK「爵士 vs 摇滚 · 10 分钟人气赛」', time: '3 小时前', state: 'handled', detail: { title: 'PK 邀请' } },
        { day: 'today', unread: 1, tab: 'live', badge: '连麦', ic: 't-live', fa: 'fa-solid fa-people-arrows', av: 'photo-1438761681033-6461ffad8d80', role: 'creator',
            text: '<b>Lens 旅记</b> 邀请你连麦：「京都夜樱 · 双机位街拍」', time: '4 小时前', state: 'expired', detail: { title: '连麦邀请' } },
        { day: 'today', unread: 1, tab: 'live', badge: '连麦', ic: 't-system', fa: 'fa-regular fa-clock', av: 'photo-1500648767791-00dcc994a43e', role: 'creator',
            text: '<b>夜雨听弦</b> 连麦邀请已过期「富士山夜拍」', time: '5 小时前', state: 'expired',
            detail: { title: '连麦邀请已过期', icon: 'fa-regular fa-clock', accent: 'info', text: '连麦邀请已过期：「富士山夜拍」' } },
        { day: 'today', unread: 1, tab: 'live', badge: 'PK', ic: 't-follow', fa: 'fa-solid fa-circle-check', av: 'photo-1472099645785-5658abf4ff4e', role: 'creator',
            text: '<b>CipherLab</b> PK 邀请已接受「富士山夜拍 · 10 分钟人气赛」', time: '5 小时前',
            acts: [{ label: '去直播间', primary: 1, href: LIVE_HOST }],
            detail: { title: 'PK 邀请已接受', icon: 'fa-solid fa-circle-check', accent: 'success', text: 'PK 邀请已接受：「富士山夜拍 · 10 分钟人气赛」' } },
        { day: 'today', unread: 1, tab: 'live', badge: 'PK', ic: 't-like', fa: 'fa-solid fa-circle-xmark', av: 'photo-1438761681033-6461ffad8d80', role: 'creator',
            text: '<b>Lens 旅记</b> PK 邀请已拒绝「富士山夜拍 · 10 分钟人气赛」', time: '6 小时前',
            detail: { title: 'PK 邀请已拒绝', icon: 'fa-solid fa-circle-xmark', accent: 'danger', text: 'PK 邀请已拒绝：「富士山夜拍 · 10 分钟人气赛」' } },
        { day: 'today', unread: 1, tab: 'live', badge: 'PK', ic: 't-system', fa: 'fa-regular fa-clock', av: 'photo-1531123897727-8f129e1688ce', role: 'creator',
            text: '<b>NovaPlay</b> PK 邀请已过期「富士山夜拍 · 5 分钟礼物赛」', time: '6 小时前', state: 'expired',
            detail: { title: 'PK 邀请已过期', icon: 'fa-regular fa-clock', accent: 'info', text: 'PK 邀请已过期：「富士山夜拍 · 5 分钟礼物赛」' } },
        { day: 'today', unread: 1, tab: 'system', badge: '账号安全', ic: 't-security', fa: 'fa-solid fa-shield-halved', role: 'platform',
            text: '<b>新设备登录</b> 你的账号在新设备登录（东京 · Chrome）。如果不是你本人操作，请立即修改密码并下线其他设备。', time: '2 小时前',
            acts: [{ label: '查看详情' }] },
        { day: 'today', unread: 1, tab: 'comment', badge: '@ 我', ic: 't-mention', fa: 'fa-solid fa-at', av: 'photo-1517841905240-472988babdf9', role: 'member',
            text: '<b>Echo</b> 在动态中提到了你', quote: '"和我一起期待的 photographer，强烈推荐去看 Luna 这组 ✨"', time: '2 小时前',
            acts: [{ label: '回复', primary: 1 }, { label: '点赞' }, { label: '查看动态', post: 1 }], post: { title: 'Echo 的动态', image: 'photo-1517841905240-472988babdf9' } },
        { day: 'today', unread: 1, tab: 'subscription', badge: '即将到期', ic: 't-expiry', fa: 'fa-solid fa-hourglass-half',
            text: '<b>到期提醒</b> 你订阅的「山野食光 · 月度会员」将在 <b>24 小时</b> 后到期', time: '3 小时前', extra: ['续费 28 USDT/月'],
            acts: [{ label: '立即续费', primary: 1 }] },
        { day: 'today', unread: 1, tab: 'income', badge: '提现', ic: 't-tip', fa: 'fa-solid fa-coins',
            text: '提现订单 W20260527A01 已提交链上处理。<span class="amt">500 USDT</span>', time: '4 小时前', acts: [{ label: '前往钱包', primary: 1 }],
            detail: { title: '提现处理中', icon: 'fa-solid fa-wallet', amount: '500 USDT', text: '提现订单 W20260527A01 已提交链上处理。' } },
        { day: 'today', unread: 1, tab: 'system', badge: '活动', ic: 't-system', fa: 'fa-solid fa-bullhorn', role: 'platform', ann: 'growth-plan',
            text: '<b>平台活动</b> 创作者增长计划已开启 · 完成目标可获流量加权与专属徽章', time: '5 小时前', thumb: 'photo-1504384308090-c894fdcc538d' },
        { day: 'today', unread: 1, tab: 'system', badge: '活动', ic: 't-system', fa: 'fa-solid fa-gift', role: 'platform', ann: 'spring-festival',
            text: '<b>平台活动</b> 春季创作者节 · 投稿即有机会获得首页推荐位与 500 USDT 奖池', time: '6 小时前', thumb: 'photo-1522202176988-66273c2fd55f' },
        { day: 'today', unread: 1, tab: 'system', badge: '内容更新', ic: 't-system', fa: 'fa-solid fa-pen-to-square', av: 'photo-1529626455594-4ff0802cfb7e', role: 'creator',
            text: '<b>山野食光</b> 发布了新内容「春日野餐便当 · 会员专享」', time: '7 小时前',
            acts: [{ label: '去看看', href: 'creator-profile.html' }], thumb: 'photo-1461749280684-dccba630e2f6' },
        { day: 'today', unread: 1, tab: 'system', badge: '公告', ic: 't-system', fa: 'fa-solid fa-screwdriver-wrench', role: 'platform', ann: 'maintenance-notice',
            text: '<b>平台公告</b> 5 月 28 日 02:00–04:00 将进行钱包与结算模块维护，期间暂停充提', time: '8 小时前', thumb: 'photo-1451187580459-43490279c0fa' },

        { day: 'today', unread: 1, tab: 'system', badge: '广告投放', ic: 't-ad', fa: 'fa-solid fa-circle-play', role: 'platform', ad: 1,
            text: '<b>广告开始投放</b> 广告「胶片人像私教课」已开始投放。', time: '9 小时前',
            thumb: 'photo-1554048612-b6a482bc67e5',
            detail: { title: '广告开始投放', icon: 'fa-solid fa-circle-play', accent: 'success', img: 'photo-1554048612-b6a482bc67e5',
                text: '广告「胶片人像私教课」已开始投放，可在广告中心查看曝光与点击。',
                kv: [['广告名称', '胶片人像私教课'], ['投放位置', 'Web 首页信息流'], ['投放时间', '2026-05-27 08:00 – 06-03 23:59'], ['金额', '150 USDT']] } },

        /* —— 昨天 —— */
        { day: 'yesterday', tab: 'income', badge: '打赏', ic: 't-tip', fa: 'fa-solid fa-gift', av: 'photo-1500648767791-00dcc994a43e',
            text: '<b>WhaleX</b> 给你打赏了 <span class="amt">+200 USDT</span>「钻石」', time: '昨天 22:14', date: '5月26日',
            acts: [{ label: '感谢', primary: 1 }, { label: '查看动态', post: 1 }], post: { title: '东京夜景 · 新宿街头', image: 'photo-1540959733332-eab4deabeeaf' } },
        { day: 'yesterday', tab: 'live', badge: '预约', ic: 't-preview', fa: 'fa-regular fa-calendar-check', av: 'photo-1500648767791-00dcc994a43e', role: 'creator',
            liveState: 'ended',
            text: '<b>夜雨听弦</b> 开播了：「周末爵士夜」', time: '昨天 22:10', date: '5月26日',
            thumb: 'photo-1516280440614-37939bbacd81',
            preview: { reserved: 1, creator: '夜雨听弦', title: '周末爵士夜', desc: '一场轻松的爵士夜直播。', time: '5月26日 21:00' },
            post: { title: '周末爵士夜 · 直播预告', image: 'photo-1516280440614-37939bbacd81' } },
        { day: 'yesterday', tab: 'live', badge: '预约', ic: 't-preview', fa: 'fa-regular fa-calendar-check', av: 'photo-1502767089025-6572583495b9', role: 'creator',
            liveState: 'upcoming',
            text: '你预约的 <b>声音之外</b>「卧室录音棚搭建」将在 <b>20 分钟</b> 后开播', time: '昨天 20:40', date: '5月26日', extra: ['今晚 21:00'],
            thumb: 'photo-1511379938547-c1f69419868d',
            preview: { reserved: 1, creator: '声音之外', title: '卧室录音棚搭建', desc: '从隔音到监听，把卧室改成能录音的空间。', time: '今晚 21:00' },
            post: { title: '卧室录音棚搭建', image: 'photo-1511379938547-c1f69419868d' } },
        { day: 'yesterday', tab: 'income', badge: '月度结算', ic: 't-tip', fa: 'fa-solid fa-coins',
            text: '本月收益已结算到你的钱包：<span class="amt">2,840.50 USDT</span>，可随时提现到链上地址。', time: '昨天 18:00', date: '5月26日', acts: [{ label: '前往钱包', primary: 1 }],
            detail: { title: '收益到账', icon: 'fa-solid fa-wallet', amount: '2,840.50 USDT', text: '本月收益已结算，可随时提现至链上地址。' } },
        { day: 'yesterday', tab: 'live', badge: '开播', ic: 't-live', fa: 'fa-solid fa-tower-broadcast', av: 'photo-1438761681033-6461ffad8d80', role: 'creator',
            text: '<b>Lens 旅记</b> 开播了：「京都夜樱 · 祇园街拍」', time: '昨天 21:10', date: '5月26日', state: 'ended', thumb: 'photo-1522383225653-ed111181a951',
            detail: { title: '已结束', text: 'Lens 旅记「京都夜樱 · 祇园街拍」' } },
        { day: 'yesterday', tab: 'live', badge: '预告', ic: 't-preview', fa: 'fa-regular fa-calendar', av: 'photo-1529626455594-4ff0802cfb7e', role: 'creator',
            liveState: 'ended',
            text: '<b>山野食光</b> 开播了：「春日野餐直播」', time: '昨天 19:40', date: '5月26日',
            thumb: 'photo-1461749280684-dccba630e2f6',
            preview: { creator: '山野食光', title: '春日野餐直播', desc: '春日野餐便当现场制作。', time: '5月26日 19:30' },
            post: { title: '春日野餐直播', image: 'photo-1461749280684-dccba630e2f6' } },
        { day: 'yesterday', tab: 'comment', badge: '回复', ic: 't-comment', fa: 'fa-solid fa-reply', av: 'photo-1463453091185-61582044d556', role: 'member',
            text: '<b>Mason</b> 回复了你的评论：「下次约咖啡馆现场，期待」', time: '昨天 15:22', date: '5月26日',
            acts: [{ label: '回复', primary: 1 }, { label: '点赞' }, { label: '查看动态', post: 1 }], post: { title: '咖啡馆胶片人像', image: 'photo-1495474472287-4d71bcdd2085' } },
        { day: 'yesterday', tab: 'subscription', badge: '订阅成功', ic: 't-sub', fa: 'fa-solid fa-circle-check',
            text: '你已成功订阅 <b>山野食光</b>「月度会员」<span class="nfc-plus">28 USDT/月</span>，有效期至 6 月 26 日', time: '昨天 14:30', date: '5月26日',
            acts: [{ label: '查看主页', primary: 1 }] },
        { day: 'yesterday', tab: 'income', badge: '内容售出', ic: 't-tip', fa: 'fa-solid fa-bag-shopping', av: 'photo-1544005313-94ddf0286df2',
            text: '<b>Mia</b> 购买了你的付费内容「东京夜景调色预设」 <span class="amt">+12 USDT</span>', time: '昨天 13:08', date: '5月26日' },
        { day: 'yesterday', tab: 'income', badge: '取消订阅', ic: 't-sub', fa: 'fa-solid fa-circle-xmark', av: 'photo-1506794778202-cad84cf45f1d', role: 'subscriber',
            text: '<b>Kai</b> 取消了对你的订阅，6 月 3 日到期后不再续费', time: '昨天 11:52', date: '5月26日' },
        { day: 'yesterday', tab: 'review', badge: '审核未通过', ic: 't-review', fa: 'fa-solid fa-circle-xmark', role: 'platform',
            text: '<b>内容审核</b> 作品「深夜食堂 vlog」未通过审核：封面含未打码的品牌标识，修改后可重新提交。', time: '昨天 11:20', date: '5月26日',
            acts: [{ label: '查看详情', primary: 1 }], thumb: 'photo-1546069901-ba9599a7e63c' },
        { day: 'yesterday', tab: 'review', badge: '分类调整', ic: 't-review', fa: 'fa-solid fa-scale-balanced', role: 'platform',
            text: '<b>分类调整</b> 平台将你的作品「京都夜樱」分类由「旅行」调整为「摄影」。', time: '昨天 10:45', date: '5月26日', thumb: 'photo-1522383225653-ed111181a951' },
        { day: 'yesterday', tab: 'system', badge: '公告', ic: 't-system', fa: 'fa-solid fa-shield-halved', role: 'platform', ann: 'compliance-update',
            text: '<b>平台公告</b> Web3 创作者合规指引更新 · 请完成 KYC 与内容自查清单', time: '昨天 10:30', date: '5月26日', thumb: 'photo-1563986768609-322da13575f3' },
        { day: 'yesterday', tab: 'income', badge: '充值', ic: 't-tip', fa: 'fa-solid fa-download',
            text: '充值 <span class="amt">100 USDT</span> 已到账（BEP20）。', time: '昨天 09:12', date: '5月26日', acts: [{ label: '前往钱包', primary: 1 }],
            detail: { title: '充值到账', icon: 'fa-solid fa-wallet', amount: '100 USDT', text: '充值已到账（BEP20），可在钱包查看流水。' } },
        { day: 'yesterday', tab: 'review', badge: '广告审核', ic: 't-ad', fa: 'fa-solid fa-rectangle-ad', role: 'platform', ad: 1,
            text: '<b>广告审核通过</b> 广告「春季胶片课程推广」已通过审核，将于 5 月 28 日 10:00 开始投放。', time: '昨天 08:30', date: '5月26日',
            thumb: 'photo-1516035069371-29a1b244cc32',
            detail: { title: '广告审核通过', icon: 'fa-solid fa-circle-check', accent: 'success', img: 'photo-1516035069371-29a1b244cc32',
                text: '广告「春季胶片课程推广」已通过审核，将按计划开始投放。',
                kv: [['广告名称', '春季胶片课程推广'], ['投放位置', 'Web 首页信息流 · H5 首页弹窗'], ['投放时间', '2026-05-28 10:00 – 06-10 23:59'], ['金额', '300 USDT']] } },
        { day: 'yesterday', tab: 'review', badge: '广告审核', ic: 't-ad', fa: 'fa-solid fa-rectangle-ad', role: 'platform', ad: 1,
            text: '<b>广告审核未通过</b> 广告「夏日写真集预售」素材含未授权的品牌标识，修改后可重新提交。', time: '昨天 07:50', date: '5月26日',
            acts: [{ label: '修改广告', primary: 1, href: 'ad-center.html' }], thumb: 'photo-1469334031218-e382a71b716b',
            detail: { title: '广告审核未通过', icon: 'fa-solid fa-circle-xmark', accent: 'danger', img: 'photo-1469334031218-e382a71b716b',
                text: '广告「夏日写真集预售」未通过审核：素材含未授权的品牌标识。请修改后重新提交审核。',
                kv: [['广告名称', '夏日写真集预售'], ['未通过原因', '素材含未授权的品牌标识']] } },
        { day: 'yesterday', tab: 'system', badge: '举报', ic: 't-service', fa: 'fa-solid fa-flag', role: 'platform',
            text: '<b>举报处理结果</b> 你举报的评论「…」已核实违规，已删除并警告发布者。感谢你的反馈。', time: '昨天 08:05', date: '5月26日',
            acts: [{ label: '查看记录', href: 'my-appeals.html' }] },

        /* —— 本周早些时候 —— */
        { day: 'week', tab: 'subscription', badge: '已到期', ic: 't-expiry', fa: 'fa-solid fa-hourglass-end',
            href: { web: 'subscriptions.html?focus=expired', h5: 'subscriptions.html?tab=expired' },
            text: '<b>订阅已到期</b> 你订阅的「Lens 旅记 · 月度会员」已到期，订阅专享内容已锁定，重新订阅后可再次查看', time: '5 月 22 日',
            acts: [{ label: '查看已到期订阅', primary: 1, href: { web: 'subscriptions.html?focus=expired', h5: 'subscriptions.html?tab=expired' } }] },
        { day: 'week', tab: 'system', badge: '账号处罚', ic: 't-security', fa: 'fa-solid fa-user-slash', role: 'platform',
            text: '<b>直播被中断</b> 你的直播「深夜电台」因背景音乐侵权被中断，24 小时内不能开播。如有异议可提交申诉。', time: '5 月 25 日',
            acts: [{ label: '去申诉', primary: 1, href: 'my-appeals.html' }] },
        { day: 'week', tab: 'review', badge: '违规下架', ic: 't-review', fa: 'fa-solid fa-ban', role: 'platform',
            text: '<b>内容违规下架</b> 作品「夜跑路线分享」含未经授权的他人肖像，已下架。', time: '5 月 25 日',
            acts: [{ label: '去申诉', href: 'my-appeals.html' }] },
        { day: 'week', tab: 'review', badge: '申诉结果', ic: 't-review', fa: 'fa-solid fa-gavel', role: 'platform',
            text: '<b>分类申诉结果</b> 你对「富士山日出」的分类申诉已通过，分类已恢复为「旅行」。', time: '5 月 24 日' },
        { day: 'week', tab: 'system', badge: '申诉', ic: 't-service', fa: 'fa-solid fa-scale-balanced', role: 'platform',
            text: '<b>申诉进度</b> 你对打赏记录「+200 USDT · 钻石礼物」提交的申诉已受理，预计 3 个工作日内处理。', time: '5 月 24 日',
            acts: [{ label: '查看进度', href: 'my-appeals.html' }] },
        { day: 'week', tab: 'system', badge: '退款', ic: 't-service', fa: 'fa-solid fa-receipt', role: 'platform',
            text: '<b>退款结果</b> 你申请的数字作品「胶片质感 LUT 包」退款已通过，<b>12 USDT</b> 已退回余额。', time: '5 月 23 日',
            acts: [{ label: '查看售后记录', href: 'after-sales.html' }] },
        { day: 'week', tab: 'income', badge: '退款扣回', ic: 't-tip', fa: 'fa-solid fa-rotate-left',
            text: '买家申请退款，作品「东京夜景调色预设」对应收益 <span class="nfc-minus">-8 USDT</span> 已扣回。', time: '5 月 23 日',
            acts: [{ label: '查看账变', href: 'transactions.html' }] },
        { day: 'week', tab: 'system', badge: '广告投放', ic: 't-ad', fa: 'fa-solid fa-circle-pause', role: 'platform', ad: 1,
            text: '<b>广告暂停投放</b> 广告「新品摄影集预售」已暂停投放，剩余投放天数已冻结，恢复后结束时间顺延。', time: '5 月 23 日',
            thumb: 'photo-1452587925148-ce544e77e70d',
            detail: { title: '广告暂停投放', icon: 'fa-solid fa-circle-pause', accent: 'warning', img: 'photo-1452587925148-ce544e77e70d',
                text: '广告「新品摄影集预售」已暂停投放，剩余投放天数已冻结，恢复投放后结束时间顺延。暂停不会自动退款。',
                kv: [['广告名称', '新品摄影集预售'], ['已投放', '5 月 20 日 – 5 月 23 日'], ['剩余天数', '4 天（已冻结）']] } },
        { day: 'week', tab: 'system', badge: '广告退款', ic: 't-ad', fa: 'fa-solid fa-money-bill-transfer', role: 'platform',
            text: '<b>广告退款已解冻</b> 广告「冬季胶片课程推广」退款 <b>48 USDT</b> 已解冻，退回广告余额。', time: '5 月 22 日',
            acts: [{ label: '查看广告', primary: 1, href: 'ad-center.html' }], thumb: 'photo-1500051638674-ff996a0ec29e', ad: 1,
            detail: { title: '广告退款已解冻', icon: 'fa-solid fa-money-bill-transfer', accent: 'success', img: 'photo-1500051638674-ff996a0ec29e', amount: '48 USDT',
                text: '广告「冬季胶片课程推广」未消耗的金额已解冻，退回广告余额，可用于新的投放。',
                kv: [['广告名称', '冬季胶片课程推广'], ['退款原因', '提前结束投放'], ['退回至', '广告余额']] } },
        { day: 'week', tab: 'income', badge: '收益周报', ic: 't-tip', fa: 'fa-solid fa-chart-line',
            text: '上周收益报告：打赏 <span class="amt">412 USDT</span> · 新增订阅 38 位 · 获赞 2,184 次', time: '5 月 22 日', acts: [{ label: '前往钱包', primary: 1 }],
            detail: { title: '每周收益报告', icon: 'fa-solid fa-chart-line', amount: '412 USDT', text: '上周打赏 412 USDT · 新增订阅 38 位 · 获赞 2,184 次。' } },
        { day: 'week', tab: 'income', badge: '提现', ic: 't-tip', fa: 'fa-solid fa-coins',
            text: '提现订单 W20260521B07 未成功，资金已退回可用余额。<span class="amt">120 USDT</span>', time: '5 月 21 日', acts: [{ label: '前往钱包', primary: 1 }],
            detail: { title: '提现未成功', icon: 'fa-solid fa-wallet', accent: 'danger', amount: '120 USDT', text: '提现订单 W20260521B07 未成功，资金已退回可用余额。' } },
        { day: 'week', tab: 'income', badge: '提现', ic: 't-tip', fa: 'fa-solid fa-coins',
            text: '提现订单 W20260521B07 已提交链上处理。<span class="amt">120 USDT</span>', time: '5 月 21 日', acts: [{ label: '前往钱包', primary: 1 }],
            detail: { title: '提现处理中', icon: 'fa-solid fa-wallet', amount: '120 USDT', text: '提现订单 W20260521B07 已提交链上处理。' } },
        { day: 'week', tab: 'income', badge: '积分', ic: 't-tip', fa: 'fa-solid fa-star',
            text: '积分兑换成功：「直播礼物券 ×3」已放入你的背包，消耗 <b>600</b> 积分。', time: '5 月 21 日',
            acts: [{ label: '去积分商城', href: 'points-mall.html' }] },
        { day: 'week', tab: 'income', badge: '邀请奖励', ic: 't-tip', fa: 'fa-solid fa-user-group',
            text: '你邀请的好友完成首次充值，邀请奖励 <span class="amt">+5 USDT</span> 已到账。', time: '5 月 20 日' },
        { day: 'week', tab: 'income', badge: '续费', ic: 't-sub', fa: 'fa-solid fa-crown', av: 'photo-1502685104226-ee32379fefbe', role: 'subscriber',
            text: '<b>Maya 等 6 位粉丝</b> 续订了你的月度订阅 <span class="nfc-plus">+168 USDT</span>', time: '5 月 19 日' },
        { day: 'week', tab: 'system', badge: '热门', ic: 't-system', fa: 'fa-solid fa-fire', role: 'platform',
            text: '<b>本周热门</b> 话题「#春日胶片」登上周榜第 1，已有 1.2 万条作品参与。', time: '5 月 19 日',
            acts: [{ label: '查看更多', href: 'topics.html' }] }
    ];

    var esc = C.esc;

    var STATE = {
        expired: ['fa-regular fa-clock', '已失效'],
        handled: ['fa-solid fa-check', '已处理'],
        ended: ['fa-regular fa-circle-stop', '直播已结束']
    };
    function stateHtml(n) {
        var st = n && STATE[n.state];
        return st ? '<span class="nfc-state"><i class="' + st[0] + '" data-fl-icon-skip="1"></i>' + st[1] + '</span>' : '';
    }

    // 待处理邀请的倒计时（照线上 Web：「邀请剩余 m:ss」每秒走动，到 0 变「已失效」、去掉按钮）。
    // 演示可用 ?countdown=秒数 缩短，便于看到到期后的样子。
    var CD_PARAM = parseInt(new URLSearchParams(location.search).get('countdown'), 10);
    var LOADED_AT = Date.now();
    ITEMS.forEach(function (n) {
        if (n.expiresIn) n.deadline = LOADED_AT + ((CD_PARAM > 0 ? CD_PARAM : n.expiresIn) - 1) * 1000; // 首帧显示 4:59，与线上一致
    });
    function leftText(n) {
        var sec = Math.max(0, Math.ceil((n.deadline - Date.now()) / 1000));
        return '邀请剩余 ' + Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
    }
    function countdownHtml(n) {
        return n.deadline && !n.state ? '<span class="dot" data-nf-cd-dot></span><span class="nfc-countdown" data-nf-countdown>' + leftText(n) + '</span>' : '';
    }
    function tickCountdowns() {
        var live = 0;
        ITEMS.forEach(function (n, i) {
            if (!n.deadline || n.state) return;
            var row = listRoot && listRoot.querySelector('.nf-item[data-nf-idx="' + i + '"]');
            if (Date.now() < n.deadline) {
                live++;
                var el = row && row.querySelector('[data-nf-countdown]');
                if (el) el.textContent = leftText(n);
                return;
            }
            // 到期：与线上一致变「已失效」，不再给按钮
            n.state = 'expired';
            delete n.acts;
            if (!row) return;
            row.setAttribute('data-nf-state', 'expired');
            row.querySelectorAll('[data-nf-countdown], [data-nf-cd-dot]').forEach(function (x) { x.remove(); });
            var badge = row.querySelector('.nf-meta .nfc-badge');
            if (badge) badge.insertAdjacentHTML('afterend', stateHtml(n));
            var act = row.querySelector('.nf-act');
            if (act) act.remove();
        });
        if (!live) clearInterval(cdTimer);
    }
    var cdTimer = 0;

    function bg(id, w) { return id ? ' style="background-image:url(\'' + IMG(id, w) + '\')"' : ''; }

    // 线上通知中心按钮图标（2026-12-12 查看）；回复、点赞、查看动态线上不带图标
    var ACT_ICON = {
        '感谢': 'fa-solid fa-heart', '前往钱包': 'fa-solid fa-wallet', '查看主页': 'fa-regular fa-user', '查看详情': 'fa-solid fa-file-lines',
        '立即续费': 'fa-solid fa-rotate', '发欢迎私信': 'fa-solid fa-paper-plane', '立即观看': 'fa-solid fa-circle-play',
        '开播提醒': 'fa-regular fa-bell'
    };

    function itemHtml(n) {
        var href = pick(n.href);
        var ended = n.liveState === 'ended';
        var attrs = ' data-nf-idx="' + ITEMS.indexOf(n) + '" data-nf-type="' + n.tab + '" data-nf-badge="' + esc(n.badge) + '"' +
            (n.liveState ? ' data-nf-live-state="' + esc(n.liveState) + '"' : '') +
            (n.state ? ' data-nf-state="' + esc(n.state) + '"' : '') +
            (href ? ' data-nf-href="' + esc(href) + '"' : '') +
            (n.ann ? ' data-nf-announcement-id="' + n.ann + '"' : '') +
            (n.role ? ' data-actor-role="' + n.role + '"' : '') +
            (n.tipContext ? ' data-nf-tip-context="' + n.tipContext + '"' : '');
        var endedBadge = ended
            ? '<span class="nf-ended"><i class="fa-regular fa-circle-stop" aria-hidden="true"></i>直播已结束</span>'
            : '';
        var meta = '<span><i class="fa-regular fa-clock"></i> ' + esc(timeText(n)) + '</span><span class="dot"></span>' +
            '<span class="nfc-badge">' + esc(n.badge) + '</span>' +
            endedBadge + stateHtml(n) + countdownHtml(n) +
            (n.extra || []).map(function (x) { return '<span class="dot"></span><span>' + x + '</span>'; }).join('');
        syncPreviewActs(n);
        var acts = (ended || n.state) ? '' : (n.acts || []).map(function (a) {
            // 「查看动态」：H5 进作品详情页，Web 打开作品详情抽屉（notifications-interactions.js）
            var h = pick(a.post ? { h5: 'content-detail.html' } : a.href);
            return '<button type="button"' + (a.id ? ' id="' + a.id + '"' : '') + (a.primary ? ' class="primary"' : '') + (h ? ' data-nf-href="' + esc(h) + '"' : '') + '>' + (ACT_ICON[a.label] ? '<i class="' + ACT_ICON[a.label] + '"></i> ' : '') + esc(a.label) + '</button>';
        }).join('');
        return '<div class="nf-item' + (n.unread ? ' unread' : '') + '"' + (n.id ? ' id="' + n.id + '"' : '') + attrs + '>' +
            '<div class="nf-ic ' + n.ic + '"><i class="' + n.fa + '"></i>' + (n.av ? '<div class="av-mini"' + bg(n.av, 80) + '></div>' : '') + '</div>' +
            '<div class="nf-body"><div class="nf-text">' + n.text + '</div>' +
            (n.quote ? '<div class="nf-quote">' + esc(n.quote) + '</div>' : '') +
            '<div class="nf-meta"' + (n.quote ? ' style="margin-top:6px"' : '') + '>' + meta + '</div>' +
            (acts ? '<div class="nf-act">' + acts + '</div>' : '') +
            '</div>' +
            (n.thumb ? '<div class="nf-thumb' + (n.ad ? ' nfc-ad-thumb' : '') + '"' + bg(n.thumb) + '></div>' : '') +
            '</div>';
    }

    function renderList() {
        listRoot.innerHTML = DAYS.map(function (d) {
            var rows = ITEMS.filter(function (n) { return d.days.indexOf(n.day) >= 0 && (!n.when || n.when()); });
            if (!rows.length) return '';
            return '<div class="nf-day" data-day="' + d.key + '" role="button" tabindex="0" aria-expanded="true"><span>' + d.label + '</span>' +
                '<span class="nf-day-toggle">收起 <i class="fa-solid fa-chevron-up"></i></span></div>' + rows.map(itemHtml).join('');
        }).join('');
    }

    function renderTabs() {
        if (!filterHost) return;
        var q = new URLSearchParams(location.search).get('tab') || 'all';
        q = C.TAB_ALIAS[q] || q;
        filterHost.innerHTML = C.TABS.map(function (t) {
            return '<div class="ck' + (t.key === q ? ' active' : '') + '" data-tab="' + t.key + '">' + esc(t.label) +
                (t.key === 'all' ? '' : ' <span class="cnt" data-cnt-for="' + t.key + '"></span>') +
                '</div>';
        }).join('');
    }

    renderTabs();
    renderList();
    if (ITEMS.some(function (n) { return n.deadline && !n.state; })) cdTimer = setInterval(tickCountdowns, 1000);

    var cancelBtn = document.getElementById('btnCancelPreviewRemind');
    if (cancelBtn) {
        // 先于 notifications-interactions.js 的按钮处理（它只移除条目），这里同步清掉预约记录
        cancelBtn.addEventListener('click', function () {
            try {
                var T = global.FL_DISCOVER_TAXONOMY;
                var post = T && T.getPost ? T.getPost(PREVIEW_ID) : { id: PREVIEW_ID };
                if (T && T.setPreviewReminded) T.setPreviewReminded(post, false);
                else localStorage.setItem(PREVIEW_LS, JSON.stringify(loadReminds().filter(function (x) { return x !== PREVIEW_ID && x !== 'off:' + PREVIEW_ID; }).concat(['off:' + PREVIEW_ID])));
            } catch (e) { /* ignore */ }
        });
    }

    global.FLNotifyCenterData = { ITEMS: ITEMS, surface: SURFACE, img: IMG, pick: pick, timeText: timeText, stateHtml: stateHtml };
})(window);
