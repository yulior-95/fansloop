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
        var tileClass = 'content-tile' +
            (hero ? ' content-tile--hero' : '') +
            (video ? ' content-tile--video' : '') +
            (p.h5Demo ? ' content-tile--h5-demo' : '') +
            (teaser ? ' content-tile--paid' : '') +
            (prefs() && prefs().maskSensitive && prefs().maskSensitive(p) ? ' content-tile--sensitive' : '');

        return (
            '<article class="' + tileClass + '" data-post-id="' + p.id + '" tabindex="0" role="button" aria-label="查看：' + T.esc(p.title) + '">' +
            '<div class="ct-cover"' + coverBgAttr(p, hero) + '>' +
            coverMedia +
            (tags ? '<div class="ct-tags">' + tags + '</div>' : '') +
            '<div class="ct-meta' + (video ? ' ct-meta--video' : '') + '">' +
            '<div class="ct-title">' + T.esc(p.title) + '</div>' +
            '<div class="ct-author">' + T.esc(p.author) + (p.handle ? ' · ' + T.esc(p.handle) : '') + '</div></div></div>' +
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
        renderFilterBar();
    }

    function renderSubRow() {
        var row = document.getElementById('discSubRow');
        if (!row) return;
        var TX = tx();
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
        function opts(name, current, pairs) {
            return '<label class="disc-filter">' + T.esc(name) +
                '<select data-filter="' + name + '">' + pairs.map(function (pair) {
                    return '<option value="' + pair[0] + '"' + (pair[0] === current ? ' selected' : '') + '>' + T.esc(pair[1]) + '</option>';
                }).join('') + '</select></label>';
        }
        bar.innerHTML =
            opts('format', activeFormat, [['all', '全部'], ['image', '图文'], ['video', '视频'], ['live', '直播']]) +
            opts('pay', activePay, [['all', '全部'], ['free', '免费'], ['subscribe', '订阅专享'], ['ppv', '单篇付费']]) +
            opts('sort', lockSort ? (activeCat === 'live' ? 'viewers' : 'new') : activeSort, [
                ['hot', t('disc_sort_hot', '热门')],
                ['new', t('disc_sort_new', '最新')],
                ['engaged', t('disc_sort_engaged', '互动最多')]
            ]);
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
        el.innerHTML = '<div class="disc-cat-head"><span class="ico">' + (node.icon || '') + '</span>' +
            '<div><strong>' + T.esc(TX.nodeName(node)) + '</strong>' +
            (node.desc ? '<p>' + T.esc(node.desc) + '</p>' : '') +
            '<span class="count">' + list.length + '</span></div>' +
            '<div class="disc-cat-creators">' + creators.map(function (h) {
                return '<a href="creator-profile.html">' + T.esc(h) + '</a>';
            }).join('') + '</div></div>';
    }

    function emptyHtml(reason) {
        if (reason === 'live') {
            return '<div class="disc-empty"><i class="fa-regular fa-compass"></i><p>' + T.esc(t('disc_empty_live', '暂时没有人在直播 · 看看热门内容')) + '</p>' +
                '<button type="button" class="disc-empty-go" data-go-hot>去看看热门</button></div>';
        }
        if (reason === 'adult') {
            return '<div class="disc-empty"><i class="fa-regular fa-eye-slash"></i><p>' + T.esc(t('disc_empty_adult', '部分内容因 18+ 设置被隐藏')) + '</p>' +
                '<a href="settings-privacy.html#adult">前往设置</a></div>';
        }
        if (reason === 'sensitive') {
            return '<div class="disc-empty"><i class="fa-regular fa-eye-slash"></i><p>' + T.esc(t('disc_empty_sensitive', '部分内容因敏感内容过滤被隐藏')) + '</p>' +
                '<a href="settings-privacy.html#sensitive">前往设置</a></div>';
        }
        return '<div class="disc-empty"><i class="fa-regular fa-compass"></i><p>' + T.esc(t('disc_empty_cat', '该分类暂无内容 · 去看看热门')) + '</p>' +
            '<button type="button" class="disc-empty-go" data-go-hot>去看看热门</button></div>';
    }

    function emptyReason(visible) {
        if (visible.length) return '';
        var rawOpts = { l2: activeSub, format: activeFormat, pay: activePay };
        var raw = T.filterPosts(currentKind() === 'channel' ? null : activeCat, rawOpts);
        if (currentKind() === 'channel' && activeCat === 'live') return 'live';
        var P = prefs();
        if (P && raw.some(function (p) { return p.rating === 'adult' && P.hiddenByRating(p); }) &&
            raw.every(function (p) { return P.hiddenByRating(p); })) return 'adult';
        if (P && P.sensitiveLevel && P.sensitiveLevel() === 'strict' && raw.some(function (p) { return p.rating === 'sensitive'; })) return 'sensitive';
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

        var list = A.filterFeedForDiscover(activeCat, {
            l2: activeSub,
            format: activeFormat,
            pay: activePay,
            sort: activeSort
        });
        renderCatHeader(list);

        if (!list.length) {
            grid.innerHTML = emptyHtml(emptyReason(list));
            grid.className = 'disc-mosaic disc-mosaic--empty';
            return;
        }

        grid.className = 'disc-mosaic';
        var featured = pickFeatured(list);
        var rest = list.filter(function (p) { return p.id !== featured.id; });
        var html = buildTileHtml(featured, { hero: true });
        rest.forEach(function (p) { html += buildTileHtml(p, { hero: false }); });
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
        var qs = params.toString();
        history.replaceState(null, '', location.pathname + (qs ? '?' + qs : ''));
    }

    function setCategory(id, sub) {
        activeCat = id || HOT;
        activeSub = sub || '';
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
        activeFormat = params.get('format') || 'all';
        activePay = params.get('pay') || 'all';
        activeSort = params.get('sort') || 'hot';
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
                    renderPosts();
                    return;
                }
                if (window.FL_AGE_GATE) {
                    window.FL_AGE_GATE.requestEnable(function () {
                        renderFilterBar();
                        renderPosts();
                    });
                }
            });
        }
        document.getElementById('discContentGrid').addEventListener('click', function (e) {
            if (e.target.closest('[data-go-hot]')) setCategory(HOT, '');
            var tile = e.target.closest('.content-tile--sensitive');
            if (tile && prefs() && prefs().unlockSensitive) {
                e.preventDefault();
                e.stopPropagation();
                prefs().unlockSensitive(tile.getAttribute('data-post-id'));
                renderPosts();
                return;
            }
        });
        if (VP && VP.init) VP.init();
        setTimeout(syncCatScrollFade, 80);
        if (window.FL_CONTENT_TAXONOMY) {
            window.FL_CONTENT_TAXONOMY.onChange(function () {
                if (!T.getCategoryById(activeCat)) activeCat = HOT;
                renderCatRow();
                renderPosts();
            });
        }
        document.addEventListener('goodfans-lang-change', function () {
            renderCatRow();
            renderPosts();
        });
        if (prefs()) prefs().onChange(function () { renderPosts(); });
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
