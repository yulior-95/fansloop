/**
 * Web · 广告落地页辅助（docs/ad-source-landing-spec.md §5.4、§8、§9、§10、§12）
 * 依赖 js/ad-landing-core.js（FLAdLanding）。规则与 H5 版 js/ad-landing-assist.js 一致。
 *
 * 主播主页 pages-web/creator-profile.html：
 *   - 读取 ?u=：演示主播目录里的主播按目录显示昵称、头像，订阅按钮带上该主播（本脚本要放在
 *     creator-profile-page.js、creator-profile-sub-expired.js 之前，先改好页面上的主播信息）
 *   - 读取并清除 gf_*，记落地到达；直播间广告点击时未开播 → Toast「主播暂未开播」
 *   - 引导条在头部信息区下方：「关注 TA」等同点击关注按钮；「订阅 TA」打开订阅弹窗
 *   - 自动弹出订阅：自动打开订阅弹窗一次（同一观众同一主播 24 小时 1 次）
 *   - 已关注 / 已订阅 / 主播本人 / 主播未开通订阅：按 §9、§10 跳过或降级；分级拦截通过后才出现
 *   - 关注、订阅成功后按 §12 归因
 * 直播间 pages-web/live-detail.html（方案 A；live-detail-ab.html 同样适用）：读取并清除 gf_*，记落地到达（进房）
 */
