/**
 * 发现页 · 分类体系（v2）
 * 频道与内容一级来自 content-taxonomy-store.js。帖子 categoryId 为二级。
 */
(function (global) {
    var TX = global.FL_CONTENT_TAXONOMY;
    var HOT_ID = (TX && TX.HOT_ID) || 'hot';

    /** 发现页频道栏 = 启用中的频道 + 内容一级 */
    function getCategories() {
        if (!TX) return [];
        return TX.getLevel1().map(function (n, i) {
            return {
                id: n.id, slug: n.id, name: TX.nodeName(n), icon: n.icon, sort: i,
                enabled: n.enabled !== false, kind: n.kind || 'content'
            };
        });
    }

    function getCategoryById(id) {
        if (id === 'all') id = HOT_ID;
        return getCategories().filter(function (c) { return c.id === id; })[0] || null;
    }

    /** 话题 # → 二级类目 */
    var HASHTAG_MAP = {
        '富士山': 'style-art', '旅行摄影': 'ls-travel', '日出': 'style-art',
        '京都': 'ls-travel', '北海道': 'ls-travel', 'Vlog': 'ls-vlog',
        '爵士夜': 'music-play', 'Web3': 'learn-skill', '直播预告': 'chat-casual',
        '咖啡': 'ls-food', '健身打卡': 'fit-workout', '穿搭': 'style-outfit',
        '读书清单': 'learn-skill', '游戏直播': 'game-live', '绘画过程': 'style-art',
        '哄睡电台': 'immer-sleep', '私信问答': 'rel-advice', 'ASMR': 'immer-asmr',
        '情侣日常': 'rel-couple', '换装挑战': 'style-art'
    };

    var POSTS = [
        {
            id: 'lp-game', title: 'Live preview', author: 'Game connoisseur', handle: '@Discover fun games',
            av: 'photo-1535713875002-d1d0cf377fde', cover: 'photo-1542751371-adc38448a05e',
            categoryId: 'game-live', primaryCategory: 'gaming', categories: ['fun'], hashtags: ['游戏直播', '直播预告'],
            likes: '2.8k', comments: 42, views: '3.4k', type: 'live-preview', livePreview: true,
            scheduledAt: '2026-12-23T16:55:00', previewReminded: true,
            caption: '周末开黑前的直播预告，开播后会提醒已预约的观众。',
            rating: 'all', aiLabel: 'none', publishedAt: '2026-12-19'
        },
        {
            id: 'lp-picnic', title: '春日野餐直播', author: '山野食光', handle: '@yamano',
            av: 'photo-1487412720507-e7ab37603c6f', cover: 'photo-1461749280684-dccba630e2f6',
            categoryId: 'ls-food', primaryCategory: 'lifestyle', categories: ['life'], hashtags: ['直播预告'],
            likes: '2.6k', comments: 48, views: '3.8k', type: 'live-preview', livePreview: true,
            scheduledAt: '2026-12-23T19:30:00', previewReminded: false,
            caption: '春日野餐便当现场制作，欢迎来聊天。',
            rating: 'all', aiLabel: 'none', publishedAt: '2026-12-19'
        },
        {
            id: 'lp-jazz', title: '周末爵士夜', author: '夜雨听弦', handle: '@nightrain',
            av: 'photo-1500648767791-00dcc994a43e', cover: 'photo-1516280440614-37939bbacd81',
            categoryId: 'music-play', primaryCategory: 'music', categories: ['fun'], hashtags: ['爵士夜', '直播预告'],
            likes: '2.7k', comments: 64, views: '4.1k', type: 'live-preview', livePreview: true,
            scheduledAt: '2026-12-23T21:00:00', previewReminded: true,
            caption: '一场轻松的爵士夜直播，开播后将为你发送提醒。',
            rating: 'all', aiLabel: 'none', publishedAt: '2026-12-19'
        },
        {
            id: 'lp-ended', title: '深夜电台回放预告', author: '夜雨听弦', handle: '@nightrain',
            av: 'photo-1500648767791-00dcc994a43e', cover: 'photo-1516280440614-37939bbacd81',
            categoryId: 'music-play', primaryCategory: 'music', categories: ['fun'], hashtags: ['直播预告'],
            likes: '1.1k', comments: 18, views: '2.2k', type: 'live-preview', livePreview: true,
            scheduledAt: '2026-12-18T21:00:00', previewState: 'ended', previewReminded: true,
            caption: '这场预告对应的直播已经结束。',
            rating: 'all', aiLabel: 'none', publishedAt: '2026-12-17'
        },
        {
            id: 'lp-cancelled', title: '周末市集取消场', author: '山野食光', handle: '@yamano',
            av: 'photo-1487412720507-e7ab37603c6f', cover: 'photo-1461749280684-dccba630e2f6',
            categoryId: 'ls-food', primaryCategory: 'lifestyle', categories: ['life'], hashtags: ['直播预告'],
            likes: '640', comments: 9, views: '1.4k', type: 'live-preview', livePreview: true,
            scheduledAt: '2026-12-23T15:00:00', previewState: 'cancelled', previewReminded: false,
            caption: '这场直播预告已取消。',
            rating: 'all', aiLabel: 'none', publishedAt: '2026-12-19'
        },
        {
            id: 'lp-own', title: '我的直播预告', author: '我', handle: '@me',
            av: 'photo-1535713875002-d1d0cf377fde', cover: 'photo-1511379938547-c1f69419868d',
            categoryId: 'chat-casual', primaryCategory: 'chat', categories: ['interact'], hashtags: ['直播预告'],
            likes: '12', comments: 2, views: '88', type: 'live-preview', livePreview: true,
            scheduledAt: '2026-12-23T20:00:00', previewReminded: false, own: true,
            caption: '作者本人查看自己的直播预告。',
            rating: 'all', aiLabel: 'none', publishedAt: '2026-12-19'
        },
        {
            id: 'lp-locked', title: '会员专享直播预告', author: 'Lens 旅记', handle: '@lensjourney',
            creatorId: 'c_lens', av: 'photo-1438761681033-6461ffad8d80', cover: 'photo-1490806843957-31f4c9a91c65',
            categoryId: 'ls-travel', primaryCategory: 'lifestyle', categories: ['life'], hashtags: ['直播预告'],
            premium: true, payType: 'subscribe', subscribePrice: 28, paidPostCount: 18, locked: true,
            likes: '980', comments: 21, views: '2.6k', type: 'live-preview', livePreview: true,
            scheduledAt: '2026-12-23T18:00:00', previewReminded: false,
            caption: '订阅后可查看完整预告内容。',
            summary: '订阅解锁后可预约这场直播。',
            rating: 'all', aiLabel: 'none', publishedAt: '2026-12-19'
        },
        {
            id: 'p1', title: '京都樱花季隐秘机位 · 18 张原图', author: 'Lens 旅记', handle: '@lensjourney',
            creatorId: 'c_lens', av: 'photo-1438761681033-6461ffad8d80', cover: 'photo-1490806843957-31f4c9a91c65',
            categoryId: 'ls-travel', primaryCategory: 'lifestyle', categories: ['life', 'visual'], hashtags: ['京都', '旅行摄影'],
            premium: true, payType: 'subscribe', subscribePrice: 28, paidPostCount: 18,
            summary: '清晨 6 点无人小路机位，附 18 张 RAW 与拍摄参数。订阅解锁完整图集与路线坐标。',
            likes: '2.4k', comments: 312, views: '18k', type: 'image'
        },
        {
            id: 'p2', title: '雨夜小提琴现场 · 1,284 观看', author: '夜雨听弦', handle: '@nightrain',
            av: 'photo-1500648767791-00dcc994a43e', cover: 'photo-1465847899084-d164df4dedc6',
            categoryId: 'chat-casual', primaryCategory: 'chat', categories: ['interact', 'fun'], hashtags: ['爵士夜'],
            live: true, hostSlug: 'yeyu', views: '1,284 直播观看', type: 'live'
        },
        {
            id: 'p3', title: '富士山五合目零下 4℃ 拍摄手记', author: '山野食光', handle: '@yamano',
            av: 'photo-1487412720507-e7ab37603c6f', cover: 'photo-1578271887552-5ac3a72752bc',
            categoryId: 'style-art', primaryCategory: 'style', categories: ['visual', 'life'], hashtags: ['富士山', '日出'],
            likes: '2.1k', comments: 342, views: '14k', type: 'image'
        },
        {
            id: 'p4', title: '从 0 到 1 学会写一首钢琴曲', author: '音乐工作室', handle: '@musiclab',
            av: 'photo-1502685104226-ee32379fefbe', cover: 'photo-1542435503-956c469947f6',
            categoryId: 'music-play', primaryCategory: 'music', categories: ['fun', 'knowledge'], hashtags: ['爵士夜'],
            likes: '1.2k', comments: 89, views: '8.2k', type: 'video', duration: '8 分钟', durationSec: 480,
            videoSrc: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4'
        },
        {
            id: 'p5', title: '咖啡店主的 30 天生活观察', author: '咖啡店主', handle: '@coffeetalk',
            creatorId: 'c_coffee', av: 'photo-1500648767791-00dcc994a43e', cover: 'photo-1493612276216-ee3925520721',
            categoryId: 'ls-vlog', primaryCategory: 'lifestyle', categories: ['daily', 'life'], hashtags: ['咖啡', 'Vlog'],
            premium: true, payType: 'ppv', price: 5, paidPostCount: 9,
            summary: '30 天开店日记精选：客流、配方与情绪。付费解锁完整 12 分钟 Vlog 与幕后花絮。',
            likes: 968, comments: 124, views: '5.6k', type: 'image'
        },
        {
            id: 'p6', title: '环游 Vlog #023 · 北海道冬日', author: 'Lens 旅记', handle: '@lensjourney',
            av: 'photo-1438761681033-6461ffad8d80', cover: 'photo-1502602898657-3e91760cbb34',
            categoryId: 'ls-travel', primaryCategory: 'lifestyle', categories: ['life', 'daily'], hashtags: ['北海道', 'Vlog'],
            featured: true, likes: '1.8k', comments: 240, duration: '12 分钟', durationSec: 720, type: 'video',
            videoSrc: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4'
        },
        {
            id: 'p7', title: 'Web3 创作者经济 AMA 实录', author: '代码诗人', handle: '@codepoet',
            av: 'photo-1502685104226-ee32379fefbe', cover: 'photo-1542435503-956c469947f6',
            categoryId: 'learn-skill', primaryCategory: 'learn', categories: ['knowledge'], hashtags: ['Web3'],
            likes: 856, comments: 142, views: '6.1k', type: 'video', duration: '24 分钟', durationSec: 1440,
            videoSrc: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4'
        },
        {
            id: 'p8', title: '夜间速写 · 城市霓虹人像', author: '夜间速写', handle: '@nightsketch',
            av: 'photo-1502685104226-ee32379fefbe', cover: 'photo-1522383225653-ed111181a951',
            categoryId: 'style-portrait', primaryCategory: 'style', categories: ['visual'], hashtags: ['绘画过程'],
            likes: 640, comments: 78, views: '4.2k', type: 'image'
        },
        {
            id: 'p9', title: 'APEX 排位夜 · 高光集锦', author: 'NovaPlay', handle: '@novaplay',
            av: 'photo-1535713875002-d1d0cf377fde', cover: 'photo-1511512578047-dfb367046420',
            categoryId: 'game-live', primaryCategory: 'gaming', categories: ['fun'], hashtags: ['游戏直播'],
            likes: '3.2k', comments: 410, views: '22k', type: 'video', duration: '6 分钟', durationSec: 360,
            videoSrc: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4'
        },
        {
            id: 'p10', title: '春季胶囊衣橱 · 7 套通勤穿搭', author: 'Luna Style', handle: '@lunastyle',
            av: 'photo-1494790108377-be9c29b29330', cover: 'photo-1483985988354-763728e1935b',
            categoryId: 'style-outfit', primaryCategory: 'style', categories: ['life', 'visual'], hashtags: ['穿搭'],
            likes: 720, comments: 96, views: '5.8k', type: 'image'
        },
        {
            id: 'p11', title: '晨间 HIIT · 20 分钟跟练', author: 'FitCoach', handle: '@fitc',
            av: 'photo-1500648767791-00dcc994a43e', cover: 'photo-1571019614242-c5c5dee9f50b',
            categoryId: 'fit-workout', primaryCategory: 'fitness', categories: ['life'], hashtags: ['健身打卡'],
            likes: 540, comments: 67, views: '3.9k', type: 'video', duration: '20 分钟', durationSec: 1200,
            videoSrc: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4'
        },
        {
            id: 'p12', title: '四月书单 · 3 本改变创作习惯的书', author: '读书少女', handle: '@reader',
            av: 'photo-1438761681033-6461ffad8d80', cover: 'photo-1481627834876-b7833e8f5570',
            categoryId: 'learn-skill', primaryCategory: 'learn', categories: ['knowledge'], hashtags: ['读书清单'],
            likes: 430, comments: 52, views: '2.7k', type: 'image'
        },
        {
            id: 'p13', title: '凌晨一点的哄睡电台 · 第 42 期', author: '月光电台', handle: '@moonradio',
            av: 'photo-1500648767791-00dcc994a43e', cover: 'photo-1516280440614-37939bbacd81',
            categoryId: 'immer-sleep', primaryCategory: 'asmr', categories: ['immersive', 'emotion'], hashtags: ['哄睡电台'],
            likes: '1.1k', comments: 186, views: '9.4k', type: 'video', duration: '28 分钟', durationSec: 1680,
            videoSrc: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4'
        },
        {
            id: 'p14', title: '订阅专属 · 本周私信问答合集', author: '夜雨听弦', handle: '@nightrain',
            creatorId: 'c_night', av: 'photo-1487412720507-e7ab37603c6f', cover: 'photo-1493612276216-ee3925520721',
            categoryId: 'rel-advice', primaryCategory: 'relation', categories: ['knowledge', 'emotion'], hashtags: ['私信问答'],
            premium: true, payType: 'subscribe', subscribePrice: 32, paidPostCount: 14,
            summary: '本周收到 240 条私信，挑了 18 个最想被回答的问题写成长文。订阅解锁全部回信。',
            likes: 812, comments: 231, views: '6.7k', type: 'image'
        },
        {
            id: 'p15', title: '耳语 ASMR · 雨夜书房的 20 分钟', author: '低语实验室', handle: '@whisperlab',
            av: 'photo-1494790108377-be9c29b29330', cover: 'photo-1481627834876-b7833e8f5570',
            categoryId: 'immer-asmr', primaryCategory: 'asmr', categories: ['immersive'], hashtags: ['ASMR'],
            likes: '2.6k', comments: 148, views: '15k', type: 'video', duration: '20 分钟', durationSec: 1200,
            videoSrc: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4'
        },
        {
            id: 'p16', title: '同居第 100 天 · 我们的周末早晨', author: '阿泽与小鹿', handle: '@zeludeer',
            av: 'photo-1535713875002-d1d0cf377fde', cover: 'photo-1522383225653-ed111181a951',
            categoryId: 'rel-couple', primaryCategory: 'relation', categories: ['emotion', 'daily'], hashtags: ['情侣日常'],
            likes: '1.9k', comments: 302, views: '11k', type: 'video', duration: '15 分钟', durationSec: 900,
            videoSrc: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4'
        },
        {
            id: 'p17', title: '#换装挑战 · 30 秒七套变装', author: 'Luna Style', handle: '@lunastyle',
            av: 'photo-1494790108377-be9c29b29330', cover: 'photo-1483985988354-763728e1935b',
            categoryId: 'style-art', primaryCategory: 'style', categories: ['visual', 'interact'], hashtags: ['换装挑战', '穿搭'],
            likes: '4.1k', comments: 528, views: '31k', type: 'video', duration: '3 分钟', durationSec: 180,
            videoFormat: 'landscape',
            videoSrc: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4'
        },
        {
            id: 'p18', title: '晨间咖啡与手帐 · 今日三件小确幸', author: '咖啡店主', handle: '@coffeetalk',
            av: 'photo-1500648767791-00dcc994a43e', cover: 'photo-1497935586351-b67b8498134d',
            categoryId: 'ls-vlog', primaryCategory: 'lifestyle', categories: ['daily', 'life'], hashtags: ['咖啡', 'Vlog'],
            imageLayout: 'single',
            caption: '一杯拿铁、一页手帐、窗边的光。#创作者日常 #咖啡 —— 对齐 H5 单图图文动态样式。',
            likes: '1.4k', comments: 198, views: '12k', type: 'image'
        },
        {
            id: 'p19', title: '东京探店 · 双图对比（白天 / 夜晚）', author: 'Lens 旅记', handle: '@lensjourney',
            av: 'photo-1438761681033-6461ffad8d80', cover: 'photo-1523906834658-6e24ef2386f4',
            coverAlt: 'photo-1517248135467-4c7edcad34c4',
            categoryId: 'ls-travel', primaryCategory: 'lifestyle', categories: ['life', 'visual'], hashtags: ['京都', '旅行摄影'],
            imageLayout: 'grid-2',
            caption: '同一家喫茶店 14:00 与 21:30，H5 双图 grid-2 卡片测试。',
            likes: 892, comments: 76, views: '7.3k', type: 'image'
        },
        {
            id: 'p20', title: '【横屏】胶片调色全过程 · 15 分钟', author: '夜间速写', handle: '@nightsketch',
            av: 'photo-1502685104226-ee32379fefbe', cover: 'photo-1542038784456-1a64e0aa128e',
            categoryId: 'style-art', primaryCategory: 'style', categories: ['visual', 'fun'],
            videoFormat: 'landscape',
            likes: 620, comments: 88, views: '4.8k', type: 'video', duration: '15 分钟', durationSec: 900,
            videoSrc: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4'
        },
        {
            id: 'p21', title: '【竖屏】30 秒街拍走位示范', author: 'Luna Style', handle: '@lunastyle',
            av: 'photo-1494790108377-be9c29b29330', cover: 'photo-1469334031218-e382a71b716b',
            categoryId: 'style-art', primaryCategory: 'style', categories: ['visual', 'interact'], hashtags: ['换装挑战', '穿搭'],
            videoFormat: 'vertical',
            likes: '5.2k', comments: 612, views: '48k', type: 'video', duration: '0:30', durationSec: 30,
            videoSrc: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4'
        },
        {
            id: 'p22', title: '春日棚拍 · 双图预告（订阅解锁 9 张）', author: 'Luna 🌙', handle: '@lunamoon',
            creatorId: 'c_luna', av: 'photo-1494790108377-be9c29b29330', cover: 'photo-1494790108377-be9c29b29330',
            coverAlt: 'photo-1515886657613-9f3525f2ccb7',
            categoryId: 'style-portrait', primaryCategory: 'style', categories: ['visual'],
            imageLayout: 'grid-2',
            caption: '先放出封面拼图，完整 9 张 RAW 与 Lightroom 预设见订阅帖。',
            premium: true, payType: 'subscribe', subscribePrice: 28, paidPostCount: 9,
            summary: '棚拍九图 + 调色预设，订阅解锁全部高清原图。',
            likes: 980, comments: 134, views: '8.1k', type: 'image'
        },
        {
            id: 'p23', title: '【竖屏】开合跳跟练 · 45 秒', author: 'FitCoach', handle: '@fitc',
            av: 'photo-1500648767791-00dcc994a43e', cover: 'photo-1571019614242-c5c5dee9f50b',
            categoryId: 'fit-workout', primaryCategory: 'fitness', categories: ['life', 'daily'],
            hashtags: ['健身打卡'],
            videoFormat: 'vertical',
            likes: 720, comments: 45, views: '6.2k', type: 'video', duration: '0:45', durationSec: 45,
            videoSrc: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4'
        },
        {
            id: 'p24', title: '深夜修图工作台 · 单图长文', author: '山野食光', handle: '@yamano',
            av: 'photo-1487412720507-e7ab37603c6f', cover: 'photo-1517694712202-14dd9538aa90',
            categoryId: 'style-art', primaryCategory: 'style', categories: ['visual', 'knowledge'],
            imageLayout: 'single',
            caption: '从导入、降噪到局部调色，一张夜景人像的完整思路。@nightrain 问的噪点问题也在文末。',
            likes: '2.0k', comments: 267, views: '16k', type: 'image'
        },
        {
            id: 'p25', title: '[H5适配] 图文动态 · 探店笔记', author: 'Luna Style', handle: '@lunastyle',
            av: 'photo-1494790108377-be9c29b29330', cover: 'h5-demo-image-post-cover',
            categoryId: 'ls-vlog', primaryCategory: 'lifestyle', categories: ['daily', 'life', 'hot'],
            hashtags: ['创作者日常', '咖啡'],
            imageLayout: 'single', h5Demo: 'image', h5ImagePost: true, h5CoverAspect: '4/5',
            caption: '对齐 H5 Feed 图文：单图封面 + 正文与 #话题。今日探店三家，光线从阴到晴，参数在评论区。',
            likes: '8.8k', comments: 520, views: '42k', type: 'image'
        },
        {
            id: 'p26', title: '[H5适配] 视频作品 · 15 秒预览', author: 'NovaPlay', handle: '@novaplay',
            av: 'photo-1535713875002-d1d0cf377fde', cover: 'h5-demo-video-post-cover',
            categoryId: 'ls-vlog', primaryCategory: 'lifestyle', categories: ['daily', 'fun', 'hot'],
            hashtags: ['Vlog', '换装挑战'],
            h5Demo: 'video', h5VideoPost: true, h5CoverAspect: '9/16',
            videoFormat: 'vertical',
            likes: '7.2k', comments: 410, views: '38k', type: 'video', duration: '0:15', durationSec: 15,
            videoSrc: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4'
        },
        {
            id: 'p-t01-bund', title: '外滩夜色机位 · 6 张原图', author: 'Test01', handle: '@test01',
            creatorId: 'uid_edcd63ff', av: 'photo-1507003211169-0a1dd7228f2d', cover: 'photo-1474181487882-5abf3f0ba6c2',
            categoryId: 'ls-travel', primaryCategory: 'lifestyle', categories: ['lifestyle'], hashtags: ['旅行摄影'],
            premium: true, payType: 'subscribe', subscribePrice: 9.9, paidPostCount: 6,
            summary: 'test01 订阅专属样例。外滩三个机位，订阅后看完整图和参数。',
            likes: 420, comments: 36, views: '2.1k', type: 'image',
            rating: 'all', aiLabel: 'none', publishedAt: '2026-11-27'
        },
        {
            id: 'p-t01-daily', title: '苏州河骑行日记', author: 'Test01', handle: '@test01',
            creatorId: 'uid_edcd63ff', av: 'photo-1507003211169-0a1dd7228f2d', cover: 'photo-1502602898657-3e91760cbb34',
            categoryId: 'ls-vlog', primaryCategory: 'lifestyle', categories: ['lifestyle'], hashtags: ['Vlog'],
            likes: 268, comments: 19, views: '1.4k', type: 'image',
            rating: 'all', aiLabel: 'none', publishedAt: '2026-11-26'
        },
        {
            id: 'p-t01-video', title: '弄堂早餐 · 跟拍 90 秒', author: 'Test01', handle: '@test01',
            creatorId: 'uid_edcd63ff', av: 'photo-1507003211169-0a1dd7228f2d', cover: 'photo-1498654896293-37aacf113fd9',
            categoryId: 'ls-food', primaryCategory: 'lifestyle', categories: ['lifestyle'], hashtags: ['咖啡'],
            likes: 190, comments: 14, views: '980', type: 'video', duration: '1 分钟', durationSec: 90,
            videoSrc: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4',
            rating: 'all', aiLabel: 'none', publishedAt: '2026-11-25'
        },
        {
            id: 'p-t01-live', title: 'Test01 夜聊 · 直播中', author: 'Test01', handle: '@test01',
            creatorId: 'uid_edcd63ff', av: 'photo-1507003211169-0a1dd7228f2d', cover: 'photo-1514525253161-7a46d19cd819',
            categoryId: 'chat-casual', primaryCategory: 'chat', categories: ['chat'], hashtags: ['直播预告'],
            live: true, viewerCount: 326, views: '326 直播观看', type: 'live',
            rating: 'all', aiLabel: 'none', publishedAt: '2026-11-28'
        },
        {
            id: 'p27', title: '凌晨连麦 · 树洞正在直播', author: '月光电台', handle: '@moonradio',
            av: 'photo-1524504388940-b1c1722653e1', cover: 'photo-1511671782779-c97d3d27a1d4',
            categoryId: 'chat-casual', primaryCategory: 'chat', hashtags: ['深夜电台'],
            live: true, viewerCount: 860, views: '860 直播观看', type: 'live',
            rating: 'all', creatorJoinedDays: 20, publishedAt: '2026-11-27', aiLabel: 'none'
        },
        {
            id: 'p28', title: '漫展返图 · 原神刻晴', author: '角色箱', handle: '@cosbox',
            av: 'photo-1529626455594-4ff0802cfb7e', cover: 'photo-1515886657613-9f3515b0c78f',
            categoryId: 'acg-cosplay', primaryCategory: 'acg', hashtags: ['漫展'],
            likes: 640, comments: 48, views: '3.1k', type: 'image',
            rating: 'all', aiLabel: 'none', creatorJoinedDays: 400, publishedAt: '2026-10-02'
        },
        {
            id: 'p29', title: '翻跳练习室 · 副歌八拍', author: '舞室北窗', handle: '@danceroom',
            av: 'photo-1544005313-94ddf0286df2', cover: 'photo-1508700929628-666bc8bd84ea',
            categoryId: 'dance-cover', primaryCategory: 'dance', hashtags: ['K-pop'],
            likes: 2100, comments: 130, views: '9k', type: 'video', duration: '0:32', durationSec: 32,
            rating: 'all', aiLabel: 'assisted', creatorJoinedDays: 90, publishedAt: '2026-11-12'
        },
        {
            id: 'p30', title: '三分钟短剧 · 电梯里的反转', author: '剧组小板凳', handle: '@skitlab',
            av: 'photo-1506794778202-cad84cf45f1d', cover: 'photo-1485846234645-a62644f84728',
            categoryId: 'story-short', primaryCategory: 'story', hashtags: ['反转'],
            likes: 980, comments: 76, views: '6k', type: 'video', duration: '3:02', durationSec: 182,
            rating: 'all', aiLabel: 'none', creatorJoinedDays: 15, publishedAt: '2026-11-25'
        }
    ].concat(testFixtures());

    /**
     * 研发样例。作者 Test01 对应账号 test01@qq.com / 123456 / uid_edcd63ff。
     * 补齐原先没有帖的二级，并带上分级、AI、付费、新人、直播回放、关闭发现展示。
     */
    function testFixtures() {
        var t01 = {
            author: 'Test01', handle: '@test01', creatorId: 'uid_edcd63ff',
            av: 'photo-1534528741775-53994a69daeb'
        };
        function row(partial) {
            return Object.assign({
                likes: 360, comments: 18, views: '1.2k',
                rating: 'all', aiLabel: 'none',
                creatorJoinedDays: 200, publishedAt: '2026-11-27',
                tags: [], hashtags: ['测试样例']
            }, partial);
        }
        return [
            row(Object.assign({}, t01, {
                id: 'p31', title: '【测试】深夜食堂 · 一碗热汤', cover: 't01-food',
                categoryId: 'ls-food', primaryCategory: 'lifestyle', type: 'image',
                tags: ['探店'], hashtags: ['美食', '测试样例'],
                publishedAt: '2026-11-28'
            })),
            row(Object.assign({}, t01, {
                id: 'p32', title: '【测试·18+·AI】一对一语音样本', cover: 't01-1v1',
                categoryId: 'chat-1v1', primaryCategory: 'chat', type: 'image',
                rating: 'adult', aiLabel: 'generated',
                premium: true, payType: 'subscribe', subscribePrice: 36, paidPostCount: 4,
                summary: '订阅后可听完整 12 分钟。默认发现页不展示，打开 18+ 后可见，卡片带 AI 角标。',
                tags: ['定制内容'], publishedAt: '2026-11-27'
            })),
            row(Object.assign({}, t01, {
                id: 'p33', title: '【测试·单篇付费】和弦进行 8 分钟', cover: 't01-lesson',
                categoryId: 'music-lesson', primaryCategory: 'music', type: 'video',
                duration: '8 分钟', durationSec: 480, aiLabel: 'assisted',
                premium: true, payType: 'ppv', price: 6, paidPostCount: 1,
                summary: '单篇 $6 解锁。AI 标记为辅助生成，卡片不显示 AI 角标。',
                videoSrc: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
                publishedAt: '2026-11-26'
            })),
            row(Object.assign({}, t01, {
                id: 'p34', title: '【测试·回放】昨晚闲聊已结束', cover: 't01-replay',
                categoryId: 'chat-casual', primaryCategory: 'chat', type: 'live',
                live: false, viewerCount: 0, views: '回放',
                publishedAt: '2026-11-26'
            })),
            row(Object.assign({}, t01, {
                id: 'p35', title: '【测试·新人】第一期播客', cover: 't01-podcast',
                categoryId: 'learn-podcast', primaryCategory: 'learn', type: 'video',
                duration: '18 分钟', durationSec: 1080,
                creatorJoinedDays: 30, firstPostAgeDays: 3, publishedAt: '2026-11-25',
                videoSrc: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4'
            })),
            row(Object.assign({}, t01, {
                id: 'p36', title: '【测试】新手副本路线', cover: 't01-guide',
                categoryId: 'game-guide', primaryCategory: 'gaming', type: 'image',
                tags: ['手游'], hashtags: ['攻略', '测试样例'], publishedAt: '2026-11-24'
            })),
            row({
                id: 'p37', title: '【测试】角色装扮 · 狐狸耳', author: '角色箱', handle: '@cosbox',
                av: 'photo-1529626455594-4ff0802cfb7e', cover: 'fx-character',
                categoryId: 'acg-character', primaryCategory: 'acg', type: 'image',
                tags: ['手作道具'], creatorJoinedDays: 400, publishedAt: '2026-11-18'
            }),
            row({
                id: 'p38', title: '【测试·AI】插画草稿三张', author: '角色箱', handle: '@cosbox',
                av: 'photo-1529626455594-4ff0802cfb7e', cover: 'fx-illust',
                categoryId: 'acg-illust', primaryCategory: 'acg', type: 'image',
                aiLabel: 'generated', tags: ['原神'], publishedAt: '2026-11-22'
            }),
            row({
                id: 'p39', title: '【测试·新人】虚拟形象开播预告', author: '像素瞳', handle: '@pixeltong',
                av: 'photo-1544005313-94ddf0286df2', cover: 'fx-vtuber',
                categoryId: 'acg-vtuber', primaryCategory: 'acg', type: 'video',
                duration: '1 分钟', durationSec: 60, creatorJoinedDays: 9, publishedAt: '2026-11-27',
                tags: ['Live2D'],
                videoSrc: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4'
            }),
            row({
                id: 'p40', title: '【测试】八拍编舞分解', author: '舞室北窗', handle: '@danceroom',
                av: 'photo-1544005313-94ddf0286df2', cover: 'fx-choreo',
                categoryId: 'dance-choreo', primaryCategory: 'dance', type: 'video',
                duration: '2 分钟', durationSec: 120, tags: ['街舞'], publishedAt: '2026-11-21',
                videoSrc: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4'
            }),
            row({
                id: 'p41', title: '【测试·敏感】爵士基本步', author: '舞室北窗', handle: '@danceroom',
                av: 'photo-1544005313-94ddf0286df2', cover: 'fx-lesson',
                categoryId: 'dance-lesson', primaryCategory: 'dance', type: 'video',
                duration: '6 分钟', durationSec: 360, rating: 'sensitive', tags: ['爵士'],
                publishedAt: '2026-11-19',
                videoSrc: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4'
            }),
            row({
                id: 'p42', title: '【测试】翻唱一小段', author: '音乐工作室', handle: '@musiclab',
                av: 'photo-1502685104226-ee32379fefbe', cover: 'fx-sing',
                categoryId: 'music-sing', primaryCategory: 'music', type: 'video',
                duration: '3 分钟', durationSec: 180, tags: ['翻唱'], publishedAt: '2026-11-16',
                videoSrc: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4'
            }),
            row({
                id: 'p43', title: '【测试】晨间瑜伽 12 分钟', author: 'FitCoach', handle: '@fitc',
                av: 'photo-1500648767791-00dcc994a43e', cover: 'fx-yoga',
                categoryId: 'fit-yoga', primaryCategory: 'fitness', type: 'video',
                duration: '12 分钟', durationSec: 720, tags: ['普拉提'], publishedAt: '2026-11-15',
                videoSrc: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4'
            }),
            row({
                id: 'p44', title: '【测试】周末 5 公里', author: 'FitCoach', handle: '@fitc',
                av: 'photo-1500648767791-00dcc994a43e', cover: 'fx-run',
                categoryId: 'fit-sports', primaryCategory: 'fitness', type: 'image',
                tags: ['跑步'], publishedAt: '2026-11-14'
            }),
            row({
                id: 'p45', title: '【测试·18+】剧本杀复盘', author: 'NovaPlay', handle: '@novaplay',
                av: 'photo-1535713875002-d1d0cf377fde', cover: 'fx-table',
                categoryId: 'game-tabletop', primaryCategory: 'gaming', type: 'image',
                rating: 'adult', tags: ['剧本杀'], publishedAt: '2026-11-13'
            }),
            row({
                id: 'p46', title: '【测试·直播】连麦树洞', author: '月光电台', handle: '@moonradio',
                av: 'photo-1524504388940-b1c1722653e1', cover: 'fx-cohost',
                categoryId: 'chat-cohost', primaryCategory: 'chat', type: 'live',
                live: true, viewerCount: 420, views: '420 直播观看',
                creatorJoinedDays: 16, tags: ['树洞'], publishedAt: '2026-11-28'
            }),
            row({
                id: 'p47', title: '【测试】粉丝问答十条', author: '夜雨听弦', handle: '@nightrain',
                av: 'photo-1487412720507-e7ab37603c6f', cover: 'fx-qa',
                categoryId: 'chat-qa', primaryCategory: 'chat', type: 'image',
                tags: ['粉丝福利'], publishedAt: '2026-11-12'
            }),
            row({
                id: 'p48', title: '【测试·敏感】第一视角夜路', author: '低语实验室', handle: '@whisperlab',
                av: 'photo-1494790108377-be9c29b29330', cover: 'fx-pov',
                categoryId: 'immer-pov', primaryCategory: 'asmr', type: 'video',
                duration: '9 分钟', durationSec: 540, rating: 'sensitive', aiLabel: 'assisted',
                tags: ['角色扮演'], publishedAt: '2026-11-11',
                videoSrc: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4'
            }),
            row({
                id: 'p49', title: '【测试】办公室整蛊 40 秒', author: '剧组小板凳', handle: '@skitlab',
                av: 'photo-1506794778202-cad84cf45f1d', cover: 'fx-comedy',
                categoryId: 'story-comedy', primaryCategory: 'story', type: 'video',
                duration: '0:40', durationSec: 40, tags: ['整蛊'], publishedAt: '2026-11-10',
                videoSrc: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4'
            }),
            row({
                id: 'p50', title: '【测试·单篇付费】角色剧情上集', author: '剧组小板凳', handle: '@skitlab',
                av: 'photo-1506794778202-cad84cf45f1d', cover: 'fx-role',
                categoryId: 'story-role', primaryCategory: 'story', type: 'video',
                duration: '4 分钟', durationSec: 240,
                premium: true, payType: 'ppv', price: 3, paidPostCount: 1,
                summary: '单篇 $3。下集在订阅墙后。',
                publishedAt: '2026-11-09',
                videoSrc: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4'
            }),
            row({
                id: 'p51', title: '【测试】拍摄花絮 30 秒', author: 'Lens 旅记', handle: '@lensjourney',
                av: 'photo-1438761681033-6461ffad8d80', cover: 'fx-bts',
                categoryId: 'ls-bts', primaryCategory: 'lifestyle', type: 'image',
                publishedAt: '2026-11-08'
            }),
            row({
                id: 'p52', title: '【测试·敏感】一封没寄出的信', author: '阿泽与小鹿', handle: '@zeludeer',
                av: 'photo-1535713875002-d1d0cf377fde', cover: 'fx-letter',
                categoryId: 'rel-story', primaryCategory: 'relation', type: 'image',
                rating: 'sensitive', publishedAt: '2026-11-07'
            }),
            row({
                id: 'p53', title: '【测试】副业第一周复盘', author: '代码诗人', handle: '@codepoet',
                av: 'photo-1502685104226-ee32379fefbe', cover: 'fx-growth',
                categoryId: 'learn-growth', primaryCategory: 'learn', type: 'image',
                tags: ['副业'], publishedAt: '2026-11-06'
            }),
            row({
                id: 'p54', title: '【测试·已关闭发现】不该出现在信息流', author: '隐身实验室', handle: '@hiddenlab',
                av: 'photo-1500648767791-00dcc994a43e', cover: 'fx-hidden',
                categoryId: 'style-portrait', primaryCategory: 'style', type: 'image',
                creatorDiscoverable: false, tags: ['胶片'], publishedAt: '2026-11-28',
                likes: 9999
            })
        ].concat(lunaWorks());
    }

    /**
     * 「我」（Luna 🌙，@lunamoon）主页作品卡对应的发现页帖子。
     * 作品卡写 data-post-id，在自己主页「编辑分类与分级」改的就是这几条（规格 §7.2）。
     */
    function lunaWorks() {
        var me = {
            author: 'Luna 🌙', handle: '@lunamoon', creatorId: 'c_luna',
            av: 'photo-1494790108377-be9c29b29330',
            likes: 2400, comments: 312, views: '18k',
            rating: 'all', aiLabel: 'none', creatorJoinedDays: 620, tags: []
        };
        var video = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4';
        return [
            Object.assign({}, me, {
                id: 'p55', title: '富士山脚下晨雾 · 4K 航拍', cover: 'luna-fuji-mist',
                categoryId: 'ls-travel', primaryCategory: 'lifestyle', type: 'image',
                hashtags: ['富士山', '旅行摄影'], publishedAt: '2026-11-23'
            }),
            Object.assign({}, me, {
                id: 'p56', title: '东京拉面深夜档 · 纪实短片', cover: 'luna-ramen',
                categoryId: 'ls-food', primaryCategory: 'lifestyle', type: 'video',
                duration: '3:20', durationSec: 200, videoSrc: video,
                likes: 1800, comments: 240, hashtags: ['东京'], publishedAt: '2026-11-19'
            }),
            Object.assign({}, me, {
                id: 'p57', title: '胶片人像 · 午后窗光', cover: 'luna-window',
                categoryId: 'style-portrait', primaryCategory: 'style', type: 'image',
                likes: 1500, comments: 166, tags: ['胶片'], publishedAt: '2026-11-21'
            }),
            Object.assign({}, me, {
                id: 'p58', title: '城市夜色 · 延时短片', cover: 'luna-night',
                categoryId: 'ls-vlog', primaryCategory: 'lifestyle', type: 'video',
                duration: '1:05', durationSec: 65, videoSrc: video,
                likes: 1200, comments: 98, hashtags: ['Vlog'], publishedAt: '2026-11-17'
            }),
            /* 18+ 作品：演示「编辑分类与分级」里调低分级要审核（规格 §7.2），Web 与 H5 主页都有 */
            Object.assign({}, me, {
                id: 'p59', title: '雨夜私房写真 · 订阅专享', cover: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&q=80',
                categoryId: 'style-portrait', primaryCategory: 'style', type: 'image', rating: 'adult',
                likes: 980, comments: 76, tags: ['胶片'], publishedAt: '2026-11-15'
            })
        ];
    }

    var SAMPLE_META = {
        p2: { viewerCount: 1284, creatorJoinedDays: 12, publishedAt: '2026-11-20', rating: 'all', aiLabel: 'none' },
        p9: { creatorJoinedDays: 8, publishedAt: '2026-11-26' },
        p13: { rating: 'sensitive' },
        p15: { rating: 'sensitive' },
        p16: { rating: 'adult', audience: ['女性'] },
        p22: { rating: 'adult', aiLabel: 'generated', audience: ['男性'] },
        p32: { audience: ['女性'] },
        p45: { audience: ['情侣'] },
        p26: { creatorJoinedDays: 6, publishedAt: '2026-11-27' }
    };

    /**
     * 发布页「语言与地区」的演示值（选填，值为标签库 locale 族里的标签名；没选就没有这两个字段）。
     * 后台标签字典「语言与地区」页签按这两个字段统计使用次数，内容审核详情也读这两个字段。
     */
    var SAMPLE_LOCALE = {
        p1: { lang: '简体中文', region: '中国大陆' },
        p2: { lang: '简体中文', region: '中国大陆' },
        p4: { lang: '日本語', region: '日本' },
        p6: { lang: '简体中文' },
        p9: { lang: 'English', region: '北美' },
        p13: { lang: '繁體中文', region: '港澳台' },
        p15: { lang: '简体中文', region: '中国大陆' },
        p21: { lang: '한국어', region: '韩国' },
        p26: { region: '东南亚' },
        p29: { lang: '한국어', region: '韩国' },
        p38: { lang: '日本語', region: '日本' }
    };

    function presentPost(p) {
        var extra = Object.assign({}, SAMPLE_LOCALE[p.id], SAMPLE_META[p.id]);
        var overrides = readOverrides()[p.id];
        return Object.assign({
            rating: 'all',
            aiLabel: 'none',
            publishedAt: '2026-11-01',
            creatorJoinedDays: 200
        }, p, extra, overrides || {});
    }

    function readOverrides() {
        try {
            var raw = localStorage.getItem('fl_discover_post_category_overrides_v1');
            return raw ? JSON.parse(raw) : {};
        } catch (e) {
            return {};
        }
    }

    /** 本机刚开播的一场直播（js-web/live-category.js 写入，结束直播时删除） */
    function localLivePost() {
        try {
            var raw = localStorage.getItem('fl_discover_local_live_v1');
            var p = raw ? JSON.parse(raw) : null;
            return p && p.id && p.primaryCategory ? p : null;
        } catch (e) {
            return null;
        }
    }

    /**
     * 只在自己主页出现的作品（不进发现页信息流、搜索）：
     * 让主页每张已发布作品卡都能「编辑分类与分级」（规格 §7.2），与线上每张卡都有该按钮一致。
     * Web pages-web/profile.html 用 pw*，H5 pages/profile.html 用 phw*，标题与各自作品卡一致。
     */
    var PROFILE_ONLY = (function () {
        var me = { author: 'Luna 🌙', handle: '@lunamoon', creatorId: 'c_luna', rating: 'all', aiLabel: 'none', tags: [], profileOnly: true };
        return [
            ['pw3', '巴黎铁塔黄昏 · 付费专栏', 'ls-travel', 'lifestyle', '2026-04-08'],
            ['pw4', '雪山星空延时 · 幕后花絮', 'ls-vlog', 'lifestyle', '2026-03-20'],
            ['pw5', '京都红叶季的清晨漫步', 'ls-travel', 'lifestyle', '2025-12-15'],
            ['pw6', '胶原波海边人像 · 商业样片', 'style-portrait', 'style', '2026-02-01'],
            ['pw7', '街头胶片随拍 · 35mm', 'style-portrait', 'style', '2026-05-16'],
            ['pw8', '慢食餐桌特写 · 品牌合作', 'ls-food', 'lifestyle', '2026-05-03'],
            ['pw9', '高原湖泊倒影 · 风光合集', 'ls-travel', 'lifestyle', '2025-11-02'],
            ['phw3', '街拍合集 · 35mm', 'style-portrait', 'style', '2026-04-08'],
            ['phw4', '旅拍花絮 · 快剪', 'ls-vlog', 'lifestyle', '2026-03-20'],
            ['phw5', '雪山营地 · 风光', 'ls-travel', 'lifestyle', '2025-12-15'],
            ['phw6', '慢食餐桌 · 品牌合作', 'ls-food', 'lifestyle', '2025-11-02']
        ].map(function (r) {
            return Object.assign({}, me, { id: r[0], title: r[1], categoryId: r[2], primaryCategory: r[3], type: 'image', publishedAt: r[4] });
        });
    })();

    /** 不带任何覆盖的原帖（样本 + SAMPLE_META），给覆盖记录写原值用 */
    function basePost(id) {
        var p = POSTS.filter(function (x) { return x.id === id; })[0]
            || PROFILE_ONLY.filter(function (x) { return x.id === id; })[0];
        if (!p) {
            var live = localLivePost();
            p = live && live.id === id ? live : null;
        }
        return p ? Object.assign({
            rating: 'all',
            aiLabel: 'none',
            publishedAt: '2026-11-01',
            creatorJoinedDays: 200
        }, p, SAMPLE_LOCALE[p.id] || {}, SAMPLE_META[p.id] || {}) : null;
    }

    function posts() {
        var list = POSTS.map(presentPost);
        var live = localLivePost();
        if (live) list.unshift(presentPost(live));
        return list;
    }

    /** 原型封面：用 cover / coverAlt 字段作稳定 seed（picsum），避免 Unsplash 直链 404 */
    function coverSeed(coverKey, salt) {
        var s = String(coverKey || 'discover').trim().replace(/[^a-zA-Z0-9._-]+/g, '-');
        if (salt) s += '-' + salt;
        return encodeURIComponent(s.slice(0, 64));
    }

    function coverUrl(coverKey, w, h) {
        if (!coverKey) return '';
        var s = String(coverKey).trim();
        if (/^https?:\/\//i.test(s)) return s;
        w = Math.round(Number(w) || 600);
        /* 与发现页卡片约 263×164 同比例，便于 object-fit:cover 满铺 */
        h = Math.round(Number(h) || Math.max(360, Math.round(w * 0.624)));
        return 'https://picsum.photos/seed/' + coverSeed(s) + '/' + w + '/' + h;
    }

    function esc(s) {
        var d = document.createElement('div');
        d.textContent = s == null ? '' : String(s);
        return d.innerHTML;
    }

    function rootOf(id) {
        if (!id) return null;
        return (TX && TX.rootIdOf(id)) || id;
    }

    var PREVIEW_LS = 'fl_live_preview_reminds';

    function isLivePreview(p) {
        return !!(p && (p.type === 'live-preview' || p.livePreview || p.liveMode === 'preview'));
    }

    function previewLiveState(p) {
        if (!isLivePreview(p)) return '';
        var mode = String((p && (p.previewState || p.liveMode || p.liveStatus)) || '').toLowerCase();
        if (mode === 'ended') return 'ended';
        if (mode === 'cancelled' || mode === 'canceled') return 'cancelled';
        return 'preview';
    }

    function previewLocked(p) {
        if (!p || p.unlocked) return false;
        if (p.locked || p.premium || p.payType === 'subscribe' || p.payType === 'ppv') return true;
        var A = global.FL_DISCOVER_ACCESS;
        return !!(A && A.needsTeaser && A.needsTeaser(p));
    }

    function previewHideRemind(p) {
        return !!(p && (p.own || previewLocked(p) || previewLiveState(p) !== 'preview'));
    }

    /** 线上发现页：预告开播时间过后再留 30 分钟，之后不再出现在网格里。已结束 / 已取消的演示帖仍可打开详情。 */
    function previewStillListed(p) {
        if (!isLivePreview(p)) return true;
        var state = previewLiveState(p);
        if (state === 'ended' || state === 'cancelled') return true;
        var t = Date.parse(p.scheduledAt || '');
        if (!t) return true;
        return t + 30 * 60 * 1000 + 1 > Date.now();
    }

    function formatPreviewTime(iso) {
        var d = new Date(iso || '');
        if (isNaN(d.getTime())) return '';
        function pad(n) { return n < 10 ? '0' + n : String(n); }
        return d.getFullYear() + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    }

    function loadPreviewReminds() {
        try { return JSON.parse(localStorage.getItem(PREVIEW_LS) || '[]'); } catch (e) { return []; }
    }

    function savePreviewReminds(list) {
        try { localStorage.setItem(PREVIEW_LS, JSON.stringify(list)); } catch (e) { /* ignore */ }
    }

    function isPreviewReminded(p) {
        if (!p) return false;
        var list = loadPreviewReminds();
        if (list.indexOf(p.id) >= 0) return true;
        if (list.indexOf('off:' + p.id) >= 0) return false;
        return !!p.previewReminded;
    }

    function setPreviewReminded(p, on) {
        if (!p || !p.id) return;
        var list = loadPreviewReminds().filter(function (id) { return id !== p.id && id !== 'off:' + p.id; });
        list.push(on ? p.id : 'off:' + p.id);
        savePreviewReminds(list);
    }

    function previewChipHtml(p) {
        if (!isLivePreview(p)) return '';
        var state = previewLiveState(p);
        var label = state === 'ended' ? '直播已结束' : state === 'cancelled' ? '预告已取消或不可用' : '直播预告';
        var reminded = isPreviewReminded(p);
        var time = state === 'preview' ? formatPreviewTime(p.scheduledAt) : '';
        var btn = '';
        if (!previewHideRemind(p)) {
            btn = '<button type="button" data-preview-remind>' +
                '<i class="' + (reminded ? 'fa-solid fa-check' : 'fa-regular fa-bell') + '" aria-hidden="true"></i> ' +
                (reminded ? '取消预约' : '开播提醒') +
                '</button>';
        }
        return '<div class="dd-live-info" data-preview-id="' + esc(p.id) + '" data-preview-state="' + esc(state) + '">' +
            '<strong><i class="fa-regular fa-calendar" aria-hidden="true"></i> ' + esc(label) + '</strong>' +
            (time ? '<time>' + esc(time) + '</time>' : '') +
            btn +
            '</div>';
    }

    function bindPreviewChip(root, p) {
        var chip = root && root.querySelector('.dd-live-info');
        var btn = chip && chip.querySelector('[data-preview-remind]');
        if (!btn || !p || previewHideRemind(p)) return;
        btn.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            var next = !isPreviewReminded(p);
            setPreviewReminded(p, next);
            btn.innerHTML = '<i class="' + (next ? 'fa-solid fa-check' : 'fa-regular fa-bell') + '" aria-hidden="true"></i> ' +
                (next ? '取消预约' : '开播提醒');
        });
    }

    function payOf(p) {
        if (!p) return 'free';
        if (p.payType === 'ppv') return 'ppv';
        if (p.premium || p.payType === 'subscribe') return 'subscribe';
        return 'free';
    }

    /** 帖子的标签与话题（去重，话题不带 #） */
    function labelsOf(p) {
        var out = [];
        (p.tags || []).concat(p.hashtags || []).forEach(function (n) {
            var name = String(n || '').replace(/^#\s*/, '').trim();
            if (name && out.indexOf(name) < 0) out.push(name);
        });
        return out;
    }

    function filterPosts(categoryId, opts) {
        opts = opts || {};
        var list = posts();
        var node = TX && categoryId ? TX.getNode(categoryId) : null;
        var kind = node && node.kind;
        if (categoryId && categoryId !== 'all' && kind !== 'channel' && categoryId !== HOT_ID) {
            list = list.filter(function (p) { return p.primaryCategory === categoryId; });
            if (opts.l2) list = list.filter(function (p) { return p.categoryId === opts.l2; });
        }
        // 热门频道下的分类热榜：按内容一级收窄（规格 §6.1，P2）
        if (opts.l1) list = list.filter(function (p) { return p.primaryCategory === opts.l1; });
        // 一级页按标签筛选（单选，P2）：标签与话题合在一起匹配，和发布页的「标签与话题」一致
        if (opts.tag) list = list.filter(function (p) { return labelsOf(p).indexOf(opts.tag) >= 0; });
        // 18+ 人群筛选（audience18Enabled，P2）
        if (opts.audience) list = list.filter(function (p) { return (p.audience || []).indexOf(opts.audience) >= 0; });
        list = list.filter(previewStillListed);
        if (opts.format && opts.format !== 'all') {
            list = list.filter(function (p) {
                // 线上把未开播的直播预告按图文归入形式筛选，不进「直播」
                if (opts.format === 'image') return p.type === 'image' || isLivePreview(p);
                return p.type === opts.format;
            });
        }
        if (opts.pay && opts.pay !== 'all') {
            list = list.filter(function (p) { return payOf(p) === opts.pay; });
        }
        return list;
    }

    /** 类目路径文案：视觉美学 / 摄影写真 / 风光旅拍 */
    function categoryPathLabel(id, sep) {
        return TX ? TX.getPathLabel(id, sep) : '';
    }

    function toResult(leafId, steps, method) {
        return {
            categoryId: leafId,
            primaryCategory: rootOf(leafId),
            pathLabel: categoryPathLabel(leafId),
            steps: steps,
            method: method
        };
    }

    function resolveContentCategory(input) {
        input = input || {};
        var steps = [];
        var picked = input.categoryId || input.leafCategoryId || input.primaryCategory || input.primary_category_id;
        if (picked && picked !== 'all' && picked !== HOT_ID && TX && TX.isAssignable(picked)) {
            steps.push({ step: 1, source: '创作者发布时选择的二级类目', result: picked, confidence: 1 });
            return toResult(picked, steps, 'user_selected');
        }
        var tags = input.hashtags || [];
        for (var i = 0; i < tags.length; i++) {
            var tag = String(tags[i]).replace(/^#\s*/, '').trim();
            if (HASHTAG_MAP[tag]) {
                steps.push({ step: 2, source: '话题 #' + tag + ' → 映射表', result: HASHTAG_MAP[tag], confidence: 0.92 });
                return toResult(HASHTAG_MAP[tag], steps, 'hashtag_map');
            }
        }
        if (input.creatorDefaultCategory) {
            steps.push({ step: 3, source: '创作者默认类目', result: input.creatorDefaultCategory, confidence: 0.65 });
            return toResult(input.creatorDefaultCategory, steps, 'creator_default');
        }
        steps.push({ step: 4, source: '待人工/模型补全', result: null, confidence: 0 });
        return toResult(null, steps, 'pending');
    }

    function suggestHashtags(categoryId) {
        var out = [];
        Object.keys(HASHTAG_MAP).forEach(function (tag) {
            var leaf = HASHTAG_MAP[tag];
            if (leaf === categoryId || rootOf(leaf) === categoryId) out.push(tag);
        });
        return out.slice(0, 6);
    }

    global.FL_DISCOVER_TAXONOMY = {
        get categories() { return getCategories(); },
        get posts() { return posts(); },
        basePost: basePost,
        getPost: function (id) { return posts().filter(function (p) { return p.id === id; })[0] || null; },
        hashtagMap: HASHTAG_MAP,
        payOf: payOf,
        isLivePreview: isLivePreview,
        previewLiveState: previewLiveState,
        previewHideRemind: previewHideRemind,
        formatPreviewTime: formatPreviewTime,
        isPreviewReminded: isPreviewReminded,
        setPreviewReminded: setPreviewReminded,
        previewChipHtml: previewChipHtml,
        bindPreviewChip: bindPreviewChip,
        /** 详情页标签行的 AI 标记文案：generated / assisted 显示，none 或未填不显示（规格 §6.3） */
        aiLabelText: function (p) {
            var v = p && p.aiLabel;
            return v === 'generated' ? 'AI 生成' : v === 'assisted' ? 'AI 辅助' : '';
        },
        /** 删除类目前把演示帖迁走：目标可以是内容二级、内容一级或未归类，不能是频道。合并进已有覆盖，不冲掉标签合并写入的 tags */
        reassignCategory: function (fromId, toId) {
            var TXN = global.FL_CONTENT_TAXONOMY;
            var target = TXN && TXN.getNode(toId);
            var next;
            if (target && target.kind === 'content' && TXN.isLeaf(toId)) {
                next = { primaryCategory: TXN.rootIdOf(toId), categoryId: toId };
            } else if (target && target.kind === 'content' && TXN.getPath(toId).length === 1) {
                next = { primaryCategory: toId, categoryId: null };
            } else {
                next = { primaryCategory: 'uncategorized', categoryId: null, needsReview: true };
            }
            var map = readOverrides();
            posts().forEach(function (p) {
                if (p.categoryId === fromId || p.primaryCategory === fromId) {
                    map[p.id] = Object.assign({}, map[p.id], next);
                }
            });
            try { localStorage.setItem('fl_discover_post_category_overrides_v1', JSON.stringify(map)); } catch (e) { /* ignore */ }
        },
        rules: {
            taxonomy: [
                '频道 + 内容一级 + 内容二级。发布必须选到二级',
                '发现页频道栏展示系统频道和内容一级，二级在选中一级后出现',
                'categoryId 为二级，primaryCategory 为一级。一条内容只挂一个一级',
                '话题映射到二级，后台本版不能改这张表'
            ],
            classify: [
                '① 创作者发布时选择的二级类目 → categoryId（最高优先级）',
                '② #话题 命中映射表 → 自动归到二级',
                '③ 创作者历史类目（弱关联，不覆盖 ①②）',
                '④ 多模态不实现，结果为待补全'
            ],
            recommend: [
                '兴趣标签 × 内容标签 → 个性化',
                '频道 = primary 筛选 + 热度/新鲜度',
                '小流量池试推 → 完播/互动/负反馈',
                '首条 3×2 大卡为频道置顶视频'
            ],
            discoverDisplay: [
                '游客：仅展示 5 条免费内容',
                '登录：网格免费/付费同封面展示，付费仅角标；未订阅付费帖 consumability×0.55 降权',
                '详情：免费完整观看；付费进入后 Teaser（图文分屏模糊/视频 12 秒+订阅墙+摘要）',
                '完整付费消费 → 订阅页「付费独享」'
            ]
        },
        getCategories: getCategories,
        getCategoryById: getCategoryById,
        categoryPathLabel: categoryPathLabel,
        rootOf: rootOf,
        filterPosts: filterPosts,
        resolveContentCategory: resolveContentCategory,
        suggestHashtags: suggestHashtags,
        coverUrl: coverUrl,
        labelsOf: labelsOf,
        esc: esc
    };
})(window);
