/**
 * 广告落地半屏（H5 底部半屏 / Web 居中弹窗）· 两端共用
 * 需求：docs/ad-source-landing-spec.md v1.6
 *   §8.4 直播间里的创作者半屏卡片（我的直播间推广 ·「创作者卡片」）
 *   §8.5 数字商品半屏（首页 Banner、信息流 ·「数字商品」）
 * 半屏不跳转：点击时下发的凭证在内存里直接交给关注 / 订阅 / 购买（§7.1），计入这条广告。
 * 依赖：FLAdLanding；购买走现有数字商品下单 DigitalAssetOrdersStore.purchase（缺脚本时按需加载）。
 */
(function (global) {
    'use strict';
    if (global.FLAdSheets) return;

    var ROOT_ID = 'flAdSheet';
    var current = null;

    function L() { return global.FLAdLanding; }
    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function isWeb() { return /\/pages-web\//.test(location.pathname); }
    /**
     * H5 页面在桌面浏览器里只占一块手机大小的区域（body 限宽 375px，直播间还限高 812px）：
     * 弹层跟着 body 的位置和大小，不铺满整个窗口。anchor='bottom' 用于贴底的弹层（直播间广告详情）。
     */
    function fitH5(el, anchor) {
        if (isWeb() || !el) return el;
        var r = document.body.getBoundingClientRect();
        if (r.width && r.width < global.innerWidth - 1) {
            el.style.left = r.left + 'px';
            el.style.width = r.width + 'px';
            el.style.right = 'auto';
        }
        if (r.height && r.bottom < global.innerHeight - 1) {
            var top = Math.max(0, r.top);
            if (anchor === 'bottom') {
                el.style.bottom = (global.innerHeight - r.bottom) + 'px';
            } else {
                el.style.top = top + 'px';
                el.style.height = (r.bottom - top) + 'px';
                el.style.bottom = 'auto';
            }
        }
        return el;
    }
    function toast(msg) {
        var el = document.getElementById('flAdSheetToast');
        if (!el) {
            el = document.createElement('div');
            el.id = 'flAdSheetToast';
            el.className = 'fl-ad-sheet-toast';
            document.body.appendChild(el);
        }
        if (!isWeb()) {
            var r = document.body.getBoundingClientRect();
            if (r.width && r.width < global.innerWidth - 1) el.style.left = (r.left + r.width / 2) + 'px';
        }
        el.textContent = msg;
        el.classList.add('show');
        clearTimeout(el._t);
        el._t = setTimeout(function () { el.classList.remove('show'); }, 2000);
    }
    function money(n) { var v = Math.round(Number(n || 0) * 100) / 100; return v.toFixed(2).replace(/\.00$/, ''); }

    /* 本脚本所在目录 → 站点根，用于按需加载数字商品脚本 */
    function siteBase() {
        var s = document.querySelector('script[src*="ad-landing-sheets.js"]');
        var src = s ? s.src : '';
        return src ? src.replace(/js\/ad-landing-sheets\.js.*$/, '') : '../';
    }
    var commerceReady = null;
    function loadScript(src) {
        return new Promise(function (resolve) {
            var el = document.createElement('script');
            el.src = src;
            el.onload = function () { resolve(true); };
            el.onerror = function () { resolve(false); };
            document.head.appendChild(el);
        });
    }
    /** 购买需要：商品库、商城配置（分账）、用户资产（余额）、订单库 */
    function ensureCommerce() {
        if (commerceReady) return commerceReady;
        var base = siteBase();
        var need = [
            ['DigitalAssetsStore', 'js-web/digital-assets-store.js'],
            ['MallCommerceConfigStore', 'js-web/mall-commerce-config-store.js'],
            ['FLUserAssets', 'js-web/user-assets-store.js'],
            ['DigitalAssetOrdersStore', 'js-web/digital-asset-orders-store.js']
        ];
        commerceReady = need.reduce(function (p, pair) {
            return p.then(function () { return global[pair[0]] ? true : loadScript(base + pair[1]); });
        }, Promise.resolve(true));
        return commerceReady;
    }

    function close() {
        var root = document.getElementById(ROOT_ID);
        if (!root) return;
        root.classList.remove('is-open');
        setTimeout(function () { if (root.parentNode) root.parentNode.removeChild(root); }, 180);
        current = null;
    }

    function open(html, cls) {
        close();
        var root = document.createElement('div');
        root.id = ROOT_ID;
        root.className = 'fl-ad-sheet ' + (isWeb() ? 'is-web' : 'is-h5') + (cls ? ' ' + cls : '');
        root.innerHTML = '<div class="fl-ad-sheet-mask" data-sheet-close></div>' +
            '<div class="fl-ad-sheet-panel" role="dialog" aria-modal="true">' +
            '<span class="fl-ad-sheet-grab" aria-hidden="true"></span>' +
            '<button type="button" class="fl-ad-sheet-x" data-sheet-close aria-label="关闭"><i class="fa-solid fa-xmark"></i></button>' +
            '<div class="fl-ad-sheet-body">' + html + '</div></div>';
        document.body.appendChild(root);
        fitH5(root);
        root.addEventListener('click', function (e) {
            if (e.target.closest('[data-sheet-close]')) { e.preventDefault(); close(); }
        });
        /* H5：下滑关闭（§8.4 第 6 条） */
        var panel = root.querySelector('.fl-ad-sheet-panel');
        var y0 = null;
        panel.addEventListener('touchstart', function (e) { y0 = e.touches[0].clientY; }, { passive: true });
        panel.addEventListener('touchend', function (e) {
            if (y0 != null && e.changedTouches[0].clientY - y0 > 80 && panel.scrollTop <= 0) close();
            y0 = null;
        });
        /* 不用 requestAnimationFrame：页面在后台时不触发，半屏会停在透明态 */
        root.offsetWidth; /* eslint-disable-line no-unused-expressions */
        setTimeout(function () { root.classList.add('is-open'); }, 16);
        return root;
    }

    function issue(ad, placement) {
        try { return L().issueToken(ad.id, placement); } catch (e) { return ''; }
    }

    /* ---------- §8.4 创作者半屏卡片 ---------- */

    var DEMO_FANS = { C880101: '12.8 万', C880102: '8.6 万', C880103: '5.2 万', C880104: '3.9 万', C880105: '2.1 万', C880106: '1.7 万', C880107: '9,820', C880108: '6,410', C880109: '3.4 万', C880110: '4.6 万', C880111: '1.2 万', C880112: '7.3 万', C880113: '2,860' };
    var DEMO_BIO = { C880103: '用镜头记录京都、大阪的街头四季', C880101: '每周五晚开黑上分，车队常驻', C880102: '爵士钢琴即兴，深夜电台陪你', C880109: '摄影 · 旅行 · 城市夜色' };

    function profileHref(c) {
        return 'creator-profile.html?u=' + encodeURIComponent(c.handle);
    }

    function openCreatorCard(ad, opts) {
        opts = opts || {};
        var c = L().creatorOfAd(ad);
        if (!c) { toast('该创作者暂不可查看'); return; }
        var placement = opts.placement || 'live_room';
        var dt = issue(ad, placement);
        current = { ad: ad, dt: dt };
        var works = [1, 2, 3].map(function (i) {
            return '<span class="fl-ad-card-work" style="background-image:url(\'https://picsum.photos/seed/' + encodeURIComponent(c.handle + '-w' + i) + '/240/320\')"></span>';
        }).join('');
        function render() {
            /* 原型示意：可切到「未关注」「已关注未订阅」「已订阅」看三种按钮状态（只改本次演示的显示，不改真实关注、订阅记录） */
            var demo = demoState();
            var followed = demo ? demo !== 'none' : L().isFollowed(c);
            var subbed = demo ? demo === 'sub' : L().isSubscribed(c);
            return '<div class="fl-ad-card">' +
                '<div class="fl-ad-card-hd"><span class="fl-ad-card-av" style="background-image:url(\'' + esc(c.av) + '\')"></span>' +
                '<div><strong>' + esc(c.name) + '</strong><span>@' + esc(c.handle) + ' · ' + esc(c.role) + '</span>' +
                '<span class="fl-ad-card-fans">' + esc(DEMO_FANS[c.id] || '1,024') + ' 粉丝</span></div></div>' +
                '<p class="fl-ad-card-bio">' + esc(DEMO_BIO[c.id] || c.role + '，欢迎来主页看看近期作品') + '</p>' +
                '<div class="fl-ad-card-works">' + works + '</div>' +
                '<div class="fl-ad-card-actions">' +
                '<button type="button" class="fl-ad-btn ' + (followed ? 'is-done' : 'is-ghost') + '" data-card="follow"' + (followed ? ' disabled' : '') + '>' + (followed ? '已关注' : '关注') + '</button>' +
                (c.subEnabled ? '<button type="button" class="fl-ad-btn ' + (subbed ? 'is-done' : 'is-primary') + '" data-card="subscribe"' + (subbed ? ' disabled' : '') + '>' + (subbed ? '已订阅' : '订阅') + '</button>' : '') +
                '</div>' +
                '<a class="fl-ad-card-home" href="' + esc(profileHref(c)) + '"' + (isWeb() ? ' target="_blank" rel="noopener"' : '') + ' data-card="home">进入主页 <i class="fa-solid fa-chevron-right"></i></a>' +
                '<div class="fl-ad-card-proto" role="group" aria-label="原型示意状态"><span>原型示意</span>' +
                [['none', '未关注'], ['follow', '已关注 · 未订阅'], ['sub', '已订阅']].map(function (s) {
                    var on = demo ? demo === s[0] : (s[0] === 'sub' ? subbed : s[0] === 'follow' ? (followed && !subbed) : !followed);
                    return '<button type="button" data-card-demo="' + s[0] + '" aria-pressed="' + on + '">' + s[1] + '</button>';
                }).join('') + '</div>' +
                '</div>';
        }
        var root = open(render(), 'is-card');
        var body = root.querySelector('.fl-ad-sheet-body');
        body.addEventListener('click', function (e) {
            var dm = e.target.closest('[data-card-demo]');
            if (dm) { e.preventDefault(); setDemoState(dm.getAttribute('data-card-demo')); body.innerHTML = render(); return; }
            var b = e.target.closest('[data-card]');
            if (!b) return;
            var act = b.getAttribute('data-card');
            if (act === 'follow' || act === 'subscribe') setDemoState('');
            if (act === 'home') { try { L().bumpStat(ad.id, 'cardHomes'); } catch (eH) { /* ignore */ } return; } /* 正常跳转；Web 新标签页 */
            e.preventDefault();
            if (act === 'follow') {
                L().setFollowed(c, true);
                try { global.dispatchEvent(new CustomEvent('fl-creator-follow', { detail: { handle: c.handle, on: true } })); } catch (e1) { /* ignore */ }
                L().attributeInSheet(ad, placement, 'follow', c, dt);
                toast('已关注 ' + c.name);
            } else if (act === 'subscribe') {
                openSubscribeConfirm(c, function () {
                    try {
                        var map = JSON.parse(localStorage.getItem('gf_creator_sub_v1') || '{}') || {};
                        map[c.handle] = true;
                        localStorage.setItem('gf_creator_sub_v1', JSON.stringify(map));
                    } catch (e2) { /* ignore */ }
                    L().attributeInSheet(ad, placement, 'subscribe', c, dt);
                    toast('订阅成功');
                    body.innerHTML = render();
                });
                return;
            }
            body.innerHTML = render();
        });
    }

    var DEMO_KEY = 'fl_ad_card_demo_state';
    function demoState() { try { return sessionStorage.getItem(DEMO_KEY) || ''; } catch (e) { return ''; } }
    function setDemoState(v) { try { if (v) sessionStorage.setItem(DEMO_KEY, v); else sessionStorage.removeItem(DEMO_KEY); } catch (e) { /* ignore */ } }

    /** 订阅弹层叠在卡片上（§8.4 第 3 条）；原型示意：确认后视为付款成功 */
    function openSubscribeConfirm(c, onOk) {
        var layer = document.createElement('div');
        layer.className = 'fl-ad-sub-layer';
        layer.innerHTML = '<div class="fl-ad-sub-box" role="dialog" aria-modal="true"><h4>订阅 ' + esc(c.name) + '</h4>' +
            '<p>月度会员 · 4.99 USDT / 月（原型示意，付款走现有订阅流程）</p>' +
            '<div class="fl-ad-card-actions"><button type="button" class="fl-ad-btn is-ghost" data-sub="no">取消</button><button type="button" class="fl-ad-btn is-primary" data-sub="ok">确认订阅</button></div></div>';
        document.body.appendChild(layer);
        fitH5(layer);
        layer.addEventListener('click', function (e) {
            var b = e.target.closest('[data-sub]');
            if (!b && e.target !== layer) return;
            layer.parentNode.removeChild(layer);
            if (b && b.getAttribute('data-sub') === 'ok') onOk();
        });
    }

    /* ---------- §8.5 数字商品半屏 ---------- */

    /* 已购商品详情页（我的数字商品里点进去的同一页）：Web digital-asset-owned-view、H5 digital-owned-view */
    function ownedViewHref(p, demoOnly) {
        return (isWeb() ? 'digital-asset-owned-view.html' : 'digital-owned-view.html') + '?id=' + encodeURIComponent(p.id) + '&from=my' +
            (demoOnly ? '&adDemo=owned' : '');
    }
    /* 原型示意开关（线上没有）：半屏里切「未购买 / 已购买」，按商品记在本次会话里；不改真实的购买记录 */
    var PROD_DEMO_KEY = 'fl_ad_prod_demo_v1';
    function prodDemo(id) { try { return (JSON.parse(sessionStorage.getItem(PROD_DEMO_KEY) || '{}') || {})[id] || ''; } catch (e) { return ''; } }
    function setProdDemo(id, v) {
        try {
            var m = JSON.parse(sessionStorage.getItem(PROD_DEMO_KEY) || '{}') || {};
            if (v) m[id] = v; else delete m[id];
            sessionStorage.setItem(PROD_DEMO_KEY, JSON.stringify(m));
        } catch (e) { /* ignore */ }
    }
    function showcaseHref(ad, p) {
        return 'creator-showcase.html?open=' + encodeURIComponent(p ? p.id : (ad.landingProductId || ''));
    }

    function openProduct(ad, opts) {
        opts = opts || {};
        var placement = opts.placement || '';
        var dt = issue(ad, placement);
        current = { ad: ad, dt: dt };
        ensureCommerce().then(function () {
            var p = L().findProduct(ad.landingProductId);
            /* 点击时商品刚好不可购买：不弹半屏，打开创作者橱窗（§5.6） */
            if (!p || !L().productBuyable(p)) {
                toast('该商品暂不可购买');
                setTimeout(function () { location.href = showcaseHref(ad, p); }, 600);
                return;
            }
            var c = L().creatorOfProduct(p) || L().creatorOfAd(ad);
            var O = global.DigitalAssetOrdersStore;
            var mine = !!(c && c.self);
            var realOwned = !!(O && O.hasEntitlement && O.hasEntitlement(p.id));
            function isOwned() { var dm = prodDemo(p.id); return dm ? dm === 'owned' : realOwned; }
            var left = global.DigitalAssetsStore && DigitalAssetsStore.remaining ? DigitalAssetsStore.remaining(p) : null;
            function body(state) {
                var main;
                if (state === 'low') {
                    /* 余额不足：照现有数字商品支付，给「去充值」（Web 充值页 / H5 充值页），充完回到原页 */
                    var need = Math.max(0, Math.ceil(Number(p.priceUsdt || 0)));
                    var back = location.pathname.split('/').pop() + location.search;
                    var rechargeHref = isWeb()
                        ? 'recharge.html?return=' + encodeURIComponent(back) + '&need=' + need
                        : 'digital-pay-recharge.html?price=' + encodeURIComponent(p.priceUsdt) + '&title=' + encodeURIComponent(p.title) + '&bal=0';
                    return '<div class="fl-ad-prod-done is-low"><i class="fa-solid fa-wallet"></i><strong>余额不足</strong><p>可用余额不足，请先充值后再完成购买。</p>' +
                        '<div class="fl-ad-card-actions"><button type="button" class="fl-ad-btn is-ghost" data-prod="back">返回</button>' +
                        '<a class="fl-ad-btn is-primary" href="' + esc(rechargeHref) + '">去充值</a></div></div>';
                }
                if (state === 'done') {
                    return '<div class="fl-ad-prod-done"><i class="fa-solid fa-circle-check"></i><strong>购买成功</strong><p>已放入「我的数字商品」</p>' +
                        '<a class="fl-ad-btn is-primary" href="' + esc(ownedViewHref(p, !realOwned)) + '">去查看</a></div>';
                }
                if (mine) main = '<a class="fl-ad-btn is-primary" href="' + (isWeb() ? 'creator-showcase.html?owner=1&name=' + encodeURIComponent(p.creatorName || '') : 'creator-showcase-manage.html') + '">管理商品</a>';
                else if (isOwned()) main = '<a class="fl-ad-btn is-done" href="' + esc(ownedViewHref(p, !realOwned)) + '">已拥有 · 去查看</a>';
                else if (state === 'pay') {
                    main = '<div class="fl-ad-prod-pay"><label>支付密码<input type="password" inputmode="numeric" maxlength="6" data-prod-pwd placeholder="原型演示：任意 6 位数字"></label>' +
                        '<button type="button" class="fl-ad-btn is-primary" data-prod="confirm">确认支付 ' + money(p.priceUsdt) + ' USDT</button></div>';
                } else main = '<button type="button" class="fl-ad-btn is-primary" data-prod="buy">购买</button>';
                return '<div class="fl-ad-prod">' +
                    '<div class="fl-ad-prod-cover" style="background-image:url(\'' + esc(p.coverUrl) + '\')"><span>' + esc(L().productTypeLabel(p)) + '</span></div>' +
                    '<h3>' + esc(p.title) + '</h3>' +
                    (c ? '<div class="fl-ad-prod-creator"><span class="fl-ad-card-av" style="background-image:url(\'' + esc(c.av) + '\')"></span>' + esc(c.name) + '</div>' : '') +
                    '<div class="fl-ad-prod-price"><strong>' + money(p.priceUsdt) + '</strong> USDT' + (left != null ? '<span>限量 · 剩余 ' + left + ' 份</span>' : '') + '</div>' +
                    '<div class="fl-ad-prod-actions">' + main +
                    '<a class="fl-ad-btn is-ghost" href="' + esc(showcaseHref(ad, p)) + '">查看橱窗</a></div>' +
                    '<p class="fl-ad-sheet-note">广告 · 价格为实时价格' + (mine ? '；这是你自己的商品，不计入广告转化' : '') + '</p>' +
                    (mine || state === 'pay' ? '' : '<div class="fl-ad-card-proto fl-ad-prod-proto" role="group" aria-label="原型示意状态"><span>原型示意</span>' +
                        [['none', '未购买'], ['owned', '已购买']].map(function (s) {
                            return '<button type="button" data-prod-demo="' + s[0] + '" aria-pressed="' + ((s[0] === 'owned') === isOwned()) + '">' + s[1] + '</button>';
                        }).join('') + '</div>') +
                    '</div>';
            }
            var root = open(body('init'), 'is-product');
            var host = root.querySelector('.fl-ad-sheet-body');
            host.addEventListener('click', function (e) {
                var dm = e.target.closest('[data-prod-demo]');
                if (dm) {
                    e.preventDefault();
                    var want = dm.getAttribute('data-prod-demo');
                    /* 与真实状态一致时清掉示意，回到真实状态 */
                    setProdDemo(p.id, (want === 'owned') === realOwned ? '' : want);
                    host.innerHTML = body('init');
                    return;
                }
                var b = e.target.closest('[data-prod]');
                if (!b) return;
                e.preventDefault();
                var act = b.getAttribute('data-prod');
                if (act === 'back') { host.innerHTML = body('init'); return; }
                if (act === 'buy') {
                    if (L().isGuest()) { toast('请先登录，登录后回到这里继续购买'); return; }
                    host.innerHTML = body('pay');
                    var pwd = host.querySelector('[data-prod-pwd]');
                    if (pwd) pwd.focus();
                    return;
                }
                if (act === 'confirm') {
                    var pv = (host.querySelector('[data-prod-pwd]') || {}).value || '';
                    if (!/^\d{6}$/.test(pv)) { toast('请输入 6 位支付密码'); return; }
                    /* 示意「未购买」但实际已买过：模拟购买成功，不重复下单 */
                    var res = realOwned ? { ok: true, order: { priceUsdt: p.priceUsdt }, demo: true }
                        : (O && O.purchase ? O.purchase(p.id, {}) : { ok: true, order: { priceUsdt: p.priceUsdt } });
                    if (!res.ok) {
                        if (/余额不足/.test(res.error || '')) { host.innerHTML = body('low'); return; }
                        toast(res.error || '购买失败');
                        return;
                    }
                    if (!res.demo) {
                        realOwned = true;
                        L().attributeInSheet(ad, placement, 'purchase', c, dt, { amount: res.order ? res.order.priceUsdt : p.priceUsdt, productId: p.id });
                    }
                    setProdDemo(p.id, '');
                    host.innerHTML = body('done');
                }
            });
        });
    }

    global.FLAdSheets = { openCreatorCard: openCreatorCard, openProduct: openProduct, close: close, toast: toast, fitH5: fitH5 };
})(typeof window !== 'undefined' ? window : this);