(function (global) {
    var L = global.FLAdLanding;
    if (!L) return;

    var DEFAULT_HANDLE = 'lunamoon';

    function toast(msg) {
        if (typeof global.toast === 'function') { global.toast(msg); return; }
        if (typeof global.showToast === 'function') { global.showToast(msg); return; }
        var el = document.createElement('div');
        el.className = 'ad-landing-toast';
        el.textContent = msg;
        document.body.appendChild(el);
        setTimeout(function () { el.classList.add('is-show'); }, 10);
        setTimeout(function () { el.classList.remove('is-show'); setTimeout(function () { el.remove(); }, 250); }, 2200);
    }

    function esc(s) {
        return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function afterGate(fn) {
        var tries = 0;
        (function wait() {
            if (document.getElementById('flAgeGate') || document.documentElement.classList.contains('fl-age-gate-lock')) {
                setTimeout(wait, 300);
                return;
            }
            if (tries++ < 2) { setTimeout(wait, 250); return; }
            fn();
        })();
    }

    function isProfilePage() {
        return /creator-profile\.html$/i.test(global.location.pathname || '');
    }

    /* ---------- 主播信息（读 ?u=） ---------- */

    var pageHandle = DEFAULT_HANDLE;
    var pageCreator = null;

    function applyCreatorIdentity() {
        var u = '';
        try { u = new URLSearchParams(global.location.search).get('u') || ''; } catch (e) { u = ''; }
        if (u) pageHandle = u.replace(/^@/, '');
        pageCreator = L.findCreator(pageHandle);
        global.__flCpHandle = pageCreator ? pageCreator.handle : pageHandle;
        if (!pageCreator) return;
        var c = pageCreator;
        var oldName = 'Luna 🌙';
        var h1 = document.querySelector('.cp-info-card .info h1');
        if (h1) h1.textContent = c.name;
        document.querySelectorAll('.crumb .curr').forEach(function (el) { el.textContent = c.name; });
        var avEl = document.querySelector('.cp-info-card .av-img');
        if (avEl) avEl.style.backgroundImage = "url('" + c.av.replace('w=200', 'w=400') + "')";
        document.querySelectorAll('[data-creator="' + oldName + '"]').forEach(function (el) {
            el.setAttribute('data-creator', c.name);
            if (el.hasAttribute('data-creator-uid')) el.setAttribute('data-creator-uid', c.id);
            if (el.hasAttribute('data-av')) el.setAttribute('data-av', c.av);
        });
        document.querySelectorAll('h3').forEach(function (el) {
            if (el.textContent.indexOf(oldName) >= 0) {
                el.innerHTML = el.innerHTML.replace(oldName, esc(c.name));
            }
        });
        document.title = c.name + ' · 创作者主页 · GOODFANS';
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
        /* 说明点了会怎样：比只写主播角色更容易注意到、也更明确 */
        var hint = act === 'subscribe' ? '订阅 TA，解锁专属内容、直播与回放' : '关注 TA，新作品和开播第一时间提醒你';
        bar = document.createElement('div');
        bar.className = 'ad-landing-bar ad-landing-bar--web ad-landing-bar--' + act;
        bar.setAttribute('role', 'region');
        bar.setAttribute('aria-label', '广告引导');
        bar.innerHTML =
            '<span class="ad-landing-bar-av" style="background-image:url(\'' + esc(creator.av).replace(/'/g, '%27') + '\')"></span>' +
            '<span class="ad-landing-bar-txt"><strong>' + esc(creator.name) +
            (creator.role ? '<em class="ad-landing-bar-role">' + esc(creator.role) + '</em>' : '') +
            '</strong><span>' + hint + '</span></span>' +
            '<button type="button" class="ad-landing-bar-btn ad-landing-bar-btn--' + act + '" data-ad-landing-act="' + act + '">' +
            '<i class="fa-solid ' + icon + '" aria-hidden="true"></i><span>' + label + '</span></button>' +
            '<button type="button" class="ad-landing-bar-close" aria-label="关闭引导"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>';
        var info = document.querySelector('.cp-info-card');
        if (info && info.parentNode) info.parentNode.insertBefore(bar, info.nextSibling);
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

    function openSubscribe() {
        var btn = document.querySelector('.cp-act-subscribe.btn-open-subscribe');
        if (btn) btn.click();
    }

    /* ---------- 归因 ---------- */

    function bindAttribution() {
        /* 关注：creator-profile-page.js 关注按钮切换后派发 fl-creator-follow */
        global.addEventListener('fl-creator-follow', function (e) {
            var d = (e && e.detail) || {};
            if (!d.on) return;
            var c = L.findCreator(d.handle);
            if (c) L.attribute('follow', c.id);
        });
        /* 订阅：Web 订阅弹窗支付成功派发 fl-subscribe-paid */
        global.addEventListener('fl-subscribe-paid', function (e) {
            var d = (e && e.detail) || {};
            var c = L.findCreator(d.creatorUserId) || L.findCreator(d.creator);
            if (c) L.attribute('subscribe', c.id, { plan: d.planType || '' });
            markSubscribed();
        });
    }

    /* ---------- 主播主页 ---------- */

    function initProfile() {
        /* 年龄确认层点按钮后会刷新页面：等确认层关掉再读、去 gf_* 参数，否则刷新后参数已去掉，引导不出现 */
        afterGate(function () {
            var ctx = L.consumeLanding({ creatorKey: global.__flCpHandle || pageHandle, kind: 'creator' });
            if (!ctx || !ctx.creator) return;
            var creator = ctx.creator;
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
                    var followBtn = document.getElementById('cpBtnFollow');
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
                showBar(creator, 'subscribe', function () {
                    if (L.isGuest()) { toast('请先登录'); return; }
                    L.recordEvent('ad_subscribe_open', { adId: ctx.adId, auto: false });
                    openSubscribe();
                });
                L.recordEvent('ad_cta_show', { adId: ctx.adId, act: 'subscribe', auto: false });
                /* 访客不自动弹（§8.2 第 6 条） */
                if (!L.isGuest() && L.autoSubAllowed(creator)) {
                    L.markAutoSub(creator);
                    setTimeout(function () {
                        L.recordEvent('ad_subscribe_open', { adId: ctx.adId, auto: true });
                        openSubscribe();
                    }, 450);
                }
            }
        });
    }

    /* ---------- 直播间 ---------- */

    function initLive() {
        var host = '';
        try { host = new URLSearchParams(global.location.search).get('host') || ''; } catch (e) { host = ''; }
        afterGate(function () { L.consumeLanding({ creatorKey: host, kind: 'live' }); });
    }

    if (isProfilePage()) applyCreatorIdentity();
    bindAttribution();

    function init() {
        if (isProfilePage()) initProfile();
        else if (/live-detail/.test(global.location.pathname || '')) initLive();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})(typeof window !== 'undefined' ? window : this);
