/**
 * H5 发现页（规格 §6、§10）。版式对齐线上测试环境 H5 /discover：
 * 页头（标题 + 副标题 + 话题 / 刷新）→ 频道与内容一级 → 二级（热门下为分类热榜）→ 18+ 开关 → 标签 → 形式 / 付费 / 排序 → 首卡通栏 + 两列卡片。
 * 筛选、排序、敏感遮罩与 Web discover-page.js 同一套规则，共用 FL_DISCOVER_ACCESS / FL_CONTENT_PREFS。
 */
(function () {
    var TX = window.FL_CONTENT_TAXONOMY;
    var A = window.FL_DISCOVER_ACCESS;
    var T = window.FL_DISCOVER_TAXONOMY;
    if (!TX || !A || !T) return;
    var HOT = TX.HOT_ID;
    var SETTINGS_SENSITIVE = 'settings-privacy.html#sensitive';

    var state = { cat: HOT, sub: '', tag: '', format: 'all', pay: 'all', sort: 'hot', aud: '' };

    function esc(s) { return T.esc(s); }
    function prefs() { return window.FL_CONTENT_PREFS; }
    function policy() {
        return window.FL_CONTENT_POLICY && window.FL_CONTENT_POLICY.get ? window.FL_CONTENT_POLICY.get() : { adultEnabled: true };
    }
    function isGuest() { return !!(A.isGuest && A.isGuest()); }
    function nodeName(n) { return TX.nodeName ? TX.nodeName(n) : n.name; }
    function kindOf(id) {
        var n = TX.getNode(id);
        return n ? n.kind : '';
    }
    function isHotList() { return state.cat === HOT; }

    function toast(html, ms) {
        var el = document.getElementById('dcToast');
        if (!el) {
            el = document.createElement('div');
            el.id = 'dcToast';
            el.className = 'dc-toast';
            el.setAttribute('role', 'status');
            document.body.appendChild(el);
        }
        el.innerHTML = html;
        // 全局 toast 用 left:50%（视口中线）；桌面预览时 body 只有手机宽度且靠左，
        // 按 body 的实际中线定位，提示才会落在手机屏里
        var r = document.body.getBoundingClientRect();
        el.style.setProperty('left', Math.round(r.left + r.width / 2) + 'px', 'important');
        el.classList.add('show');
        clearTimeout(toast._t);
        toast._t = setTimeout(function () { el.classList.remove('show'); }, ms || 2200);
    }

    /* ---------- 初始状态：与 Web resolveInitialCategory 同一套深链规则 ---------- */
    function resolveInitial(raw) {
        if (!raw) return { id: HOT, sub: '' };
        var node = TX.getNode(raw);
        if (node) {
            // 停用的节点只关入口：深链落到热门；停用的二级落到它的一级（规格 §3.1）
            if (TX.isOpen && !TX.isOpen(raw)) {
                var root = TX.rootIdOf(raw);
                if (node.kind === 'content' && TX.isLeaf(raw) && root && TX.isOpen(root)) return { id: root, sub: '' };
                return { id: HOT, sub: '' };
            }
            if (node.kind === 'content' && TX.isLeaf(raw)) return { id: TX.rootIdOf(raw), sub: raw };
            if (node.kind === 'holding') return { id: HOT, sub: '' };
            return { id: raw, sub: '' };
        }
        if (TX.mapLegacyId) {
            var mapped = TX.mapLegacyId(raw);
            if (mapped && mapped.l1 && mapped.l1 !== 'uncategorized') return { id: mapped.l1, sub: mapped.l2 || '' };
        }
        return { id: HOT, sub: '' };
    }

    function audienceAllowed() {
        var pol = policy();
        var P = prefs();
        return pol.adultEnabled !== false && !!pol.audience18Enabled && !!(P && P.canSeeAdult && P.canSeeAdult());
    }
    function audienceOptions() {
        var TG = window.FL_CONTENT_TAGS;
        return TG && TG.getTags ? TG.getTags({ family: 'audience18' }).map(function (tg) { return tg.name; }) : [];
    }

    function subOpts() {
        var o = isHotList() ? { l1: state.sub } : { l2: state.sub };
        if (state.tag && kindOf(state.cat) === 'content') o.tag = state.tag;
        if (state.aud && audienceAllowed()) o.audience = state.aud;
        return o;
    }

    function writeUrl() {
        var p = new URLSearchParams(location.search);
        ['category', 'sub', 'tag', 'format', 'pay', 'sort', 'aud'].forEach(function (k) { p.delete(k); });
        if (state.cat !== HOT) p.set('category', state.cat);
        if (state.sub) p.set('sub', state.sub);
        if (state.tag && kindOf(state.cat) === 'content') p.set('tag', state.tag);
        if (state.format !== 'all') p.set('format', state.format);
        if (state.pay !== 'all') p.set('pay', state.pay);
        if (state.sort !== 'hot') p.set('sort', state.sort);
        if (state.aud && audienceAllowed()) p.set('aud', state.aud);
        var qs = p.toString();
        // 页内切换用 replaceState，不叠加历史：左上返回直接回到进来的页面（规格 §10）
        history.replaceState(null, '', location.pathname + (qs ? '?' + qs : ''));
    }

    /* ---------- 横向条 ---------- */
    function revealOn(row) {
        var on = row && row.querySelector('.on');
        if (!on) return;
        var delta = on.getBoundingClientRect().left - row.getBoundingClientRect().left;
        row.scrollLeft += delta - (row.clientWidth - on.offsetWidth) / 2;
    }

    function renderCatRow() {
        var row = document.getElementById('dcCatRow');
        row.innerHTML = TX.getLevel1().map(function (n) {
            return '<button type="button" class="dc-pill' + (n.id === state.cat ? ' on' : '') + '" data-cat="' + n.id + '">' +
                (n.icon ? '<span class="ico" aria-hidden="true">' + n.icon + '</span>' : '') + esc(nodeName(n)) + '</button>';
        }).join('');
        revealOn(row);
    }

    function renderSubRow() {
        var row = document.getElementById('dcSubRow');
        var items = null;
        if (isHotList()) {
            row.setAttribute('aria-label', '分类热榜');
            items = TX.getContentL1();
        } else if (kindOf(state.cat) === 'content') {
            row.removeAttribute('aria-label');
            items = TX.getL2(state.cat);
        }
        if (!items) {
            row.hidden = true;
            row.innerHTML = '';
            return;
        }
        row.hidden = false;
        row.innerHTML = '<button type="button" class="dc-pill' + (state.sub ? '' : ' on') + '" data-sub="">全部</button>' +
            items.map(function (n) {
                return '<button type="button" class="dc-pill' + (n.id === state.sub ? ' on' : '') + '" data-sub="' + n.id + '">' +
                    (n.icon ? '<span class="ico" aria-hidden="true">' + n.icon + '</span>' : '') + esc(nodeName(n)) + '</button>';
            }).join('');
        revealOn(row);
    }

    /** 18+ 开关单独一行（线上测试环境同款位置）；后台关闭 18+ 时不出现（规格 §3.5） */
    function renderAdultRow() {
        var row = document.getElementById('dcAdultRow');
        if (policy().adultEnabled === false) {
            row.hidden = true;
            row.innerHTML = '';
            return;
        }
        var P = prefs();
        // 游客与登录用户同一个 18+ 标签；选中态按实际能否看到 18+（所在国家要求证件验证且没通过 KYC 时不选中）
        var on = !!(P && P.canSeeAdult && P.canSeeAdult());
        row.hidden = false;
        row.innerHTML = '<button type="button" class="dc-pill' + (on ? ' on' : '') + '" id="dcAdultToggle" aria-pressed="' + on + '" aria-label="显示成人内容">18+</button>';
    }

    /** 一级页按标签筛选：该一级使用最多的 8 个标签与话题，单选（规格 §14 P2） */
    function topTags() {
        if (kindOf(state.cat) !== 'content') return [];
        var TG = window.FL_CONTENT_TAGS;
        var count = {};
        A.filterFeedForDiscover(state.cat, {}).forEach(function (p) {
            T.labelsOf(p).forEach(function (name) {
                if (TG && TG.isDisabled && TG.isDisabled(name)) return;
                count[name] = (count[name] || 0) + 1;
            });
        });
        return Object.keys(count).sort(function (a, b) { return count[b] - count[a] || a.localeCompare(b); }).slice(0, 8);
    }

    function renderTagRow() {
        var row = document.getElementById('dcTagRow');
        var tags = topTags();
        if (state.tag && tags.indexOf(state.tag) < 0) tags.push(state.tag);
        if (!tags.length) {
            row.hidden = true;
            row.innerHTML = '';
            return;
        }
        row.hidden = false;
        row.innerHTML = '<button type="button" class="dc-pill' + (state.tag ? '' : ' on') + '" data-tag="">全部</button>' +
            tags.map(function (name) {
                return '<button type="button" class="dc-pill' + (name === state.tag ? ' on' : '') + '" data-tag="' + esc(name) + '" aria-pressed="' + (name === state.tag) + '">#' + esc(name) + '</button>';
            }).join('');
        revealOn(row);
    }

    function renderFilterRow() {
        var bar = document.getElementById('dcFilterRow');
        var lockSort = kindOf(state.cat) === 'channel' && (state.cat === 'new' || state.cat === 'live');
        function sel(name, label, current, pairs, disabled) {
            return '<label class="dc-filter"><span>' + esc(label) + '</span><select data-filter="' + name + '"' + (disabled ? ' disabled' : '') + '>' +
                pairs.map(function (pair) {
                    return '<option value="' + pair[0] + '"' + (pair[0] === current ? ' selected' : '') + '>' + esc(pair[1]) + '</option>';
                }).join('') + '</select></label>';
        }
        // 新人、直播中按 §3.2 固定排序：控件置灰，只显示实际使用的那一种
        var sortPairs = lockSort
            ? (state.cat === 'live' ? [['viewers', '观看人数']] : [['new', '最新']])
            : [['hot', '热门'], ['new', '最新'], ['engaged', '互动最多']];
        var html =
            sel('format', '形式', state.format, [['all', '全部'], ['image', '图文'], ['video', '视频'], ['live', '直播']]) +
            sel('pay', '付费', state.pay, [['all', '全部'], ['free', '免费'], ['subscribe', '订阅专享'], ['ppv', '单篇付费']]) +
            sel('sort', '排序', lockSort ? sortPairs[0][0] : state.sort, sortPairs, lockSort);
        if (audienceAllowed() && audienceOptions().length) {
            html += sel('audience', '人群', state.aud || 'all', [['all', '全部']].concat(audienceOptions().map(function (n) { return [n, n]; })));
        }
        bar.innerHTML = html;
    }

    /* ---------- 卡片 ---------- */
    function isVideo(p) { return p.type === 'video' && !p.live; }

    function cardHtml(p, hero) {
        var teaser = A.needsTeaser(p);
        var masked = !!(prefs() && prefs().maskSensitive && prefs().maskSensitive(p));
        // 卡片只标「AI 生成」，「AI 辅助」只在详情标签行显示（规格 §6.3）
        var tags = '';
        if (p.aiLabel === 'generated') tags += '<span class="dc-badge">AI</span>';
        if (p.rating === 'adult') tags += '<span class="dc-badge">18+</span>';
        if (teaser) tags += '<span class="dc-badge"><i class="fa-solid fa-lock"></i> ' + esc(A.payLabel(p)) + '</span>';
        if (p.live) tags += '<span class="dc-badge is-live">● LIVE</span>';
        if (T.isLivePreview && T.isLivePreview(p)) tags += '<span class="dc-badge is-preview"><i class="fa-regular fa-calendar"></i> 直播预告</span>';
        if (isVideo(p)) tags += '<span class="dc-badge"><i class="fa-solid fa-play"></i></span>';
        var w = hero ? 750 : 400;
        var h = hero ? 422 : 500;
        var cover = T.coverUrl(p.cover, w, h);
        var fallback = T.coverUrl(p.id + '-cover', w, h);
        return '<article class="dc-card' + (hero ? ' is-hero' : '') + (masked ? ' is-masked' : '') + '" data-post-id="' + esc(p.id) + '" tabindex="0" role="button" aria-label="' +
            (masked ? '敏感内容，点按查看' : '查看：' + esc(p.title)) + '">' +
            '<div class="dc-cover">' +
            (cover ? '<img src="' + cover + '" alt="" loading="' + (hero ? 'eager' : 'lazy') + '" decoding="async" onerror="if(this.dataset.fb)return;this.dataset.fb=1;this.src=\'' + fallback.replace(/'/g, '%27') + '\';">' : '') +
            (tags ? '<div class="dc-badges">' + tags + '</div>' : '') +
            (masked ? '<div class="dc-mask"><i class="fa-regular fa-eye-slash"></i><span>敏感内容 · 点击查看</span></div>' : '') +
            '</div>' +
            '<div class="dc-meta"><strong>' + esc(p.title) + '</strong><small>' + esc(p.author || '') + '</small></div>' +
            '</article>';
    }

    function pickFeatured(list) {
        var free = list.filter(function (p) { return A.isFreePost(p); });
        var pool = free.length ? free : list;
        return pool.find(function (p) { return p.featured; }) || pool.find(function (p) { return p.type === 'video'; }) || pool[0];
    }

    function emptyBox(icon, text, action) {
        return '<div class="dc-empty"><i class="' + icon + '"></i><p>' + esc(text) + '</p>' + action + '</div>';
    }

    /** 先判断是不是 18+ / 敏感 / 筛选导致的空，再用「暂无内容」（与 Web 同序） */
    function emptyHtml() {
        var isChannel = kindOf(state.cat) === 'channel';
        var raw = T.filterPosts(isChannel ? null : state.cat, Object.assign(subOpts(), { format: state.format, pay: state.pay }));
        if (isChannel && A.matchChannel) raw = raw.filter(function (p) { return A.matchChannel(state.cat, p); });
        var P = prefs();
        if (raw.length && P && P.hiddenByRating && raw.every(function (p) { return P.hiddenByRating(p); })) {
            if (P.blockedByRegion && raw.some(function (p) { return P.blockedByRegion(p); })) {
                // 只因所在国家看不到：按钮直接弹「需要身份验证」（§4.8）
                var st = P.kycStatus();
                var go = st === 'reviewing' ? '查看进度' : st === 'guest' ? '去登录' : '去验证';
                return emptyBox('fa-solid fa-id-card', '你所在的地区（' + (P.regionName() || '你所在的地区') + '）需完成身份验证后才能查看 18+ 内容',
                    '<button type="button" class="dc-empty-go" data-adult-region>' + go + '</button>');
            }
            if (raw.some(function (p) { return p.rating === 'adult'; })) {
                return emptyBox('fa-regular fa-eye-slash', '部分内容因 18+ 设置被隐藏', '<a class="dc-empty-go" href="settings-privacy.html#adult">前往设置</a>');
            }
            return emptyBox('fa-regular fa-eye-slash', '部分内容因敏感内容过滤被隐藏', '<a class="dc-empty-go" href="' + SETTINGS_SENSITIVE + '">前往设置</a>');
        }
        var o = subOpts();
        if (state.format !== 'all' || state.pay !== 'all' || o.tag || o.audience) {
            delete o.tag;
            delete o.audience;
            if (A.filterFeedForDiscover(state.cat, Object.assign(o, { sort: state.sort })).length) {
                return emptyBox('fa-solid fa-filter', '没有符合当前筛选的内容', '<button type="button" class="dc-empty-go" data-clear-filter>清除筛选</button>');
            }
        }
        if (isHotList() && state.sub) {
            return emptyBox('fa-solid fa-fire', '该分类本周暂无热门', '<button type="button" class="dc-empty-go" data-sub-all>看全部热门</button>');
        }
        if (isChannel && state.cat === 'live') {
            return emptyBox('fa-regular fa-compass', '暂时没有人在直播', '<button type="button" class="dc-empty-go" data-go-hot>看看热门内容</button>');
        }
        return emptyBox('fa-regular fa-compass', '该分类暂无内容', '<button type="button" class="dc-empty-go" data-go-hot>去看看热门</button>');
    }

    function renderGrid() {
        var grid = document.getElementById('dcGrid');
        var list = A.filterFeedForDiscover(state.cat, Object.assign(subOpts(), { format: state.format, pay: state.pay, sort: state.sort }));
        if (!list.length) {
            grid.className = 'dc-grid is-empty';
            grid.innerHTML = emptyHtml();
            return;
        }
        var featured = pickFeatured(list);
        var rest = list.filter(function (p) { return p.id !== featured.id; });
        // 首卡挪到最前后再打散一次，同作者不相邻；新人帖落在第 4、10 位（规格 §6.2 第 7 步、§14 P2）
        var channelId = kindOf(state.cat) === 'channel' ? state.cat : null;
        if (A.shouldDisperse && A.shouldDisperse(channelId, state.sort)) rest = A.disperse([featured].concat(rest)).slice(1);
        if (A.insertNewcomers) rest = A.insertNewcomers([featured].concat(rest), channelId, state.sort).slice(1);
        grid.className = 'dc-grid';
        grid.innerHTML = cardHtml(featured, true) + rest.map(function (p) { return cardHtml(p, false); }).join('') +
            // 游客最多 5 条，末尾接登录卡片（规格 §6.2 第 3 步）
            (isGuest() ? '<div class="dc-guest-end"><i class="fa-solid fa-lock-open"></i><p>登录查看更多内容</p><a class="dc-empty-go" href="login.html">登录</a></div>' : '');
    }

    function renderAll() {
        renderCatRow();
        renderSubRow();
        renderAdultRow();
        renderTagRow();
        renderFilterRow();
        renderGrid();
        writeUrl();
    }

    function setCategory(id, sub) {
        state.cat = id || HOT;
        state.sub = sub || '';
        state.tag = '';
        renderAll();
        window.scrollTo(0, 0);
    }

    function openDetail(id) {
        var back = 'discover.html' + location.search;
        var guest = isGuest() ? '&guest=1' : '';
        var post = T.getPost ? T.getPost(id) : null;
        var preview = post && T.isLivePreview && T.isLivePreview(post);
        location.href = 'content-detail.html?id=' + encodeURIComponent(id) +
            (preview ? '&type=live-preview' : '') +
            '&from=' + encodeURIComponent(back) + '&v=23' + guest;
    }

    /* ---------- 事件 ---------- */
    function bind() {
        document.getElementById('dcCatRow').addEventListener('click', function (e) {
            var b = e.target.closest('[data-cat]');
            if (b) setCategory(b.getAttribute('data-cat'), '');
        });
        document.getElementById('dcSubRow').addEventListener('click', function (e) {
            var b = e.target.closest('[data-sub]');
            if (!b) return;
            state.sub = b.getAttribute('data-sub') || '';
            renderSubRow();
            renderGrid();
            writeUrl();
        });
        document.getElementById('dcTagRow').addEventListener('click', function (e) {
            var b = e.target.closest('[data-tag]');
            if (!b) return;
            var name = b.getAttribute('data-tag');
            state.tag = !name || name === state.tag ? '' : name;
            renderTagRow();
            renderGrid();
            writeUrl();
        });
        document.getElementById('dcAdultRow').addEventListener('click', function (e) {
            if (!e.target.closest('#dcAdultToggle')) return;
            var P = prefs();
            if (!P) return;
            // 游客确认成年后同样可切换 18+；在需要证件验证的国家由 requestEnable 弹身份验证说明（§4.8）
            if (P.canSeeAdult()) {
                if (P.chooseAdult) P.chooseAdult(false);
                else P.set({ showAdult: false });
                return;
            }
            if (window.FL_AGE_GATE) window.FL_AGE_GATE.requestEnable(function () { renderAll(); }, { onLogin: function () { location.href = 'login.html'; } });
        });
        document.getElementById('dcFilterRow').addEventListener('change', function (e) {
            var s = e.target.closest('select[data-filter]');
            if (!s) return;
            var key = s.getAttribute('data-filter');
            if (key === 'format') state.format = s.value;
            if (key === 'pay') state.pay = s.value;
            if (key === 'sort') state.sort = s.value;
            if (key === 'audience') state.aud = s.value === 'all' ? '' : s.value;
            renderGrid();
            writeUrl();
        });
        var grid = document.getElementById('dcGrid');
        grid.addEventListener('click', function (e) {
            if (e.target.closest('[data-go-hot]')) { setCategory(HOT, ''); return; }
            if (e.target.closest('[data-sub-all]')) {
                state.sub = '';
                renderSubRow();
                renderGrid();
                writeUrl();
                return;
            }
            if (e.target.closest('[data-adult-region]') && window.FL_AGE_GATE) {
                window.FL_AGE_GATE.showRegion({ onDone: function () { renderAll(); }, onLogin: function () { location.href = 'login.html'; } });
                return;
            }
            if (e.target.closest('[data-clear-filter]')) {
                state.format = 'all';
                state.pay = 'all';
                state.tag = '';
                state.aud = '';
                renderTagRow();
                renderFilterRow();
                renderGrid();
                writeUrl();
                return;
            }
            var card = e.target.closest('.dc-card');
            if (!card) return;
            onCard(card);
        });
        grid.addEventListener('keydown', function (e) {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            var card = e.target.closest('.dc-card');
            if (!card) return;
            e.preventDefault();
            onCard(card);
        });
        if (prefs() && prefs().onChange) prefs().onChange(function () { renderAll(); });
        if (window.FL_CONTENT_POLICY && window.FL_CONTENT_POLICY.onChange) window.FL_CONTENT_POLICY.onChange(function () { renderAll(); });
        if (TX.onChange) {
            TX.onChange(function () {
                if (!TX.getNode(state.cat) || (TX.isOpen && !TX.isOpen(state.cat))) { state.cat = HOT; state.sub = ''; }
                if (state.sub && TX.isOpen && !TX.isOpen(state.sub)) state.sub = '';
                renderAll();
            });
        }
    }

    /**
     * 标准档的敏感卡片：第一次点只解除这一条的模糊（写入 fl_sensitive_unlock_v1，本次会话有效），不进详情；
     * 解除后提示可去隐私设置改成「关闭」，档位规则不变（规格 §4.2）。
     */
    function onCard(card) {
        var id = card.getAttribute('data-post-id');
        if (card.classList.contains('is-masked')) {
            if (prefs() && prefs().unlockSensitive) prefs().unlockSensitive(id);
            card.classList.remove('is-masked');
            var mask = card.querySelector('.dc-mask');
            if (mask) mask.remove();
            var post = T.getPost ? T.getPost(id) : null;
            card.setAttribute('aria-label', '查看：' + (post ? post.title : ''));
            toast('<span>已显示这条敏感内容，不想每次都点？</span><a href="' + SETTINGS_SENSITIVE + '">去设置</a>', 4000);
            return;
        }
        openDetail(id);
    }

    function init() {
        var params = new URLSearchParams(location.search);
        var r = resolveInitial(params.get('category'));
        state.cat = r.id;
        state.sub = params.get('sub') || r.sub || '';
        if (state.sub && TX.isOpen && !TX.isOpen(state.sub)) state.sub = '';
        // 热门下的 sub 只能是启用的内容一级；其他频道没有二级行
        if (state.sub && kindOf(state.cat) === 'channel') {
            var ok = isHotList() && TX.getContentL1().some(function (n) { return n.id === state.sub; });
            if (!ok) state.sub = '';
        }
        if (state.sub && kindOf(state.cat) === 'content' && TX.getL2(state.cat).every(function (n) { return n.id !== state.sub; })) state.sub = '';
        state.tag = kindOf(state.cat) === 'content' ? (params.get('tag') || '') : '';
        state.format = params.get('format') || 'all';
        state.pay = params.get('pay') || 'all';
        state.sort = params.get('sort') || 'hot';
        state.aud = params.get('aud') || '';
        if (state.aud && audienceOptions().indexOf(state.aud) < 0) state.aud = '';
        renderAll();
        bind();
    }

    init();
})();
