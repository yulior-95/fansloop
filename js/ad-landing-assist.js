/**
 * H5 · 广告落地页辅助（docs/ad-source-landing-spec.md §8、§9、§10、§12）
 * 依赖 js/ad-landing-core.js（FLAdLanding）。
 *
 * 主播主页 pages/creator-profile.html：
 *   - 读取并清除 gf_*，记落地到达；直播间广告点击时未开播 → Toast「主播暂未开播」
 *   - 引导关注：导航栏下方「关注 TA」引导条；点击等同底部关注按钮
 *   - 自动弹出订阅：自动拉起订阅弹层一次（同一观众同一主播 24 小时 1 次），并显示「订阅 TA」引导条
 *   - 已关注 / 已订阅 / 主播本人 / 主播未开通订阅：按 §9、§10 跳过或降级
 *   - 分级拦截（进站年龄确认）通过后才出现
 *   - 关注、订阅成功后按 §12 归因
 * 直播间 pages/live-detail.html：读取并清除 gf_*，记落地到达（进房）；直播间内订阅成功同样归因
 */
(function (global) {
    var L = global.FLAdLanding;
    if (!L) return;

    function toast(msg) {
        if (global.DigitalH5Nav && global.DigitalH5Nav.toast) global.DigitalH5Nav.toast(msg);
    }

    function esc(s) {
        return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    /** 进站年龄确认层关闭后再执行 */
    function afterGate(fn) {
        var tries = 0;
        (function wait() {
            if (document.getElementById('flAgeGate') || document.documentElement.classList.contains('fl-age-gate-lock')) {
                setTimeout(wait, 300);
                return;
            }
            /* 年龄确认脚本是按需异步加载的，开头多等一下，避免先弹订阅、后出确认层 */
            if (tries++ < 2) { setTimeout(wait, 250); return; }
            fn();
        })();
    }

    function bindAttribution(creator) {
        /* 关注：页面原有关注按钮切换后，读共用关注记录 */
        var followBtn = document.getElementById('cpCtaFollow');
        if (followBtn && creator) {
            followBtn.addEventListener('click', function () {
                setTimeout(function () {
                    if (L.isFollowed(creator)) L.attribute('follow', creator.id);
                }, 0);
            });
        }
        /* 订阅：H5 订阅弹层完成时派发 fl-h5-subscribed */
        global.addEventListener('fl-h5-subscribed', function (e) {
            var slug = e && e.detail && e.detail.slug;
            var c = L.findCreator(slug) || creator;
            if (c) L.attribute('subscribe', c.id, { auto: !!(e.detail && e.detail.fromAd) });
            markSubscribed();
        });
    }

    /* ---------- 引导条 ---------- */

    var bar = null;

    function removeBar() {
        if (!bar) return;
        var el = bar;
        bar = null;
        el.classList.add('is-leaving');
        setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 260);
    }

    function showBar(creator, act, onAction) {
        var label = act === 'subscribe' ? '订阅 TA' : '关注 TA';
        var icon = act === 'subscribe' ? 'fa-crown' : 'fa-user-plus';
        bar = document.createElement('div');
        bar.className = 'ad-landing-bar ad-landing-bar--h5';
        bar.setAttribute('role', 'region');
        bar.setAttribute('aria-label', '广告引导');
        bar.innerHTML =
            '<span class="ad-landing-bar-av" style="background-image:url(\'' + esc(creator.av).replace(/'/g, '%27') + '\')"></span>' +
            '<span class="ad-landing-bar-txt"><strong>' + esc(creator.name) + '</strong><span>' + esc(creator.role) + '</span></span>' +
            '<button type="button" class="ad-landing-bar-btn ad-landing-bar-btn--' + act + '" data-ad-landing-act="' + act + '">' +
            '<i class="fa-solid ' + icon + '" aria-hidden="true"></i><span>' + label + '</span></button>' +
            '<button type="button" class="ad-landing-bar-close" aria-label="关闭引导"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>';
        var nav = document.querySelector('.nav-bar');
        if (nav && nav.parentNode) nav.parentNode.insertBefore(bar, nav.nextSibling);
        else document.body.appendChild(bar);
        bar.querySelector('.ad-landing-bar-close').addEventListener('click', removeBar);
        bar.querySelector('[data-ad-landing-act]').addEventListener('click', function () { onAction(this); });
    }

    function markDone(btn, text) {
        btn.classList.add('is-done');
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i><span>' + text + '</span>';
        setTimeout(removeBar, 2000);
    }

    function markFollowed(btn) { markDone(btn, '已关注'); }

    /** 订阅成功：引导条「订阅 TA」变「已订阅」，2 秒后淡出（§8.1） */
    function markSubscribed() {
        var btn = bar && bar.querySelector('[data-ad-landing-act="subscribe"]');
        if (btn) markDone(btn, '已订阅');
    }

    /* ---------- 主播主页 ---------- */

    function initProfile() {
        var params = new URLSearchParams(global.location.search);
        var handle = params.get('u') || 'luna_web3';
        var creator = L.findCreator(handle);
        bindAttribution(creator);
        /* 年龄确认层点按钮后会刷新页面：等确认层关掉再读、去 gf_* 参数，否则刷新后参数已去掉，引导不出现 */
        afterGate(function () {
            var ctx = L.consumeLanding({ creatorKey: handle, kind: 'creator' });
            if (!ctx || !ctx.creator) return;
            creator = ctx.creator;
            if (ctx.fallback === 'profile') toast('主播暂未开播');
            if (!ctx.fresh || ctx.self) return;
            var act = ctx.act;
            if (act === 'subscribe' && !creator.subEnabled) {
                L.recordEvent('ad_landing_skip', { adId: ctx.adId, reason: 'no_subscription' });
                act = 'follow';
            }
            if (act === 'follow') {
                if (L.isFollowed(creator) || L.isSubscribed(creator)) {
                    L.recordEvent('ad_landing_skip', { adId: ctx.adId, reason: 'already_followed' });
                    return;
                }
                showBar(creator, 'follow', function (btn) {
                    /* 访客：先登录（§8.2 第 7 条；原型用 Toast 示意） */
                    if (L.isGuest()) { toast('请先登录'); return; }
                    var followBtn = document.getElementById('cpCtaFollow');
                    if (!L.isFollowed(creator) && followBtn) followBtn.click();
                    markFollowed(btn);
                });
                L.recordEvent('ad_cta_show', { adId: ctx.adId, act: 'follow', auto: false });
                return;
            }
            if (act === 'subscribe') {
                if (L.isSubscribed(creator)) {
                    L.recordEvent('ad_landing_skip', { adId: ctx.adId, reason: 'already_subscribed' });
                    return;
                }
                var subBtn = document.getElementById('cpCtaSubscribe');
                showBar(creator, 'subscribe', function () {
                    if (L.isGuest()) { toast('请先登录'); return; }
                    L.recordEvent('ad_subscribe_open', { adId: ctx.adId, auto: false });
                    if (subBtn) subBtn.click();
                });
                L.recordEvent('ad_cta_show', { adId: ctx.adId, act: 'subscribe', auto: false });
                /* 访客不自动弹（§8.2 第 6 条） */
                if (!L.isGuest() && L.autoSubAllowed(creator) && subBtn) {
                    L.markAutoSub(creator);
                    setTimeout(function () {
                        L.recordEvent('ad_subscribe_open', { adId: ctx.adId, auto: true });
                        subBtn.click();
                    }, 450);
                }
            }
        });
    }

    /* ---------- 直播间 ---------- */

    function initLive() {
        var params = new URLSearchParams(global.location.search);
        var host = params.get('host') || '';
        var creator = L.findCreator(host);
        global.addEventListener('fl-h5-subscribed', function (e) {
            var c = L.findCreator(e && e.detail && e.detail.slug) || creator;
            if (c) L.attribute('subscribe', c.id);
        });
        afterGate(function () { L.consumeLanding({ creatorKey: host, kind: 'live' }); });
    }

    function init() {
        if (document.getElementById('cpCtaFollow') || document.body.classList.contains('page-creator-profile-h5')) initProfile();
        else if (/live-detail/.test(global.location.pathname)) initLive();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})(typeof window !== 'undefined' ? window : this);
