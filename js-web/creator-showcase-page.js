/**
 * 创作者统一橱窗页 · 本人管理 / 访客购买 / 预览访客
 */
(function (global) {
    var activeTab = 'digital';

    function qs(sel, root) { return (root || document).querySelector(sel); }
    function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }
    function param(name) {
        try { return new URLSearchParams(location.search).get(name); } catch (e) { return null; }
    }
    function toast(msg, isErr) {
        if (global.DigitalAssetPages && global.DigitalAssetPages.toast) {
            return global.DigitalAssetPages.toast(msg, isErr);
        }
        alert(msg);
    }
    function fmt(n) {
        return Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    function confirmAct(opts) {
        if (global.DigitalAssetCommerceModal && global.DigitalAssetCommerceModal.confirm) {
            return global.DigitalAssetCommerceModal.confirm(opts);
        }
        if (window.confirm(opts.message || opts.title)) {
            if (typeof opts.onConfirm === 'function') opts.onConfirm();
        }
    }

    function currentUserId() {
        if (global.DigitalAssetCommerceModal && global.DigitalAssetCommerceModal.currentUserId) {
            return global.DigitalAssetCommerceModal.currentUserId();
        }
        if (global.GoodfansAuth && global.GoodfansAuth.getUserId) {
            return global.GoodfansAuth.getUserId() || (global.DigitalAssetsStore && global.DigitalAssetsStore.DEMO_CREATOR);
        }
        return (global.DigitalAssetsStore && global.DigitalAssetsStore.DEMO_CREATOR) || 'demo_uid_882910';
    }

    /** 本人管理：?owner=1 或 #owner=1（本地 serve 会丢掉 query）且非预览 */
    function isManageMode() {
        var explicit = param('owner') === '1' || param('mine') === '1' || param('manage') === '1';
        return explicit && !isPreviewMode();
    }
    /** 预览访客：从本人橱窗点「预览访客」 */
    function isPreviewMode() {
        return param('preview') === '1';
    }
    /** 卡片/购买层是否按访客 UI 渲染（含预览） */
    function isVisitorChrome() {
        return !isManageMode();
    }
    function isOwnerMode() {
        return isManageMode();
    }

    function creatorId() {
        var fromQuery = param('creatorId');
        if (fromQuery) return fromQuery;
        if (isManageMode()) return currentUserId();
        var Store = global.DigitalAssetsStore;
        return (Store && Store.DEMO_CREATOR) || 'demo_uid_882910';
    }
    function isSelfShowcase() {
        return creatorId() === currentUserId();
    }
    function creatorName() {
        var n = param('name');
        if (n) {
            try { return decodeURIComponent(n); } catch (e) { return n; }
        }
        var Store = global.DigitalAssetsStore;
        var cid = creatorId();
        if (Store) {
            var dig = Store.list({ creatorId: cid });
            if (dig[0] && dig[0].creatorName) return dig[0].creatorName;
        }
        return 'Luna 🌙';
    }

    function digitalList(cid) {
        var Store = global.DigitalAssetsStore;
        if (!Store) return [];
        if (isManageMode()) {
            return Store.list({ creatorId: cid }).filter(function (p) {
                return !p.removedFromShowcase && p.status !== 'draft';
            });
        }
        return Store.list({ creatorId: cid, listedOnly: true });
    }
    function affiliateList(cid) {
        var Aff = global.AffiliateShowcaseStore;
        return Aff ? Aff.listShowcase(cid) : [];
    }

    function renderStats(root, cid) {
        if (!root) return;
        var Orders = global.DigitalAssetOrdersStore;
        var digEarn = Orders ? Orders.sumCreatorEarnings(cid) : 0;
        var digOrders = Orders ? Orders.listOrders({ creatorId: cid }).length : 0;
        root.innerHTML =
            '<div class="cs-stats">' +
            '<div class="cs-stat"><div class="lb">数字商品</div><div class="v">' + digitalList(cid).length + '</div><div class="sub">橱窗在架 / 管理中</div></div>' +
            '<div class="cs-stat cs-stat-link" role="link" tabindex="0" data-cs-earn="digital" title="查看数字资产账变">' +
            '<div class="lb">数字销售实得</div><div class="v gold">' + fmt(digEarn) + '</div><div class="sub">' + digOrders + ' 笔订单 · 查看账变</div></div>' +
            '</div>';
        qsa('[data-cs-earn]', root).forEach(function (el) {
            function go() {
                location.href = 'transactions.html?type=digital';
            }
            el.addEventListener('click', go);
            el.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
            });
        });
    }

    function digitalCard(p, manage) {
        var Store = global.DigitalAssetsStore;
        var Orders = global.DigitalAssetOrdersStore;
        var type = Store ? Store.typeLabel(p.assetType) : p.assetType;
        var left = Store ? Store.remaining(p) : null;
        var preview = isPreviewMode();
        var owned = Orders && Orders.hasEntitlementInContext(p.id, {
            asVisitor: isVisitorChrome() && !preview,
            creatorId: p.creatorId
        });
        var soldout = p.status === 'sold_out';
        var delisted = p.status === 'delisted';
        var rejected = p.status === 'rejected';
        var pending = p.status === 'pending_review';
        var canBuy = !manage && !preview && p.status === 'listed' && !owned &&
            (p.supplyMode === 'unlimited' || (left !== null && left > 0));
        var supply = p.supplyMode === 'limited'
            ? ('限量 ' + p.supplyTotal + ' 份 · 剩余 ' + left)
            : ('不限个数 · 已售 ' + (p.soldCount || 0));
        var badge = soldout
            ? '<span class="badge soldout">售罄</span>'
            : (delisted
                ? '<span class="badge soldout">已下架</span>'
                : (rejected
                    ? '<span class="badge soldout">已驳回</span>'
                    : (pending
                        ? '<span class="badge">审核中</span>'
                        : '<span class="badge">' + esc(type) + '</span>')));
        if (p.pinned) badge += '<span class="badge pin">置顶</span>';

        var rejectBanner = '';
        /* 平台强制下架：下架原因 + 申诉状态（docs/content-appeal-requirements.md 4.5） */
        var CA = global.FL_ContentAppeal;
        var caItem = manage && delisted && p.forceDelisted && CA ? (CA.get(p.id) || (CA.adoptProduct && CA.adoptProduct(p))) : null;
        if (caItem && caItem.stage === 'restored') caItem = null;
        var CAUI = global.FL_ContentAppealUI;
        if (caItem && CAUI) {
            CAUI.injectStyle();
            badge = badge.replace('>已下架<', '>平台下架<');
            /* 卡片只留一行状态（胶囊 + 时间），占原来「供应」那一行，和正常商品卡一样高；
               下架原因、驳回说明放在商品详情里（4.5 第 1 条） */
            supply = null;
            rejectBanner = '<div class="cs-force-st">' + CAUI.pill(caItem) + '<span>' + esc(CAUI.stageTime(caItem)) + '</span></div>';
        } else if (manage && rejected && p.rejectReason) {
            rejectBanner = '<div class="cs-reject-banner"><i class="fa-solid fa-circle-exclamation"></i> 驳回原因：' +
                esc(p.rejectReason) + '</div>';
        } else if (manage && pending) {
            rejectBanner = '<div class="cs-pending-banner"><i class="fa-solid fa-clock"></i> 已提交审核，请耐心等待平台结果 · ' +
                (p.autoList === false ? '通过后保持下架，可手动上架' : '通过后自动上架') + '</div>';
        }

        var foot = '';
        if (manage) {
            var actions = '<button type="button" class="btn btn-sm js-cs-da-view" data-id="' + esc(p.id) + '">查看</button>';
            if (rejected) {
                actions += '<button type="button" class="btn btn-sm js-cs-da-edit" data-id="' + esc(p.id) + '">修改</button>' +
                    '<button type="button" class="btn btn-sm btn-primary js-cs-da-resubmit" data-id="' + esc(p.id) + '">重新提交</button>' +
                    '<button type="button" class="btn btn-sm js-cs-da-remove" data-id="' + esc(p.id) + '" data-rejected="1">删除</button>';
            } else if (pending) {
                actions += '<span class="chip sm">待审核</span>';
            } else if (caItem && CAUI) {
                /* 平台下架期间只能查看和申诉类操作，不能编辑、置顶、上架、移除（4.5 第 2 条） */
                actions += CAUI.actionButtons(caItem, function (a) { return 'btn btn-sm' + (a.primary ? ' btn-primary' : ''); });
            } else {
                actions += '<button type="button" class="btn btn-sm js-cs-da-edit" data-id="' + esc(p.id) + '">编辑</button>' +
                    '<button type="button" class="btn btn-sm js-cs-da-pin" data-id="' + esc(p.id) + '">' + (p.pinned ? '取消置顶' : '置顶') + '</button>';
                if (p.status === 'listed' || p.status === 'sold_out') {
                    actions += '<button type="button" class="btn btn-sm js-cs-da-delist" data-id="' + esc(p.id) + '">下架</button>';
                } else if (delisted) {
                    if (p.forceDelisted) {
                        actions += '<span class="chip sm">平台下架</span>';
                    } else {
                        actions += '<button type="button" class="btn btn-sm btn-primary js-cs-da-relist" data-id="' + esc(p.id) + '">上架</button>';
                        actions += '<button type="button" class="btn btn-sm js-cs-da-remove" data-id="' + esc(p.id) + '">移除</button>';
                    }
                } else {
                    actions += '<span class="chip sm">' + esc(Store.statusLabel(p.status)) + '</span>';
                }
            }
            foot = '<div class="cs-card-foot">' + actions + '</div>';
        } else if (preview) {
            foot = '<div class="cs-card-foot">' +
                '<button type="button" class="btn btn-sm js-cs-da-view" data-id="' + esc(p.id) + '">详情</button>' +
                '<button type="button" class="btn btn-sm" disabled>预览不可购</button></div>';
        } else if (owned) {
            foot = '<div class="cs-card-foot"><button type="button" class="btn btn-sm js-cs-da-view" data-id="' + esc(p.id) + '">查看</button>' +
                '<button type="button" class="btn btn-primary btn-sm" disabled>已购买</button></div>';
        } else if (soldout) {
            foot = '<div class="cs-card-foot"><button type="button" class="btn btn-sm js-cs-da-view" data-id="' + esc(p.id) + '">查看</button>' +
                '<button type="button" class="btn btn-sm" disabled>已售罄</button></div>';
        } else {
            foot = '<div class="cs-card-foot">' +
                '<button type="button" class="btn btn-sm js-cs-da-view" data-id="' + esc(p.id) + '">详情</button>' +
                '<button type="button" class="btn btn-primary btn-sm js-cs-da-buy" data-id="' + esc(p.id) + '"' +
                (canBuy ? '' : ' disabled') + '>购买 · ' + Number(p.priceUsdt).toFixed(2) + ' USDT</button></div>';
        }

        return (
            '<article class="cs-card' + (delisted ? ' is-delisted' : '') + (caItem ? ' is-force' : '') + (rejected ? ' is-rejected' : '') + (pending ? ' is-pending' : '') + '" data-kind="digital" data-id="' + esc(p.id) + '">' +
            '<div class="cover js-cs-da-view" data-id="' + esc(p.id) + '" role="button" tabindex="0">' + badge +
            '<img src="' + esc(p.coverUrl) + '" alt="" loading="lazy"></div>' +
            '<div class="body">' +
            '<div class="type">' + esc(type) +
            (manage ? ' · ' + esc(p.id) : '') +
            (delisted ? (caItem ? ' · 平台下架' : ' · 已下架') : '') +
            (rejected ? ' · 已驳回' : '') +
            (pending ? ' · 审核中' : '') + '</div>' +
            '<h3 class="js-cs-da-view" data-id="' + esc(p.id) + '" style="cursor:pointer">' + esc(p.title) + '</h3>' +
            '<div class="meta"><span class="price">' + Number(p.priceUsdt).toFixed(2) + ' USDT</span></div>' +
            (supply === null ? '' : '<div class="supply">' + esc(supply) + '</div>') +
            rejectBanner +
            foot +
            '</div></article>'
        );
    }

    function affiliateCard(item, manage) {
        var p = item.product;
        if (!p) return '';
        var Catalog = global.AffiliateCatalogStore;
        var cat = Catalog ? Catalog.categoryName(p.categoryId) : p.categoryId;
        var rate = Math.round((p.commissionRate || 0) * 1000) / 10;
        var preview = isPreviewMode();
        var foot;
        if (manage) {
            foot = '<div class="cs-card-foot">' +
                '<button type="button" class="btn btn-sm js-cs-af-pin" data-id="' + esc(p.id) + '">' + (item.pinned ? '取消置顶' : '置顶') + '</button>' +
                '<button type="button" class="btn btn-sm js-cs-af-remove" data-id="' + esc(p.id) + '">移除</button></div>';
        } else if (preview && isSelfShowcase()) {
            foot = '<div class="cs-card-foot"><button type="button" class="btn btn-sm" disabled>预览不可购</button></div>';
        } else {
            foot = '<div class="cs-card-foot"><button type="button" class="btn btn-primary btn-sm js-cs-af-buy" data-id="' + esc(p.id) + '">去购买</button></div>';
        }

        return (
            '<article class="cs-card" data-kind="affiliate" data-id="' + esc(p.id) + '">' +
            '<div class="cover">' +
            '<span class="badge">' + esc(cat) + '</span>' +
            (item.pinned ? '<span class="badge pin">置顶</span>' : '') +
            '<img src="' + esc(p.imageUrl) + '" alt="" loading="lazy"></div>' +
            '<div class="body">' +
            '<div class="type">实体选品 · 佣金 ' + rate + '%</div>' +
            '<h3>' + esc(p.title) + '</h3>' +
            '<div class="meta"><span class="price green">' + esc(p.priceDisplay) + '</span></div>' +
            '<div class="supply">' + (manage ? '推广商品 · 可置顶或移除' : '外跳第三方完成支付与履约') + '</div>' +
            foot +
            '</div></article>'
        );
    }

    function reload() {
        init(true);
    }

    function openDaDetail(id) {
        var Modal = global.DigitalAssetCommerceModal;
        if (!Modal) return;
        Modal.openDetail(id, {
            ownerView: isManageMode(),
            preview: isPreviewMode() && isSelfShowcase(),
            asVisitor: isVisitorChrome() && !isPreviewMode(),
            onDone: reload
        });
    }

    function bindActions(root, cid) {
        var Modal = global.DigitalAssetCommerceModal;
        qsa('.js-cs-da-buy', root).forEach(function (btn) {
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                if (!Modal) return toast('支付模块未加载', true);
                Modal.openPurchase(btn.getAttribute('data-id'), {
                    preview: isPreviewMode() && isSelfShowcase(),
                    asVisitor: isVisitorChrome() && !isPreviewMode(),
                    onDone: reload
                });
            });
        });
        qsa('.js-cs-da-view', root).forEach(function (el) {
            el.addEventListener('click', function (e) {
                e.stopPropagation();
                openDaDetail(el.getAttribute('data-id'));
            });
            el.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openDaDetail(el.getAttribute('data-id'));
                }
            });
        });
        qsa('.js-cs-da-edit', root).forEach(function (btn) {
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                if (!Modal) return;
                Modal.openDetail(btn.getAttribute('data-id'), {
                    ownerView: true,
                    onDone: reload
                });
                // 打开后自动进入编辑：短延迟等 DOM
                setTimeout(function () {
                    var editBtn = document.querySelector('#daCmDetailBody [data-da-act="edit"]');
                    if (editBtn) editBtn.click();
                }, 50);
            });
        });
        qsa('.js-cs-da-pin', root).forEach(function (btn) {
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                var res = global.DigitalAssetsStore.togglePin(btn.getAttribute('data-id'));
                if (!res.ok) return toast(res.error || '操作失败', true);
                toast(res.pinned ? '已置顶（数字商品仅可置顶 1 个）' : '已取消置顶');
                reload();
            });
        });
        qsa('.js-cs-da-delist', root).forEach(function (btn) {
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                var id = btn.getAttribute('data-id');
                var p = global.DigitalAssetsStore.getById(id);
                confirmAct({
                    title: '确认下架',
                    message: '确定下架「' + (p && p.title || '该商品') + '」吗？下架后新访客不可购买；已进入支付确认的用户仍可完成当前订单。',
                    okText: '确认下架',
                    danger: true,
                    onConfirm: function () {
                        global.DigitalAssetsStore.delist(id);
                        toast('已下架');
                        reload();
                    }
                });
            });
        });
        qsa('.js-cs-da-relist', root).forEach(function (btn) {
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                var id = btn.getAttribute('data-id');
                var p = global.DigitalAssetsStore.relist(id);
                var blocked = global.DigitalAssetsStore.creatorRelistBlocked(global.DigitalAssetsStore.getById(id));
                if (!p) return toast(blocked || '上架失败', true);
                toast(p.status === 'sold_out' ? '已恢复展示（售罄）' : '已重新上架');
                reload();
            });
        });
        qsa('.js-cs-da-resubmit', root).forEach(function (btn) {
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                var id = btn.getAttribute('data-id');
                var p = global.DigitalAssetsStore.submitForReview(id);
                if (!p) return toast('提交失败', true);
                toast('已重新提交审核');
                reload();
            });
        });
        qsa('.js-cs-da-remove', root).forEach(function (btn) {
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                var id = btn.getAttribute('data-id');
                var p = global.DigitalAssetsStore.getById(id);
                var isRejected = btn.getAttribute('data-rejected') === '1' || (p && p.status === 'rejected');
                confirmAct({
                    title: isRejected ? '删除商品' : '移除橱窗',
                    message: isRejected
                        ? '确定删除被驳回的「' + (p && p.title || '该商品') + '」吗？删除后将从橱窗列表中移除，不可恢复。'
                        : '确定将「' + (p && p.title || '该商品') + '」从橱窗移除吗？移除后不再出现在橱窗列表中。',
                    okText: isRejected ? '确认删除' : '确认移除',
                    danger: true,
                    onConfirm: function () {
                        var res = global.DigitalAssetsStore.removeFromShowcase(id);
                        if (!res.ok) return toast(res.error || (isRejected ? '删除失败' : '移除失败'), true);
                        toast(isRejected ? '已删除' : '已从橱窗移除');
                        reload();
                    }
                });
            });
        });
        qsa('.js-cs-af-buy', root).forEach(function (btn) {
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                if (isPreviewMode() && isSelfShowcase()) {
                    toast('预览模式不可购买', true);
                    return;
                }
                if (global.AffiliateCommercePages) {
                    global.AffiliateCommercePages.openExternal(btn.getAttribute('data-id'), 'creator_showcase');
                    setTimeout(reload, 500);
                }
            });
        });
        qsa('.js-cs-af-pin', root).forEach(function (btn) {
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                var res = global.AffiliateShowcaseStore.togglePin(btn.getAttribute('data-id'), cid);
                if (!res.ok) return toast(res.error || '操作失败', true);
                toast(res.pinned ? '已置顶（实体选品仅可置顶 1 个）' : '已取消置顶');
                reload();
            });
        });
        qsa('.js-cs-af-remove', root).forEach(function (btn) {
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                var id = btn.getAttribute('data-id');
                confirmAct({
                    title: '移除选品',
                    message: '确定从橱窗移除该实体选品吗？移除后可在选品库重新加入。',
                    okText: '确认移除',
                    danger: true,
                    onConfirm: function () {
                        global.AffiliateShowcaseStore.removeFromShowcase(id, cid);
                        toast('已从橱窗移除');
                        reload();
                    }
                });
            });
        });
    }

    function renderPanel(cid, manage) {
        var root = qs('#csPanelRoot');
        if (!root) return;
        var dig = digitalList(cid);
        var digCnt = qs('#csTabDigCnt');
        if (digCnt) digCnt.textContent = String(dig.length);
        activeTab = 'digital';
        root.innerHTML = dig.length
            ? '<div class="cs-grid">' + dig.map(function (p) { return digitalCard(p, manage); }).join('') + '</div>'
            : '<div class="cs-empty">暂无数字商品' + (manage ? ' · 点击上方「创建数字商品」发布' : '') + '</div>';
        bindActions(root, cid);
    }

    function syncChrome(manage, name) {
        var heroTitle = qs('#csHeroTitle');
        var ownerBar = qs('#csOwnerBar');
        var stats = qs('#csStats');
        var headerTitle = qs('#csHeaderTitle');
        var preview = isPreviewMode();

        if (heroTitle) {
            heroTitle.textContent = name + ' · 创作者橱窗';
        }
        if (headerTitle) {
            headerTitle.textContent = name + ' · 橱窗' + (preview ? '（预览）' : '');
        }

        if (ownerBar) {
            ownerBar.hidden = !manage;
            ownerBar.style.display = manage ? 'flex' : 'none';
        }
        if (stats) {
            stats.hidden = !manage;
            stats.style.display = manage ? '' : 'none';
        }

        var backBtn = qs('#csBackProfile');
        if (backBtn) {
            var from = param('from');
            var backHref = 'profile.html';
            if (manage && from === 'catalog') backHref = 'affiliate-catalog.html';
            else if (manage || (preview && isSelfShowcase())) backHref = 'profile.html';
            else backHref = 'creator-profile.html';
            backBtn.onclick = function () { location.href = backHref; };
            backBtn.innerHTML = '<i class="fa-solid fa-arrow-left"></i> 返回';
        }

        var banner = qs('#csPreviewBanner');
        if (preview && isSelfShowcase()) {
            if (!banner) {
                banner = document.createElement('div');
                banner.id = 'csPreviewBanner';
                banner.className = 'cs-preview-banner';
                var main = qs('.app-main');
                var tabs = qs('#csTabs');
                if (main && tabs) main.insertBefore(banner, tabs);
            }
            banner.hidden = false;
            banner.innerHTML = '<i class="fa-solid fa-eye"></i> 正在预览访客视角 · 不可真实购买 · <button type="button" class="btn btn-sm btn-primary" id="csExitPreview">返回管理</button>';
            var exit = qs('#csExitPreview');
            if (exit && !exit._bound) {
                exit._bound = true;
                exit.addEventListener('click', function () {
                    var q = new URLSearchParams();
                    q.set('owner', '1');
                    q.set('name', creatorName());
                    if (activeTab === 'affiliate') q.set('tab', 'affiliate');
                    location.href = 'creator-showcase.html?' + q.toString();
                });
            }
        } else if (banner) {
            banner.hidden = true;
        }
    }

    function applyTabFromQuery() {
        // 实体选品暂未开放：强制数字商品
        activeTab = 'digital';
        qsa('#csTabs .tt[data-cs-tab], #csTabs .chip[data-cs-tab]').forEach(function (c) {
            var on = c.getAttribute('data-cs-tab') === 'digital';
            c.classList.toggle('active', on);
            c.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        try {
            var u = new URL(location.href);
            if (u.searchParams.get('tab') === 'affiliate' || u.searchParams.get('tab') === 'aff' || u.searchParams.get('tab') === 'physical') {
                u.searchParams.delete('tab');
                history.replaceState(null, '', u.pathname + u.search + u.hash);
            }
        } catch (e) { /* ignore */ }
    }

    function syncTabInUrl() {
        try {
            var u = new URL(location.href);
            if (activeTab === 'affiliate') u.searchParams.set('tab', 'affiliate');
            else u.searchParams.delete('tab');
            history.replaceState(null, '', u.pathname + u.search + u.hash);
        } catch (e) { /* ignore */ }
    }

    function bindTabs() {
        qsa('#csTabs .tt[data-cs-tab], #csTabs .chip[data-cs-tab]').forEach(function (chip) {
            chip.addEventListener('click', function () {
                activeTab = chip.getAttribute('data-cs-tab') || 'digital';
                qsa('#csTabs .tt[data-cs-tab], #csTabs .chip[data-cs-tab]').forEach(function (c) {
                    c.classList.toggle('active', c === chip);
                    c.setAttribute('aria-selected', c === chip ? 'true' : 'false');
                });
                syncTabInUrl();
                renderPanel(creatorId(), isManageMode());
            });
        });
    }

    function init(skipToast) {
        var manage = isManageMode();
        var cid = creatorId();
        var name = creatorName();
        // 仅首次进入读 URL Tab；reload（如下架后）保持当前数字资产 / 实体选品 Tab
        if (!skipToast) applyTabFromQuery();
        syncChrome(manage, name);
        if (manage) renderStats(qs('#csStats'), cid);
        renderPanel(cid, manage);

        var tabs = qs('#csTabs');
        if (tabs && !tabs._bound) {
            tabs._bound = true;
            bindTabs();
        }
        var createDigBtn = qs('#csCreateDigitalBtn');
        if (createDigBtn && !createDigBtn._bound) {
            createDigBtn._bound = true;
            createDigBtn.addEventListener('click', function () {
                location.href = 'create-digital-asset.html?from=showcase';
            });
        }
        if (!skipToast && manage && param('from') === 'catalog') {
            toast('实体选品暂未开放 · 已进入数字商品橱窗');
        }

        if (!init._purchaseBound) {
            init._purchaseBound = true;
            global.addEventListener('fl-digital-purchase', function () { init(true); });
            global.addEventListener('fl-digital-refund', function () { init(true); });
            /* 申诉提交 / 后台处理后刷新卡片；?appeal=<商品 id> 打开申诉表单（通知「去申诉」） */
            global.addEventListener('fl-content-appeal-change', function () { init(true); });
            var appealId = param('appeal');
            if (manage && appealId && global.FL_ContentAppealUI && global.FL_ContentAppeal) {
                var caIt = global.FL_ContentAppeal.get(appealId);
                if (caIt && caIt.stage === 'forced_off' && !caIt.appeal) {
                    setTimeout(function () { global.FL_ContentAppealUI.openForm(appealId); }, 80);
                } else if (caIt) {
                    toast(caIt.stage === 'off_appeal' ? '该商品的申诉正在处理中'
                        : caIt.stage === 'restored' ? '商品已恢复上架' : '该商品已申诉过，可在「我的申诉」查看');
                }
            }
        }

        var openId = param('open');
        if (openId && global.DigitalAssetCommerceModal && !init._opened) {
            init._opened = true;
            openDaDetail(openId);
        }
    }

    global.CreatorShowcasePage = {
        init: init,
        isOwnerMode: isOwnerMode,
        isManageMode: isManageMode,
        creatorId: creatorId,
        creatorName: creatorName
    };
})(typeof window !== 'undefined' ? window : this);
