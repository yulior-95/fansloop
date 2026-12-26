/**
 * 内容申诉 · 平台强制下架的作品与数字商品（docs/content-appeal-requirements.md 第三、四节）。
 * Web 与 H5、后台共用一份 localStorage：fl_content_removal_appeals_v1。
 *
 * 对象 item：
 *   id, kind: 'work' | 'product', title, cover, type（图文 / 视频 / 图视作品包…）
 *   likes, comments, publishedAt, removedAt, reason
 *   stage: 'forced_off' 已强制下架 | 'off_appeal' 申诉处理中 | 'off_denied' 申诉未通过
 *          | 'restored' 已恢复上架
 *   appeal: { no: 'CA…', text, images?: [图片地址，最多 6 张], at, handledAt, note, result: 'approved' | 'denied' }
 *   deleted: 创作者删除了作品（申诉记录保留）
 * 事件 events：removed / submitted / approved / denied / restored，
 * 通知中心据此生成「申诉已提交 / 通过 / 未通过」。
 *
 * 分类申诉沿用 FL_POST_OVERRIDES 的 fl_content_appeals_v1；这里只在它为空时写两条演示记录，
 * 并在 records() 里把两类申诉合并给「我的申诉 › 内容申诉」。
 * 演示重置：任意页面地址带 ?appeal-reset=1。
 */
