/**
 * 发现页 · 游客 / 登录 · 免费 / 付费 Teaser 访问规则（OnlyFans 风格公域逻辑）
 */
(function (global) {
    var SUBS_KEY = 'fl_disc_mock_subs';
    var SEEN_KEY = 'fl_discover_seen_v1';

    function isGuest() {
        var qs = new URLSearchParams(location.search);
        if (qs.get('guest') === '1') return true;
        if (qs.get('guest') === '0') return false;
        if (/discover-guest\.html/i.test(location.pathname)) return true;
        return false;
    }

    function isPaidPost(p) {
        if (!p || p.live) return false;
        return !!(p.premium || p.payType === 'subscribe' || p.payType === 'ppv');
    }

    function isFreePost(p) {
        return !isPaidPost(p) && !p.live;
    }

    function getSubscribedCreators() {
        try {
            var raw = localStorage.getItem(SUBS_KEY);
            if (raw) return JSON.parse(raw);
        } catch (_) { /* noop */ }
        return [];
    }

    function canViewFull(p) {
        if (!p) return false;
        if (p.live || !isPaidPost(p)) return true;
        var subs = getSubscribedCreators();
        if (p.creatorId && subs.indexOf(p.creatorId) >= 0) return true;
        return false;
    }

    function needsTeaser(p) {
        return isPaidPost(p) && !canViewFull(p);
    }

    function parseLikes(p) {
        if (typeof p.likes === 'number') return p.likes;
        var s = String(p.likes || '0');
        var n = parseFloat(s.replace(/[^\d.]/g, '')) || 0;
        if (/k/i.test(s)) n *= 1000;
        if (/w|万/i.test(s)) n *= 10000;
        return n;
    }

    function hotScore(p) {
        var likes = parseLikes(p);
        var comments = typeof p.comments === 'number' ? p.comments : 0;
        var boost = p.featured ? 800 : 0;
        if (p.h5Demo === 'image' || p.h5Demo === 'video') boost += 3500;
        return likes + comments * 2 + boost;
    }

    function rankPosts(list) {
        return list.slice().sort(function (a, b) {
            var sa = hotScore(a);
            var sb = hotScore(b);
            if (needsTeaser(a)) sa *= 0.55;
            if (needsTeaser(b)) sb *= 0.55;
            return sb - sa;
        });
    }

    function num(v) {
        if (typeof v === 'number') return v;
        var s = String(v || '0');
        var n = parseFloat(s.replace(/[^\d.]/g, '')) || 0;
        if (/k/i.test(s)) n *= 1000;
        return n;
    }

    function engagedScore(p) {
        return num(p.likes) + (typeof p.comments === 'number' ? p.comments : 0) * 2;
    }

    function matchChannel(id, p) {
        var policy = global.FL_CONTENT_POLICY && global.FL_CONTENT_POLICY.get ? global.FL_CONTENT_POLICY.get() : { newCreatorDays: 30 };
        if (id === 'new') {
            var days = policy.newCreatorDays || 30;
            return (p.creatorJoinedDays != null && p.creatorJoinedDays <= days) || (p.firstPostAgeDays != null && p.firstPostAgeDays <= 14);
        }
        if (id === 'live') return p.type === 'live' && p.live === true;
        return true;
    }

    /** 当前用户与作者有关注或订阅关系（演示数据按 creatorId 或 handle 记） */
    function hasRelation(p) {
        var subs = getSubscribedCreators();
        return !!((p.creatorId && subs.indexOf(p.creatorId) >= 0) || (p.handle && subs.indexOf(p.handle) >= 0));
    }

    function daysSince(dateStr) {
        var t = Date.parse(dateStr || '');
        if (!t) return 0;
        return Math.max(0, (Date.now() - t) / 86400000);
    }

    /** 规格 §3.2：recScore = hotScore × 付费系数 × 关系系数 × 新鲜度（7 天减半） */
    function recScore(p) {
        return hotScore(p) *
            (needsTeaser(p) ? 0.55 : 1) *
            (hasRelation(p) ? 1.4 : 1) *
            Math.pow(0.5, daysSince(p.publishedAt) / 7);
    }

    function readSeen() {
        try {
            var raw = sessionStorage.getItem(SEEN_KEY);
            return raw ? JSON.parse(raw) : [];
        } catch (e) {
            return [];
        }
    }

    /** 打开详情时记下：本次会话里推荐频道把它排到末尾 */
    function markSeen(id) {
        if (!id) return;
        try {
            var list = readSeen();
            if (list.indexOf(id) < 0) list.push(id);
            sessionStorage.setItem(SEEN_KEY, JSON.stringify(list));
        } catch (e) { /* ignore */ }
    }

    function authorKey(p) {
        return String(p.handle || p.creatorId || p.author || '').replace(/^@/, '').toLowerCase();
    }

    /**
     * 规格 §6.2 第 7 步：同一作者不相邻，任意连续 12 条里同一作者最多 2 条。
     * 按排序结果依次放入，冲突的往后顺延到第一个不冲突的位置；放不下的接在末尾。
     */
    function disperse(list) {
        var queue = list.slice();
        var out = [];
        function fits(p) {
            var key = authorKey(p);
            if (!key) return true;
            if (out.length && authorKey(out[out.length - 1]) === key) return false;
            var recent = out.slice(-11);
            return recent.filter(function (x) { return authorKey(x) === key; }).length < 2;
        }
        while (queue.length) {
            var idx = -1;
            for (var i = 0; i < queue.length; i++) {
                if (fits(queue[i])) { idx = i; break; }
            }
            if (idx < 0) return out.concat(queue);
            out.push(queue.splice(idx, 1)[0]);
        }
        return out;
    }

    /** 推荐、热门、新人打散；直播中、内容一级、手动选了「最新」「互动最多」时不打散 */
    function shouldDisperse(channelId, sortKey) {
        if (channelId === 'new') return true;
        if (channelId !== 'rec' && channelId !== 'hot') return false;
        return !sortKey || sortKey === 'hot';
    }

    function sortFeed(list, channelId, sortKey) {
        var arr = list.slice();
        if (channelId === 'live') {
            return arr.sort(function (a, b) { return (b.viewerCount || 0) - (a.viewerCount || 0); });
        }
        if (channelId === 'new' || sortKey === 'new') {
            return arr.sort(function (a, b) {
                return Date.parse(b.publishedAt || 0) - Date.parse(a.publishedAt || 0);
            });
        }
        if (sortKey === 'engaged') {
            return arr.sort(function (a, b) { return engagedScore(b) - engagedScore(a); });
        }
        if (channelId === 'rec') {
            var seen = readSeen();
            arr.sort(function (a, b) { return recScore(b) - recScore(a); });
            // 本次会话打开过详情的排到末尾，彼此之间仍按 recScore
            return arr.filter(function (p) { return seen.indexOf(p.id) < 0; })
                .concat(arr.filter(function (p) { return seen.indexOf(p.id) >= 0; }));
        }
        return rankPosts(arr);
    }

    /**
     * 推荐、热门的网格第 4 位和第 10 位放新人帖（规格 §14 P2）。
     * 从该位之后挑发布最新的新人帖，从原位置挪走再插入，按 id 去重；该位已是新人帖就不动。
     * 列表不够长的位跳过，新人帖不够时能插几条插几条。用户手动选了「最新」「互动最多」时不插。
     */
    function insertNewcomers(list, channelId, sortKey) {
        if (channelId !== 'rec' && channelId !== 'hot') return list;
        if (sortKey && sortKey !== 'hot') return list;
        var out = list.slice();
        var used = {};
        [3, 9].forEach(function (slot) {
            if (out.length <= slot) return;
            if (matchChannel('new', out[slot])) { used[out[slot].id] = true; return; }
            var cands = out.slice(slot + 1).filter(function (p) { return matchChannel('new', p) && !used[p.id]; });
            if (!cands.length) return;
            cands.sort(function (a, b) { return String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')); });
            var pick = cands[0];
            out.splice(out.indexOf(pick), 1);
            out.splice(slot, 0, pick);
            used[pick.id] = true;
        });
        return out;
    }

    function filterFeedForDiscover(categoryId, opts) {
        var T = global.FL_DISCOVER_TAXONOMY;
        var P = global.FL_CONTENT_PREFS;
        if (!T) return [];
        opts = opts || {};
        var tx = global.FL_CONTENT_TAXONOMY;
        var node = tx && tx.getNode(categoryId);
        var kind = node && node.kind;
        var channelId = kind === 'channel' ? categoryId : null;
        var list = T.filterPosts(channelId ? null : categoryId, opts);
        if (channelId) list = list.filter(function (p) { return matchChannel(channelId, p); });
        list = list.filter(function (p) {
            var C = global.FL_CREATOR_TAXONOMY;
            if (C && C.isDiscoverable && !C.isDiscoverable(p.handle)) return false;
            if (p.creatorDiscoverable === false) return false;
            if (P && P.hiddenByRating && P.hiddenByRating(p)) return false;
            return true;
        });
        if (global.FL_ContentReport && global.FL_ContentReport.filterReported) {
            list = global.FL_ContentReport.filterReported(list, 'id');
        }
        if (isGuest()) {
            // 游客只看免费帖、最多 5 条；分级已在上面按进站确认结果过滤（确认成年可看 18+ 和遮罩后的敏感，docs/adult-content-optimization.md §4.4）
            list = list.filter(function (p) {
                return T.payOf(p) === 'free';
            });
            var guestList = sortFeed(list, channelId, opts.sort);
            if (shouldDisperse(channelId, opts.sort)) guestList = disperse(guestList);
            return insertNewcomers(guestList, channelId, opts.sort).slice(0, 5);
        }
        var sorted = sortFeed(list, channelId, opts.sort);
        if (shouldDisperse(channelId, opts.sort)) sorted = disperse(sorted);
        return insertNewcomers(sorted, channelId, opts.sort);
    }

    function payLabel(p) {
        if (p.payType === 'ppv' && p.price != null) return '$' + p.price + ' 解锁';
        if (p.price != null) return '订阅专享 · $' + p.price + '/月';
        return '订阅专享';
    }

    function subscribePrice(p) {
        return p.subscribePrice != null ? p.subscribePrice : 28;
    }

    function paidPostCount(p) {
        return p.paidPostCount != null ? p.paidPostCount : 12;
    }

    global.FL_DISCOVER_ACCESS = {
        isGuest: isGuest,
        isPaidPost: isPaidPost,
        isFreePost: isFreePost,
        canViewFull: canViewFull,
        needsTeaser: needsTeaser,
        filterFeedForDiscover: filterFeedForDiscover,
        payLabel: payLabel,
        subscribePrice: subscribePrice,
        paidPostCount: paidPostCount,
        hotScore: hotScore,
        rankPosts: rankPosts,
        sortFeed: sortFeed,
        recScore: recScore,
        disperse: disperse,
        shouldDisperse: shouldDisperse,
        insertNewcomers: insertNewcomers,
        markSeen: markSeen,
        matchChannel: matchChannel,
        getSubscribedCreators: getSubscribedCreators
    };
})(window);
