/**
 * 我的主页「作品 › 下架」里的平台下架作品（docs/content-appeal-requirements.md 4.3、4.4、3.4、3.5）。
 * Web pages-web/profile.html 与 H5 pages/profile.html 共用。
 * 「下架」是一个网格：顶部提示条（只写总数 +「申诉记录」）占满一行；平台下架的作品排在前面，自己下架的在后面，
 * 两类卡片同一形状（封面、标题、状态行、按钮），平台下架的封面压暗并带「平台下架」角标，状态行是状态胶囊 + 主按钮。
 * 下架原因、处理说明在只读详情里（点卡片打开，UI.statusBlock）。
 * 申诉通过的作品回到「已发布」，标题下显示「已恢复上架」7 天。
 * 地址参数：?works=unlisted 落在「下架」；?view=<id> 打开平台下架作品的只读详情（Web）；
 * 依赖：content-appeal-store.js、content-appeal-ui.js、本页的 profile-works(-h5).js（FL_ProfileWorks）。
 */
(function (global) {
    var S = global.FL_ContentAppeal;
    var UI = global.FL_ContentAppealUI;
    var PW = global.FL_ProfileWorks;
    var gridU = document.getElementById('worksGridUnlisted');
    var gridP = document.getElementById('worksGridPublished');
    if (!S || !UI || !PW || !gridU) return;
    var isH5 = UI.isH5;
    var esc = UI.esc;
    var RESTORED_DAYS = 7;
    var rendering = false;

    /** 平台下架作品卡（4.4）：与自己下架的作品卡同一形状 */
    function platformCard(it) {
        var st = S.status(it);
        var lock = S.lockedReason(it);
        var art = document.createElement('article');
        art.className = 'work-card is-platform is-' + st.key;
        art.setAttribute('data-ca-item', it.id);
        art.setAttribute('data-work-id', 'ca-' + it.id);
        art.setAttribute('data-published-at', it.publishedAt || it.removedAt);
        art.setAttribute('tabindex', '0');
        art.setAttribute('aria-label', it.title + '，平台下架，' + S.STAGE_LABEL[st.key] + '，打开查看下架原因');
        var main = UI.actionButtons(it, function (a) { return 'ca-go' + (a.primary ? ' is-primary' : ''); }, false);
        var del = ' data-ca-do="delete" aria-disabled="' + (lock ? 'true' : 'false') + '" title="' + (lock || '删除') + '"';
        var acts = isH5
            ? '<div class="work-actions work-actions--unlisted">' +
              '<button type="button" class="work-act accent" data-ca-do="stats" aria-label="数据看板" title="数据看板"><i class="fa-solid fa-chart-line" aria-hidden="true"></i></button>' +
              '<button type="button" class="work-act danger-solid' + (lock ? ' is-disabled' : '') + '"' + del + ' aria-label="删除"><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button></div>'
            : '';
        art.innerHTML =
            '<div class="work-thumb" style="background-image:url(\'' + esc(it.cover) + '\')">' +
            '<span class="ca-thumb-dim" aria-hidden="true"></span>' +
            '<span class="ca-platform-badge"><i class="fa-solid fa-ban" aria-hidden="true"></i> 平台下架</span>' +
            '<div class="thumb-meta"><span><i class="fa-solid fa-heart"></i> ' + esc(it.likes || '0') + '</span>' +
            '<span><i class="fa-regular fa-comment"></i> ' + esc(it.comments || '0') + '</span></div>' + acts + '</div>' +
            '<div class="work-body"><h4 class="work-title">' + esc(it.title) + '</h4>' +
            '<div class="ca-card-bar">' + UI.pill(it) + (isH5 ? main : '<span class="ca-card-time">' + esc(st.time) + '</span>') + '</div></div>' +
            (isH5 ? '' :
                '<div class="work-actions work-actions--unlisted">' +
                '<button type="button" class="work-act" data-ca-do="stats"><i class="fa-solid fa-chart-line" aria-hidden="true"></i> 数据看板</button>' +
                '<button type="button" class="work-act danger-solid' + (lock ? ' is-disabled' : '') + '"' + del + '><i class="fa-regular fa-trash-can" aria-hidden="true"></i> 删除</button>' +
                UI.actionButtons(it, function (a) { return 'work-act ca-main' + (a.primary ? ' is-primary' : ''); }) +
                '</div>');
        return art;
    }

    function noticeHtml(list) {
        return '<i class="fa-solid fa-ban" aria-hidden="true"></i>' +
            '<div class="tx"><b>' + list.length + ' 个作品被平台下架</b></div>' +
            '<a href="' + UI.recordHref('') + '">申诉记录 <i class="fa-solid fa-chevron-right" aria-hidden="true"></i></a>';
    }

    /** 申诉通过的作品：按本端「已发布」作品卡输出，交给 profile-works 绑定（置顶、下架、数据看板都可用） */
    function restoredCard(it) {
        var art = document.createElement('article');
        art.className = 'work-card';
        art.setAttribute('data-ca-item', it.id);
        art.setAttribute('data-work-id', 'ca-' + it.id);
        art.setAttribute('data-published-at', it.publishedAt || it.removedAt);
        var acts = isH5
            ? '<button type="button" class="work-act" data-act="pin" aria-label="置顶" title="置顶"><i class="fa-solid fa-thumbtack" aria-hidden="true"></i></button>' +
              '<button type="button" class="work-act danger" data-act="takedown" aria-label="下架" title="下架"><i class="fa-solid fa-eye-slash" aria-hidden="true"></i></button>'
            : '<button type="button" class="work-act" data-act="pin"><i class="fa-solid fa-thumbtack"></i> 置顶</button>' +
              '<button type="button" class="work-act danger" data-act="takedown"><i class="fa-solid fa-eye-slash"></i> 下架</button>';
        var fresh = it.restoredAt && (Date.now() - Date.parse(it.restoredAt) < RESTORED_DAYS * 86400000);
        art.innerHTML =
            '<span class="work-pin-badge"><i class="fa-solid fa-thumbtack"></i> 置顶</span>' +
            '<div class="work-thumb" style="background-image:url(\'' + esc(it.cover) + '\')">' +
            '<div class="thumb-meta"><span><i class="fa-solid fa-heart"></i> ' + esc(it.likes || '0') + '</span>' +
            '<span><i class="fa-regular fa-comment"></i> ' + esc(it.comments || '0') + '</span></div></div>' +
            '<div class="work-body"><h4 class="work-title">' + esc(it.title) + '</h4>' +
            (fresh ? '<div class="ca-card-status">' + UI.pill('restored') + '</div>' : '') +
            '<time class="work-time" data-published-at="' + esc(it.publishedAt) + '">—</time></div>' +
            '<div class="work-actions">' + acts + '</div>';
        return art;
    }

    /** 一个网格（4.3）：提示条在最前，平台下架的作品在自己下架的作品前面 */
    function syncLayout() {
        var bar = gridU.querySelector(':scope > .ca-works-notice');
        var cards = gridU.querySelectorAll(':scope > .work-card.is-platform');
        var anchor = bar ? bar.nextElementSibling : gridU.firstElementChild;
        if (bar && gridU.firstElementChild !== bar) gridU.insertBefore(bar, gridU.firstElementChild);
        anchor = bar ? bar.nextElementSibling : gridU.firstElementChild;
        Array.prototype.forEach.call(cards, function (c) {
            if (c !== anchor) gridU.insertBefore(c, anchor);
            anchor = c.nextElementSibling;
        });
    }

    function render() {
        if (rendering) return;
        rendering = true;
        UI.injectStyle();
        gridU.querySelectorAll(':scope > .ca-works-notice, :scope > .work-card.is-platform').forEach(function (n) { n.remove(); });
        var list = S.removed('work');
        if (list.length) {
            var bar = document.createElement('div');
            bar.className = 'ca-works-notice';
            bar.setAttribute('role', 'status');
            bar.innerHTML = noticeHtml(list);
            gridU.insertBefore(bar, gridU.firstChild);
            var after = bar.nextSibling;
            list.forEach(function (it) { gridU.insertBefore(platformCard(it), after); });
        }
        syncLayout();
        if (gridP) {
            S.load().items.forEach(function (it) {
                if (it.kind !== 'work' || it.stage !== 'restored' || it.deleted) return;
                if (document.querySelector('[data-ca-item="' + it.id + '"]')) return;
                var card = restoredCard(it);
                gridP.appendChild(card);
                PW.bindCard(card);
            });
            PW.sortPinnedFirst();
        }
        PW.updateCounts();
        PW.refreshTimeLabels();
        rendering = false;
    }

    /** 自己下架的作品会被 prepend 到网格最前：保持提示条和平台下架的作品在前 */
    if (global.MutationObserver) {
        new MutationObserver(function () {
            if (rendering) return;
            rendering = true;
            syncLayout();
            rendering = false;
        }).observe(gridU, { childList: true });
    }

    gridU.addEventListener('click', function (e) {
        var card = e.target.closest('.work-card.is-platform');
        if (!card) return;
        var id = card.getAttribute('data-ca-item');
        var it = S.get(id);
        if (!it) return;
        var doBtn = e.target.closest('[data-ca-do]');
        if (doBtn) {
            e.stopPropagation();
            var what = doBtn.getAttribute('data-ca-do');
            if (what === 'stats') PW.openAnalytics(card);
            if (what === 'delete') {
                var lock = S.lockedReason(it);
                if (lock) return UI.toast(lock);
                PW.askDelete(card, function () { S.remove(id); render(); });
            }
            return;
        }
        if (e.target.closest('[data-ca-act]')) return;
        UI.openReadOnly(id, 'profile.html?works=unlisted');
    });
    gridU.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' || !e.target.classList || !e.target.classList.contains('is-platform')) return;
        UI.openReadOnly(e.target.getAttribute('data-ca-item'), 'profile.html?works=unlisted');
    });

    global.addEventListener('fl-content-appeal-change', render);
    render();

    var q = new URLSearchParams(location.search);
    if (q.get('works') === 'unlisted') PW.setWorksFilter('unlisted');
    var viewId = q.get('view');
    if (viewId && !isH5 && S.get(viewId)) setTimeout(function () { UI.openReadOnly(viewId); }, 60);
})(typeof window !== 'undefined' ? window : this);