(function (global) {
    var KEY = 'fl_content_removal_appeals_v1';
    var TAX_KEY = 'fl_content_appeals_v1';
    var DAY = 86400000;
    var listeners = [];

    var VERSION = 5; /* 5：下架申诉加凭证图片，演示申诉带图 */
    /** 只为「申诉处理中」「申诉未通过」两种状态补的演示商品（4.5 第 6 条），不进数字商品库的种子 */
    var DEMO_PRODUCTS = {
        da_ca_vid_07: {
            id: 'da_ca_vid_07', title: '夜市街拍 · 4K 视频短片', assetType: 'video',
            description: '夜市人潮延时 + 街拍片段约 4 分钟，购买后可在线播放与下载。',
            coverUrl: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=600&q=80',
            contentFiles: ['https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4'],
            priceUsdt: 7.5, supplyMode: 'unlimited', supplyTotal: 0, soldCount: 23,
            status: 'delisted', forceDelisted: true, autoList: true,
            publishedAt: '2026-08-20 20:00', rejectReason: '', createdAt: '2026-08-19 18:00'
        },
        da_ca_img_08: {
            id: 'da_ca_img_08', title: '海岛人像 · 胶片写真集', assetType: 'image',
            description: '海岛人像胶片扫描 10 张，含原始扫描文件。',
            coverUrl: 'https://images.unsplash.com/photo-1519046904884-53103b34b206?w=600&q=80',
            contentFiles: ['https://images.unsplash.com/photo-1519046904884-53103b34b206?w=800&q=80'],
            priceUsdt: 5, supplyMode: 'limited', supplyTotal: 60, soldCount: 17,
            status: 'delisted', forceDelisted: true, autoList: true,
            publishedAt: '2026-08-02 09:00', rejectReason: '', createdAt: '2026-08-01 21:00'
        }
    };

    var STAGE_LABEL = {
        forced_off: '已强制下架',
        off_appeal: '申诉处理中',
        off_denied: '申诉未通过',
        restored: '已恢复上架'
    };

    function readJson(key, fallback) {
        try {
            var raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (e) { return fallback; }
    }
    function writeJson(key, v) {
        try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* ignore */ }
    }
    function iso(msAgo, hour, minute) {
        var d = new Date(Date.now() - msAgo);
        if (hour != null) d.setHours(hour, minute || 0, 0, 0);
        return d.toISOString();
    }
    function nowIso() { return new Date().toISOString(); }
    function appealNo(atIso) {
        var d = new Date(atIso);
        var p = function (n) { return (n < 10 ? '0' : '') + n; };
        return 'CA' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + p(d.getHours()) + p(d.getMinutes()) +
            String(Math.floor(Math.random() * 90) + 10);
    }

    /** 演示数据：日期按当前时间往前推，通知里的「昨天」「2 天前」与记录对得上 */
    function seedState() {
        var rw2At = iso(3 * DAY, 10, 20);
        var rw3At = iso(6 * DAY, 15, 2);
        var rw2No = 'CA' + rw2At.slice(0, 10).replace(/-/g, '') + '102031';
        var rw3No = 'CA' + rw3At.slice(0, 10).replace(/-/g, '') + '150247';
        var rw3Note = '视频 01:12–01:40 仍可清楚辨认路人面部，请打码后重新发布';
        var rw3Handled = iso(2 * DAY, 16, 8);
        var daAt = iso(1 * DAY, 14, 5);
        var d3At = iso(13 * DAY, 9, 30);
        var d3No = 'CA' + d3At.slice(0, 10).replace(/-/g, '') + '093055';
        var d3Handled = iso(12 * DAY, 15, 10);
        var d7At = iso(2 * DAY, 11, 45);
        var d7No = 'CA' + d7At.slice(0, 10).replace(/-/g, '') + '114512';
        var d8At = iso(9 * DAY, 20, 18);
        var d8No = 'CA' + d8At.slice(0, 10).replace(/-/g, '') + '201806';
        var d8Handled = iso(5 * DAY, 10, 40);
        var d8Note = '包内第 2、6 张仍可看到他人品牌水印';
        return {
            v: VERSION,
            items: [
                {
                    id: 'rw1', kind: 'work', type: '图文',
                    title: '夜跑路线分享',
                    content: '周末夜跑 10 公里路线，附配速、补给点和沿途照片。',
                    cover: 'https://images.unsplash.com/photo-1476480862126-209bfaa8edc8?w=800&q=80',
                    likes: '2.3k', comments: '186',
                    publishedAt: iso(12 * DAY, 20, 0), removedAt: iso(1 * DAY, 21, 30),
                    reason: '含未经授权的他人肖像（第 3、5 张图中的路人正脸）',
                    stage: 'forced_off'
                },
                {
                    id: 'rw2', kind: 'work', type: '视频',
                    title: '海边日落写真 · 花絮',
                    content: '海边日落写真拍摄花絮，含布光和造型过程。',
                    cover: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&q=80',
                    likes: '5.1k', comments: '342',
                    publishedAt: iso(9 * DAY, 18, 0), removedAt: iso(4 * DAY, 9, 12),
                    reason: '封面露点，未按 18+ 分级发布',
                    stage: 'off_appeal',
                    appeal: { no: rw2No, text: '封面是泳装背影，没有露点。整组花絮按「敏感」发布，请复核封面。', at: rw2At,
                        images: ['https://images.unsplash.com/photo-1519046904884-53103b34b206?w=800&q=80',
                            'https://images.unsplash.com/photo-1506953823976-52e1fdc0149a?w=800&q=80'] }
                },
                {
                    id: 'rw4', kind: 'work', type: '视频',
                    title: '城市骑行 Vlog · 第 3 期',
                    content: '沿江骑行 25 公里 Vlog，路线和装备清单在简介里。',
                    cover: 'https://images.unsplash.com/photo-1517649763962-0c623066013b?w=800&q=80',
                    likes: '3.8k', comments: '214',
                    publishedAt: iso(15 * DAY, 19, 30), removedAt: iso(3 * DAY, 16, 0),
                    reason: '背景音乐未获授权（00:35–02:10）',
                    stage: 'forced_off'
                },
                {
                    id: 'rw3', kind: 'work', type: '视频',
                    title: '街头采访合集 Vol.2',
                    content: '街头随机采访：你最近一次旅行去了哪里？',
                    cover: 'https://images.unsplash.com/photo-1517457373958-b7bdd4587205?w=800&q=80',
                    likes: '1.4k', comments: '97',
                    publishedAt: iso(20 * DAY, 19, 0), removedAt: iso(7 * DAY, 11, 40),
                    reason: '未经同意公开路人面部',
                    stage: 'off_denied',
                    appeal: {
                        no: rw3No, text: '受访者都签了出镜同意书，背景路人已经打码。', at: rw3At,
                        handledAt: rw3Handled, result: 'denied',
                        note: rw3Note
                    }
                },
                {
                    id: 'da_seed_bundle_06', kind: 'product', type: '图视作品包',
                    title: '旅拍花絮 · 图视作品包',
                    cover: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=600&q=80',
                    removedAt: daAt,
                    reason: '素材中含未授权的背景音乐',
                    stage: 'forced_off'
                },
                {
                    id: 'da_ca_vid_07', kind: 'product', type: '视频合集',
                    title: '夜市街拍 · 4K 视频短片',
                    cover: DEMO_PRODUCTS.da_ca_vid_07.coverUrl,
                    removedAt: iso(4 * DAY, 18, 30),
                    reason: '视频 00:48–01:05 出现未打码的路人正脸',
                    stage: 'off_appeal',
                    appeal: { no: d7No, at: d7At, text: '这段是公开夜市的远景，路人很小，已按平台要求做了模糊。',
                        images: ['https://images.unsplash.com/photo-1533900298318-6b8da08a523e?w=800&q=80'] }
                },
                {
                    id: 'da_ca_img_08', kind: 'product', type: '图片合集',
                    title: '海岛人像 · 胶片写真集',
                    cover: DEMO_PRODUCTS.da_ca_img_08.coverUrl,
                    removedAt: iso(10 * DAY, 9, 0),
                    reason: '素材含他人品牌水印',
                    stage: 'off_denied',
                    appeal: { no: d8No, at: d8At, handledAt: d8Handled, result: 'denied', text: '水印是拍摄地酒店的招牌，不是素材水印。', note: d8Note }
                },
                {
                    id: 'da_seed_img_03', kind: 'product', type: '图片合集',
                    title: '街头人像 · 黑白胶片风合集',
                    cover: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600&q=80',
                    removedAt: iso(14 * DAY, 20, 10),
                    reason: '封面含他人作品水印',
                    stage: 'restored', restoredAt: d3Handled,
                    appeal: {
                        no: d3No, at: d3At, handledAt: d3Handled, result: 'approved',
                        text: '封面水印是我自己工作室的标识，原图和工作室注册信息可以提供。',
                        note: '复核确认为创作者本人工作室水印，商品已恢复上架'
                    }
                }
            ],
            /* 通知中心「内容审核」里的申诉通知（作品「夜跑路线分享」被下架的通知在 notification-center-data.js 静态数据里） */
            events: [
                { id: 'cae-seed-da', at: daAt, type: 'removed', itemId: 'da_seed_bundle_06', kind: 'product', title: '旅拍花絮 · 图视作品包', appealNo: '', read: false },
                { id: 'cae-seed-d8d', at: d8Handled, type: 'denied', itemId: 'da_ca_img_08', kind: 'product', title: '海岛人像 · 胶片写真集', appealNo: d8No, note: d8Note, read: true },
                { id: 'cae-seed-d7s', at: d7At, type: 'submitted', itemId: 'da_ca_vid_07', kind: 'product', title: '夜市街拍 · 4K 视频短片', appealNo: d7No, read: true },
                { id: 'cae-seed-rw3d', at: rw3Handled, type: 'denied', itemId: 'rw3', kind: 'work', title: '街头采访合集 Vol.2', appealNo: rw3No, note: rw3Note, read: false },
                { id: 'cae-seed-rw2s', at: rw2At, type: 'submitted', itemId: 'rw2', kind: 'work', title: '海边日落写真 · 花絮', appealNo: rw2No, read: true },
                { id: 'cae-seed-rw3s', at: rw3At, type: 'submitted', itemId: 'rw3', kind: 'work', title: '街头采访合集 Vol.2', appealNo: rw3No, read: true }
            ]
        };
    }

    function seedTaxonomyAppeals() {
        if (localStorage.getItem(TAX_KEY) !== null) return;
        writeJson(TAX_KEY, [
            {
                id: 'apl-demo-kyoto', demo: true, noticeId: 'ops-demo-kyoto', postId: '', title: '京都红叶小径',
                cover: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=600&q=80',
                changes: [{ field: 'rating', before: '全年龄', after: '敏感' }],
                reason: '这组只是秋天的风景照，没有人物，也没有敏感内容。',
                status: 'pending', at: iso(1 * DAY, 9, 40)
            },
            {
                id: 'apl-demo-fuji', demo: true, noticeId: 'ops-demo-fuji', postId: '', title: '富士山日出',
                cover: 'https://images.unsplash.com/photo-1490806843957-31f4c9a91c65?w=600&q=80',
                changes: [{ field: 'category', before: '旅行 / 自然风光', after: '生活方式 / 日常分享' }],
                reason: '这是登山拍的日出组图，属于旅行。',
                status: 'handled', action: 'reclassify', reclassTo: { label: '旅行 / 自然风光', rating: 'all' },
                at: iso(8 * DAY, 8, 15), handledAt: iso(6 * DAY, 17, 30),
                note: '复核后确认为旅行风光，已改回「旅行 / 自然风光」'
            }
        ]);
    }

    /** 后台另外强制下架过的商品（演示数据之外）：重置或数据版本变化时一并恢复，免得商品库里留着没有申诉记录的强制下架 */
    function releaseExtraProducts(old) {
        var D = global.DigitalAssetsStore;
        if (!D || !D.relist || !old || !Array.isArray(old.items)) return;
        old.items.forEach(function (it) {
            if (it.kind === 'product' && it.id !== 'da_seed_bundle_06' && !DEMO_PRODUCTS[it.id] && it.stage !== 'restored') D.relist(it.id, { adminForce: true });
        });
    }

    function load() {
        var s = readJson(KEY, null);
        if (!s || !Array.isArray(s.items) || s.v !== VERSION) {
            releaseExtraProducts(s);
            s = seedState();
            writeJson(KEY, s);
            seedTaxonomyAppeals();
        }
        if (!Array.isArray(s.events)) s.events = [];
        return s;
    }
    /** 先同步数字商品库再发事件，监听方（后台商品列表、橱窗）读到的是同步后的状态 */
    function save(s) { writeJson(KEY, s); syncDigital(); emit(); }
    function emit() {
        listeners.slice().forEach(function (fn) { try { fn(); } catch (e) { /* ignore */ } });
        try { global.dispatchEvent(new CustomEvent('fl-content-appeal-change')); } catch (e) { /* ignore */ }
    }
    function onChange(fn) { listeners.push(fn); }

    function find(s, id) {
        for (var i = 0; i < s.items.length; i++) if (s.items[i].id === id) return s.items[i];
        return null;
    }
    function pushEvent(s, type, item, extra) {
        s.events.unshift(Object.assign({
            id: 'cae-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
            at: nowIso(), type: type, itemId: item.id, kind: item.kind, title: item.title,
            appealNo: item.appeal ? item.appeal.no : '', read: false
        }, extra || {}));
        s.events = s.events.slice(0, 40);
    }

    var STAGE_ORDER = { forced_off: 0, off_appeal: 1, off_denied: 2, restored: 3 };

    /** 仍在下架中的对象（不含已恢复、已删除），按状态再按下架时间倒序（4.3 第 3 条） */
    function removed(kind) {
        return load().items.filter(function (it) {
            return (!kind || it.kind === kind) && it.stage !== 'restored' && !it.deleted;
        }).sort(function (a, b) {
            var d = STAGE_ORDER[a.stage] - STAGE_ORDER[b.stage];
            return d || (Date.parse(b.removedAt) - Date.parse(a.removedAt));
        });
    }

    function get(id) { return find(load(), id); }

    /** 展示用状态：胶囊 key、文案、时间（3.1） */
    function status(it) {
        if (it.stage === 'off_appeal') return { key: 'off_appeal', time: fmtDay(it.appeal.at) + ' 提交申诉' };
        if (it.stage === 'restored') return { key: 'restored', time: fmtDay(it.restoredAt || '') + ' 恢复' };
        if (it.stage === 'off_denied') return { key: 'off_denied', time: fmtDay(it.appeal.handledAt || it.appeal.at) + ' 处理', note: it.appeal.note };
        return { key: 'forced_off', time: fmtDay(it.removedAt) + ' 下架' };
    }

    /** 按状态给出的主操作（3.1）：act = appeal | view-appeal */
    function actions(it) {
        if (!it || it.stage === 'restored') return [];
        if (it.stage === 'forced_off' && !it.appeal) return [{ act: 'appeal', label: '申诉', primary: true }];
        if (it.appeal) return [{ act: 'view-appeal', label: '查看申诉' }];
        return [];
    }

    /** 删除限制：申诉处理中不可删 */
    function lockedReason(it) {
        if (it && it.stage === 'off_appeal') return '申诉处理中，暂不能删除';
        return '';
    }

    /** images：凭证图片地址（选填，最多 EVIDENCE_MAX 张） */
    function submit(id, text, images) {
        var s = load();
        var it = find(s, id);
        text = String(text || '').trim().slice(0, 300);
        if (!it || it.stage !== 'forced_off' || it.appeal || !text) return null;
        var at = nowIso();
        it.stage = 'off_appeal';
        it.appeal = { no: appealNo(at), text: text, at: at };
        images = (Array.isArray(images) ? images : []).filter(function (x) { return typeof x === 'string' && x; }).slice(0, EVIDENCE_MAX);
        if (images.length) it.appeal.images = images;
        pushEvent(s, 'submitted', it);
        save(s);
        return it;
    }

    function approve(id, note) {
        var s = load();
        var it = find(s, id);
        if (!it || it.stage !== 'off_appeal') return null;
        it.stage = 'restored';
        it.appeal.handledAt = nowIso();
        it.appeal.result = 'approved';
        it.appeal.note = note || (it.kind === 'product' ? '复核通过，商品已恢复上架' : '复核通过，作品已恢复上架');
        it.restoredAt = it.appeal.handledAt;
        pushEvent(s, 'approved', it);
        save(s);
        return it;
    }

    function deny(id, note) {
        var s = load();
        var it = find(s, id);
        note = String(note || '').trim();
        if (!it || it.stage !== 'off_appeal' || !note) return null;
        it.stage = 'off_denied';
        it.appeal.handledAt = nowIso();
        it.appeal.result = 'denied';
        it.appeal.note = note.slice(0, 300);
        pushEvent(s, 'denied', it, { note: it.appeal.note });
        save(s);
        return it;
    }

    /** 后台「恢复上架」：不经申诉直接恢复；处理中的申诉按通过处理 */
    function restore(id) {
        var s = load();
        var it = find(s, id);
        if (!it || it.stage === 'restored') return null;
        if (it.stage === 'off_appeal') return approve(id);
        it.stage = 'restored';
        it.restoredAt = nowIso();
        pushEvent(s, 'restored', it);
        save(s);
        return it;
    }

    /** 创作者删除：处理中不能删 */
    function remove(id) {
        var s = load();
        var it = find(s, id);
        if (!it || lockedReason(it)) return false;
        it.deleted = true;
        save(s);
        return true;
    }

    /** 后台「强制下架」数字商品时登记下架原因 */
    function forceProduct(p, reason) {
        if (!p || !p.id) return null;
        var s = load();
        var it = find(s, p.id);
        if (!it) {
            it = { id: p.id, kind: 'product' };
            s.items.push(it);
        }
        it.title = p.title || it.title || p.id;
        it.cover = p.coverUrl || it.cover || '';
        it.type = p.typeLabel || it.type || '数字商品';
        it.removedAt = nowIso();
        it.reason = String(reason || '').trim() || '违反平台数字商品规范';
        it.stage = 'forced_off';
        delete it.appeal;
        delete it.deleted;
        delete it.restoredAt;
        pushEvent(s, 'removed', it);
        save(s);
        return it;
    }

    /** 商品库里已是强制下架、这里没有记录的商品（旧数据）：补一条记录，不发通知 */
    function adoptProduct(p) {
        if (!p || !p.id) return null;
        var s = load();
        var it = find(s, p.id);
        if (it) return it;
        it = {
            id: p.id, kind: 'product', title: p.title || p.id, cover: p.coverUrl || '',
            type: p.typeLabel || '数字商品', removedAt: p.updatedAt || nowIso(),
            reason: '违反平台数字商品规范', stage: 'forced_off'
        };
        s.items.push(it);
        writeJson(KEY, s);
        return it;
    }

    /** 让数字商品库（DigitalAssetsStore）与这里的强制下架状态一致 */
    function syncDigital() {
        var D = global.DigitalAssetsStore;
        if (!D || !D.getById) return;
        load().items.forEach(function (it) {
            if (it.kind !== 'product') return;
            var p = D.getById(it.id);
            /* 申诉处理中 / 申诉未通过两件演示商品不在数字商品库种子里，第一次用到时补进去（创作者同 bundle_06） */
            if (!p && DEMO_PRODUCTS[it.id] && D.upsert) {
                var ref = D.getById('da_seed_bundle_06') || {};
                p = D.upsert(Object.assign({ creatorId: ref.creatorId, creatorName: ref.creatorName || 'Luna 🌙' }, DEMO_PRODUCTS[it.id]));
            }
            if (!p) return;
            if (it.stage === 'restored') {
                if (p.forceDelisted && D.relist) D.relist(it.id, { adminForce: true });
            } else if (!p.forceDelisted || p.status !== 'delisted') {
                if (D.delist) D.delist(it.id, { force: true });
            }
        });
    }

    /* ---------- 「我的申诉 › 内容申诉」 ---------- */

    /* 后台状态 pending / handled / ignored + 处理动作（js-web/post-category-overrides.js）→ 用户端三种结果：
       维持运营调整、已忽略 = 未通过；解锁允许自改、再次改分类 = 已通过。改版前的 kept / unlocked / reverted 照旧换算。 */
    var TAX_LEGACY = { kept: 'uphold', unlocked: 'unlock', reverted: 'reclassify' };
    function taxResult(r) {
        var action = r.action || TAX_LEGACY[r.status] || '';
        var status = TAX_LEGACY[r.status] ? 'handled' : r.status;
        if (status === 'handled' && (action === 'unlock' || action === 'reclassify')) return { st: 'approved', label: '已通过' };
        if (status === 'handled' || status === 'ignored') return { st: 'denied', label: '未通过' };
        return { st: 'pending', label: '处理中' };
    }

    /** 分类申诉的展示单号：TA + 提交时间（记录 id 仍用 FL_POST_OVERRIDES 的 apl-…） */
    function taxNo(r) {
        var d = new Date(r.at);
        if (isNaN(d.getTime())) return r.id;
        var p = function (n) { return (n < 10 ? '0' : '') + n; };
        return 'TA' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + p(d.getHours()) + p(d.getMinutes());
    }

    function records() {
        var out = [];
        function label(st) { return st === 'pending' ? '处理中' : (st === 'approved' ? '已通过' : '未通过'); }
        load().items.forEach(function (it) {
            if (it.appeal) {
                var st = it.stage === 'off_appeal' ? 'pending' : (it.appeal.result === 'approved' ? 'approved' : 'denied');
                out.push({
                    no: it.appeal.no, source: 'removal', itemId: it.id,
                    type: it.kind === 'product' ? '数字商品下架' : '作品下架',
                    kind: it.kind, title: it.title, cover: it.cover, mediaType: it.type,
                    status: st, statusLabel: label(st),
                    reasonLabel: '下架原因', reason: it.reason, removedAt: it.removedAt,
                    textLabel: '申诉说明', text: it.appeal.text, images: it.appeal.images || [], at: it.appeal.at, handledAt: it.appeal.handledAt || '',
                    note: it.appeal.note || '', deleted: !!it.deleted, restored: it.stage === 'restored'
                });
            }
        });
        readJson(TAX_KEY, []).forEach(function (r) {
            var m = taxResult(r);
            var diff = (r.changes || []).map(function (c) {
                return (c.field === 'rating' ? '分级' : '分类') + '「' + c.before + '」→「' + c.after + '」';
            }).join('；');
            out.push({
                no: r.id, displayNo: taxNo(r), source: 'taxonomy', itemId: r.postId || '',
                type: '分类申诉', kind: 'taxonomy', title: r.title, cover: r.cover || '', mediaType: '',
                status: m.st, statusLabel: m.label,
                reasonLabel: '平台调整', reason: diff,
                text: r.reason || '（未填写申诉理由）', at: r.at, handledAt: r.handledAt || '', note: r.note || ''
            });
        });
        out.sort(function (a, b) { return Date.parse(b.at) - Date.parse(a.at); });
        return out;
    }

    function events() { return load().events.slice(); }
    function markEventRead(id) {
        var s = load();
        s.events.forEach(function (e) { if (e.id === id) e.read = true; });
        writeJson(KEY, s);
    }

    function reset() {
        try {
            releaseExtraProducts(readJson(KEY, null));
            localStorage.removeItem(KEY);
            localStorage.removeItem(TAX_KEY);
            localStorage.removeItem('fl_content_ops_notices_v1'); /* 分类调整通知，读时重新写入演示数据 */
            /* 早期演示数据给 p59 预置过一条分级驳回，重置时清掉 */
            var K = 'fl_discover_post_category_overrides_v1';
            var map = readJson(K, {});
            if (map.p59 && map.p59._caSeeded) {
                delete map.p59.ratingRejected;
                delete map.p59._caSeeded;
                writeJson(K, map);
            }
        } catch (e) { /* ignore */ }
        load();
        emit();
    }

    function fmtDay(isoStr) {
        var d = new Date(isoStr);
        if (isNaN(d.getTime())) return '—';
        var p = function (n) { return (n < 10 ? '0' : '') + n; };
        return p(d.getMonth() + 1) + '-' + p(d.getDate());
    }
    function fmtTime(isoStr) {
        var d = new Date(isoStr);
        if (isNaN(d.getTime())) return '—';
        var p = function (n) { return (n < 10 ? '0' : '') + n; };
        return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
    }

    try {
        if (new URLSearchParams(location.search).get('appeal-reset') === '1') reset();
    } catch (e) { /* ignore */ }

    if (typeof global.addEventListener === 'function') {
        global.addEventListener('storage', function (e) {
            if (e.key === KEY || e.key === TAX_KEY) emit();
        });
    }

    /* ---------- 凭证图片：缩略图和点开看大图，创作者端和后台共用 ---------- */
    var EVIDENCE_MAX = 6;
    var EVIDENCE_MAX_MB = 5;
    function escAttr(v) {
        return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function evidenceStyle() {
        if (typeof document === 'undefined' || document.getElementById('caEvStyle')) return;
        var st = document.createElement('style');
        st.id = 'caEvStyle';
        st.textContent =
            '.ca-ev-view{display:flex;flex-wrap:wrap;gap:6px}' +
            '.ca-ev-th{width:56px;height:56px;padding:0;border-radius:8px;overflow:hidden;border:1px solid rgba(148,163,184,.35);background:#222;cursor:zoom-in;flex-shrink:0}' +
            '.ca-ev-th img{width:100%;height:100%;object-fit:cover;display:block}' +
            '.ca-ev-box{position:fixed;inset:0;z-index:10120;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(0,0,0,.82);cursor:zoom-out}' +
            '.ca-ev-box.is-h5{position:absolute;padding:12px}' +
            '.ca-ev-box img{max-width:100%;max-height:100%;border-radius:10px;box-shadow:0 20px 50px rgba(0,0,0,.5)}' +
            '.ca-ev-box button{position:absolute;top:14px;right:14px;width:34px;height:34px;border-radius:50%;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:15px;cursor:pointer}';
        document.head.appendChild(st);
    }
    /** 凭证图片缩略图；没有图片返回空串 */
    function evidenceHtml(images) {
        if (!images || !images.length) return '';
        evidenceStyle();
        return '<div class="ca-ev-view">' + images.map(function (src, i) {
            return '<button type="button" class="ca-ev-th" data-ca-ev-view aria-label="查看凭证图片 ' + (i + 1) + '"><img src="' + escAttr(src) + '" alt=""></button>';
        }).join('') + '</div>';
    }
    function viewEvidence(src) {
        evidenceStyle();
        var box = document.createElement('div');
        box.className = 'ca-ev-box' + (/\/pages\//.test(location.pathname) ? ' is-h5' : '');
        box.innerHTML = '<img src="' + escAttr(src) + '" alt="凭证图片"><button type="button" aria-label="关闭"><i class="fa-solid fa-xmark"></i></button>';
        document.body.appendChild(box);
        function close() { box.remove(); document.removeEventListener('keydown', onKey, true); }
        function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
        document.addEventListener('keydown', onKey, true);
        box.addEventListener('click', close);
    }
    if (typeof document !== 'undefined') {
        document.addEventListener('click', function (e) {
            var th = e.target.closest && e.target.closest('[data-ca-ev-view]');
            if (!th) return;
            e.preventDefault();
            e.stopPropagation();
            var img = th.querySelector('img');
            if (img) viewEvidence(img.getAttribute('src'));
        }, true);
    }

    global.FL_ContentAppeal = {
        KEY: KEY,
        TAX_KEY: TAX_KEY,
        STAGE_LABEL: STAGE_LABEL,
        load: load,
        get: get,
        removed: removed,
        status: status,
        actions: actions,
        lockedReason: lockedReason,
        submit: submit,
        approve: approve,
        deny: deny,
        restore: restore,
        remove: remove,
        forceProduct: forceProduct,
        adoptProduct: adoptProduct,
        syncDigital: syncDigital,
        records: records,
        events: events,
        markEventRead: markEventRead,
        reset: reset,
        onChange: onChange,
        fmtDay: fmtDay,
        fmtTime: fmtTime,
        EVIDENCE_MAX: EVIDENCE_MAX,
        EVIDENCE_MAX_MB: EVIDENCE_MAX_MB,
        evidenceHtml: evidenceHtml,
        viewEvidence: viewEvidence
    };

    load();
    syncDigital();
})(typeof window !== 'undefined' ? window : this);
