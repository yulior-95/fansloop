/**
 * 平台内容类别 · v2
 * 频道 + 内容一级 + 内容二级。发布落点是没有子节点的内容节点（当前为二级）。
 * 键 fl_content_taxonomy_v2。旧键 fl_content_taxonomy_v1 只读。
 */
(function (global) {
    var STORAGE_KEY = 'fl_content_taxonomy_v2';
    var LEGACY_KEY = 'fl_content_taxonomy_v1';
    var HOT_ID = 'hot';
    var MAX_CONTENT_L1 = 12;
    var ASSIGN_LEVEL = 2;

    function leaf(id, name) { return { id: id, name: name }; }

    /**
     * v1 默认树，只用于迁移和断言，不作为 getTree() 的结果。
     * id 与线上测试环境后台「平台内容类别」一致（2026-12-03 对照 admin-test 读取）。
     */
    var LEGACY_TREE = [
        { id: 'hot', name: '热门', icon: '🔥', system: true, enabled: true, children: [
            { id: 'hot-recommend', name: '热门推荐', enabled: true, children: [leaf('hot-today', '今日热门'), leaf('hot-viral', '爆款视频'), leaf('hot-engagement', '高互动内容')] },
            { id: 'hot-fresh', name: '新鲜发现', enabled: true, children: [leaf('new-creators', '新创作者'), leaf('latest-posts', '最新发布')] }
        ]},
        { id: 'daily', name: '创作者日常', icon: '☕', enabled: true, children: [
            { id: 'daily-life', name: '创作者生活', enabled: true, children: [leaf('daily-share', '日常分享'), leaf('behind-scenes', '幕后花絮'), leaf('personal-story', '个人故事')] },
            { id: 'fan-interact', name: '粉丝互动', enabled: true, children: [leaf('qa-interaction', '问答互动'), leaf('fan-benefits', '粉丝福利'), leaf('member-content', '会员内容')] }
        ]},
        { id: 'visual', name: '视觉美学', icon: '🎨', enabled: true, children: [
            { id: 'visual-photo', name: '写真摄影', enabled: true, children: [leaf('photo-art', '艺术写真'), leaf('photo-portrait', '人像摄影'), leaf('photo-fashion', '时尚展示')] },
            { id: 'visual-style', name: '造型主题', enabled: true, children: [leaf('cosplay', 'Cosplay'), leaf('role-costume', '角色装扮'), leaf('creative-style', '创意造型')] }
        ]},
        { id: 'entertainment', name: '娱乐精选', icon: '🎬', enabled: true, children: [
            { id: 'story-content', name: '剧情内容', enabled: true, children: [leaf('short-drama', '情景短剧'), leaf('role-story', '角色剧情'), leaf('storytelling', '故事演绎')] },
            { id: 'performance', name: '表演内容', enabled: true, children: [leaf('dance', '舞蹈'), leaf('talent', '才艺'), leaf('music', '音乐')] }
        ]},
        { id: 'interaction', name: '互动时刻', icon: '💬', enabled: true, children: [
            { id: 'live-content', name: '直播内容', enabled: true, children: [leaf('live-show', '真人直播'), leaf('chat-interaction', '聊天互动'), leaf('cohost-interaction', '连麦互动')] },
            { id: 'private-interaction', name: '私密互动', enabled: true, children: [leaf('custom-content', '定制内容'), leaf('one-on-one', '一对一互动')] }
        ]},
        { id: 'relationship', name: '情感关系', icon: '💞', enabled: true, children: [
            { id: 'couple-content', name: '情侣内容', enabled: true, children: [leaf('couple-daily', '情侣日常'), leaf('couple-interaction', '双人互动'), leaf('emotion-story', '情感故事')] }
        ]},
        { id: 'immersive', name: '沉浸体验', icon: '🌌', enabled: true, children: [
            { id: 'asmr', name: 'ASMR', enabled: true, children: [leaf('sound-experience', '声音体验'), leaf('relax-company', '放松陪伴')] },
            { id: 'pov', name: '第一视角', enabled: true, children: [leaf('pov-experience', 'POV 体验'), leaf('immersive-story', '沉浸剧情')] }
        ]},
        { id: 'lifestyle', name: '生活方式', icon: '🌿', enabled: true, children: [
            { id: 'travel-life', name: '旅行生活', enabled: true, children: [leaf('travel-log', '旅行记录')] },
            { id: 'food-life', name: '美食生活', enabled: true, children: [leaf('food-share', '美食分享')] },
            { id: 'fitness-life', name: '健身生活', enabled: true, children: [leaf('fitness-training', '健身训练')] },
            { id: 'fashion-life', name: '时尚生活', enabled: true, children: [leaf('outfit-beauty', '穿搭美妆')] }
        ]},
        { id: 'knowledge', name: '知识分享', icon: '💡', enabled: true, children: [
            { id: 'emotion-knowledge', name: '情感知识', enabled: true, children: [leaf('relationship-knowledge', '两性关系'), leaf('emotion-communication', '情感交流')] },
            { id: 'growth', name: '个人成长', enabled: true, children: [leaf('skill-share', '技能分享')] }
        ]}
    ];

    /** 原型早期用过的 v1 id → 线上 id。旧草稿、旧本地树和旧深链仍按这里换算后再迁移 */
    var LEGACY_ALIAS = {
        'hot-rec': 'hot-recommend', 'hot-engaged': 'hot-engagement', 'fresh-creator': 'new-creators', 'fresh-latest': 'latest-posts',
        'daily-behind': 'behind-scenes', 'daily-story': 'personal-story', 'daily-fans': 'fan-interact', 'fans-qa': 'qa-interaction',
        'fans-welfare': 'fan-benefits', 'fans-member': 'member-content', 'visual-styling': 'visual-style', 'styling-cosplay': 'cosplay',
        'styling-character': 'role-costume', 'styling-creative': 'creative-style', 'fun': 'entertainment', 'fun-drama': 'story-content',
        'drama-sitcom': 'short-drama', 'drama-role': 'role-story', 'drama-story': 'storytelling', 'fun-perform': 'performance',
        'perform-dance': 'dance', 'perform-talent': 'talent', 'perform-music': 'music', 'interact': 'interaction',
        'interact-live': 'live-content', 'live-real': 'live-show', 'live-chat': 'chat-interaction', 'live-cohost': 'cohost-interaction',
        'interact-private': 'private-interaction', 'private-custom': 'custom-content', 'private-1v1': 'one-on-one', 'emotion': 'relationship',
        'emotion-couple': 'couple-content', 'couple-duo': 'couple-interaction', 'couple-story': 'emotion-story', 'immersive-asmr': 'asmr',
        'asmr-sound': 'sound-experience', 'asmr-relax': 'relax-company', 'immersive-pov': 'pov', 'pov-drama': 'immersive-story',
        'life': 'lifestyle', 'life-travel': 'travel-life', 'life-food': 'food-life', 'life-fitness': 'fitness-life',
        'fitness-train': 'fitness-training', 'life-fashion': 'fashion-life', 'fashion-makeup': 'outfit-beauty', 'knowledge-emotion': 'emotion-knowledge',
        'emo-relationship': 'relationship-knowledge', 'emo-communication': 'emotion-communication', 'knowledge-growth': 'growth', 'growth-skill': 'skill-share'
    };

    function L(l1, l2, tags, review, whenHashtag) {
        return { l1: l1, l2: l2 || null, tags: tags || [], needsReview: !!review, whenHashtag: whenHashtag || null };
    }

    var LEGACY_MAP = {
        hot: L('hot'), daily: L('lifestyle'), visual: L('style'), entertainment: L('story'),
        interaction: L('chat'), relationship: L('relation'), immersive: L('asmr'), lifestyle: L('lifestyle'), knowledge: L('learn'),
        'hot-recommend': L('hot'), 'hot-fresh': L('new'),
        'daily-life': L('lifestyle'), 'fan-interact': L('chat', null, [], true),
        'visual-photo': L('style'), 'visual-style': L('acg', null, [], true),
        'story-content': L('story'), 'performance': L('music', null, [], true),
        'live-content': L('chat'), 'private-interaction': L('chat'),
        'couple-content': L('relation'), 'asmr': L('asmr'), 'pov': L('asmr'),
        'travel-life': L('lifestyle', 'ls-travel'), 'food-life': L('lifestyle', 'ls-food'),
        'fitness-life': L('fitness', 'fit-workout'), 'fashion-life': L('style', 'style-outfit'),
        'emotion-knowledge': L('relation', 'rel-advice'), 'growth': L('learn', 'learn-skill'),
        'hot-today': L('hot'), 'hot-viral': L('hot'), 'hot-engagement': L('hot'),
        'new-creators': L('new'), 'latest-posts': L('new'),
        'daily-share': L('lifestyle', 'ls-vlog'),
        'behind-scenes': L('lifestyle', 'ls-bts'),
        'personal-story': L('lifestyle', 'ls-vlog', ['故事分享']),
        'qa-interaction': L('chat', 'chat-qa'),
        'fan-benefits': L('chat', 'chat-qa', ['粉丝福利'], true),
        'member-content': L('lifestyle', 'ls-bts', [], true),
        'photo-art': L('style', 'style-art'),
        'photo-portrait': L('style', 'style-portrait'),
        'photo-fashion': L('style', 'style-outfit'),
        'cosplay': L('acg', 'acg-cosplay'),
        'role-costume': L('acg', 'acg-character'),
        'creative-style': L('style', 'style-art', ['创意造型'], true),
        'short-drama': L('story', 'story-comedy', ['情景剧']),
        'role-story': L('story', 'story-role'),
        'storytelling': L('story', 'story-short'),
        'dance': L('dance', 'dance-cover'),
        'music': L('music', 'music-play'),
        'talent': L('music', 'music-play', ['才艺'], true, { '游戏直播': L('gaming', 'game-live') }),
        'live-show': L('chat', 'chat-casual'),
        'chat-interaction': L('chat', 'chat-casual'),
        'cohost-interaction': L('chat', 'chat-cohost'),
        'custom-content': L('chat', 'chat-1v1', ['定制内容']),
        'one-on-one': L('chat', 'chat-1v1'),
        'couple-daily': L('relation', 'rel-couple'),
        'couple-interaction': L('relation', 'rel-couple', ['双人合拍']),
        'emotion-story': L('relation', 'rel-story'),
        'sound-experience': L('asmr', 'immer-asmr'),
        'relax-company': L('asmr', 'immer-sleep'),
        'pov-experience': L('asmr', 'immer-pov'),
        'immersive-story': L('asmr', 'immer-pov', ['剧情']),
        'travel-log': L('lifestyle', 'ls-travel'),
        'food-share': L('lifestyle', 'ls-food'),
        'fitness-training': L('fitness', 'fit-workout'),
        'outfit-beauty': L('style', 'style-outfit', ['妆容']),
        'relationship-knowledge': L('relation', 'rel-advice'),
        'emotion-communication': L('relation', 'rel-advice', ['沟通技巧']),
        'skill-share': L('learn', 'learn-skill')
    };

    /** 默认树的繁体名（规格 §3.3）。运营新建的节点繁体名选填，没填时 nodeName 回落到简体 */
    var ZH_TW = {
        '推荐': '推薦', '热门': '熱門', '新人': '新人', '直播中': '直播中', '未归类': '未歸類',
        '写真时尚': '寫真時尚', '二次元': '二次元', '舞蹈': '舞蹈', '音乐': '音樂', '健身运动': '健身運動',
        '游戏': '遊戲', '聊天陪伴': '聊天陪伴', '沉浸陪伴': '沉浸陪伴', '剧情喜剧': '劇情喜劇',
        '生活方式': '生活方式', '情感关系': '情感關係', '知识播客': '知識播客',
        '人像写真': '人像寫真', '艺术写真': '藝術寫真', '穿搭美妆': '穿搭美妝', 'Cosplay': 'Cosplay',
        '角色装扮': '角色裝扮', '插画动漫': '插畫動漫', '虚拟形象': '虛擬形象',
        '翻跳': '翻跳', '编舞': '編舞', '舞蹈教学': '舞蹈教學',
        '演奏': '演奏', '演唱': '演唱', '音乐教学': '音樂教學',
        '健身训练': '健身訓練', '瑜伽': '瑜伽', '体育': '體育',
        '游戏直播': '遊戲直播', '攻略': '攻略', '桌游': '桌遊',
        '闲聊': '閒聊', '连麦': '連麥', '一对一': '一對一', '问答': '問答',
        'ASMR': 'ASMR', '助眠陪伴': '助眠陪伴', '第一视角': '第一視角',
        '短剧': '短劇', '搞笑': '搞笑', '角色剧情': '角色劇情',
        '日常 Vlog': '日常 Vlog', '旅行': '旅行', '美食': '美食', '幕后': '幕後',
        '情侣日常': '情侶日常', '情感故事': '情感故事', '情感知识': '情感知識',
        '技能教程': '技能教程', '播客': '播客', '个人成长': '個人成長'
    };
    function i18nOf(name, en) {
        return { en: en, 'zh-TW': ZH_TW[name] || name };
    }

    function l2(id, name, en, recTags) {
        return { id: id, name: name, name_i18n: i18nOf(name, en), enabled: true, recTags: recTags || [] };
    }
    function contentL1(id, name, en, icon, children) {
        return {
            id: id, name: name, name_i18n: i18nOf(name, en), kind: 'content', icon: icon,
            enabled: true, system: false, default_rating: 'all', desc: '', align: '',
            children: children
        };
    }
    function channel(id, name, en, icon, systemHot) {
        return {
            id: id, name: name, name_i18n: i18nOf(name, en), kind: 'channel', icon: icon,
            enabled: true, system: true, locked: !!systemHot, children: []
        };
    }

    var DEFAULT_TREE_V2 = [
        channel('rec', '推荐', 'For You', '✨', false),
        channel(HOT_ID, '热门', 'Trending', '🔥', true),
        channel('new', '新人', 'New', '🌱', false),
        channel('live', '直播中', 'Live', '🔴', false),
        contentL1('style', '写真时尚', 'Photo & Fashion', '📸', [
            l2('style-portrait', '人像写真', 'Portrait', ['胶片', '街拍']),
            l2('style-art', '艺术写真', 'Art Photo', ['私房']),
            l2('style-outfit', '穿搭美妆', 'Outfit & Beauty', ['妆容教程', 'OOTD'])
        ]),
        contentL1('acg', '二次元', 'Cosplay & Anime', '🎭', [
            l2('acg-cosplay', 'Cosplay', 'Cosplay', ['漫展']),
            l2('acg-character', '角色装扮', 'Character', ['手作道具']),
            l2('acg-illust', '插画动漫', 'Illustration', ['原神']),
            l2('acg-vtuber', '虚拟形象', 'VTuber', ['Live2D'])
        ]),
        contentL1('dance', '舞蹈', 'Dance', '💃', [
            l2('dance-cover', '翻跳', 'Dance Cover', ['K-pop']),
            l2('dance-choreo', '编舞', 'Choreography', ['街舞']),
            l2('dance-lesson', '舞蹈教学', 'Dance Lesson', ['爵士'])
        ]),
        contentL1('music', '音乐', 'Music', '🎵', [
            l2('music-play', '演奏', 'Instrumental', ['吉他', '钢琴']),
            l2('music-sing', '演唱', 'Singing', ['翻唱']),
            l2('music-lesson', '音乐教学', 'Music Lesson', ['原创'])
        ]),
        contentL1('fitness', '健身运动', 'Fitness & Sports', '🏋️', [
            l2('fit-workout', '健身训练', 'Workout', ['增肌', '减脂']),
            l2('fit-yoga', '瑜伽', 'Yoga', ['普拉提']),
            l2('fit-sports', '体育', 'Sports', ['跑步'])
        ]),
        contentL1('gaming', '游戏', 'Gaming', '🎮', [
            l2('game-live', '游戏直播', 'Game Stream', ['主机', '电竞']),
            l2('game-guide', '攻略', 'Guides', ['手游']),
            l2('game-tabletop', '桌游', 'Tabletop', ['剧本杀'])
        ]),
        contentL1('chat', '聊天陪伴', 'Just Chatting', '💬', [
            l2('chat-casual', '闲聊', 'Casual Chat', ['深夜电台']),
            l2('chat-cohost', '连麦', 'Co-host', ['树洞']),
            l2('chat-1v1', '一对一', '1-on-1', ['定制内容']),
            l2('chat-qa', '问答', 'Q&A', ['粉丝福利'])
        ]),
        contentL1('asmr', '沉浸陪伴', 'ASMR & Immersive', '🎧', [
            l2('immer-asmr', 'ASMR', 'ASMR', ['耳语']),
            l2('immer-sleep', '助眠陪伴', 'Sleep Aid', ['白噪音']),
            l2('immer-pov', '第一视角', 'POV', ['角色扮演'])
        ]),
        contentL1('story', '剧情喜剧', 'Skits & Comedy', '🎬', [
            l2('story-short', '短剧', 'Short Drama', ['反转']),
            l2('story-comedy', '搞笑', 'Comedy', ['情景剧', '整蛊']),
            l2('story-role', '角色剧情', 'Role Play', [])
        ]),
        contentL1('lifestyle', '生活方式', 'Lifestyle', '🌿', [
            l2('ls-vlog', '日常 Vlog', 'Daily Vlog', ['家居', '宠物']),
            l2('ls-travel', '旅行', 'Travel', ['京都', '探店']),
            l2('ls-food', '美食', 'Food', []),
            l2('ls-bts', '幕后', 'Behind the Scenes', [])
        ]),
        contentL1('relation', '情感关系', 'Love & Relationships', '💞', [
            l2('rel-couple', '情侣日常', 'Couple Life', ['双人合拍', '异地恋']),
            l2('rel-story', '情感故事', 'Love Stories', []),
            l2('rel-advice', '情感知识', 'Relationship Advice', ['沟通技巧'])
        ]),
        contentL1('learn', '知识播客', 'Learn & Podcasts', '💡', [
            l2('learn-skill', '技能教程', 'Tutorials', ['摄影教程', '剪辑']),
            l2('learn-podcast', '播客', 'Podcasts', ['读书']),
            l2('learn-growth', '个人成长', 'Self Growth', ['副业'])
        ]),
        {
            id: 'uncategorized', name: '未归类', name_i18n: i18nOf('未归类', 'Uncategorized'),
            kind: 'holding', icon: '📥', enabled: true, system: true, children: []
        }
    ];

    var listeners = [];
    var cache = null;
    var legacyNames = null;

    function clone(v) { return JSON.parse(JSON.stringify(v)); }

    function legacyNameMap() {
        if (legacyNames) return legacyNames;
        legacyNames = {};
        function walk(nodes) {
            (nodes || []).forEach(function (n) {
                legacyNames[n.id] = n.name;
                walk(n.children);
            });
        }
        walk(LEGACY_TREE);
        Object.keys(LEGACY_ALIAS).forEach(function (old) {
            if (legacyNames[LEGACY_ALIAS[old]]) legacyNames[old] = legacyNames[LEGACY_ALIAS[old]];
        });
        return legacyNames;
    }

    function normalizeNode(node, level) {
        var kind = node.kind;
        if (!kind) kind = level === 1 ? (node.system ? 'channel' : 'content') : 'content';
        var out = {
            id: String(node.id),
            name: String(node.name || ''),
            name_i18n: node.name_i18n && typeof node.name_i18n === 'object' ? clone(node.name_i18n) : {},
            enabled: node.enabled !== false,
            level: level,
            kind: kind,
            system: !!node.system
        };
        if (node.locked) out.locked = true;
        if (node.migrateConflict) out.migrateConflict = true;
        if (Array.isArray(node.migrateFrom) && node.migrateFrom.length) {
            out.migrateFrom = node.migrateFrom.map(function (f) { return { id: String(f.id), name: String(f.name || '') }; });
        }
        if (level === 1 || kind === 'channel' || kind === 'holding') {
            out.icon = node.icon || '📁';
            out.default_rating = node.default_rating || 'all';
            out.desc = node.desc || '';
            out.align = node.align || '';
        }
        if (node.recTags && node.recTags.length) out.recTags = node.recTags.slice();
        var kids = Array.isArray(node.children) ? node.children : [];
        out.children = kids.map(function (c) { return normalizeNode(c, level + 1); });
        return out;
    }

    function normalizeTree(tree) {
        if (!Array.isArray(tree) || !tree.length) return null;
        return tree.map(function (n) { return normalizeNode(n, 1); });
    }

    function readRaw(key) {
        try {
            var raw = global.localStorage && localStorage.getItem(key);
            if (!raw) return null;
            return JSON.parse(raw);
        } catch (e) {
            return null;
        }
    }

    function findIn(tree, id) {
        var hit = null;
        function walk(nodes) {
            (nodes || []).forEach(function (n) {
                if (hit) return;
                if (n.id === id) hit = n;
                else walk(n.children);
            });
        }
        walk(tree);
        return hit;
    }

    function mapLegacyId(oldId, context) {
        if (LEGACY_ALIAS[oldId]) oldId = LEGACY_ALIAS[oldId];
        var base = LEGACY_MAP[oldId];
        if (!base) return { l1: 'uncategorized', l2: null, tags: [], needsReview: true };
        var tags = (context && context.hashtags) || [];
        if (base.whenHashtag) {
            for (var i = 0; i < tags.length; i++) {
                var key = String(tags[i] || '').replace(/^#\s*/, '').trim();
                if (base.whenHashtag[key]) return clone(base.whenHashtag[key]);
            }
        }
        return { l1: base.l1, l2: base.l2, tags: base.tags.slice(), needsReview: base.needsReview };
    }

    function migrateFromV1(v1tree) {
        var base = normalizeTree(clone(DEFAULT_TREE_V2));
        var names = legacyNameMap();
        var seen = {};
        function walk(nodes) {
            (nodes || []).forEach(function (n) {
                if (!n || !n.id) return;
                if (names[n.id]) {
                    var mapped = mapLegacyId(n.id);
                    var targetId = mapped.l2 || mapped.l1;
                    var target = findIn(base, targetId);
                    // 只有 v1 里改过名或停用的旧节点才写到新节点；多个改过的旧节点落到同一个新节点即冲突（§4.4）
                    var renamed = !!(n.name && n.name !== names[n.id]);
                    var disabled = n.enabled === false;
                    if (target && (renamed || disabled)) {
                        if (renamed) target.name = n.name;
                        if (disabled) target.enabled = false;
                        (seen[target.id] = seen[target.id] || []).push({ id: n.id, name: n.name || names[n.id] });
                        if (seen[target.id].length > 1) {
                            target.migrateConflict = true;
                            target.migrateFrom = seen[target.id].slice();
                        }
                    }
                } else {
                    var hold = findIn(base, 'uncategorized');
                    if (hold) {
                        hold.children.push(normalizeNode({
                            id: n.id, name: n.name || n.id, enabled: false, kind: 'content', recTags: []
                        }, 2));
                    }
                }
                walk(n.children);
            });
        }
        walk(v1tree);
        return base;
    }

    function writeCache(tree) {
        try {
            if (global.localStorage) localStorage.setItem(STORAGE_KEY, JSON.stringify(tree));
        } catch (e) { /* ignore */ }
    }

    /**
     * 早先存下的树没有繁体名：给仍用默认中文名的默认节点补上 zh-TW。
     * 运营改过名的节点不补，免得繁体和简体对不上。
     */
    function fillDefaultTw(tree) {
        var byId = {};
        (function index(list) {
            list.forEach(function (n) { byId[n.id] = n; index(n.children || []); });
        })(DEFAULT_TREE_V2);
        var changed = false;
        (function fill(list) {
            list.forEach(function (n) {
                var def = byId[n.id];
                n.name_i18n = n.name_i18n || {};
                if (def && def.name === n.name && !n.name_i18n['zh-TW'] && def.name_i18n && def.name_i18n['zh-TW']) {
                    n.name_i18n['zh-TW'] = def.name_i18n['zh-TW'];
                    changed = true;
                }
                fill(n.children || []);
            });
        })(tree);
        return changed;
    }

    function load() {
        var v2 = readRaw(STORAGE_KEY);
        if (v2) {
            var stored = normalizeTree(v2);
            if (stored && fillDefaultTw(stored)) writeCache(stored);
            return stored;
        }
        var v1 = readRaw(LEGACY_KEY);
        var tree = v1 ? migrateFromV1(v1) : normalizeTree(clone(DEFAULT_TREE_V2));
        writeCache(tree);
        return tree;
    }

    function getTree() {
        if (!cache) cache = load();
        return cache;
    }

    function emit() {
        listeners.forEach(function (fn) {
            try { fn(getTree()); } catch (e) { /* ignore */ }
        });
    }

    function save(tree) {
        cache = normalizeTree(tree) || normalizeTree(clone(DEFAULT_TREE_V2));
        writeCache(cache);
        emit();
        return cache;
    }

    function reset() {
        cache = normalizeTree(clone(DEFAULT_TREE_V2));
        writeCache(cache);
        emit();
        return cache;
    }

    function walk(fn) {
        getTree().forEach(function (l1) {
            if (fn(l1, [l1]) === false) return;
            (l1.children || []).forEach(function (l2) {
                if (fn(l2, [l1, l2]) === false) return;
                (l2.children || []).forEach(function (l3) {
                    fn(l3, [l1, l2, l3]);
                });
            });
        });
    }

    function getPath(id) {
        var hit = null;
        walk(function (node, path) {
            if (!hit && node.id === id) hit = path.slice();
        });
        return hit;
    }

    function getNode(id) {
        var path = getPath(id);
        return path ? path[path.length - 1] : null;
    }

    function getChildren(id) {
        var node = getNode(id);
        return (node && node.children) || [];
    }

    /** 启用中的一级，含频道，不含未归类 */
    function getLevel1(opts) {
        opts = opts || {};
        return getTree().filter(function (n) {
            if (n.kind === 'holding') return false;
            return opts.includeDisabled ? true : n.enabled !== false;
        });
    }

    function getChannels(opts) {
        opts = opts || {};
        return getTree().filter(function (n) {
            if (n.kind !== 'channel') return false;
            return opts.includeDisabled ? true : n.enabled !== false;
        });
    }

    function getContentL1(opts) {
        opts = opts || {};
        return getTree().filter(function (n) {
            if (n.kind !== 'content') return false;
            return opts.includeDisabled ? true : n.enabled !== false;
        });
    }

    function getL2(l1Id) {
        var node = getNode(l1Id);
        if (!node) return [];
        return (node.children || []).filter(function (n) { return n.enabled !== false; });
    }

    /** 没有子节点的内容节点。v2 里即二级。频道和未归类即使没有子节点也不是叶子。 */
    function isLeaf(id) {
        var node = getNode(id);
        if (!node || node.kind !== 'content') return false;
        return !(node.children && node.children.length);
    }

    function isAssignable(id) {
        var path = getPath(id);
        if (!path || !isLeaf(id)) return false;
        return path.every(function (n) { return n.enabled !== false; }) && path[0].kind === 'content';
    }

    function getLeaves(opts) {
        opts = opts || {};
        var out = [];
        walk(function (node, path) {
            if (node.kind !== 'content') return;
            if (node.children && node.children.length) return;
            if (!opts.includeDisabled && path.some(function (n) { return n.enabled === false; })) return;
            out.push({ node: node, path: path });
        });
        return out;
    }

    function rootIdOf(id) {
        var path = getPath(id);
        return path ? path[0].id : null;
    }

    function nodeName(nodeOrId, lang) {
        var node = typeof nodeOrId === 'string' ? getNode(nodeOrId) : nodeOrId;
        if (!node) return '';
        if (!lang && global.FLI18n && global.FLI18n.getLangCode) lang = global.FLI18n.getLangCode();
        lang = lang || 'zh-CN';
        var i18n = node.name_i18n || {};
        if (i18n[lang]) return i18n[lang];
        if (lang.indexOf('zh') === 0) return node.name;
        if (i18n.en) return i18n.en;
        return node.name;
    }

    function getPathLabel(id, sep) {
        var path = getPath(id);
        if (!path) return '';
        return path.map(function (n) { return nodeName(n); }).join(sep || ' / ');
    }

    function searchLeaves(keyword) {
        var kw = String(keyword || '').trim().toLowerCase();
        if (!kw) return [];
        return getLeaves().filter(function (item) {
            return item.path.some(function (n) { return nameHit(n, kw); });
        });
    }

    function nameHit(node, kw) {
        if (!node) return false;
        if (String(node.name || '').toLowerCase().indexOf(kw) >= 0) return true;
        if (String(node.id || '').toLowerCase().indexOf(kw) >= 0) return true;
        var i18n = node.name_i18n || {};
        return Object.keys(i18n).some(function (k) {
            return String(i18n[k] || '').toLowerCase().indexOf(kw) >= 0;
        });
    }

    /** 用户端能不能进这个节点：节点和它的上级都启用，且不是未归类。停用只关入口（规格 §3.1） */
    function isOpen(id) {
        var path = getPath(id);
        if (!path) return false;
        if (path[0].kind === 'holding') return false;
        return path.every(function (n) { return n.enabled !== false; });
    }

    /** 搜索类目：不出现停用的节点（及停用一级下的二级） */
    function searchNodes(keyword) {
        var kw = String(keyword || '').trim().toLowerCase();
        if (!kw) return [];
        var out = [];
        walk(function (node, path) {
            if (node.kind === 'holding') return;
            if (path.some(function (n) { return n.enabled === false; })) return;
            if (nameHit(node, kw)) out.push({ node: node, path: path });
        });
        return out;
    }

    function listLegacy() {
        return Object.keys(LEGACY_MAP).map(function (id) {
            var row = mapLegacyId(id);
            return { id: id, l1: row.l1, l2: row.l2, tags: row.tags, needsReview: row.needsReview };
        });
    }

    function assertLegacy() {
        Object.keys(legacyNameMap()).forEach(function (id) {
            var row = mapLegacyId(id);
            if (!row || !row.l1) {
                if (global.console) console.error('[taxonomy] missing legacy map', id);
            }
        });
    }

    function onChange(fn) {
        if (typeof fn === 'function') listeners.push(fn);
    }

    if (global.addEventListener) {
        global.addEventListener('storage', function (e) {
            if (e && e.key === STORAGE_KEY) {
                cache = readRaw(STORAGE_KEY) ? normalizeTree(readRaw(STORAGE_KEY)) : load();
                emit();
            }
        });
    }

    assertLegacy();

    /** 规格 §3.3：这些一级在发布页的分级旁多一句说明（不是预选） */
    var RATING_NOTE_L1 = ['asmr', 'relation'];
    var RATING_NOTE = '这类内容常涉及敏感或成人主题，请按实际选择分级。';
    function ratingNote(id) {
        if (!id) return '';
        var root = getNode(id) && getNode(id).level === 1 ? id : rootIdOf(id);
        return RATING_NOTE_L1.indexOf(root) >= 0 ? RATING_NOTE : '';
    }

    global.FL_CONTENT_TAXONOMY = {
        STORAGE_KEY: STORAGE_KEY,
        LEGACY_KEY: LEGACY_KEY,
        HOT_ID: HOT_ID,
        MAX_CONTENT_L1: MAX_CONTENT_L1,
        ASSIGN_LEVEL: ASSIGN_LEVEL,
        defaultTree: DEFAULT_TREE_V2,
        getTree: getTree,
        getLevel1: getLevel1,
        getChannels: getChannels,
        getContentL1: getContentL1,
        getL2: getL2,
        getChildren: getChildren,
        getNode: getNode,
        getPath: getPath,
        getPathLabel: getPathLabel,
        getLeaves: getLeaves,
        isLeaf: isLeaf,
        isAssignable: isAssignable,
        isOpen: isOpen,
        rootIdOf: rootIdOf,
        nodeName: nodeName,
        mapLegacyId: mapLegacyId,
        searchLeaves: searchLeaves,
        searchNodes: searchNodes,
        listLegacy: listLegacy,
        save: save,
        reset: reset,
        onChange: onChange,
        ratingNote: ratingNote
    };
})(typeof window !== 'undefined' ? window : this);
