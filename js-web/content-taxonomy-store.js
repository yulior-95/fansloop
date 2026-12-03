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

    /** v1 默认树，只用于迁移和断言，不作为 getTree() 的结果 */
    var LEGACY_TREE = [
        { id: 'hot', name: '热门', icon: '🔥', system: true, enabled: true, children: [
            { id: 'hot-rec', name: '热门推荐', enabled: true, children: [leaf('hot-today', '今日热门'), leaf('hot-viral', '爆款视频'), leaf('hot-engaged', '高互动内容')] },
            { id: 'hot-fresh', name: '新鲜发现', enabled: true, children: [leaf('fresh-creator', '新创作者'), leaf('fresh-latest', '最新发布')] }
        ]},
        { id: 'daily', name: '创作者日常', icon: '☕', enabled: true, children: [
            { id: 'daily-life', name: '创作者生活', enabled: true, children: [leaf('daily-share', '日常分享'), leaf('daily-behind', '幕后花絮'), leaf('daily-story', '个人故事')] },
            { id: 'daily-fans', name: '粉丝互动', enabled: true, children: [leaf('fans-qa', '问答互动'), leaf('fans-welfare', '粉丝福利'), leaf('fans-member', '会员内容')] }
        ]},
        { id: 'visual', name: '视觉美学', icon: '🎨', enabled: true, children: [
            { id: 'visual-photo', name: '写真摄影', enabled: true, children: [leaf('photo-art', '艺术写真'), leaf('photo-portrait', '人像摄影'), leaf('photo-fashion', '时尚展示')] },
            { id: 'visual-styling', name: '造型主题', enabled: true, children: [leaf('styling-cosplay', 'Cosplay'), leaf('styling-character', '角色装扮'), leaf('styling-creative', '创意造型')] }
        ]},
        { id: 'fun', name: '娱乐精选', icon: '🎬', enabled: true, children: [
            { id: 'fun-drama', name: '剧情内容', enabled: true, children: [leaf('drama-sitcom', '情景短剧'), leaf('drama-role', '角色剧情'), leaf('drama-story', '故事演绎')] },
            { id: 'fun-perform', name: '表演内容', enabled: true, children: [leaf('perform-dance', '舞蹈'), leaf('perform-talent', '才艺'), leaf('perform-music', '音乐')] }
        ]},
        { id: 'interact', name: '互动时刻', icon: '💬', enabled: true, children: [
            { id: 'interact-live', name: '直播内容', enabled: true, children: [leaf('live-real', '真人直播'), leaf('live-chat', '聊天互动'), leaf('live-cohost', '连麦互动')] },
            { id: 'interact-private', name: '私密互动', enabled: true, children: [leaf('private-custom', '定制内容'), leaf('private-1v1', '一对一互动')] }
        ]},
        { id: 'emotion', name: '情感关系', icon: '💞', enabled: true, children: [
            { id: 'emotion-couple', name: '情侣内容', enabled: true, children: [leaf('couple-daily', '情侣日常'), leaf('couple-duo', '双人互动'), leaf('couple-story', '情感故事')] }
        ]},
        { id: 'immersive', name: '沉浸体验', icon: '🌌', enabled: true, children: [
            { id: 'immersive-asmr', name: 'ASMR', enabled: true, children: [leaf('asmr-sound', '声音体验'), leaf('asmr-relax', '放松陪伴')] },
            { id: 'immersive-pov', name: '第一视角', enabled: true, children: [leaf('pov-experience', 'POV 体验'), leaf('pov-drama', '沉浸剧情')] }
        ]},
        { id: 'life', name: '生活方式', icon: '🌿', enabled: true, children: [
            { id: 'life-travel', name: '旅行生活', enabled: true, children: [leaf('travel-log', '旅行记录')] },
            { id: 'life-food', name: '美食生活', enabled: true, children: [leaf('food-share', '美食分享')] },
            { id: 'life-fitness', name: '健身生活', enabled: true, children: [leaf('fitness-train', '健身训练')] },
            { id: 'life-fashion', name: '时尚生活', enabled: true, children: [leaf('fashion-makeup', '穿搭美妆')] }
        ]},
        { id: 'knowledge', name: '知识分享', icon: '💡', enabled: true, children: [
            { id: 'knowledge-emotion', name: '情感知识', enabled: true, children: [leaf('emo-relationship', '两性关系'), leaf('emo-communication', '情感交流')] },
            { id: 'knowledge-growth', name: '个人成长', enabled: true, children: [leaf('growth-skill', '技能分享')] }
        ]}
    ];

    function L(l1, l2, tags, review, whenHashtag) {
        return { l1: l1, l2: l2 || null, tags: tags || [], needsReview: !!review, whenHashtag: whenHashtag || null };
    }

    var LEGACY_MAP = {
        hot: L('hot'), daily: L('lifestyle'), visual: L('style'), fun: L('story'),
        interact: L('chat'), emotion: L('relation'), immersive: L('asmr'), life: L('lifestyle'), knowledge: L('learn'),
        'hot-rec': L('hot'), 'hot-fresh': L('new'),
        'daily-life': L('lifestyle'), 'daily-fans': L('chat', null, [], true),
        'visual-photo': L('style'), 'visual-styling': L('acg', null, [], true),
        'fun-drama': L('story'), 'fun-perform': L('music', null, [], true),
        'interact-live': L('chat'), 'interact-private': L('chat'),
        'emotion-couple': L('relation'), 'immersive-asmr': L('asmr'), 'immersive-pov': L('asmr'),
        'life-travel': L('lifestyle', 'ls-travel'), 'life-food': L('lifestyle', 'ls-food'),
        'life-fitness': L('fitness', 'fit-workout'), 'life-fashion': L('style', 'style-outfit'),
        'knowledge-emotion': L('relation', 'rel-advice'), 'knowledge-growth': L('learn', 'learn-skill'),
        'hot-today': L('hot'), 'hot-viral': L('hot'), 'hot-engaged': L('hot'),
        'fresh-creator': L('new'), 'fresh-latest': L('new'),
        'daily-share': L('lifestyle', 'ls-vlog'),
        'daily-behind': L('lifestyle', 'ls-bts'),
        'daily-story': L('lifestyle', 'ls-vlog', ['故事分享']),
        'fans-qa': L('chat', 'chat-qa'),
        'fans-welfare': L('chat', 'chat-qa', ['粉丝福利'], true),
        'fans-member': L('lifestyle', 'ls-bts', [], true),
        'photo-art': L('style', 'style-art'),
        'photo-portrait': L('style', 'style-portrait'),
        'photo-fashion': L('style', 'style-outfit'),
        'styling-cosplay': L('acg', 'acg-cosplay'),
        'styling-character': L('acg', 'acg-character'),
        'styling-creative': L('style', 'style-art', ['创意造型'], true),
        'drama-sitcom': L('story', 'story-comedy', ['情景剧']),
        'drama-role': L('story', 'story-role'),
        'drama-story': L('story', 'story-short'),
        'perform-dance': L('dance', 'dance-cover'),
        'perform-music': L('music', 'music-play'),
        'perform-talent': L('music', 'music-play', ['才艺'], true, { '游戏直播': L('gaming', 'game-live') }),
        'live-real': L('chat', 'chat-casual'),
        'live-chat': L('chat', 'chat-casual'),
        'live-cohost': L('chat', 'chat-cohost'),
        'private-custom': L('chat', 'chat-1v1', ['定制内容']),
        'private-1v1': L('chat', 'chat-1v1'),
        'couple-daily': L('relation', 'rel-couple'),
        'couple-duo': L('relation', 'rel-couple', ['双人合拍']),
        'couple-story': L('relation', 'rel-story'),
        'asmr-sound': L('asmr', 'immer-asmr'),
        'asmr-relax': L('asmr', 'immer-sleep'),
        'pov-experience': L('asmr', 'immer-pov'),
        'pov-drama': L('asmr', 'immer-pov', ['剧情']),
        'travel-log': L('lifestyle', 'ls-travel'),
        'food-share': L('lifestyle', 'ls-food'),
        'fitness-train': L('fitness', 'fit-workout'),
        'fashion-makeup': L('style', 'style-outfit', ['妆容']),
        'emo-relationship': L('relation', 'rel-advice'),
        'emo-communication': L('relation', 'rel-advice', ['沟通技巧']),
        'growth-skill': L('learn', 'learn-skill')
    };

    function l2(id, name, en, recTags) {
        return { id: id, name: name, name_i18n: { en: en }, enabled: true, recTags: recTags || [] };
    }
    function contentL1(id, name, en, icon, children) {
        return {
            id: id, name: name, name_i18n: { en: en }, kind: 'content', icon: icon,
            enabled: true, system: false, default_rating: 'all', desc: '', align: '',
            children: children
        };
    }
    function channel(id, name, en, icon, systemHot) {
        return {
            id: id, name: name, name_i18n: { en: en }, kind: 'channel', icon: icon,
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
            id: 'uncategorized', name: '未归类', name_i18n: { en: 'Uncategorized' },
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
                    if (target) {
                        if (n.name && n.name !== names[n.id]) target.name = n.name;
                        if (n.enabled === false) target.enabled = false;
                        if (seen[target.id]) target.migrateConflict = true;
                        seen[target.id] = true;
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

    function load() {
        var v2 = readRaw(STORAGE_KEY);
        if (v2) return normalizeTree(v2);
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

    function searchNodes(keyword) {
        var kw = String(keyword || '').trim().toLowerCase();
        if (!kw) return [];
        var out = [];
        walk(function (node, path) {
            if (node.kind === 'holding') return;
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
