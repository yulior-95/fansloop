/**
 * 通知中心 · 分类 Tab 筛选 / 未读计数 / 打赏事件同步
 * 标签与归属见 docs/notification-preferences-optimization.md 第五节；条目由 notification-center-data.js 渲染。
 */
(function () {
    // 没写 data-nf-type 的条目按图标底色归类（兜底）
    var typeMap = {
        't-tip': 'income',
        't-comment': 'comment',
        't-mention': 'comment',
        't-like': 'like',
        't-follow': 'follow',
        't-sub': 'subscription',
        't-system': 'system',
        't-security': 'system',
        't-service': 'system',
        't-ad': 'system',
        't-live': 'live',
        't-preview': 'live',
        't-expiry': 'subscription',
        't-review': 'review'
    };
    var filterHost = document.getElementById('nfFilter');
    if (!filterHost) return;

    var allItems = [];

    function refreshItems() {
        allItems = Array.prototype.slice.call(document.querySelectorAll('.nf-list .nf-item'));
    }

    refreshItems();

    function actorLabel(role) {
        var key = role === 'creator' ? 'role_creator'
            : role === 'subscriber' ? 'role_subscriber'
            : role === 'platform' ? 'role_platform' : 'role_member';
        if (window.FLI18n && window.FLI18n.t) {
            var localized = window.FLI18n.t(window.FLI18n.getLangCode(), key);
            if (localized) return localized;
        }
        return role === 'creator' ? '创作者'
            : role === 'subscriber' ? '订阅者'
            : role === 'platform' ? '平台' : '用户';
    }

    function applyActorTags() {
        allItems.forEach(function (item) {
            var role = item.getAttribute('data-actor-role');
            if (!role) return;
            var name = item.querySelector('.nf-text b');
            if (!name || (name.nextElementSibling && name.nextElementSibling.classList.contains('nf-actor-tag'))) return;
            var tag = document.createElement('span');
            tag.className = 'nf-actor-tag ' + role;
            tag.textContent = actorLabel(role);
            name.insertAdjacentElement('afterend', tag);
        });
    }

    function resolveType(item) {
        var explicit = item.getAttribute('data-nf-type');
        if (explicit) return explicit;
        var ic = item.querySelector('.nf-ic');
        if (!ic) return 'system';
        var key;
        for (key in typeMap) {
            if (ic.classList.contains(key)) return typeMap[key];
        }
        return 'system';
    }

    // 每个标签显示该分类的未读数，为 0 时不显示
    function updateTypeCounts() {
        filterHost.querySelectorAll('.cnt[data-cnt-for]').forEach(function (cnt) {
            var tab = cnt.getAttribute('data-cnt-for');
            var n = allItems.filter(function (item) {
                return item.classList.contains('unread') && resolveType(item) === tab;
            }).length;
            cnt.textContent = String(n);
            cnt.hidden = n === 0;
        });
    }

    function updateUnreadCount() {
        var unread = allItems.filter(function (x) { return x.classList.contains('unread'); }).length;
        var bulk = document.getElementById('nfBulkUnreadCount');
        if (bulk) bulk.textContent = String(unread);
        updateTypeCounts();
        if (window.FL_setSidebarUnread) {
            window.FL_setSidebarUnread('notifications', unread);
        } else {
            try {
                if (unread > 0) localStorage.setItem('fl_nf_unread_count', String(unread));
                else localStorage.removeItem('fl_nf_unread_count');
            } catch (e) { /* ignore */ }
            window.dispatchEvent(new CustomEvent('fl-nf-unread-changed'));
        }
    }

    // 打赏角标统一为「打赏」，不区分来源（2026-12-12 第三轮意见）
    function tipContextLabel() { return '打赏'; }

    function appendTipEvent(event) {
        if (!event || !event.id || !event.amount) return null;
        if (document.querySelector('.nf-item[data-tip-event-id="' + event.id + '"]')) return null;
        var day = document.querySelector('.nf-day[data-day="today"]');
        if (!day) return null;
        var item = document.createElement('div');
        item.className = 'nf-item unread';
        item.setAttribute('data-nf-type', 'income');
        item.setAttribute('data-nf-badge', tipContextLabel(event.context));
        item.setAttribute('data-tip-event-id', event.id);
        if (event.context === 'profile') item.setAttribute('data-nf-tip-context', 'profile');
        var icon = document.createElement('div');
        icon.className = 'nf-ic t-tip';
        icon.innerHTML = '<i class="fa-solid fa-gift"></i>';
        var body = document.createElement('div');
        body.className = 'nf-body';
        var text = document.createElement('div');
        text.className = 'nf-text';
        var sender = document.createElement('b');
        sender.textContent = event.sender || '匿名用户';
        var amount = document.createElement('span');
        amount.className = 'amt';
        amount.textContent = '+' + window.FLTipEvents.formatAmount(event.amount) + ' USDT';
        text.append(sender, document.createTextNode(' 给你打赏了 '), amount, document.createTextNode('「' + (event.gift || '心意') + '」'));
        var meta = document.createElement('div');
        meta.className = 'nf-meta';
        meta.innerHTML = '<span><i class="fa-regular fa-clock"></i> 刚刚</span><span class="dot"></span><span class="nfc-badge">' + tipContextLabel(event.context) + '</span>';
        var act = document.createElement('div');
        act.className = 'nf-act';
        act.innerHTML = '<button type="button" class="primary"><i class="fa-solid fa-heart"></i> 感谢</button><button type="button">查看动态</button>';
        body.append(text, meta, act);
        item.append(icon, body);
        day.parentNode.insertBefore(item, day.nextSibling);
        item.addEventListener('click', function () {
            if (!item.classList.contains('unread')) return;
            item.classList.remove('unread');
            updateUnreadCount();
        });
        return item;
    }

    function syncTipEvents() {
        if (!window.FLTipEvents) return;
        window.FLTipEvents.getAll().forEach(appendTipEvent);
        var total = document.getElementById('nfTipTotal');
        if (total) {
            var base = Number(total.getAttribute('data-base-tips') || 0);
            var extra = window.FLTipEvents.getAll().reduce(function (sum, event) {
                return sum + (Number(event.amount) || 0);
            }, 0);
            total.textContent = (base + extra).toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' USDT';
        }
        refreshItems();
        applyActorTags();
        updateTypeCounts();
        updateUnreadCount();
    }

    var currentTab = 'all';
    // 「仅看未读」：分类标签下提示条右侧的复选框，和当前分类叠加筛选（替代原「未读」标签）
    var onlyUnread = false;
    var onlyBtn = document.getElementById('nfOnlyUnread');

    function setOnlyUnread(on) {
        onlyUnread = !!on;
        if (onlyBtn) {
            onlyBtn.setAttribute('aria-checked', onlyUnread ? 'true' : 'false');
            onlyBtn.classList.toggle('on', onlyUnread);
            // Web 端 web-icons.js 会把 <i> 换成 Lucide 线框图标；加 data-fl-icon-skip 保留 Font Awesome，
            // 勾选时是和 H5 一样的紫色实心复选框。每次换一个新的 <i>，兼容已被转换成 svg 的旧节点
            var old = onlyBtn.querySelector('i, svg');
            var ic = document.createElement('i');
            ic.setAttribute('data-fl-icon-skip', '1');
            ic.className = onlyUnread ? 'fa-solid fa-square-check' : 'fa-regular fa-square';
            if (old) onlyBtn.replaceChild(ic, old); else onlyBtn.insertBefore(ic, onlyBtn.firstChild);
        }
        applyTab(currentTab);
    }

    function applyTab(tab) {
        tab = (window.FLNotifyCatalog && window.FLNotifyCatalog.TAB_ALIAS[tab]) || tab;
        currentTab = tab;
        filterHost.querySelectorAll('.ck').forEach(function (ck) {
            ck.classList.toggle('active', ck.getAttribute('data-tab') === tab);
        });
        var shown = 0;
        allItems.forEach(function (item) {
            var type = resolveType(item);
            var show = (tab === 'all' || type === tab) && (!onlyUnread || item.classList.contains('unread'));
            item.style.display = show ? '' : 'none';
            if (show) shown++;
        });
        // 日期分组下没有可见条目时隐藏分组标题
        document.querySelectorAll('.nf-list .nf-day').forEach(function (day) {
            var has = false;
            var n = day.nextElementSibling;
            while (n && !n.classList.contains('nf-day')) {
                if (n.classList.contains('nf-item') && n.style.display !== 'none') { has = true; break; }
                n = n.nextElementSibling;
            }
            day.style.display = has ? '' : 'none';
        });
        var list = document.querySelector('.nf-list');
        var empty = document.getElementById('nfEmptyState');
        if (list && !empty) {
            empty = document.createElement('div');
            empty.id = 'nfEmptyState';
            empty.className = 'nfc-empty';
            empty.innerHTML = '<i class="fa-regular fa-bell-slash"></i><span></span>';
            list.appendChild(empty);
        }
        if (empty) {
            empty.style.display = shown ? 'none' : '';
            empty.querySelector('span').textContent = onlyUnread ? '当前分类没有未读通知' : '当前筛选暂无通知';
        }
        var active = filterHost.querySelector('.ck.active');
        if (active && active.scrollIntoView && filterHost.scrollWidth > filterHost.clientWidth) {
            filterHost.scrollLeft = Math.max(0, active.offsetLeft - 16);
        }
    }

    filterHost.addEventListener('click', function (e) {
        var ck = e.target.closest('.ck[data-tab]');
        if (!ck) return;
        applyTab(ck.getAttribute('data-tab'));
    });

    allItems.forEach(function (item) {
        item.addEventListener('click', function () {
            if (!item.classList.contains('unread')) return;
            item.classList.remove('unread');
            updateUnreadCount();
            // 仅看未读时，点开的条目保留在列表里，切换分类或取消勾选后再隐藏，避免点击后条目突然消失
        });
    });

    function markAllRead() {
        refreshItems();
        allItems.forEach(function (x) { x.classList.remove('unread'); });
        updateUnreadCount();
        if (onlyUnread) applyTab(currentTab);
        if (window.FL_nfToast) window.FL_nfToast('已全部标记为已读', 'ok');
    }

    onlyBtn?.addEventListener('click', function (e) {
        e.preventDefault();
        setOnlyUnread(!onlyUnread);
    });
    document.getElementById('btnMarkAllReadTop')?.addEventListener('click', markAllRead);

    // updateUnreadCount 自己也会派发该事件（侧栏脚本未就绪时），用标记避免递归
    var syncingUnread = false;
    window.addEventListener('fl-nf-unread-changed', function () {
        if (syncingUnread) return;
        syncingUnread = true;
        try {
            refreshItems();
            updateUnreadCount();
        } finally {
            syncingUnread = false;
        }
    });

    updateTypeCounts();
    updateUnreadCount();
    syncTipEvents();
    applyActorTags();
    window.addEventListener('fl-tip-sent', syncTipEvents);

    var q = new URLSearchParams(location.search);
    var qTab = q.get('tab') || 'all';
    // 旧地址 ?tab=unread（侧栏「通知」入口）→ 全部 + 勾选仅看未读
    if (qTab === 'unread' || q.get('unread') === '1') onlyUnread = true;
    currentTab = qTab;
    setOnlyUnread(onlyUnread);
    window.addEventListener('fl-notification-focus-unread', function () {
        currentTab = 'all';
        setOnlyUnread(true);
    });

    window.FLNotificationsFilter = { applyTab: applyTab, refresh: refreshItems, setOnlyUnread: setOnlyUnread };
})();
