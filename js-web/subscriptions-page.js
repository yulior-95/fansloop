/**
 * 我的订阅页 · 管理订阅 / Tab 筛选 / 左栏创作者（25%）
 */
(function () {
    var rail = document.getElementById('creatorRail');
    var feedList = document.getElementById('subFeedList');
    var feedEmpty = document.getElementById('subFeedEmpty');
    var tabs = document.querySelectorAll('.sub-tabs .tab[data-sub-tab]');
    var manageOverlay = document.getElementById('subManageOverlay');
    var manageDetail = document.getElementById('subManageDetail');
    var manageList = document.getElementById('subManageList');
    var manageRows = document.getElementById('subManageRows');
    var manageScroll = document.getElementById('subManageScroll');
    var manageSearch = document.getElementById('subManageSearch');
    var manageSummary = document.getElementById('subManageSummary');
    var cancelOverlay = document.getElementById('subCancelOverlay');
    var currentTab = 'feed';
    var cancelTargetName = '';

    var SUB_AUTO_RENEW_KEY = 'fl_sub_auto_renew_v1';
    var manageState = { search: '', status: 'all', page: 1, pageSize: 6, loading: false, hasMore: true };
    var subscribedCreators = [];
    var SubStore = window.FLSubscriptionStore || null;

    function subRecord(name) {
        return SubStore && name ? SubStore.get(name) : null;
    }
    function isCreatorExpired(name) {
        var r = subRecord(name);
        return !!(r && r.isExpired);
    }
    function cardCreatorName(card) {
        return card.getAttribute('data-creator')
            || (card.querySelector('.sfc-creator-name') ? card.querySelector('.sfc-creator-name').textContent.trim() : '');
    }
    /** 已到期创作者的内容不进订阅信息流 */
    function isCardExcluded(card) {
        return isCreatorExpired(cardCreatorName(card));
    }
    /** 各 Tab 中因订阅已到期而移出的条数（从未读数里扣除） */
    function excludedCounts() {
        var out = {};
        if (!feedList) return out;
        feedList.querySelectorAll('[data-sub-type]').forEach(function (card) {
            if (!isCardExcluded(card)) return;
            var k = tabKeyForCard(card);
            if (k) out[k] = (out[k] || 0) + 1;
        });
        return out;
    }

    var SUB_MANAGE_EXTRA = [
        { name: '东京夜跑团', av: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=200', plan: '月度订阅', price: 24, expire: '2026-07-15 到期', autoRenew: true, hint: '自动续费已开启', subscribedAt: 1738000000 },
        { name: '胶片少女', av: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=200', plan: '月度订阅', price: 32, expire: '2026-07-20 到期', autoRenew: true, hint: '自动续费已开启', subscribedAt: 1737000000 },
        { name: '海风日记', av: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=200', plan: '月度订阅', price: 18, expire: '2026-08-05 到期', autoRenew: true, hint: '自动续费已开启', subscribedAt: 1736000000 },
        { name: '小鹿订阅', av: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200', plan: '月度订阅', price: 28, expire: '2026-08-12 到期', autoRenew: true, hint: '自动续费已开启', subscribedAt: 1735000000 },
        { name: 'NovaFan', av: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200', plan: '月度订阅', price: 16, expire: '2026-08-18 到期', autoRenew: false, hint: '自动续费已关闭', subscribedAt: 1734000000 },
        { name: '云端书客', av: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200', plan: '月度订阅', price: 42, expire: '2026-09-01 到期', autoRenew: true, hint: '自动续费已开启', subscribedAt: 1733000000 },
        { name: '晨间咖啡', av: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=200', plan: '月度订阅', price: 16, expire: '2026-09-10 到期', autoRenew: true, hint: '自动续费已开启', subscribedAt: 1732000000 }
    ];

    var SUB_READ_SET_KEY = 'fl_sub_read_item_ids_v1';
    var SUB_UNREAD_COUNT_KEY = 'fl_sub_unread_counts_v1';

    function toast(msg) {
        var host = document.getElementById('subToastHost');
        if (!host) return;
        var t = document.createElement('div');
        t.className = 'sub-toast';
        t.textContent = msg;
        host.appendChild(t);
        setTimeout(function () { t.remove(); }, 2600);
    }

    function safeJsonParse(str, fallback) {
        try { return JSON.parse(str); } catch (e) { return fallback; }
    }

    function getReadSet() {
        try {
            var raw = localStorage.getItem(SUB_READ_SET_KEY) || '[]';
            var arr = safeJsonParse(raw, []);
            if (!Array.isArray(arr)) return new Set();
            return new Set(arr.filter(Boolean));
        } catch (e) {
            return new Set();
        }
    }

    function saveReadSet(set) {
        try { localStorage.setItem(SUB_READ_SET_KEY, JSON.stringify(Array.from(set))); } catch (e) {}
    }

    function getUnreadCounts() {
        var defaults = {};
        tabs.forEach(function (t) {
            var tab = t.getAttribute('data-sub-tab');
            var num = t.querySelector('.num');
            var v = Number(num?.getAttribute('data-unread-count') || 0);
            defaults[tab] = isFinite(v) ? v : 0;
        });
        try {
            var raw = localStorage.getItem(SUB_UNREAD_COUNT_KEY);
            if (!raw) return defaults;
            var obj = safeJsonParse(raw, {});
            if (!obj || typeof obj !== 'object') return defaults;
            return Object.assign({}, defaults, obj);
        } catch (e) {
            return defaults;
        }
    }

    function saveUnreadCounts(counts) {
        try { localStorage.setItem(SUB_UNREAD_COUNT_KEY, JSON.stringify(counts || {})); } catch (e) {}
    }

    function formatCount(n) {
        if (!isFinite(n)) return '0';
        if (n >= 100) return '99+';
        if (n < 0) return '0';
        return String(n);
    }

    function setTabCount(tabKey, n) {
        var el = document.querySelector('.sub-tabs .tab[data-sub-tab="' + tabKey + '"] .num');
        if (!el) return;
        el.textContent = formatCount(n);
    }

    function applyAllTabCounts(counts) {
        var ex = excludedCounts();
        Object.keys(counts || {}).forEach(function (k) { setTabCount(k, Math.max(0, Number(counts[k] || 0) - (ex[k] || 0))); });
    }

    function tabKeyForCard(card) {
        var type = card?.getAttribute('data-sub-type') || '';
        if (type === 'post') return 'feed';
        if (type === 'live' || type === 'preview') return 'live';
        if (type === 'paid' || type === 'video') return 'paid';
        return '';
    }

    function markCardReadUI(card) {
        if (!card) return;
        card.classList.add('is-read');
        card.setAttribute('data-unread', '0');
    }

    function initUnreadReadState() {
        if (!feedList) return;
        var readSet = getReadSet();

        // 离开页面再回来：已读条目从列表消失（本次点击不立即消失）
        feedList.querySelectorAll('.sub-feed-card[data-item-id]').forEach(function (card) {
            var id = card.getAttribute('data-item-id');
            if (id && readSet.has(id)) {
                card.style.display = 'none';
                markCardReadUI(card);
            }
        });

        var counts = getUnreadCounts();
        applyAllTabCounts(counts);
    }

    function railUnread(el) {
        return Number(el.getAttribute('data-unread') || 0);
    }

    /** 左栏只列订阅中的创作者：已到期的移出，重新订阅后回到列表；到期订阅在左栏底部「已到期」卡和「管理订阅」里看 */
    function syncRailMeta() {
        if (!rail) return;
        rail.querySelectorAll('.creator-col-item[data-creator]').forEach(function (el) {
            var expired = isCreatorExpired(el.getAttribute('data-creator'));
            el.style.display = expired ? 'none' : '';
            if (expired) el.classList.remove('active');
            if (el.getAttribute('data-live') === '1') return;
            var info = el.querySelector('.col-info');
            if (!info) return;
            var unread = railUnread(el);
            var old = info.querySelector('.col-unread, .col-meta');
            if (old) old.remove();
            if (unread > 0) {
                info.insertAdjacentHTML('beforeend', '<span class="col-unread">' + unread + '个作品未看</span>');
            } else {
                if (!el.hasAttribute('data-meta-fallback') && old && old.classList.contains('col-meta')) {
                    el.setAttribute('data-meta-fallback', old.textContent);
                }
                info.insertAdjacentHTML('beforeend', '<div class="col-meta">' + escHtml(el.getAttribute('data-meta-fallback') || '') + '</div>');
            }
        });
        syncCreatorCount();
    }

    /** 人数：页头「N 位创作者」与左栏标题「（N 位创作者）」= 左栏里订阅中的创作者数，已到期不算（线上取接口 activeCount） */
    function syncCreatorCount() {
        if (!rail) return;
        var n = Array.prototype.filter.call(rail.querySelectorAll('.creator-col-item[data-creator]'), function (el) {
            return el.style.display !== 'none';
        }).length;
        var chip = document.getElementById('subCreatorCountChip');
        var total = document.getElementById('subCreatorCountTotal');
        if (chip) chip.textContent = n + ' 位创作者';
        if (total) total.textContent = '（' + n + ' 位创作者）';
    }

    /** 左栏排序：沿用线上 直播中 → 未看数多 → 到期时间早 */
    function sortCreatorCol() {
        if (!rail) return;
        var items = Array.prototype.slice.call(rail.querySelectorAll('.creator-col-item'));
        items.sort(function (a, b) {
            var liveA = Number(a.getAttribute('data-live') || 0);
            var liveB = Number(b.getAttribute('data-live') || 0);
            if (liveB !== liveA) return liveB - liveA;
            var ua = railUnread(a), ub = railUnread(b);
            if (ub !== ua) return ub - ua;
            var ra = subRecord(a.getAttribute('data-creator'));
            var rb = subRecord(b.getAttribute('data-creator'));
            return (ra ? ra.expireAt : Infinity) - (rb ? rb.expireAt : Infinity);
        });
        items.forEach(function (el) { rail.appendChild(el); });
    }

    if (rail) {
        rail.querySelectorAll('.cr-card').forEach(function (card) {
            card.addEventListener('click', function () {
                rail.querySelectorAll('.creator-col-item').forEach(function (c) {
                    c.classList.remove('active');
                });
                card.classList.add('active');
                var name = card.getAttribute('data-creator') || card.querySelector('.nm')?.textContent;
                toast('查看创作者：' + (name || ''));
                var href = card.getAttribute('data-href');
                if (href) setTimeout(function () { location.href = href; }, 400);
            });
        });
    }

    function getItems() {
        return feedList ? Array.prototype.slice.call(feedList.querySelectorAll('[data-sub-type]')) : [];
    }

    function parseBgUrl(el) {
        if (!el) return '';
        var raw = '';
        if (el.style && el.style.backgroundImage) raw = el.style.backgroundImage;
        if (!raw) raw = getComputedStyle(el).backgroundImage || '';
        var m = raw.match(/url\(["']?([^"')]+)["']?\)/);
        return m ? m[1] : '';
    }

    function openPostDetailFromCard(card) {
        if (!card) return;
        if (typeof window.FL_openContentDetail !== 'function') {
            toast('详情抽屉脚本未加载');
            return;
        }
        var title = card.querySelector('.sfc-title')?.textContent?.trim() || '图文详情';
        var author = card.querySelector('.sfc-creator-name')?.textContent?.trim() || '创作者';
        var authorAv = parseBgUrl(card.querySelector('.sfc-av'));
        var cover = parseBgUrl(card.querySelector('.sfc-cover-img')) || parseBgUrl(card.querySelector('.sfc-cover-mosaic .m-cell'));
        var desc = '来自订阅动态的图文帖，支持查看完整内容、评论、点赞与打赏。';

        var likes = '0';
        var comments = '0';
        card.querySelectorAll('.sfc-stats span').forEach(function (s) {
            var txt = s.textContent || '';
            var isLike = s.querySelector('.fa-heart, [data-lucide="heart"]') || txt.indexOf('心') >= 0 || txt.indexOf('赞') >= 0 || txt.indexOf('❤') >= 0;
            var isComment = s.querySelector('.fa-comment, [data-lucide="message-circle"]') || txt.indexOf('评') >= 0 || txt.indexOf('讨论') >= 0;
            if (isLike) likes = txt.replace(/[^\d.kK,]/g, '') || likes;
            if (isComment) comments = txt.replace(/[^\d.kK,]/g, '') || comments;
        });
        var tips = card.getAttribute('data-tip-count') || '0';

        window.FL_openContentDetail({
            title: title,
            image: cover,
            author: author,
            authorAv: authorAv,
            desc: desc,
            likes: likes,
            comments: comments
        });

        var likeEl = document.getElementById('subCddLike');
        var tipEl = document.getElementById('subCddTip');
        if (likeEl) likeEl.textContent = likes;
        if (tipEl) tipEl.textContent = tips;
    }

    function markAsRead(card) {
        if (!card) return;
        var isUnread = String(card.getAttribute('data-unread') || '') === '1';
        var id = card.getAttribute('data-item-id') || '';
        var tabKey = tabKeyForCard(card);
        if (!isUnread) return;

        // 1) 点击即已读：未读数量 -1
        var counts = getUnreadCounts();
        if (tabKey) {
            counts[tabKey] = Math.max(0, Number(counts[tabKey] || 0) - 1);
            applyAllTabCounts(counts);
            saveUnreadCounts(counts);
        }

        // 2) 已读后数据仍在当前列表位置：只做 UI 置灰，不移除 DOM
        markCardReadUI(card);

        // 3) 切换到其他页面再回来才消失：记录 readSet，在下次 init 时隐藏
        if (id) {
            var set = getReadSet();
            set.add(id);
            saveReadSet(set);
        }
    }

    function bindPostDetailDrawer() {
        if (!feedList) return;
        feedList.addEventListener('click', function (e) {
            var card = e.target.closest('.sub-feed-card[data-sub-type="post"]');
            if (!card) return;
            if (e.target.closest('.sfc-footer button, .sfc-footer .a-btn, .sub-preview-book-wrap')) return;
            e.preventDefault();
            e.stopPropagation();
            markAsRead(card);
            openPostDetailFromCard(card);
        });
    }

    function applyTab(tab) {
        currentTab = tab;
        tabs.forEach(function (t) {
            t.classList.toggle('active', t.getAttribute('data-sub-tab') === tab);
        });
        var items = getItems();
        var shown = 0;
        items.forEach(function (el) {
            var type = el.getAttribute('data-sub-type');
            var show = false;
            if (tab === 'feed') show = type === 'post';
            else if (tab === 'live') show = type === 'live' || type === 'preview';
            else if (tab === 'paid') show = type === 'paid' || type === 'video';
            if (show && isCardExcluded(el)) show = false;
            el.style.display = show ? '' : 'none';
            if (show) shown++;
        });
        if (feedEmpty) feedEmpty.style.display = shown ? 'none' : 'block';
    }

    tabs.forEach(function (tab) {
        tab.addEventListener('click', function () {
            applyTab(tab.getAttribute('data-sub-tab'));
        });
    });

    document.getElementById('btnSubRefresh')?.addEventListener('click', function () {
        toast('已刷新订阅 Feed（原型）');
        applyTab(currentTab);
    });

    function openManage(status) {
        manageOverlay?.classList.add('show');
        manageDetail?.classList.remove('show');
        manageList?.classList.remove('hide');
        manageState.search = '';
        manageState.status = typeof status === 'string' ? status : 'all';
        manageState.page = 1;
        if (manageSearch) manageSearch.value = '';
        buildSubscribedCreators();
        renderManageSubscriptions(true);
        if (manageSearch) manageSearch.focus();
    }
    function closeManage() {
        manageOverlay?.classList.remove('show');
        cancelOverlay?.classList.remove('show');
    }

    document.getElementById('btnManageSubs')?.addEventListener('click', function () { openManage('all'); });
    document.getElementById('btnCloseManage')?.addEventListener('click', closeManage);
    manageOverlay?.addEventListener('click', function (e) {
        if (e.target === manageOverlay) closeManage();
    });

    document.getElementById('btnCloseManageFt')?.addEventListener('click', closeManage);

    function loadAutoRenewMap() {
        try {
            var raw = localStorage.getItem(SUB_AUTO_RENEW_KEY);
            return raw ? JSON.parse(raw) : {};
        } catch (e) {
            return {};
        }
    }

    function isAutoRenewOn(name, fallback) {
        var map = loadAutoRenewMap();
        if (Object.prototype.hasOwnProperty.call(map, name)) return !!map[name];
        return fallback !== false;
    }

    /** 自动续费开关：写共用订阅数据（同时同步 fl_sub_auto_renew_v1） */
    function setAutoRenewOn(name, on) {
        if (SubStore) {
            SubStore.setAutoRenew(name, on);
            return;
        }
        var map = loadAutoRenewMap();
        map[name] = !!on;
        try { localStorage.setItem(SUB_AUTO_RENEW_KEY, JSON.stringify(map)); } catch (e) {}
    }

    function manageHint(item) {
        if (item.status === 'expired') return { text: item.statusText, warn: false };
        if (item.status === 'expiring') return { text: item.statusText, warn: true };
        return { text: item.autoRenew ? '自动续费已开启' : '自动续费已关闭 · ' + item.expireDate + ' 到期', warn: false };
    }

    function buildSubscribedCreators() {
        var list = SubStore ? SubStore.all() : SUB_MANAGE_EXTRA.map(function (x) {
            return { name: x.name, av: x.av, price: x.price, planLabel: '月度', status: 'active', statusText: x.expire, expireDate: x.expire.replace(' 到期', ''), autoRenew: isAutoRenewOn(x.name, x.autoRenew), subscribedAt: x.subscribedAt, expireAt: 0 };
        });
        subscribedCreators = list.map(function (r) {
            var h = manageHint(r);
            return {
                name: r.name,
                av: r.av,
                plan: (r.planLabel || '月度') + '订阅',
                price: r.price,
                status: r.status,
                isExpired: r.status === 'expired',
                expireAt: r.expireAt,
                expireDate: r.expireDate,
                expire: r.status === 'expired' ? r.statusText : r.expireDate + ' 到期',
                autoRenew: !!r.autoRenew,
                hint: h.text,
                warn: h.warn,
                subscribedAt: r.subscribedAt || 0
            };
        });
        // 订阅中在前（按订阅时间倒序）；已到期在后（最近到期的在前）
        subscribedCreators.sort(function (a, b) {
            if (a.isExpired !== b.isExpired) return a.isExpired ? 1 : -1;
            if (a.isExpired) return b.expireAt - a.expireAt;
            return (b.subscribedAt || 0) - (a.subscribedAt || 0);
        });
        return subscribedCreators;
    }

    function getFilteredSubscriptions() {
        var q = (manageState.search || '').trim().toLowerCase();
        return subscribedCreators.filter(function (item) {
            if (manageState.status === 'active' && item.isExpired) return false;
            if (manageState.status === 'expired' && !item.isExpired) return false;
            if (!q) return true;
            return item.name.toLowerCase().indexOf(q) >= 0;
        });
    }

    function renderManageRow(item) {
        var on = item.autoRenew;
        var hintCls = item.warn ? ' warn' : '';
        var hintHtml = item.warn
            ? '<i class="fa-solid fa-triangle-exclamation"></i> ' + escHtml(item.hint)
            : escHtml(item.hint);
        var ctrl = item.isExpired
            ? '<button type="button" class="row-resub" data-resub="' + escHtml(item.name) + '">重新订阅</button>'
            : '<div class="switch' + (on ? ' on' : '') + '" title="自动续订" data-auto-renew="' + (on ? '1' : '0') + '" aria-label="自动续订"></div>';
        return (
            '<div class="sub-manage-row' + (item.isExpired ? ' is-expired' : '') + '" data-name="' + escHtml(item.name) + '" data-plan="' + escHtml(item.plan) + '" data-price="' + item.price + '" data-expire="' + escHtml(item.expire) + '" data-av="url(\'' + escHtml(item.av) + '\')">' +
            '<div class="av av-sm" style="background-image:url(\'' + escHtml(item.av) + '\')"></div>' +
            '<div class="info"><div class="n">' + escHtml(item.name) + '</div><div class="h' + hintCls + '">' + hintHtml + '</div></div>' +
            ctrl +
            '<span class="price">' + item.price + '/月</span>' +
            '</div>'
        );
    }

    function escHtml(s) {
        return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    }

    function renderManageSubscriptions(reset) {
        if (!manageRows) return;
        if (!subscribedCreators.length) buildSubscribedCreators();

        var all = getFilteredSubscriptions();
        var end = manageState.page * manageState.pageSize;
        var slice = all.slice(0, end);
        manageState.hasMore = slice.length < all.length;

        if (reset) {
            manageRows.innerHTML = '';
            if (manageScroll) manageScroll.scrollTop = 0;
        }

        var loader = manageRows.querySelector('.sub-manage-lazy-tip');
        if (loader) loader.remove();

        if (!all.length) {
            var emptyTxt = manageState.search ? '未找到匹配的订阅创作者' : (manageState.status === 'expired' ? '暂无已到期的订阅' : '暂无订阅中的创作者');
            manageRows.innerHTML = '<div class="sub-manage-empty"><i class="fa-regular fa-face-frown" style="font-size:22px;display:block;margin-bottom:8px;opacity:.5"></i>' + emptyTxt + '</div>';
        } else {
            var current = manageRows.querySelectorAll('.sub-manage-row').length;
            if (reset || slice.length <= current) {
                manageRows.innerHTML = slice.map(renderManageRow).join('');
            } else {
                manageRows.insertAdjacentHTML('beforeend', slice.slice(current).map(renderManageRow).join(''));
            }
            if (manageState.hasMore) {
                manageRows.insertAdjacentHTML('beforeend', '<div class="sub-manage-lazy-tip"><i class="fa-solid fa-arrow-down"></i> 向下滚动加载更多</div>');
            }
        }

        if (manageSummary) {
            var expiredN = subscribedCreators.filter(function (c) { return c.isExpired; }).length;
            manageSummary.textContent = '共 ' + subscribedCreators.length + ' 位创作者 · 订阅中 ' + (subscribedCreators.length - expiredN) + ' · 已到期 ' + expiredN;
        }
        document.querySelectorAll('#subManageFilter [data-manage-status]').forEach(function (b) {
            b.classList.toggle('on', b.getAttribute('data-manage-status') === manageState.status);
        });
    }

    function tryLoadMoreSubscriptions() {
        if (!manageScroll || manageState.loading || !manageState.hasMore) return;
        if (manageScroll.scrollTop + manageScroll.clientHeight < manageScroll.scrollHeight - 40) return;
        manageState.loading = true;
        manageState.page += 1;
        renderManageSubscriptions(false);
        manageState.loading = false;
    }

    function findCreator(name) {
        return subscribedCreators.filter(function (c) { return c.name === name; })[0] || null;
    }

    function openManageDetail(name) {
        var c = findCreator(name);
        if (!c) return;
        document.getElementById('subDetailName').textContent = c.name;
        document.getElementById('subDetailPlan').textContent = c.plan;
        document.getElementById('subDetailPrice').textContent = c.price + ' USDT / 月';
        document.getElementById('subDetailExpire').textContent = c.isExpired ? c.expireDate : c.expire;
        document.getElementById('subDetailAv').style.backgroundImage = "url('" + c.av + "')";
        var st = document.getElementById('subDetailStatus');
        if (st) {
            st.textContent = c.isExpired ? '已到期' : '订阅中';
            st.classList.toggle('is-expired', c.isExpired);
        }
        var autoRow = document.getElementById('subDetailAutoRow');
        if (autoRow) autoRow.style.display = c.isExpired ? 'none' : 'flex';
        var detailAuto = document.getElementById('subDetailAutoRenew');
        if (detailAuto) {
            detailAuto.textContent = c.autoRenew ? '已开启' : '已关闭';
            detailAuto.style.color = c.autoRenew ? 'var(--success-light)' : 'var(--danger-light)';
        }
        var renewBtn = document.getElementById('btnDetailRenew');
        if (renewBtn) {
            renewBtn.setAttribute('data-creator', c.name);
            renewBtn.setAttribute('data-plan', String(c.price));
            renewBtn.setAttribute('data-av', c.av);
            renewBtn.setAttribute('data-mode', c.isExpired ? 'resubscribe' : 'renew');
            renewBtn.innerHTML = c.isExpired
                ? '<i class="fa-solid fa-rotate-right"></i> 重新订阅'
                : '<i class="fa-solid fa-rotate"></i> 立即续费';
        }
        var cancelBtn = document.getElementById('btnDetailCancel');
        if (cancelBtn) {
            cancelBtn.setAttribute('data-sub-cancel', c.name);
            // 已到期或已关闭自动续费：没有可取消的续费
            cancelBtn.style.display = (c.isExpired || !c.autoRenew) ? 'none' : '';
        }
        manageList?.classList.add('hide');
        manageDetail?.classList.add('show');
    }

    function bindManageSubscriptions() {
        buildSubscribedCreators();

        if (manageSearch) {
            manageSearch.addEventListener('input', function () {
                manageState.search = manageSearch.value;
                manageState.page = 1;
                renderManageSubscriptions(true);
            });
        }

        document.querySelectorAll('#subManageFilter [data-manage-status]').forEach(function (b) {
            b.addEventListener('click', function () {
                manageState.status = b.getAttribute('data-manage-status');
                manageState.page = 1;
                renderManageSubscriptions(true);
            });
        });

        if (manageScroll) {
            manageScroll.addEventListener('scroll', tryLoadMoreSubscriptions);
        }

        if (manageRows) {
            manageRows.addEventListener('click', function (e) {
                var resub = e.target.closest('[data-resub]');
                if (resub) {
                    e.stopPropagation();
                    var rc = findCreator(resub.getAttribute('data-resub'));
                    if (rc) openRenewModal({ creator: rc.name, price: rc.price, av: rc.av, mode: 'resubscribe' });
                    return;
                }
                var sw = e.target.closest('.switch');
                if (sw) {
                    e.stopPropagation();
                    var on = !sw.classList.contains('on');
                    var swRow = sw.closest('.sub-manage-row');
                    var swName = swRow?.getAttribute('data-name');
                    if (swName) setAutoRenewOn(swName, on);
                    buildSubscribedCreators();
                    renderManageSubscriptions(false);
                    toast(on ? '已开启用户的自动续订功能' : '已关闭用户的自动续订功能');
                    return;
                }

                var row = e.target.closest('.sub-manage-row');
                if (!row || e.target.closest('button, a')) return;
                openManageDetail(row.getAttribute('data-name'));
            });
        }
    }

    bindManageSubscriptions();

    document.getElementById('btnDetailRenew')?.addEventListener('click', function (e) {
        e.stopPropagation();
        openRenewModal({
            creator: this.getAttribute('data-creator') || document.getElementById('subDetailName')?.textContent,
            price: this.getAttribute('data-plan') || '28',
            av: this.getAttribute('data-av') || '',
            mode: this.getAttribute('data-mode') || 'renew'
        });
    });

    document.getElementById('btnManageBack')?.addEventListener('click', function () {
        manageDetail?.classList.remove('show');
        manageList?.classList.remove('hide');
    });

    function openRenewModal(opts) {
        var creator = opts.creator || '创作者';
        var price = opts.price || '28';
        var av = opts.av || '';
        var btn = document.createElement('button');
        btn.setAttribute('data-creator', creator);
        btn.setAttribute('data-plan', String(price));
        if (av) btn.setAttribute('data-av', av);
        btn.setAttribute('data-sub-mode', opts.mode === 'resubscribe' ? 'resubscribe' : 'renew');
        var rec = subRecord(creator);
        if (rec && rec.isExpired) btn.setAttribute('data-expire-note', '订阅已于 ' + rec.expireDate + ' 到期');
        if (window.FL_openSubscribeModal) {
            window.FL_openSubscribeModal(btn);
        } else {
            toast('续费弹窗未加载（原型）');
        }
    }

    document.getElementById('btnDetailProfile')?.addEventListener('click', function () {
        var name = document.getElementById('subDetailName')?.textContent || '';
        location.href = 'creator-profile.html' + (name ? '?u=' + encodeURIComponent(name) : '');
    });

    document.querySelectorAll('[data-sub-cancel]').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
            e.stopPropagation();
            cancelTargetName = btn.getAttribute('data-sub-cancel') || document.getElementById('subDetailName')?.textContent || '';
            document.getElementById('subCancelName').textContent = cancelTargetName;
            cancelOverlay?.classList.add('show');
        });
    });

    document.getElementById('btnCancelDismiss')?.addEventListener('click', function () {
        cancelOverlay?.classList.remove('show');
    });
    /** 取消续费 = 关闭自动续费：到期前仍可访问，状态仍为订阅中 */
    document.getElementById('btnCancelConfirm')?.addEventListener('click', function () {
        if (cancelTargetName) setAutoRenewOn(cancelTargetName, false);
        cancelOverlay?.classList.remove('show');
        buildSubscribedCreators();
        renderManageSubscriptions(true);
        if (cancelTargetName) openManageDetail(cancelTargetName);
        toast('已关闭自动续费');
    });

    /* ----- 左栏底部 · 即将到期 / 已到期 ----- */
    var expiringList = document.getElementById('subExpiringList');
    var expiredCard = document.getElementById('subExpiredCard');
    var expiredList = document.getElementById('subExpiredList');
    var expiredMore = document.getElementById('btnSubExpiredMore');

    function miniRow(r, expired) {
        return '<div class="expire-mini' + (expired ? ' is-expired' : '') + '">' +
            '<div class="av av-sm" style="background-image:url(\'' + escHtml(r.av) + '\')"></div>' +
            '<div class="info"><div class="n">' + escHtml(r.name) + '</div><div class="h' + (expired ? '' : ' warn') + '">' + escHtml(r.statusText) + '</div></div>' +
            '<button type="button" data-mini-renew="' + escHtml(r.name) + '" data-mode="' + (expired ? 'resubscribe' : 'renew') + '">' + (expired ? '重新订阅' : '续费') + '</button>' +
            '</div>';
    }

    function renderExpiryCards() {
        if (!SubStore) return;
        var soon = SubStore.expiring().slice(0, 3);
        if (expiringList) {
            expiringList.innerHTML = soon.length
                ? soon.map(function (r) { return miniRow(r, false); }).join('')
                : '<div class="sub-expire-empty">暂无即将到期的订阅</div>';
        }
        var gone = SubStore.expired();
        if (expiredCard) expiredCard.hidden = !gone.length;
        if (expiredList) expiredList.innerHTML = gone.slice(0, 3).map(function (r) { return miniRow(r, true); }).join('');
        if (expiredMore) {
            expiredMore.hidden = gone.length <= 3;
            expiredMore.textContent = '查看全部 ' + gone.length + ' 条';
        }
    }

    document.querySelector('.sub-creator-col-foot')?.addEventListener('click', function (e) {
        var b = e.target.closest('[data-mini-renew]');
        if (!b) return;
        e.stopPropagation();
        var r = subRecord(b.getAttribute('data-mini-renew'));
        if (!r) return;
        openRenewModal({ creator: r.name, price: r.price, av: r.av, mode: b.getAttribute('data-mode') });
    });
    expiredMore?.addEventListener('click', function () { openManage('expired'); });

    /** 续费 / 重新订阅支付成功：写共用订阅数据，刷新页面各处 */
    function refreshSubscriptionState() {
        syncRailMeta();
        sortCreatorCol();
        renderExpiryCards();
        buildSubscribedCreators();
        if (manageOverlay?.classList.contains('show')) {
            renderManageSubscriptions(true);
            if (manageDetail?.classList.contains('show')) {
                var cur = document.getElementById('subDetailName')?.textContent;
                if (cur) openManageDetail(cur);
            }
        }
        applyAllTabCounts(getUnreadCounts());
        applyTab(currentTab);
    }

    // 共用订阅数据有变化（续费 / 重新订阅 / 自动续费开关）时刷新页面各处
    window.addEventListener('fl-subscriptions-changed', refreshSubscriptionState);

    syncRailMeta();
    sortCreatorCol();
    renderExpiryCards();

    var SESSION_PREVIEW_KEY = 'sub_page_preview_booked';
    var previewBookBtn = document.getElementById('subPreviewBookBtn');

    function isPreviewBooked() {
        try { return sessionStorage.getItem(SESSION_PREVIEW_KEY) === '1'; } catch (e) { return false; }
    }
    function setPreviewBooked(on) {
        try {
            if (on) sessionStorage.setItem(SESSION_PREVIEW_KEY, '1');
            else sessionStorage.removeItem(SESSION_PREVIEW_KEY);
        } catch (e) {}
    }
    function syncPreviewBookBtn() {
        if (!previewBookBtn) return;
        var booked = isPreviewBooked();
        previewBookBtn.classList.toggle('is-booked', booked);
        var icon = previewBookBtn.querySelector('i');
        var lbl = previewBookBtn.querySelector('.lbl');
        if (icon) icon.className = booked ? 'fa-solid fa-bell' : 'fa-regular fa-bell';
        if (lbl) lbl.textContent = booked ? '已预约' : '预约提醒';
    }

    if (previewBookBtn) {
        syncPreviewBookBtn();
        previewBookBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            if (isPreviewBooked()) {
                setPreviewBooked(false);
                syncPreviewBookBtn();
                toast('已取消预约 · 可再次点击「预约提醒」');
            } else {
                setPreviewBooked(true);
                syncPreviewBookBtn();
                toast('已预约 · 开播前将通过系统消息提醒您（离开本页后状态重置）');
            }
        });
    }

    document.querySelectorAll('.sfc-footer button, .sfc-footer .a-btn, .sub-preview-book-wrap').forEach(function (el) {
        el.addEventListener('click', function (e) {
            e.stopPropagation();
            if (el.getAttribute('data-sub-share') === '1' && window.FL_openInteractionModal) {
                window.FL_openInteractionModal('share-modal.html');
            }
        });
    });

    initUnreadReadState();
    bindPostDetailDrawer();

    applyTab('feed');

    var params = new URLSearchParams(window.location.search);
    if (params.get('manage') === 'open') {
        setTimeout(function () { openManage('all'); }, 320);
    } else if (params.get('manage') === 'expired') {
        setTimeout(function () { openManage('expired'); }, 320);
    } else if (params.get('focus') === 'expired') {
        // 「订阅已到期」通知落地：定位左栏「已到期」卡；没有已到期订阅时打开管理订阅的已到期筛选
        setTimeout(function () {
            if (expiredCard && !expiredCard.hidden) {
                expiredCard.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                expiredCard.classList.add('is-focus');
                setTimeout(function () { expiredCard.classList.remove('is-focus'); }, 2400);
            } else {
                openManage('expired');
            }
        }, 320);
    }
})();
