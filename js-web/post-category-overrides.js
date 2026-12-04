/**
 * 发现页帖子的分类 / 分级覆盖（规格 §7.2、§12.3）。用户端和后台共用。
 *
 * 键 fl_discover_post_category_overrides_v1，按帖子 id 一条记录：
 *   primaryCategory / categoryId   改后的分类
 *   rating                          生效中的分级（用户端只看它）
 *   ratingPending                   创作者调低分级后待复审的新分级；复审通过写回 rating，驳回清空
 *   opsLocked                       ['category'|'rating']，运营改过的字段，创作者不能再改
 *   history                         [{ by: 'creator'|'ops'|'review', field, before, after, at, source }]
 *   mislabel                        运营调高了分级（创作者标低了），供风控统计
 * 发现页、搜索、创作者主页都经 FL_DISCOVER_TAXONOMY.posts 读到同一份覆盖。
 *
 * 运营改动会给创作者发站内通知（fl_content_ops_notices_v1），申诉写 fl_content_appeals_v1。
 */
(function (global) {
    var KEY = 'fl_discover_post_category_overrides_v1';
    var NOTICE_KEY = 'fl_content_ops_notices_v1';
    var APPEAL_KEY = 'fl_content_appeals_v1';
    var RANK = { all: 0, sensitive: 1, adult: 2 };
    var LABEL = { all: '全年龄', sensitive: '敏感', adult: '18+' };
    var listeners = [];

    function readJson(key, fallback) {
        try {
            var raw = localStorage.getItem(key);
            var v = raw ? JSON.parse(raw) : fallback;
            return v == null ? fallback : v;
        } catch (e) {
            return fallback;
        }
    }

    function writeJson(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* ignore */ }
    }

    function read() { return readJson(KEY, {}); }
    function write(map) { writeJson(KEY, map); emit(); }

    function emit() {
        listeners.slice().forEach(function (fn) { try { fn(); } catch (e) { /* ignore */ } });
    }

    function onChange(fn) {
        if (typeof fn === 'function') listeners.push(fn);
    }

    function TX() { return global.FL_CONTENT_TAXONOMY; }
    function D() { return global.FL_DISCOVER_TAXONOMY; }

    function ratingLabel(r) { return LABEL[r] || '未记录'; }

    function categoryLabel(l1, l2) {
        var tx = TX();
        if (!tx || !l1) return '未分类';
        var a = tx.nodeName ? tx.nodeName(l1) : l1;
        return l2 ? a + ' / ' + (tx.nodeName ? tx.nodeName(l2) : l2) : a;
    }

    /** 当前生效值：原帖 + 覆盖 */
    function current(id) {
        var d = D();
        var base = d && d.basePost ? d.basePost(id) : null;
        var ovr = read()[id] || {};
        if (!base) return null;
        return Object.assign({}, base, ovr);
    }

    function record(id) { return read()[id] || null; }

    function isLocked(id, field) {
        var r = record(id);
        return !!(r && r.opsLocked && r.opsLocked.indexOf(field) >= 0);
    }

    function now() { return new Date().toISOString(); }

    function pushHistory(rec, entry) {
        rec.history = (rec.history || []).concat([Object.assign({ at: now() }, entry)]).slice(-30);
    }

    /**
     * 创作者在自己主页改分类与分级。
     * 分类随时可改、立即生效；分级调高立即生效，调低写 ratingPending 等复审。
     * 返回 { ok, category: bool, rating: 'up'|'down'|'same', blocked: [字段] }
     */
    function creatorEdit(id, next) {
        var cur = current(id);
        if (!cur) return { ok: false };
        var map = read();
        var rec = Object.assign({}, map[id] || {});
        var out = { ok: true, category: false, rating: 'same', blocked: [] };
        var tx = TX();
        if (next.categoryId && next.categoryId !== cur.categoryId) {
            if (isLocked(id, 'category')) out.blocked.push('category');
            else if (tx && tx.isAssignable(next.categoryId)) {
                pushHistory(rec, {
                    by: 'creator', field: 'category',
                    before: { primaryCategory: cur.primaryCategory, categoryId: cur.categoryId },
                    after: { primaryCategory: tx.rootIdOf(next.categoryId), categoryId: next.categoryId }
                });
                rec.primaryCategory = tx.rootIdOf(next.categoryId);
                rec.categoryId = next.categoryId;
                out.category = true;
            }
        }
        if (next.rating && RANK[next.rating] != null) {
            var effective = cur.rating || 'all';
            var pending = rec.ratingPending || '';
            if (isLocked(id, 'rating')) {
                if (next.rating !== effective) out.blocked.push('rating');
            } else if (RANK[next.rating] > RANK[effective]) {
                pushHistory(rec, { by: 'creator', field: 'rating', before: effective, after: next.rating });
                rec.rating = next.rating;
                delete rec.ratingPending;
                out.rating = 'up';
            } else if (RANK[next.rating] < RANK[effective]) {
                if (pending !== next.rating) {
                    pushHistory(rec, { by: 'creator', field: 'ratingPending', before: effective, after: next.rating });
                    rec.ratingPending = next.rating;
                    rec.ratingPendingAt = now();
                }
                out.rating = 'down';
            } else if (pending) {
                // 改回原分级：撤回复审
                delete rec.ratingPending;
                delete rec.ratingPendingAt;
            }
        }
        map[id] = rec;
        write(map);
        return out;
    }

    /** 后台：待复审的调低分级 */
    function listPending() {
        var map = read();
        return Object.keys(map).filter(function (id) { return map[id] && map[id].ratingPending; }).map(function (id) {
            var cur = current(id) || { id: id, title: id };
            return {
                id: id,
                title: cur.title || id,
                author: cur.author || '',
                handle: cur.handle || '',
                rating: cur.rating || 'all',
                ratingPending: map[id].ratingPending,
                at: map[id].ratingPendingAt || ''
            };
        });
    }

    function resolvePending(id, approve) {
        var map = read();
        var rec = map[id];
        if (!rec || !rec.ratingPending) return false;
        var cur = current(id);
        pushHistory(rec, {
            by: 'review', field: 'rating',
            before: cur ? cur.rating : '', after: approve ? rec.ratingPending : (cur ? cur.rating : ''),
            source: approve ? 'approve' : 'reject'
        });
        if (approve) rec.rating = rec.ratingPending;
        delete rec.ratingPending;
        delete rec.ratingPendingAt;
        map[id] = rec;
        write(map);
        return true;
    }

    /**
     * 运营改分类或分级（举报「重新分类」）。只对发现页帖子调用。
     * 写覆盖、opsLocked、历史；分级被调高时记 mislabel；然后给创作者发通知。
     */
    function opsEdit(id, next, meta) {
        var cur = current(id);
        if (!cur) return null;
        meta = meta || {};
        var tx = TX();
        var map = read();
        var rec = Object.assign({}, map[id] || {});
        var locked = (rec.opsLocked || []).slice();
        var changes = [];
        var nextL2 = next.categoryId || '';
        var nextL1 = next.primaryCategory || (nextL2 && tx ? tx.rootIdOf(nextL2) : '');
        if (nextL1 && (nextL1 !== cur.primaryCategory || nextL2 !== (cur.categoryId || ''))) {
            changes.push({
                field: 'category',
                before: categoryLabel(cur.primaryCategory, cur.categoryId),
                after: categoryLabel(nextL1, nextL2)
            });
            pushHistory(rec, {
                by: 'ops', field: 'category', source: meta.source || 'report',
                before: { primaryCategory: cur.primaryCategory, categoryId: cur.categoryId },
                after: { primaryCategory: nextL1, categoryId: nextL2 }
            });
            rec.primaryCategory = nextL1;
            rec.categoryId = nextL2 || null;
            if (locked.indexOf('category') < 0) locked.push('category');
        }
        if (next.rating && RANK[next.rating] != null && next.rating !== (cur.rating || 'all')) {
            changes.push({ field: 'rating', before: ratingLabel(cur.rating || 'all'), after: ratingLabel(next.rating) });
            pushHistory(rec, { by: 'ops', field: 'rating', source: meta.source || 'report', before: cur.rating || 'all', after: next.rating });
            if (RANK[next.rating] > RANK[cur.rating || 'all']) rec.mislabel = true;
            rec.rating = next.rating;
            delete rec.ratingPending;
            delete rec.ratingPendingAt;
            if (locked.indexOf('rating') < 0) locked.push('rating');
        }
        if (!changes.length) return { changes: [] };
        rec.opsLocked = locked;
        rec.opsAt = now();
        map[id] = rec;
        write(map);
        addNotice({
            postId: id,
            title: cur.title || id,
            handle: cur.handle || '',
            changes: changes,
            source: meta.source || 'report'
        });
        return { changes: changes, mislabel: !!rec.mislabel };
    }

    /** 删除类目时把覆盖里指向旧节点的值改成迁移目标，保留历史（规格 §12.1） */
    function remapCategory(fromId, target) {
        var map = read();
        var n = 0;
        Object.keys(map).forEach(function (id) {
            var rec = map[id];
            if (!rec) return;
            if (rec.categoryId === fromId || rec.primaryCategory === fromId) {
                pushHistory(rec, {
                    by: 'ops', field: 'category', source: 'delete',
                    before: { primaryCategory: rec.primaryCategory, categoryId: rec.categoryId },
                    after: { primaryCategory: target.primaryCategory, categoryId: target.categoryId }
                });
                rec.primaryCategory = target.primaryCategory;
                rec.categoryId = target.categoryId;
                n += 1;
            }
        });
        if (n) write(map);
        return n;
    }

    function countPointingTo(fromId) {
        var map = read();
        return Object.keys(map).filter(function (id) {
            var rec = map[id];
            return rec && (rec.categoryId === fromId || rec.primaryCategory === fromId) && rec.history && rec.history.length;
        }).length;
    }

    /* ---------- 通知与申诉 ---------- */

    function readNotices() { return readJson(NOTICE_KEY, []); }

    function addNotice(n) {
        var list = readNotices();
        var parts = n.changes.map(function (c) {
            return (c.field === 'rating' ? '分级' : '分类') + '已由平台调整为「' + c.after + '」';
        });
        list.unshift(Object.assign({
            id: 'ops-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            at: now(),
            read: false,
            appealed: false,
            text: '你的作品《' + n.title + '》的' + parts.join('，') + '。'
        }, n));
        writeJson(NOTICE_KEY, list.slice(0, 50));
        emit();
    }

    function markNoticeRead(id) {
        var list = readNotices();
        list.forEach(function (n) { if (n.id === id) n.read = true; });
        writeJson(NOTICE_KEY, list);
    }

    function appeal(noticeId, reason) {
        var list = readNotices();
        var hit = null;
        list.forEach(function (n) {
            if (n.id === noticeId) { n.appealed = true; n.read = true; hit = n; }
        });
        if (!hit) return null;
        writeJson(NOTICE_KEY, list);
        var appeals = readJson(APPEAL_KEY, []);
        var row = {
            id: 'apl-' + Date.now().toString(36),
            noticeId: noticeId,
            postId: hit.postId,
            title: hit.title,
            changes: hit.changes,
            reason: reason || '',
            status: 'pending',
            at: now()
        };
        appeals.unshift(row);
        writeJson(APPEAL_KEY, appeals.slice(0, 100));
        emit();
        return row;
    }

    function readAppeals() { return readJson(APPEAL_KEY, []); }

    if (typeof global.addEventListener === 'function') {
        global.addEventListener('storage', function (e) {
            if (e.key === KEY || e.key === NOTICE_KEY || e.key === APPEAL_KEY) emit();
        });
    }

    global.FL_POST_OVERRIDES = {
        KEY: KEY,
        NOTICE_KEY: NOTICE_KEY,
        APPEAL_KEY: APPEAL_KEY,
        RANK: RANK,
        read: read,
        record: record,
        current: current,
        isLocked: isLocked,
        ratingLabel: ratingLabel,
        categoryLabel: categoryLabel,
        creatorEdit: creatorEdit,
        listPending: listPending,
        approvePending: function (id) { return resolvePending(id, true); },
        rejectPending: function (id) { return resolvePending(id, false); },
        opsEdit: opsEdit,
        remapCategory: remapCategory,
        countPointingTo: countPointingTo,
        readNotices: readNotices,
        markNoticeRead: markNoticeRead,
        appeal: appeal,
        readAppeals: readAppeals,
        onChange: onChange
    };
})(typeof window !== 'undefined' ? window : this);
