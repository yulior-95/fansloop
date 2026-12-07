/**
 * 发现页 · 横滑频道 + 马赛克网格
 * 游客：仅几条免费内容 · 登录：免费完整 + 付费 Teaser，推荐算法见 discover-access.js
 */
(function () {
    var T = window.FL_DISCOVER_TAXONOMY;
    var A = window.FL_DISCOVER_ACCESS;
    if (!T || !A) return;

    var VP = window.FL_DISCOVER_VIDEO;
    var HOT = (window.FL_CONTENT_TAXONOMY && window.FL_CONTENT_TAXONOMY.HOT_ID) || 'hot';
    var activeCat = HOT;
    var activeSub = '';
    var activeTag = '';
    var activeAud = '';
    var activeFormat = 'all';
    var activePay = 'all';
    var activeSort = 'hot';

    function tx() { return window.FL_CONTENT_TAXONOMY; }
    function prefs() { return window.FL_CONTENT_PREFS; }

    function t(key, fallback) {
        if (window.FLI18n && window.FLI18n.t && window.FLI18n.getLangCode) {
            var v = window.FLI18n.t(window.FLI18n.getLangCode(), key);
            if (v) return v;
        }
        return fallback;
    }

    function currentKind() {
        var node = tx() && tx().getNode(activeCat);
        return node ? node.kind : 'channel';
    }

    function img(coverKey, w) {
        return T.coverUrl ? T.coverUrl(coverKey, w) : '';
    }

    function coverBgAttr(p, hero) {
        if (!p) return '';
        if (p.h5Demo) return ' style="background-color:#0a0a0f;"';
        if (!p.cover) return '';
        var u = img(p.cover, hero ? 1200 : 600);
        if (!u) return '';
        return ' style="background-image:url(\'' + u.replace(/'/g, '%27') + '\');"';
    }

    function coverDims(p, hero) {
        var w = hero ? 1200 : 600;
        if (p.h5CoverAspect === '16/9') return { w: w, h: Math.round(w * 9 / 16) };
        if (p.h5CoverAspect === '9/16') return { w: w, h: Math.round(w * 16 / 9) };
        if (p.h5CoverAspect === '4/5') return { w: w, h: Math.round(w * 5 / 4) };
        return { w: w, h: null };
    }

    function isVideoPost(p) {
        return p.type === 'video' && !p.live;
    }

    function pickFeatured(list) {
        if (!list.length) return null;
        var freeFirst = list.filter(function (p) { return A.isFreePost(p); });
        var pool = freeFirst.length ? freeFirst : list;
        return pool.find(function (p) { return p.featured; }) ||
            pool.find(function (p) { return p.type === 'video'; }) ||
            pool[0];
    }

    function buildImageCoverInner(p, hero) {
        var dims = coverDims(p, hero);
        var coverUrl = T.coverUrl(p.cover, dims.w, dims.h);
        var imgClass = 'ct-cover-img' + (p.h5Demo === 'image' ? ' ct-cover-img--h5' : '');
        if (p.imageLayout === 'grid-2' && p.coverAlt) {
            var u2 = T.coverUrl(p.coverAlt, dims.w, dims.h);
            return (
                '<div class="ct-cover-grid2">' +
                '<img class="ct-cover-img ct-cover-img--cell" src="' + coverUrl + '" alt="" loading="lazy" decoding="async" ' +
                'onerror="if(this.dataset.fb)return;this.dataset.fb=1;this.src=\'' + T.coverUrl(p.id + '-a', dims.w, dims.h).replace(/'/g, '%27') + '\';" />' +
                '<img class="ct-cover-img ct-cover-img--cell" src="' + u2 + '" alt="" loading="lazy" decoding="async" ' +
                'onerror="if(this.dataset.fb)return;this.dataset.fb=1;this.src=\'' + T.coverUrl(p.id + '-b', dims.w, dims.h).replace(/'/g, '%27') + '\';" />' +
                '</div>'
            );
        }
        var fallback = T.coverUrl(p.id + '-cover', dims.w, dims.h);
        return (
            '<img class="' + imgClass + '" src="' + coverUrl + '" alt="" loading="eager" decoding="async" ' +
            'onerror="if(this.dataset.fb)return;this.dataset.fb=1;this.src=\'' + fallback.replace(/'/g, '%27') + '\';" />'
        );
    }

    function buildTileHtml(p, opts) {
        opts = opts || {};
        var hero = !!opts.hero;
        var video = isVideoPost(p);
        var teaser = A.needsTeaser(p);
        var tags = '';

        if (p.aiLabel === 'generated') tags += '<span class="tg ai">AI</span>';
        if (p.rating === 'adult') tags += '<span class="tg adult">18+</span>';
        if (teaser) {
            tags += '<span class="tg paid"><i class="fa-solid fa-lock"></i>' + T.esc(A.payLabel(p)) + '</span>';
        }
        if (p.live) tags += '<span class="tg live">● LIVE</span>';
        if (video) tags += '<span class="tg video"><i class="fa-solid fa-play"></i> 视频</span>';

        var stats = '';
        if (p.live) {
            stats = '<span><i class="fa-solid fa-eye"></i> ' + p.views + '</span>' +
                '<span class="live-txt"><i class="fa-solid fa-circle"></i> 直播中</span>';
        } else {
            if (p.likes) stats += '<span><i class="fa-solid fa-heart"></i> ' + p.likes + '</span>';
            if (p.comments) stats += '<span><i class="fa-regular fa-comment"></i> ' + p.comments + '</span>';
            if (p.views) stats += '<span><i class="fa-solid fa-eye"></i> ' + p.views + '</span>';
            if (p.duration && video) stats += '<span><i class="fa-solid fa-clock"></i> ' + p.duration + '</span>';
        }

        var coverMedia = (video && VP && VP.buildVideoCoverInner)
            ? VP.buildVideoCoverInner(p)
            : buildImageCoverInner(p, hero);
        var masked = !!(prefs() && prefs().maskSensitive && prefs().maskSensitive(p));
        var tileClass = 'content-tile' +
            (hero ? ' content-tile--hero' : '') +
            (video ? ' content-tile--video' : '') +
            (p.h5Demo ? ' content-tile--h5-demo' : '') +
            (teaser ? ' content-tile--paid' : '') +
            (masked ? ' content-tile--sensitive' : '');

        return (
            '<article class="' + tileClass + '" data-post-id="' + p.id + '" tabindex="0" role="button" aria-label="查看：' + T.esc(p.title) + '">' +
            '<div class="ct-cover"' + coverBgAttr(p, hero) + '>' +
            coverMedia +
            (tags ? '<div class="ct-tags">' + tags + '</div>' : '') +
            '<div class="ct-meta' + (video ? ' ct-meta--video' : '') + '">' +
            '<div class="ct-title">' + T.esc(p.title) + '</div>' +
            '<div class="ct-author">' + T.esc(p.author) + (p.handle ? ' · ' + T.esc(p.handle) : '') + '</div></div>' +
            (masked ? '<div class="ct-sens-mask"><i class="fa-regular fa-eye-slash"></i><span>' + T.esc(t('disc_sensitive_mask', '敏感内容 · 点击查看')) + '</span></div>' : '') +
            '</div>' +
            '<div class="ct-stats">' + stats + '</div></article>'
        );
    }

    function renderCatRow() {
        var row = document.getElementById('discCatRow');
        if (!row) return;
        var TX = tx();
        var channels = TX ? TX.getChannels() : [];
        var content = TX ? TX.getContentL1() : [];
        function pill(c) {
            var name = TX && TX.nodeName ? TX.nodeName(c) : c.name;
            return '<button type="button" class="cat-pill' + (c.id === activeCat ? ' active' : '') + '" data-cat="' + c.id + '">' +
                '<span class="ico">' + (c.icon || '') + '</span>' + T.esc(name) + '</button>';
        }
        row.innerHTML = channels.map(pill).join('') +
            '<span class="cat-pill-sep" aria-hidden="true"></span>' +
            content.map(pill).join('');
        syncCatScrollFade();
        renderSubRow();
        renderTagRow();
        renderFilterBar();
    }

    /** 热门频道下的分类热榜：activeSub 是一个启用的内容一级（规格 §6.1，P2） */
    function isHotList() {
        return activeCat === HOT;
    }

    /** 当前二级行对应的筛选参数：内容一级下是二级，热门下是一级 */
    function subOpts() {
        var o = isHotList() ? { l1: activeSub } : { l2: activeSub };
        if (activeTag && currentKind() === 'content') o.tag = activeTag;
        if (activeAud && audienceAllowed()) o.audience = activeAud;
        return o;
    }

    /** 18+ 人群筛选只在后台打开 audience18Enabled、允许 18+、且当前用户能看 18+ 时出现（规格 §3.5，P2） */
    function audienceAllowed() {
        var pol = window.FL_CONTENT_POLICY && window.FL_CONTENT_POLICY.get ? window.FL_CONTENT_POLICY.get() : {};
        var P = prefs();
        return pol.adultEnabled !== false && !!pol.audience18Enabled && !!(P && P.canSeeAdult && P.canSeeAdult());
    }

    function audienceOptions() {
        var TG = window.FL_CONTENT_TAGS;
        return TG && TG.getTags ? TG.getTags({ family: 'audience18' }).map(function (tg) { return tg.name; }) : [];
    }

    /** 一级页按标签筛选：该一级（用户能看到的帖子里）使用最多的 8 个标签与话题，单选（规格 §14 P2） */
    function topTags() {
        if (currentKind() !== 'content') return [];
        var TG = window.FL_CONTENT_TAGS;
        var count = {};
        A.filterFeedForDiscover(activeCat, {}).forEach(function (p) {
            T.labelsOf(p).forEach(function (name) {
                if (TG && TG.isDisabled && TG.isDisabled(name)) return;
                count[name] = (count[name] || 0) + 1;
            });
        });
        return Object.keys(count).sort(function (a, b) { return count[b] - count[a] || a.localeCompare(b); }).slice(0, 8);
    }

    function renderTagRow() {
        var row = document.getElementById('discTagRow');
        if (!row) return;
        var tags = topTags();
        if (activeTag && tags.indexOf(activeTag) < 0) tags.push(activeTag);
        if (!tags.length) {
            row.hidden = true;
            row.innerHTML = '';
            return;
        }
        row.hidden = false;
        row.setAttribute('aria-label', t('disc_tag_filter', '按标签筛选'));
        row.innerHTML = '<span class="disc-tag-label"><i class="fa-solid fa-hashtag"></i> ' + T.esc(t('disc_tag_label', '标签')) + '</span>' +
            tags.map(function (name) {
                return '<button type="button" class="sub-chip sub-chip--tag' + (name === activeTag ? ' active' : '') + '" data-tag="' + T.esc(name) + '" aria-pressed="' + (name === activeTag) + '">' +
                    T.esc(name) + '</button>';
            }).join('');
    }

    function renderSubRow() {
        var row = document.getElementById('discSubRow');
        if (!row) return;
        var TX = tx();
        if (TX && isHotList()) {
            row.hidden = false;
            row.setAttribute('aria-label', t('disc_hot_board', '分类热榜'));
            row.innerHTML = '<button type="button" class="sub-chip' + (activeSub ? '' : ' active') + '" data-sub="">' + T.esc(t('disc_sub_all', '全部')) + '</button>' +
                TX.getContentL1().map(function (n) {
                    return '<button type="button" class="sub-chip' + (n.id === activeSub ? ' active' : '') + '" data-sub="' + n.id + '">' +
                        (n.icon ? '<span class="ico">' + n.icon + '</span> ' : '') + T.esc(TX.nodeName(n)) + '</button>';
                }).join('');
            return;
        }
        row.removeAttribute('aria-label');
        if (!TX || currentKind() !== 'content') {
            row.hidden = true;
            row.innerHTML = '';
            return;
        }
        var subs = TX.getL2(activeCat);
        row.hidden = false;
        row.innerHTML = '<button type="button" class="sub-chip' + (activeSub ? '' : ' active') + '" data-sub="">' + T.esc(t('disc_sub_all', '全部')) + '</button>' +
            subs.map(function (n) {
                return '<button type="button" class="sub-chip' + (n.id === activeSub ? ' active' : '') + '" data-sub="' + n.id + '">' +
                    T.esc(TX.nodeName(n)) + '</button>';
            }).join('');
    }

    function renderFilterBar() {
        var bar = document.getElementById('discFilterBar');
        if (!bar) return;
        var kind = currentKind();
        var lockSort = kind === 'channel' && (activeCat === 'new' || activeCat === 'live');
        function opts(name, label, current, pairs) {
            return '<label class="disc-filter"><span>' + T.esc(label) + '</span>' +
                '<select data-filter="' + name + '">' + pairs.map(function (pair) {
                    return '<option value="' + pair[0] + '"' + (pair[0] === current ? ' selected' : '') + '>' + T.esc(pair[1]) + '</option>';
                }).join('') + '</select></label>';
        }
        // 新人、直播中按 §3.2 固定排序：控件置灰，只显示实际使用的那一种
        var sortPairs = lockSort
            ? (activeCat === 'live'
                ? [['viewers', t('disc_sort_viewers', '观看人数')]]
                : [['new', t('disc_sort_new', '最新')]])
            : [
                ['hot', t('disc_sort_hot', '热门')],
                ['new', t('disc_sort_new', '最新')],
                ['engaged', t('disc_sort_engaged', '互动最多')]
            ];
        bar.innerHTML =
            opts('format', t('disc_f_format', '形式'), activeFormat, [
                ['all', t('disc_sub_all', '全部')],
                ['image', t('disc_fmt_image', '图文')],
                ['video', t('disc_fmt_video', '视频')],
                ['live', t('disc_fmt_live', '直播')]
            ]) +
            opts('pay', t('disc_f_pay', '付费'), activePay, [
                ['all', t('disc_sub_all', '全部')],
                ['free', t('disc_pay_free', '免费')],
                ['subscribe', t('disc_pay_sub', '订阅专享')],
                ['ppv', t('disc_pay_ppv', '单篇付费')]
            ]) +
            opts('sort', t('disc_f_sort', '排序'), lockSort ? sortPairs[0][0] : activeSort, sortPairs);
        if (audienceAllowed() && audienceOptions().length) {
            bar.innerHTML += opts('audience', t('disc_f_audience', '人群'), activeAud || 'all',
                [['all', t('disc_sub_all', '全部')]].concat(audienceOptions().map(function (n) { return [n, n]; })));
        }
        var prefs = window.FL_CONTENT_PREFS && window.FL_CONTENT_PREFS.get ? window.FL_CONTENT_PREFS.get() : { showAdult: false };
        var policy = window.FL_CONTENT_POLICY && window.FL_CONTENT_POLICY.get ? window.FL_CONTENT_POLICY.get() : { adultEnabled: true };
        var guest = A.isGuest && A.isGuest();
        if (policy.adultEnabled !== false) {
            bar.innerHTML += '<button type="button" class="sub-chip' + (!guest && prefs.showAdult ? ' active' : '') + '" id="discAdultToggle">' +
                (guest ? '登录后可设置' : '18+') + '</button>';
        }
        var sortSel = bar.querySelector('select[data-filter="sort"]');
        if (sortSel) sortSel.disabled = lockSort;
    }

    function renderCatHeader(list) {
        var el = document.getElementById('discCatHeader');
        if (!el) return;
        var TX = tx();
        if (!TX || currentKind() !== 'content') {
            el.hidden = true;
            el.innerHTML = '';
            return;
        }
        var node = TX.getNode(activeCat);
        var byHandle = {};
        list.forEach(function (p) {
            if (!p.handle) return;
            byHandle[p.handle] = (byHandle[p.handle] || 0) + A.hotScore(p);
        });
        var creators = Object.keys(byHandle).sort(function (a, b) { return byHandle[b] - byHandle[a]; }).slice(0, 5);
        el.hidden = false;
        var avOf = {};
        list.forEach(function (p) { if (p.handle && p.av && !avOf[p.handle]) avOf[p.handle] = p.av; });
        el.innerHTML = '<div class="disc-cat-head"><span class="ico">' + (node.icon || '') + '</span>' +
            '<div class="disc-cat-title"><strong>' + T.esc(TX.nodeName(node)) + '</strong>' +
            (node.desc ? '<p>' + T.esc(node.desc) + '</p>' : '') +
            '<span class="count">' + T.esc(t('disc_post_count', '{n} 条内容').replace('{n}', list.length)) + '</span></div>' +
            '<div class="disc-cat-creators">' + creators.map(function (h) {
                var av = avOf[h] ? img(avOf[h], 80) : '';
                return '<a href="creator-profile.html?u=' + encodeURIComponent(h) + '" title="' + T.esc(h) + '" aria-label="' + T.esc(h) + '">' +
                    (av ? '<img src="' + av + '" alt="">' : '<span>' + T.esc(h.replace(/^@/, '').charAt(0).toUpperCase()) + '</span>') + '</a>';
            }).join('') + '</div></div>';
    }

    function emptyBox(icon, text, action) {
        return '<div class="disc-empty"><i class="' + icon + '"></i><p>' + T.esc(text) + '</p>' + action + '</div>';
    }

    function emptyHtml(reason) {
        var goHot = function (label) {
            return '<button type="button" class="disc-empty-go" data-go-hot>' + T.esc(label) + '</button>';
        };
        if (reason === 'live') {
            return emptyBox('fa-regular fa-compass', t('disc_empty_live_text', '暂时没有人在直播'), goHot(t('disc_empty_live_go', '看看热门内容')));
        }
        if (reason === 'adult') {
            return emptyBox('fa-regular fa-eye-slash', t('disc_empty_adult', '部分内容因 18+ 设置被隐藏'),
                '<a class="disc-empty-go" href="settings-privacy.html#adult">' + T.esc(t('disc_go_settings', '前往设置')) + '</a>');
        }
        if (reason === 'sensitive') {
            return emptyBox('fa-regular fa-eye-slash', t('disc_empty_sensitive', '部分内容因敏感内容过滤被隐藏'),
                '<a class="disc-empty-go" href="settings-privacy.html#sensitive">' + T.esc(t('disc_go_settings', '前往设置')) + '</a>');
        }
        if (reason === 'filter') {
            return emptyBox('fa-solid fa-filter', t('disc_empty_filter', '没有符合当前筛选的内容'),
                '<button type="button" class="disc-empty-go" data-clear-filter>' + T.esc(t('disc_clear_filter', '清除筛选')) + '</button>');
        }
        if (reason === 'hot-board') {
            return emptyBox('fa-solid fa-fire', t('disc_empty_hot_board', '该分类本周暂无热门'),
                '<button type="button" class="disc-empty-go" data-sub-all>' + T.esc(t('disc_hot_board_all', '看全部热门')) + '</button>');
        }
        return emptyBox('fa-regular fa-compass', t('disc_empty_cat_text', '该分类暂无内容'), goHot(t('disc_go_hot', '去看看热门')));
    }

    /** 先判断是不是 18+ / 敏感 / 形式付费筛选导致的空，再用「暂无内容」 */
    function emptyReason(visible) {
        if (visible.length) return '';
        var isChannel = currentKind() === 'channel';
        function rawOf(opts) {
            var list = T.filterPosts(isChannel ? null : activeCat, opts);
            if (isChannel && A.matchChannel) list = list.filter(function (p) { return A.matchChannel(activeCat, p); });
            return list;
        }
        var raw = rawOf(Object.assign(subOpts(), { format: activeFormat, pay: activePay }));
        var P = prefs();
        if (raw.length && P && P.hiddenByRating && raw.every(function (p) { return P.hiddenByRating(p); })) {
            if (raw.some(function (p) { return p.rating === 'adult' && P.hiddenByRating(p); })) return 'adult';
            return 'sensitive';
        }
        var filtered = (activeFormat && activeFormat !== 'all') || (activePay && activePay !== 'all') || !!subOpts().tag || !!subOpts().audience;
        if (filtered) {
            var base = subOpts();
            delete base.tag;
            delete base.audience;
            var unfiltered = A.filterFeedForDiscover(activeCat, Object.assign(base, { sort: activeSort }));
            if (unfiltered.length) return 'filter';
        }
        if (isHotList() && activeSub) return 'hot-board';
        if (isChannel && activeCat === 'live') return 'live';
        return 'empty';
    }

    function syncCatScrollFade() {
        var wrap = document.getElementById('discCatScroll');
        var row = document.getElementById('discCatRow');
        if (!wrap || !row) return;
        var canScroll = row.scrollWidth > row.clientWidth + 4;
        var atEnd = row.scrollLeft + row.clientWidth >= row.scrollWidth - 8;
        wrap.classList.toggle('has-overflow', canScroll);
        wrap.classList.toggle('is-end', atEnd);
        wrap.classList.toggle('has-scroll-left', row.scrollLeft > 8);
    }

    function renderPosts() {
        var grid = document.getElementById('discContentGrid');
        if (!grid) return;
        if (VP && VP.closePip) VP.closePip();

        var list = A.filterFeedForDiscover(activeCat, Object.assign(subOpts(), {
            format: activeFormat,
            pay: activePay,
            sort: activeSort
        }));
        renderCatHeader(list);

        if (!list.length) {
            grid.innerHTML = emptyHtml(emptyReason(list));
            grid.className = 'disc-mosaic disc-mosaic--empty';
            return;
        }

        grid.className = 'disc-mosaic';
        var featured = pickFeatured(list);
        var rest = list.filter(function (p) { return p.id !== featured.id; });
        // 首卡挪到最前后再打散一次，保证同一作者不相邻（规格 §6.2 第 7 步）
        var channelId = currentKind() === 'channel' ? activeCat : null;
        if (A.shouldDisperse && A.shouldDisperse(channelId, activeSort)) {
            rest = A.disperse([featured].concat(rest)).slice(1);
        }
        // 首卡挪位后再放一次新人帖，保证落在网格第 4、10 位（规格 §14 P2）
        if (A.insertNewcomers) rest = A.insertNewcomers([featured].concat(rest), channelId, activeSort).slice(1);
        var html = buildTileHtml(featured, { hero: true });
        rest.forEach(function (p) { html += buildTileHtml(p, { hero: false }); });
        // 游客最多 5 条，网格末尾接登录卡片（规格 §6.2 第 3 步）
        if (A.isGuest && A.isGuest()) {
            html += '<div class="disc-guest-end"><i class="fa-solid fa-lock-open"></i><p>' + T.esc(t('disc_guest_more', '登录查看更多内容')) + '</p>' +
                '<button type="button" class="disc-empty-go" data-guest-login>' + T.esc(t('disc_guest_login', '登录')) + '</button></div>';
        }
        grid.innerHTML = html;

        if (VP && VP.refreshFromGrid) VP.refreshFromGrid();
        var DD = window.FL_DISCOVER_DETAIL;
        if (DD) {
            if (DD.bindGrid) DD.bindGrid();
            else if (DD.init) DD.init();
        }
    }

    function writeUrl() {
        var params = new URLSearchParams(location.search);
        if (activeCat === HOT) params.delete('category');
        else params.set('category', activeCat);
        if (activeSub) params.set('sub', activeSub);
        else params.delete('sub');
        if (activeFormat && activeFormat !== 'all') params.set('format', activeFormat);
        else params.delete('format');
        if (activePay && activePay !== 'all') params.set('pay', activePay);
        else params.delete('pay');
        if (activeSort && activeSort !== 'hot') params.set('sort', activeSort);
        else params.delete('sort');
        if (activeTag && currentKind() === 'content') params.set('tag', activeTag);
        else params.delete('tag');
        if (activeAud && audienceAllowed()) params.set('aud', activeAud);
        else params.delete('aud');
        var qs = params.toString();
        history.replaceState(null, '', location.pathname + (qs ? '?' + qs : ''));
    }

    function setCategory(id, sub) {
        activeCat = id || HOT;
        activeSub = sub || '';
        activeTag = '';
        renderCatRow();
        renderPosts();
        writeUrl();
    }

    function bindCatRow() {
        var row = document.getElementById('discCatRow');
        var wrap = document.getElementById('discCatScroll');
        if (!row || row.getAttribute('data-bound') === '1') return;
        row.setAttribute('data-bound', '1');
        row.addEventListener('click', function (e) {
            var pill = e.target.closest('.cat-pill[data-cat]');
            if (pill) setCategory(pill.getAttribute('data-cat'), '');
        });
        row.addEventListener('scroll', syncCatScrollFade, { passive: true });
        window.addEventListener('resize', syncCatScrollFade);
        if (wrap) {
            wrap.addEventListener('wheel', function (e) {
                if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                    row.scrollLeft += e.deltaY;
                    e.preventDefault();
                }
            }, { passive: false });
        }
    }

    function resolveInitialCategory(raw) {
        var TX = tx();
        if (!raw) return { id: HOT, sub: '' };
        if (TX && TX.getNode(raw)) {
            var node = TX.getNode(raw);
            // 停用的节点只关入口：深链落到热门；停用的二级落到它的一级（规格 §3.1）
            if (TX.isOpen && !TX.isOpen(raw)) {
                var root = TX.rootIdOf(raw);
                if (node.kind === 'content' && TX.isLeaf(raw) && root && TX.isOpen(root)) return { id: root, sub: '' };
                return { id: HOT, sub: '' };
            }
            if (node.kind === 'content' && TX.isLeaf(raw)) {
                return { id: TX.rootIdOf(raw), sub: raw };
            }
            if (node.kind === 'holding') return { id: HOT, sub: '' };
            return { id: raw, sub: '' };
        }
        if (TX && TX.mapLegacyId) {
            var mapped = TX.mapLegacyId(raw);
            if (mapped && mapped.l1 && mapped.l1 !== 'uncategorized') {
                return { id: mapped.l1, sub: mapped.l2 || '' };
            }
        }
        return { id: HOT, sub: '' };
    }

    function init() {
        VP = window.FL_DISCOVER_VIDEO;
        var params = new URLSearchParams(location.search);
        var resolved = resolveInitialCategory(params.get('category'));
        activeCat = resolved.id;
        activeSub = params.get('sub') || resolved.sub || '';
        if (activeSub && tx() && tx().isOpen && !tx().isOpen(activeSub)) activeSub = '';
        // 热门下的 sub 只能是启用的内容一级；其他频道没有二级行
        if (activeSub && currentKind() === 'channel') {
            var hotOk = activeCat === HOT && tx() && tx().getContentL1().some(function (n) { return n.id === activeSub; });
            if (!hotOk) activeSub = '';
        }
        activeFormat = params.get('format') || 'all';
        activePay = params.get('pay') || 'all';
        activeSort = params.get('sort') || 'hot';
        activeTag = currentKind() === 'content' ? (params.get('tag') || '') : '';
        activeAud = params.get('aud') || '';
        if (activeAud && audienceOptions().indexOf(activeAud) < 0) activeAud = '';
        renderCatRow();
        renderPosts();
        bindCatRow();
        writeUrl();
        var subRow = document.getElementById('discSubRow');
        if (subRow) {
            subRow.addEventListener('click', function (e) {
                var chip = e.target.closest('[data-sub]');
                if (!chip) return;
                activeSub = chip.getAttribute('data-sub') || '';
                renderSubRow();
                renderPosts();
                writeUrl();
            });
        }
        var bar = document.getElementById('discFilterBar');
        if (bar) {
            bar.addEventListener('change', function (e) {
                var sel = e.target.closest('select[data-filter]');
                if (!sel) return;
                var key = sel.getAttribute('data-filter');
                if (key === 'format') activeFormat = sel.value;
                if (key === 'pay') activePay = sel.value;
                if (key === 'sort') activeSort = sel.value;
                if (key === 'audience') activeAud = sel.value === 'all' ? '' : sel.value;
                renderPosts();
                writeUrl();
            });
            bar.addEventListener('click', function (e) {
                if (!e.target.closest('#discAdultToggle')) return;
                var P = prefs();
                if (!P) return;
                if (A.isGuest && A.isGuest()) {
                    if (window.FL_openInteractionModal) window.FL_openInteractionModal('modal-login-main.html');
                    return;
                }
                if (P.get().showAdult) {
                    P.set({ showAdult: false });
                    renderFilterBar();
                    renderTagRow();
                    renderPosts();
                    writeUrl();
                    return;
                }
                if (window.FL_AGE_GATE) {
                    window.FL_AGE_GATE.requestEnable(function () {
                        renderFilterBar();
                        renderTagRow();
                        renderPosts();
                        writeUrl();
                    });
                }
            });
        }
        document.getElementById('discContentGrid').addEventListener('click', function (e) {
            if (e.target.closest('[data-go-hot]')) setCategory(HOT, '');
            if (e.target.closest('[data-sub-all]')) {
                activeSub = '';
                renderSubRow();
                renderPosts();
                writeUrl();
                return;
            }
            if (e.target.closest('[data-guest-login]')) {
                if (window.FL_openInteractionModal) window.FL_openInteractionModal('modal-login-main.html');
                return;
            }
            if (e.target.closest('[data-clear-filter]')) {
                activeFormat = 'all';
                activePay = 'all';
                activeTag = '';
                activeAud = '';
                renderTagRow();
                renderFilterBar();
                renderPosts();
                writeUrl();
                return;
            }
            var tile = e.target.closest('.content-tile--sensitive');
            if (tile && prefs() && prefs().unlockSensitive) {
                e.preventDefault();
                e.stopPropagation();
                prefs().unlockSensitive(tile.getAttribute('data-post-id'));
                renderPosts();
                if (window.FL_DISCOVER_DETAIL && window.FL_DISCOVER_DETAIL.sensitiveHint) window.FL_DISCOVER_DETAIL.sensitiveHint();
                return;
            }
        });
        if (VP && VP.init) VP.init();
        setTimeout(syncCatScrollFade, 80);
        if (window.FL_CONTENT_TAXONOMY) {
            window.FL_CONTENT_TAXONOMY.onChange(function () {
                if (!T.getCategoryById(activeCat)) { activeCat = HOT; activeSub = ''; }
                if (activeSub && window.FL_CONTENT_TAXONOMY.isOpen && !window.FL_CONTENT_TAXONOMY.isOpen(activeSub)) activeSub = '';
                renderCatRow();
                renderPosts();
            });
        }
        document.addEventListener('goodfans-lang-change', function () {
            renderCatRow();
            renderPosts();
        });
        if (prefs()) prefs().onChange(function () { renderFilterBar(); renderPosts(); });
        if (window.FL_CONTENT_POLICY && window.FL_CONTENT_POLICY.onChange) {
            window.FL_CONTENT_POLICY.onChange(function () { renderFilterBar(); renderPosts(); writeUrl(); });
        }
        var tagRow = document.getElementById('discTagRow');
        if (tagRow) {
            tagRow.addEventListener('click', function (e) {
                var chip = e.target.closest('[data-tag]');
                if (!chip) return;
                var name = chip.getAttribute('data-tag');
                activeTag = activeTag === name ? '' : name;
                renderTagRow();
                renderPosts();
                writeUrl();
            });
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    window.FL_discoverSetCategory = setCategory;
    window.FL_DISCOVER_PAGE = {
        renderPosts: renderPosts,
        setCategory: setCategory
    };
})();
