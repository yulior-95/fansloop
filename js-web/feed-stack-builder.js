/**
 * Feed 竖滑内容生成 · 推荐 / 关注 / 直播各 30 条
 */
(function (global) {
    var COUNT = 30;
    var CREATORS = [
        { name: '山野食光', av: 'photo-1487412720507-e7ab37603c6f', lv: 6, tags: ['摄影', '旅行'], verified: true },
        { name: 'Lens 旅记', av: 'photo-1438761681033-6461ffad8d80', lv: 8, tags: ['视频', '京都'], verified: true, quality: true },
        { name: '夜雨听弦', av: 'photo-1500648767791-00dcc994a43e', lv: 7, tags: ['音乐', '现场'], verified: true },
        { name: '代码诗人', av: 'photo-1502685104226-ee32379fefbe', lv: 9, tags: ['科技', 'Web3'], verified: true },
        { name: '银盐时代', av: 'photo-1438761681033-6461ffad8d80', lv: 5, tags: ['胶片', '人像'], verified: false },
        { name: '咖啡店主', av: 'photo-1500648767791-00dcc994a43e', lv: 4, tags: ['生活', 'Vlog'], verified: false },
        { name: '夜间速写', av: 'photo-1502685104226-ee32379fefbe', lv: 6, tags: ['绘画', '直播'], verified: true }
    ];
    var COVERS = [
        'photo-1490806843957-31f4c9a91c65',
        'photo-1506905925346-21bda4d32df4',
        'photo-1465847899084-d164df4dedc6',
        'photo-1522383225653-ed111181a951',
        'photo-1516280440614-37939bbacd81',
        'photo-1493612276216-ee3925520721',
        'photo-1502602898657-3e91760cbb34',
        'photo-1542435503-956c469947f6',
        'photo-1493976040374-85c8e12f0c0e'
    ];
    var TEXTS = [
        '清晨五合目的云海，像被风轻轻吹散的奶油 ☁️ 35mm 定焦在零下 4℃ 拍了三小时。',
        '京都樱花季隐秘机位整理 · GPS + 构图建议 + 原图包。',
        '雨夜小提琴现场，全程不带预告，欢迎来听 🎻',
        'Web3 创作者经济 AMA · 链上订阅与粉丝分层运营。',
        '周末爵士夜直播预告 · 曲目单已整理好。',
        '深夜咖啡馆问答 · 聊聊创作者如何定价订阅内容。',
        '富士山日出延时 · 4K 素材已上传会员区。',
        '街头摄影一日 · 光影与构图实战记录。'
    ];
    var HASHTAGS = ['#富士山', '#旅行摄影', '#爵士夜', '#Web3', '#直播预告', '#Vlog'];
    var FEED_VIDEOS = [
        'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
        'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
        'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
        'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4'
    ];

    function esc(s) {
        var d = document.createElement('div');
        d.textContent = s == null ? '' : String(s);
        return d.innerHTML;
    }

    /**
     * 首页信息流的分级演示（规格 §11，与发现页同规则）：推荐、关注各放一条敏感、一条 18+。
     * 游客只看全年龄；登录用户按 FL_CONTENT_PREFS：看不到的 18+、被「严格」档隐藏的敏感不出现，
     * 「标准」档的敏感由 content-rating-view.js 加遮罩。
     */
    var RATED = { rec: { 1: 'sensitive', 4: 'adult' }, follow: { 1: 'sensitive', 2: 'adult' } };
    var RATED_TEXT = {
        sensitive: '深夜耳语 ASMR · 戴上耳机，陪你慢慢入睡。',
        adult: '雨夜私房写真 · 订阅者可看完整组图。'
    };

    function ratingOf(stackKind, i) {
        return (RATED[stackKind] && RATED[stackKind][i]) || 'all';
    }

    /** 游客：没确认成年只看全年龄；确认成年后与登录用户同规则（docs/adult-content-optimization.md §4.4） */
    function ratingHidden(rating, id, guest) {
        if (!rating || rating === 'all') return false;
        var P = global.FL_CONTENT_PREFS;
        if (!P || !P.hiddenByRating) return !!guest;
        return !!P.hiddenByRating({ id: id, rating: rating }, { guest: !!guest });
    }

    function pick(arr, i) {
        return arr[i % arr.length];
    }

    function formatNum(n) {
        return n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : String(n);
    }

    function mediaWatermark(creator) {
        if (!global.FLCreatorWatermark) return '';
        var name = creator && creator.name ? creator.name : 'creator';
        var handle = name.charAt(0) === '@' ? name : '@' + name;
        return global.FLCreatorWatermark.overlayHtml(handle);
    }

    function pickText(i) {
        var base = pick(TEXTS, i);
        if (i % 8 === 0) {
            return base + ' 凌晨从东京包车出发，三点半到五合目停车场；零下 4℃ 里手指几乎握不住快门。云海从深谷翻涌上来，金色光线只持续不到八分钟。附上拍摄参数、机位示意与后期思路，希望对同样在路上的你有帮助。';
        }
        if (i % 11 === 3) {
            return base + ' 完整版包含分轨试听、排练花絮与幕后采访，订阅者可下载 4K 母带与曲谱注释 PDF。';
        }
        return base;
    }

    function wrapPostText(innerHtml, extraClass, opts) {
        extraClass = extraClass || '';
        if (opts && opts.plain) {
            return '<div class="post-text' + extraClass + '"><div class="post-text-inner">' + innerHtml + '</div></div>';
        }
        return (
            '<div class="post-text post-text--clampable' + extraClass + '">' +
            '<div class="post-text-inner">' + innerHtml + '</div>' +
            '<button type="button" class="post-text-toggle" hidden aria-expanded="false">' +
            '<span class="post-text-toggle-more">更多</span>' +
            '<span class="post-text-toggle-less">收起</span>' +
            '</button></div>'
        );
    }

    var CREATOR_LIVE_HOST = {
        '山野食光': 'shanye',
        'Lens 旅记': 'lens',
        '夜雨听弦': 'yeyu',
        '代码诗人': 'codepoet',
        '银盐时代': 'yinyan',
        '咖啡店主': 'coffee',
        '夜间速写': 'nightsketch'
    };

    var LIVE_TAB_TEASER = {
        '山野食光': '露营料理直播中 · 户外铁锅炖鸡与轻量化装备分享',
        'Lens 旅记': '京都巷弄街拍实录 · 现场讲解构图与测光',
        '夜雨听弦': '深夜爵士 · 即兴钢琴，欢迎弹幕点曲',
        '代码诗人': 'Web3 创作者经济 AMA · 链上订阅与粉丝运营',
        '银盐时代': '暗房冲洗实录 · 胶片人像后期思路',
        '咖啡店主': '深夜咖啡馆 · 手冲问答与豆子推荐',
        '夜间速写': '人像速写直播中 · 45 分钟全流程演示'
    };

    function liveDetailHref(creatorName, liveStatus) {
        if (liveStatus === 'ended') return 'live-detail-ab.html';
        var slug = CREATOR_LIVE_HOST[creatorName] || 'novaplay';
        if (global.LiveViewHost && global.LiveViewHost.buildLiveDetailUrl) {
            return global.LiveViewHost.buildLiveDetailUrl(slug, creatorName, 'home');
        }
        return 'live-detail-ab.html?host=' + encodeURIComponent(slug) +
            '&creator=' + encodeURIComponent(creatorName) + '&nav=home';
    }

    function detailHref(type, i, creatorName, liveStatus) {
        if (type === 'live') return liveDetailHref(creatorName, liveStatus);
        if (type === 'video' && i % 5 === 1) return 'flow-unlock-paid.html';
        return 'topic-detail.html';
    }

    function buildDevGlass(tipId, tipText) {
        return (
            '<span class="dev-glass-wrap dev-glass-wrap--feed dev-glass-wrap--pop-below">' +
            '<span class="dev-glass-sphere" tabindex="0" aria-describedby="' + tipId + '">' +
            '<span class="dev-glass-sphere-shine"></span>' +
            '<span class="dev-glass-sphere-txt">To 研发</span></span>' +
            '<span class="dev-glass-pop" id="' + tipId + '" role="tooltip">' + tipText + '</span></span>'
        );
    }

    function metaGlassTip(type, previewVariant, liveStatus) {
        if (type === 'live' && liveStatus === 'ended') {
            return '直播已结束：封面展示回放占位；点击仅 Toast 提示，不跳转直播间';
        }
        if (type === 'live') return '展示内容含：正在直播、实时在线观看人数、兴趣标签';
        if (type === 'live-preview' && previewVariant === 'text') {
            return '直播预告（纯文字）：无封面图，仅文案 + 时间';
        }
        if (type === 'live-preview') return '直播预告（图文）：含封面图、计划开播时间、提醒按钮';
        if (type === 'subscribe-locked') return '订阅专属：未订阅展示 Teaser + 解锁墙；点击「立即订阅」打开订阅弹层（可选用积分兑换券）';
        if (type === 'ppv-locked') return '单篇付费：Teaser + 解锁墙；点击「支付解锁」打开单篇弹层（可选用试看券 / 单篇折扣券）';
        return '展示内容含：在线状态、创作者等级、兴趣标签';
    }

    function buildHead(c, i, opts) {
        opts = opts || {};
        var guest = opts.guest;
        var type = opts.type || 'image';
        var liveStatus = opts.liveStatus || 'live';
        var isLive = type === 'live';
        var liveEnded = isLive && liveStatus === 'ended';
        var previewVariant = opts.previewVariant;
        var stackKey = opts.stackKind || 'rec';
        var hours = (i % 23) + 1;
        var tipId = 'devFeedMetaTip_' + stackKey + '_' + i;
        var qualityGlass = buildDevGlass('devFeedQualityTip_' + stackKey + '_' + i, '后台标记');
        var quality = c.quality && !isLive && type !== 'live-preview'
            ? '<span class="tag-quality-wrap"><span class="tag tag-warning">优质</span>' + qualityGlass + '</span>'
            : '';
        var previewTag = '';
        var subOnlyTag = type === 'subscribe-locked' ? ' <span class="tag-sub-only">订阅专属</span>' : '';
        var ppvTag = type === 'ppv-locked' ? ' <span class="tag-ppv-only">按篇购买</span>' : '';
        var liveEndedTag = liveEnded ? ' <span class="tag tag-ended-head">已结束</span>' : '';
        var metaLive;
        if (liveEnded) {
            metaLive = '<span class="meta-live-ended"><i class="fa-solid fa-circle"></i>直播已结束</span><span class="dot">·</span>总观看 ' + formatNum(1200 + i * 89);
        } else if (isLive) {
            metaLive = '<span class="meta-live-on">正在直播</span><span class="dot">·</span><i class="fa-regular fa-eye"></i> ' + formatNum(800 + i * 37) + ' 人实时观看';
        } else if (type === 'live-preview') {
            metaLive = '<span class="meta-preview">直播预告</span>';
            if (opts.previewEnded) {
                metaLive += '<span class="dot">·</span><span class="meta-live-ended"><i class="fa-solid fa-circle"></i>直播已结束</span>';
            }
            metaLive += '<span class="dot">·</span>' + hours + ' 小时前';
        } else {
            metaLive = '<span class="meta-online"><i class="fa-solid fa-circle"></i>在线</span><span class="dot">·</span>创作者 LV ' + c.lv + '<span class="dot">·</span>' + hours + ' 小时前';
        }
        var tagHtml = (c.tags || []).map(function (t) {
            return '<span class="meta-tag">' + esc(t) + '</span>';
        }).join('');
        var metaGlass = buildDevGlass(tipId, metaGlassTip(type, previewVariant, liveStatus));
        var followBtn = guest
            ? '<button type="button" class="follow-btn" onclick="location.href=\'modal-login-main.html\'">+ 关注</button>'
            : '<button type="button" class="follow-btn follow-dynamic" data-following="' + (i % 3 === 0 ? 'true' : 'false') + '">' + (i % 3 === 0 ? '已关注' : '+ 关注') + '</button>';
        var subBtn = guest || isLive
            ? ''
            : (type === 'subscribe-locked' || i % 4 === 0
                ? '<button type="button" class="sub-btn btn-open-subscribe" data-creator="' + esc(c.name) + '" data-plan="16" data-av="https://images.unsplash.com/' + c.av + '?w=100">订阅</button>'
                : '');
        var verified = c.verified
            ? ' <span class="fl-badge fl-badge--creator" title="认证创作者" aria-label="认证创作者"><i class="fa-solid fa-palette"></i></span>'
            : '';

        var avInner =
            '<div class="av av-md' + (guest ? '' : ' av-link') + '" style="background-image:url(\'https://images.unsplash.com/' + c.av + '?w=100\')"' +
            (guest ? '' : ' onclick="location.href=\'creator-profile.html\'" title="查看创作者主页"') + '></div>';
        var avHtml = isLive && !liveEnded
            ? '<span class="fl-av-is-live fl-av-is-live--sm">' + avInner + '</span>'
            : avInner;

        return (
            '<div class="post-head">' +
            avHtml +
            '<div class="pi-info"><div class="name">' + esc(c.name) + verified + quality + previewTag + subOnlyTag + ppvTag + liveEndedTag + '</div>' +
            '<div class="pi-meta-row"><div class="meta">' + metaLive + tagHtml + '</div>' + metaGlass + '</div></div>' +
            '<div class="pi-actions">' + followBtn + subBtn + '</div></div>'
        );
    }

    function feedImg(src, alt) {
        return '<img class="feed-img-zoom" src="' + src + '" alt="' + (alt || '') + '" title="点击放大 · 右键可保存">';
    }

    function resolveSlideType(i, stackKind) {
        if (stackKind === 'live') {
            var lm = i % 10;
            if (lm === 5) return { type: 'live-preview', previewVariant: 'image' };
            if (lm === 6) return { type: 'live-preview', previewVariant: 'text' };
            if (lm === 9) return { type: 'live', liveStatus: 'ended' };
            return { type: 'live', liveStatus: 'live' };
        }
        if (stackKind === 'follow') {
            return { type: i % 3 === 1 ? 'video' : 'image' };
        }
        if (stackKind === 'rec' && i === 3) {
            return { type: 'subscribe-locked' };
        }
        if (stackKind === 'rec' && i === 7) {
            return { type: 'ppv-locked', ppvPrice: 5 };
        }
        var m = i % 10;
        if (m === 2) return { type: 'live', liveStatus: 'live' };
        if (m === 9) return { type: 'live', liveStatus: 'ended' };
        if (m === 5) return { type: 'live-preview', previewVariant: 'image' };
        if (m === 6) return { type: 'live-preview', previewVariant: 'text' };
        if (m === 1 || m === 4 || m === 8) return { type: 'video' };
        return { type: 'image' };
    }

    function previewSlot(i, previewVariant, ended) {
        var slots = [
            { title: '周末爵士夜', time: '2026/12/21 21:00' },
            { title: '春日野餐直播', time: '2026/12/20 19:30' },
            { title: '深夜咖啡馆问答', time: '2026/12/22 19:00' }
        ];
        var slot = slots[i % slots.length];
        if (previewVariant === 'text') slot = slots[1];
        if (ended) slot = { title: slot.title, time: '2026/12/18 15:38' };
        return slot;
    }

    function buildLivePreviewBlock(i, c, coverId, previewVariant, guest, ended) {
        var slot = previewSlot(i, previewVariant, ended);
        var previewId = 'feed-preview-' + i;
        var url = 'https://images.unsplash.com/' + coverId + '?w=1200&q=80';
        var mediaInner = previewVariant === 'text'
            ? '<span class="live-cover-empty"><i class="fa-solid fa-calendar-days"></i></span>'
            : feedImg(url, '直播预告封面');
        var action = ended
            ? '<span class="lp-ended">直播已结束</span>'
            : (guest
                ? '<button type="button" class="lp-remind" onclick="location.href=\'modal-login-main.html\'"><i class="fa-solid fa-bell"></i> 开播提醒</button>'
                : '<button type="button" class="lp-remind" data-preview-id="' + previewId + '" data-preview-creator="' + esc(c.name) + '" data-preview-title="' + esc(slot.title) + '" data-preview-time="' + esc(slot.time) + '"><i class="fa-solid fa-bell"></i> 开播提醒</button>');
        return (
            '<div class="live-preview-block">' +
            '<div class="post-media-wrap"><div class="post-media live-preview-media">' +
            mediaInner +
            '<span class="tag-preview">直播预告</span>' +
            '</div></div>' +
            '<div class="live-preview-schedule">' +
            '<div class="lp-icon"><i class="fa-regular fa-clock"></i></div>' +
            '<div class="lp-body"><div class="lp-t">' + esc(slot.title) + '</div><div class="lp-s">' + esc(slot.time) + '</div></div>' +
            '<div class="lp-remind-wrap">' + action + '</div>' +
            '</div></div>'
        );
    }

    function buildPpvLockedMedia(c, coverId, i, guest, ppvPrice) {
        ppvPrice = ppvPrice || 5;
        var wl = global.FLRiskWhitelistStore;
        if (!guest && wl && wl.isCurrentUserContentWhitelisted && wl.isCurrentUserContentWhitelisted()) {
            var freeUrl = 'https://images.unsplash.com/' + coverId + '?w=1200&q=80';
            return (
                '<div class="post-media-wrap"><div class="post-media post-media--center">' +
                feedImg(freeUrl, '已解锁 · 白名单') +
                '<span class="pc-tag pc-tag--ppv" style="background:rgba(16,185,129,.85)"><i class="fa-solid fa-unlock"></i> 白名单已解锁</span>' +
                '</div></div>'
            );
        }
        var postId = 'feed-ppv-' + i;
        var postTitle = '京都樱花季隐秘机位 · 完整图集与 GPS';
        var url = 'https://images.unsplash.com/' + coverId + '?w=1200&q=80';
        var av = 'https://images.unsplash.com/' + c.av + '?w=100';
        var unlockBtn = guest
            ? '<button type="button" class="pc-buy" onclick="location.href=\'modal-login-main.html\'"><i class="fa-solid fa-bolt"></i> 登录后解锁</button>'
            : '<button type="button" class="pc-buy btn-open-ppv-unlock" data-creator="' + esc(c.name) + '" data-ppv-price="' + ppvPrice + '" data-post-id="' + postId + '" data-title="' + esc(postTitle) + '" data-av="' + av + '"><i class="fa-solid fa-bolt"></i> ' + ppvPrice + ' USDT 购买</button>';
        var subBtn = guest
            ? ''
            : '<button type="button" class="pc-sub btn-open-subscribe" data-creator="' + esc(c.name) + '" data-plan="16" data-av="' + av + '"><i class="fa-solid fa-crown"></i> 订阅查看全部</button>';
        return (
            '<div class="paid-cover feed-paid-cover feed-paid-cover--ppv" style="background-image:url(\'' + url + '\')">' +
            '<span class="pc-tag pc-tag--ppv"><i class="fa-solid fa-tag"></i> 单篇 ' + ppvPrice + ' USDT</span>' +
            '<div class="pc-blur-mask" aria-hidden="true"></div>' +
            '<div class="pc-content">' +
            '<div class="pc-lock pc-lock--ppv"><i class="fa-solid fa-lock"></i></div>' +
            '<h4>按篇购买后可反复观看</h4>' +
            '<p>@' + esc(c.name) + ' · 未订阅粉丝付 <b>' + ppvPrice + ' USDT</b> 即可看本篇</p>' +
            '<div class="pc-ctas">' + unlockBtn + subBtn + '</div>' +
            '</div></div>'
        );
    }

    function buildSubscribeLockedMedia(c, coverId, i, guest) {
        var url = 'https://images.unsplash.com/' + coverId + '?w=1200&q=80';
        var t2 = 'https://images.unsplash.com/' + pick(COVERS, i + 2) + '?w=200&q=80';
        var t3 = 'https://images.unsplash.com/' + pick(COVERS, i + 4) + '?w=200&q=80';
        var subBtn = guest
            ? '<button type="button" class="pc-sub" onclick="location.href=\'modal-login-main.html\'"><i class="fa-solid fa-crown"></i> 登录后订阅</button>'
            : '<button type="button" class="pc-sub btn-open-subscribe" data-creator="' + esc(c.name) + '" data-plan="16" data-av="https://images.unsplash.com/' + c.av + '?w=100"><i class="fa-solid fa-crown"></i> 立即订阅</button>';
        return (
            '<div class="paid-cover feed-paid-cover" style="background-image:url(\'' + url + '\')">' +
            '<span class="pc-tag"><i class="fa-solid fa-crown"></i> 订阅专属</span>' +
            '<div class="pc-blur-mask" aria-hidden="true"></div>' +
            '<div class="pc-content">' +
            '<div class="pc-lock"><i class="fa-solid fa-lock"></i></div>' +
            '<h4>订阅后解锁全部内容</h4>' +
            '<p>@' + esc(c.name) + ' 本月另有 <b>62</b> 条会员专享 · 16 USDT/月起</p>' +
            '<div class="pc-ctas">' + subBtn + '</div>' +
            '</div>' +
            '<div class="pc-blurred-thumbs" aria-hidden="true">' +
            '<span class="ti" style="background-image:url(\'' + t2 + '\')"></span>' +
            '<span class="ti" style="background-image:url(\'' + t3 + '\')"></span>' +
            '<span class="more-cnt">+60</span>' +
            '</div></div>'
        );
    }

    function buildMediaCenter(type, coverId, i, guest, previewVariant, liveStatus, creator, ppvPrice) {
        liveStatus = liveStatus || 'live';
        if (type === 'subscribe-locked') {
            return buildSubscribeLockedMedia(creator || pick(CREATORS, i), coverId, i, guest);
        }
        if (type === 'ppv-locked') {
            return buildPpvLockedMedia(creator || pick(CREATORS, i), coverId, i, guest, ppvPrice);
        }
        var url = 'https://images.unsplash.com/' + coverId + '?w=1200&q=80';
        if (type === 'live-preview') {
            return '';
        }
        if (type === 'live') {
            var ended = liveStatus === 'ended';
            var overlay = ended
                ? '<div class="post-media-live-overlay feed-live-overlay--ended">' +
                  '<span class="tag tag-live-ended"><i class="fa-solid fa-circle"></i> 直播已结束</span>' +
                  '<span class="live-ended-summary">本场直播已结束 · 可查看创作者其他内容</span>' +
                  '</div>' +
                  '<div class="feed-live-ended-veil" aria-hidden="true"></div>'
                : '<div class="post-media-live-overlay">' +
                  '<span class="tag tag-danger"><span class="live-pulse"></span>直播中</span>' +
                  '<span class="live-viewers"><i class="fa-solid fa-eye"></i> ' + formatNum(800 + i * 37) + '</span>' +
                  '<span class="feed-live-enter-hint"><i class="fa-solid fa-play"></i> 点击进入直播间</span>' +
                  '</div>';
            var cName = creator ? creator.name : pick(CREATORS, i);
            var hostSlug = CREATOR_LIVE_HOST[cName] || 'novaplay';
            return (
                '<div class="post-media-wrap"><div class="post-media post-media--center post-media--live feed-live-tap' +
                (ended ? ' is-ended' : '') + '" data-live-status="' + liveStatus + '" data-creator="' + esc(cName) + '"' +
                (ended ? '' : ' data-host-slug="' + hostSlug + '"') +
                ' title="' +
                (ended ? '直播已结束' : '进入直播间') + '">' +
                '<img class="feed-live-cover" src="' + url + '" alt="">' +
                overlay +
                '</div></div>'
            );
        }
        if (type === 'video') {
            var tipId = 'devFeedVideoAutoplayTip' + i;
            var videoSrc = FEED_VIDEOS[i % FEED_VIDEOS.length];
            return (
                '<div class="post-media-wrap">' +
                '<div class="post-media post-media--center post-media--video feed-video-wrap">' +
                '<video class="feed-stack-video" playsinline muted loop preload="metadata" poster="' + url + '">' +
                '<source src="' + videoSrc + '" type="video/mp4"></video>' +
                '<div class="post-media-play feed-video-play-overlay" aria-hidden="true"><i class="fa-solid fa-play"></i></div>' +
                mediaWatermark(creator) +
                '</div>' +
                '<span class="dev-glass-wrap dev-glass-wrap--feed dev-glass-wrap--pop-below">' +
                '<span class="dev-glass-sphere" tabindex="0" aria-describedby="' + tipId + '">' +
                '<span class="dev-glass-sphere-shine"></span>' +
                '<span class="dev-glass-sphere-txt">To 研发</span></span>' +
                '<span class="dev-glass-pop" id="' + tipId + '" role="tooltip">免费内容 / 已订阅用户，可以观看的用户刷到这里会自动播放视频；点击画面可暂停 / 继续播放</span>' +
                '</span></div>'
            );
        }
        if (type === 'image' && i % 5 === 0) {
            var u2 = 'https://images.unsplash.com/' + pick(COVERS, i + 2) + '?w=900&q=80';
            return (
                '<div class="post-media-wrap"><div class="post-media post-media--center grid-2">' +
                feedImg(url, '') + feedImg(u2, '') + mediaWatermark(creator) + '</div></div>'
            );
        }
        if (type === 'image') {
            return '<div class="post-media-wrap"><div class="post-media post-media--center">' + feedImg(url, '') + mediaWatermark(creator) + '</div></div>';
        }
        return '<div class="post-media-wrap"><div class="post-media post-media--center"><img src="' + url + '" alt=""></div></div>';
    }

    function buildActions(i, guest, type, liveStatus) {
        var likes = 400 + i * 67;
        var comments = 20 + i * 11;
        var guestCls = guest ? ' guest-act' : '';
        var liveOngoing = type === 'live' && liveStatus !== 'ended';
        var liveExtra = liveOngoing
            ? '<span class="a-btn tip-cta' + guestCls + '" onclick="' + (guest ? "location.href='modal-login-main.html'" : 'FL_openGiftModal(this)') + '"><i class="fa-solid fa-gift"></i>送礼</span>'
            : '<span class="a-btn tip-cta' + guestCls + '" onclick="' + (guest ? "location.href='modal-login-main.html'" : 'FL_openGiftModal(this)') + '"><i class="fa-solid fa-gift"></i>打赏</span>' +
              '<span class="a-btn bookmark-act' + guestCls + '" role="button"><i class="fa-regular fa-bookmark"></i><span>收藏</span></span>';
        var commentClick = guest ? '' : ' onclick="FL_openInteractionModal(\'comment-modal.html\')"';
        var shareClick = guest ? " onclick=\"location.href='modal-login-main.html'\"" : ' onclick="FL_openInteractionModal(\'share-modal.html\')"';

        return (
            '<div class="post-actions">' +
            '<span class="a-btn like-act' + guestCls + '" role="button"><i class="fa-regular fa-heart"></i><span class="lc">' + formatNum(likes) + '</span></span>' +
            '<span class="a-btn' + guestCls + '"' + commentClick + '><i class="fa-regular fa-comment"></i>' + comments + '</span>' +
            '<span class="a-btn' + guestCls + '"' + shareClick + '><i class="fa-solid fa-arrow-up-right-from-square"></i>分享</span>' +
            liveExtra +
            '<span class="a-btn report-act' + guestCls + '" role="button" title="举报"><i class="fa-regular fa-flag"></i><span>举报</span></span>' +
            '</div>'
        );
    }

    function buildLiveDemoSlide(item, i, opts) {
        opts = opts || {};
        var guest = !!opts.guest;
        var D = global.FL_LIVE_FEED_DEMO;
        if (!item || !D) return "";
        var c = {
            name: item.hostName,
            av: "photo-1500648767791-00dcc994a43e",
            lv: 7,
            tags: item.tags || ["演示"],
            verified: true
        };
        var coverUrl = item.cover;
        var href = D.webDetailHref(item);
        var query = D.toQuery(item);
        var bodyInner = wrapPostText(
            "🔴 " + esc(item.sceneLabel) +
            '<br><span class="hashtag">' + esc(item.viewer + " 端观看") + "</span>" +
            (item.audienceMic ? ' <span class="hashtag">#观众连麦</span>' : ' <span class="hashtag">#无观众连麦</span>'),
            '',
            { plain: true }
        );
        var overlay =
            '<div class="post-media-live-overlay">' +
            '<span class="tag tag-danger"><span class="live-pulse"></span>直播中</span>' +
            '<span class="feed-live-scene-badge">' + esc(item.sceneLabel) + "</span>" +
            '<span class="live-viewers"><i class="fa-solid fa-eye"></i> 演示</span>' +
            '<span class="feed-live-enter-hint"><i class="fa-solid fa-play"></i> 点击进入直播间</span>' +
            "</div>";
        var mediaInner = "";
        if (item.cohostMode && item.sceneHosts && item.sceneHosts.length >= 2) {
            var panes = item.sceneHosts.slice(0, item.cohostMode === "3" ? 3 : 2);
            var pkFooter = "";
            if (item.cohostPk && item.pkDemo && panes.length >= 2 && D.renderViewerPkDockHtml) {
                var pkD = item.pkDemo;
                pkFooter =
                    D.renderViewerPkDockHtml({
                        scoreA: pkD.scoreA,
                        scoreB: pkD.scoreB,
                        timer: pkD.timer || "00:00",
                        labelA: pkD.labelA || "直播",
                        labelB: pkD.labelB || "嘉宾",
                        pkType: pkD.type || "gift"
                    }) +
                    (D.renderViewerPkAssistHtml
                        ? D.renderViewerPkAssistHtml().replace(
                              'class="live-pk-assist-btn live-pk-assist-btn--gift"',
                              'class="live-pk-assist-btn live-pk-assist-btn--gift" disabled'
                          )
                        : "");
            }
            var paneHtml = panes
                .map(function (h) {
                    var pk = h.platform === "H5" ? "h5" : h.platform === "Web" ? "web" : "";
                    var cov = esc(h.cover || h.avatar || coverUrl);
                    return (
                        '<div class="feed-cohost-pane' +
                        (pk ? " feed-cohost-pane--" + pk : "") +
                        '" style="background-image:url(\'' +
                        cov +
                        "')\"></div>"
                    );
                })
                .join("");
            mediaInner =
                '<div class="feed-cohost-preview feed-cohost-preview--' +
                (item.cohostMode === "3" ? "3" : "2") +
                (item.cohostPk ? " feed-cohost-preview--pk" : "") +
                '">' +
                (item.cohostPk
                    ? '<div class="feed-cohost-pk-video">' + paneHtml + "</div>" + pkFooter
                    : paneHtml) +
                "</div>";
        } else {
            mediaInner =
                '<img class="feed-live-cover" src="' + esc(coverUrl) + '" alt="">';
        }
        var media =
            '<div class="post-media-wrap"><div class="post-media post-media--center post-media--live feed-live-tap" data-live-status="live" data-creator="' +
            esc(c.name) +
            '" data-host-slug="' +
            esc(item.hostSlug) +
            '" data-live-query="' +
            esc(query) +
            '" title="进入直播间">' +
            overlay +
            mediaInner +
            "</div></div>";
        bodyInner += media;
        return (
            '<div class="feed-stack-slide" data-feed-id="stack-live-' + i + '">' +
            '<article class="post-card post-card--immersive" data-post-type="live" data-live-status="live"' +
            ' data-host-slug="' +
            esc(item.hostSlug) +
            '" data-creator="' +
            esc(c.name) +
            '" data-creator-av="https://images.unsplash.com/' +
            c.av +
            '?w=120"' +
            ' data-creator-lv="' +
            c.lv +
            '" data-creator-tags="' +
            esc((c.tags || []).join(" · ")) +
            '" data-detail-href="' +
            esc(href) +
            '" data-live-query="' +
            esc(query) +
            '">' +
            buildHead(c, i, { guest: guest, type: "live", liveStatus: "live", stackKind: "live" }) +
            '<a class="post-card-body feed-live-card-link" href="' +
            esc(href) +
            '">' +
            bodyInner +
            "</a>" +
            buildActions(i, guest, "live", "live") +
            "</article></div>"
        );
    }

    function buildSlide(i, stackKind, opts) {
        opts = opts || {};
        var guest = !!opts.guest;
        var resolved = resolveSlideType(i, stackKind);
        var type = resolved.type;
        var ppvPrice = resolved.ppvPrice || 5;
        var c = type === 'subscribe-locked' ? CREATORS[2] : (type === 'ppv-locked' ? CREATORS[1] : pick(CREATORS, i));
        var cover = type === 'subscribe-locked' ? COVERS[2] : (type === 'ppv-locked' ? COVERS[4] : pick(COVERS, i));
        var rating = ratingOf(stackKind, i);
        var text = RATED_TEXT[rating] || pickText(i);
        var tags = '<span class="hashtag">' + pick(HASHTAGS, i) + '</span> <span class="hashtag">' + pick(HASHTAGS, i + 1) + '</span>';
        var previewVariant = resolved.previewVariant;
        var liveStatus = resolved.liveStatus || 'live';

        var bodyInner = '';
        if (type === 'live') {
            var liveText = stackKind === 'live' && LIVE_TAB_TEASER[c.name] ? LIVE_TAB_TEASER[c.name] : text;
            bodyInner += wrapPostText((liveStatus === 'ended' ? '📺 ' : '🔴 ') + esc(liveText), '', { plain: true });
        } else if (type === 'live-preview') {
            var previewEnded = (stackKind === 'live' && i % 10 === 6) || (stackKind === 'rec' && i === 15);
            bodyInner += wrapPostText(esc(text) + '<br>' + tags);
            bodyInner += buildLivePreviewBlock(i, c, cover, previewVariant, guest, previewEnded);
        } else if (type === 'subscribe-locked') {
            bodyInner += wrapPostText(
                '<span class="teaser-label"><i class="fa-solid fa-eye-slash"></i> 未订阅仅可见摘要</span><br>' +
                esc('雨夜小提琴排练室幕后 · 完整 4K 花絮、分轨试听与曲谱注释仅对订阅者开放。') + '<br>' + tags,
                ' post-text--teaser'
            );
        } else if (type === 'ppv-locked') {
            bodyInner += wrapPostText(
                '<span class="teaser-label teaser-label--ppv"><i class="fa-solid fa-tag"></i> 按篇购买 · 付费前仅可见摘要</span><br>' +
                esc('京都樱花季隐秘机位整理 · 含 GPS 坐标、最佳时段与 12 张 RAW 原图——完整图集需按篇购买或订阅创作者。') + '<br>' + tags,
                ' post-text--teaser'
            );
        } else {
            bodyInner += wrapPostText(esc(text) + '<br>' + tags);
        }
        bodyInner += buildMediaCenter(type, cover, i, guest, previewVariant, liveStatus, c, ppvPrice);

        var liveHostSlug = type === 'live' && liveStatus !== 'ended'
            ? (CREATOR_LIVE_HOST[c.name] || 'novaplay')
            : '';
        var detailHrefVal = type === 'live' ? liveDetailHref(c.name, liveStatus) : detailHref(type, i, c.name, liveStatus);
        var liveBodyTag = (type === 'live' && liveStatus !== 'ended')
            ? '<a class="post-card-body feed-live-card-link" href="' + esc(detailHrefVal) + '">'
            : '<div class="post-card-body">';
        var liveBodyClose = (type === 'live' && liveStatus !== 'ended') ? '</a>' : '</div>';

        return (
            '<div class="feed-stack-slide" data-feed-id="stack-' + stackKind + '-' + i + '">' +
            '<article class="post-card post-card--immersive" data-post-type="' + type + '"' +
            (rating !== 'all' ? ' data-rating="' + rating + '" data-rating-id="stack-' + stackKind + '-' + i + '"' : '') +
            (type === 'live' ? ' data-live-status="' + liveStatus + '"' : '') +
            (liveHostSlug ? ' data-host-slug="' + liveHostSlug + '"' : '') +
            (previewVariant ? ' data-preview-variant="' + previewVariant + '"' : '') +
            ' data-creator="' + esc(c.name) + '" data-creator-av="https://images.unsplash.com/' + c.av + '?w=120"' +
            ' data-creator-lv="' + c.lv + '" data-creator-tags="' + esc((c.tags || []).join(' · ')) + '"' +
            ' data-detail-href="' + detailHrefVal + '">' +
            buildHead(c, i, { guest: guest, type: type, previewVariant: previewVariant, liveStatus: liveStatus, stackKind: stackKind, previewEnded: type === 'live-preview' && ((stackKind === 'live' && i % 10 === 6) || (stackKind === 'rec' && i === 15)) }) +
            liveBodyTag + bodyInner + liveBodyClose +
            buildActions(i, guest, type, liveStatus) +
            '</article></div>'
        );
    }

    function fillTrack(trackId, stackKind, opts) {
        var track = document.getElementById(trackId);
        if (!track) return 0;
        var html = '';
        var R = global.FL_ContentReport;
        var built = 0;
        if (stackKind === 'live' && global.FL_LIVE_FEED_DEMO && global.FL_LIVE_FEED_DEMO.items) {
            var demos = global.FL_LIVE_FEED_DEMO.items;
            for (var d = 0; d < demos.length; d++) {
                var fidLive = 'stack-live-' + d;
                if (R && R.isReported(fidLive)) continue;
                if (ratingHidden(demos[d].rating, fidLive, opts && opts.guest)) continue;
                html += buildLiveDemoSlide(demos[d], d, opts);
                built++;
            }
        } else {
            var n = parseInt(track.getAttribute('data-build'), 10) || COUNT;
            for (var i = 0; i < n; i++) {
                var fid = 'stack-' + stackKind + '-' + i;
                if (R && R.isReported(fid)) continue;
                if (ratingHidden(ratingOf(stackKind, i), fid, opts && opts.guest)) continue;
                html += buildSlide(i, stackKind, opts);
                built++;
            }
        }
        track.innerHTML = html;
        if (global.FL_RATING_VIEW) {
            global.FL_RATING_VIEW.apply(track, { mask: '.post-media-wrap', hint: true });
        }
        if (global.FL_applyPostTextClamp) {
            global.FL_applyPostTextClamp(track);
        }
        if (global.FL_applyLivePreviewReminds) {
            global.FL_applyLivePreviewReminds();
        }
        return built;
    }

    global.FL_buildFeedStacks = function (opts) {
        opts = opts || {};
        var guest = !!opts.guest;
        fillTrack('feedStackTrack', 'rec', { guest: guest });
        fillTrack('feedFollowStackTrack', 'follow', { guest: guest });
        fillTrack('feedLiveStackTrack', 'live', { guest: guest });
    };

    function autoBuild() {
        var track = document.getElementById('feedStackTrack');
        if (track && track.getAttribute('data-build') && !track.children.length) {
            global.FL_buildFeedStacks({ guest: document.body && document.body.classList.contains('is-guest-home') });
        }
    }
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', autoBuild);
    } else {
        autoBuild();
    }
})(window);
