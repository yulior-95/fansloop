/**
 * 我的主页 · 已购数字作品页签（与 my-digital-assets 同源订单库）
 * Web「我的数字商品」#daProfileOwned · H5「已购」#daProfileOwnedH5
 * 空状态示意：页签顶部的原型演示开关「有商品 / 空状态」，或页面地址带 ?owned=empty。
 * 只影响本页显示，不改订单数据；开关会同步地址参数，从详情页返回时保持所选状态。线上没有这个开关。
 */
(function (global) {
    var ROOT_SEL = '#daProfileOwned, #daProfileOwnedH5';
    var demoEmpty = (function () {
        try { return new URLSearchParams(global.location.search).get('owned') === 'empty'; } catch (e) { return false; }
    })();

    function forceEmpty() {
        return demoEmpty;
    }

    function realCount() {
        try {
            return global.DigitalAssetOrdersStore ? global.DigitalAssetOrdersStore.listEntitlements().length : 0;
        } catch (e) { return 0; }
    }

    function syncDemoQuery() {
        try {
            var u = new URL(global.location.href);
            if (demoEmpty) u.searchParams.set('owned', 'empty');
            else u.searchParams.delete('owned');
            global.history.replaceState(global.history.state, '', u.pathname + u.search + u.hash);
        } catch (e) { /* ignore */ }
    }

    /** 页签顶部的演示开关；样式沿用作品页签的 .works-pane-head / .works-subtabs，Web 旁边放「To 研发」说明 */
    function ensureDemoBar(root, layout) {
        var bar = root.previousElementSibling;
        if (!bar || !bar.hasAttribute('data-owned-demo-bar')) {
            bar = document.createElement('div');
            bar.className = 'works-pane-head da-owned-demo-head';
            bar.setAttribute('data-owned-demo-bar', '');
            var tipId = layout === 'h5' ? 'devOwnedDemoTipH5' : 'devOwnedDemoTip';
            bar.innerHTML =
                '<div class="works-subtabs" role="group" aria-label="原型演示：切换已购状态">' +
                '<button type="button" data-owned-demo="list"><i class="fa-solid fa-box-open"></i> 有商品</button>' +
                '<button type="button" data-owned-demo="empty"><i class="fa-regular fa-images"></i> 空状态</button>' +
                '</div>' +
                '<div class="works-dev-notes">' +
                '<span class="dev-label">原型演示</span>' +
                (layout === 'h5' ? '' :
                    '<span class="dev-glass-wrap dev-glass-wrap--pop-below dev-glass-wrap--align-end">' +
                    '<span class="dev-glass-sphere" tabindex="0" aria-describedby="' + tipId + '">' +
                    '<span class="dev-glass-sphere-shine"></span><span class="dev-glass-sphere-txt">To 研发</span></span>' +
                    '<span class="dev-glass-pop" id="' + tipId + '" role="tooltip">' +
                    '左侧开关只在原型里，用来查看没有购买时的空状态，<strong>线上不做</strong>。' +
                    '空状态：图标 + 「还没有购买数字作品」+ 说明 + 「逛商店」（进 <strong>/digital-store</strong>），规则见我的主页需求说明 5.3。' +
                    '</span></span>') +
                '</div>';
            root.parentNode.insertBefore(bar, root);
            bar.addEventListener('click', function (ev) {
                var btn = ev.target.closest('[data-owned-demo]');
                if (!btn) return;
                var next = btn.getAttribute('data-owned-demo') === 'empty';
                if (next === demoEmpty) return;
                demoEmpty = next;
                syncDemoQuery();
                renderAll();
            });
        }
        // 账号本来就没有已购商品时，两种状态一样，不显示开关
        bar.hidden = realCount() === 0;
        bar.querySelectorAll('[data-owned-demo]').forEach(function (btn) {
            var on = (btn.getAttribute('data-owned-demo') === 'empty') === demoEmpty;
            btn.classList.toggle('active', on);
            btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
    }

    function syncCount() {
        var n = 0;
        try {
            if (global.DigitalAssetOrdersStore && !forceEmpty()) {
                n = global.DigitalAssetOrdersStore.listEntitlements().length;
            }
        } catch (e) { /* ignore */ }
        var el = document.getElementById('profileOwnedCnt');
        // 线上 Web 这个页签始终显示数量（含 0）；H5 为 0 时不显示数量
        if (el) el.textContent = String(n);
        var h5 = document.getElementById('pfOwnedTabCnt');
        if (h5) h5.textContent = n > 0 ? String(n) : '';
    }

    function renderAll() {
        if (!global.DigitalAssetPages || !global.DigitalAssetPages.initMyAssetsPage) return;
        document.querySelectorAll(ROOT_SEL).forEach(function (root) {
            var layout = root.id === 'daProfileOwnedH5' ? 'h5' : 'web';
            ensureDemoBar(root, layout);
            global.DigitalAssetPages.initMyAssetsPage({
                root: root,
                layout: layout,
                hideRefund: true,
                viewFrom: 'profile',
                forceEmpty: forceEmpty()
            });
        });
        syncCount();
    }

    function init() {
        if (!global.DigitalAssetOrdersStore) return;
        renderAll();
        if (init._bound) return;
        init._bound = true;
        global.addEventListener('fl-digital-purchase', renderAll);
        global.addEventListener('fl-digital-refund', renderAll);
        global.addEventListener('fl-digital-after-sales-done', renderAll);
        global.addEventListener('fl-auth-prototype-ready', renderAll);
        global.addEventListener('goodfans-auth-change', renderAll);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    global.ProfileOwnedDigital = { init: init, refresh: renderAll, syncCount: syncCount };
})(typeof window !== 'undefined' ? window : this);
