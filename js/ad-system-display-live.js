/**
 * 直播间推广条（live_room）· H5 + Web
 * 需求：docs/ad-source-landing-spec.md v1.6 §5.4、§8.4
 * - 出「当前直播间主播自己的广告」+「平台直播间内推广」，沿用线上：逐条轮播，每 15 秒切换，H5 最多 5 条；只有一条时不轮播。
 * - Web：播放器下方 9:1 横幅（素材 live_web）。
 * - H5：照线上，右下角 4:5 入口图（live_entry）可收起；点外链广告打开底部详情弹层（live_detail，多条时顶部可切换），
 *   点「创作者卡片」广告直接弹创作者半屏卡片（FLAdSheets），直播不中断。
 * - 有效曝光：推广条露出 50% 以上、持续 1 秒以上才记（§13），同观众同广告只计 1 次（服务端去重，原型按会话去重）。
 */
(function (global) {
    if (!global.FLAdStore && !global.FLAdService) return;

    var PROMO_ID = 'flAdLivePromo';
    var PROTO_ID = 'flAdLiveProto';
    var DETAIL_ID = 'flAdLiveDetail';
    var DISMISS_KEY = 'fl_ad_live_promo_closed';
    var ROTATE_MS = 15000; /* 照线上 Web LiveWatch：15 秒切换 */
    var EFFECTIVE_MS = 1000;
    var state = { ads: [], idx: 0, timer: null, hover: false, collapsed: false, key: '', io: null, visTimer: null, visible: false };

    function esc(s) {
        return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    }
    function toast(msg) {
        if (global.FLAdSheets && FLAdSheets.toast) FLAdSheets.toast(msg);
        else if (typeof global.toast === 'function') global.toast(msg);
    }
    function isH5() { return !!document.querySelector('.lv-stage'); }
    function L() { return global.FLAdLanding; }

    function dismissed() {
        try { return sessionStorage.getItem(DISMISS_KEY) === '1'; } catch (e) { return false; }
    }

    /** 当前直播间主播：?host=（H5 默认 luna，Web 默认 yeyu） */
    function currentHost() {
        var p = new URLSearchParams(location.search);
        var slug = p.get('host') || (isH5() ? 'luna' : 'yeyu');
        return L() && L().creatorByLiveSlug ? L().creatorByLiveSlug(slug) : null;
    }

    function liveAds() {
        var host = currentHost();
        try {
            if (global.FLAdService && FLAdService.getLiveRoomAds) return FLAdService.getLiveRoomAds(host ? host.id : '', { viewerId: 'demo-viewer' });
        } catch (e) { /* ignore */ }
        return [];
    }

    function matUrl(ad, role) {
        var mats = (ad && ad.materials) || [];
        for (var i = 0; i < mats.length; i++) if (mats[i] && mats[i].role === role && mats[i].url) return mats[i].url;
        if (role === 'live_detail') return '';
        return (mats[0] && mats[0].url) || ad.materialUrl || '';
    }
    function isCard(ad) { return ad && ad.landingType === 'creator'; }
    function adTitle(ad) { return ad.title || ad.name || '直播间广告'; }

    /* ---------- 点击 ---------- */

    function openAd(ad) {
        if (isCard(ad)) {
            try { FLAdService.recordClick(ad.id, 'live'); } catch (e) { /* ignore */ }
            try { L().recordClickPos(ad.id, 'live_room'); } catch (e2) { /* ignore */ }
            if (global.FLAdSheets) FLAdSheets.openCreatorCard(ad, { placement: 'live_room' });
            return;
        }
        var res = FLAdService.openAdLanding(ad, { source: 'live', placement: 'live_room' });
        if (res && res.ok === false) toast(res.message || '无法打开链接');
    }

    /** H5 详情弹层（照线上 live-detail）：详情图 + 多条时标题切换 + 「查看详情」 */
    function openDetail(startIdx) {
        closeDetail();
        var ads = state.ads;
        var cur = startIdx || 0;
        var el = document.createElement('section');
        el.id = DETAIL_ID;
        el.className = 'ad-live-detail';
        el.setAttribute('role', 'dialog');
        function draw() {
            var ad = ads[cur];
            var img = matUrl(ad, 'live_detail');
            var head = ads.length > 1
                ? '<div class="ad-live-detail-titles" role="group" aria-label="选择广告">' + ads.map(function (a, i) {
                    return '<button type="button" data-ld-pick="' + i + '" aria-pressed="' + (i === cur) + '">' + esc(adTitle(a)) + '</button>';
                }).join('') + '</div>'
                : '<strong>' + esc(adTitle(ad)) + '</strong>';
            el.innerHTML = '<header>' + head + '<button type="button" class="ad-live-detail-x" data-ld-close aria-label="关闭详情">×</button></header>' +
                '<div class="ad-live-detail-scroll">' + (img ? '<img src="' + esc(img) + '" alt="' + esc(adTitle(ad)) + '">'
                    : '<p class="ad-live-detail-empty">此广告没有详情图，可点击下方链接查看。</p>') + '</div>' +
                '<footer><button type="button" data-ld-go>' + (isCard(ad) ? '看看主播 <i class="fa-solid fa-arrow-right"></i>' : '查看详情 <i class="fa-solid fa-arrow-up-right-from-square"></i>') + '</button></footer>';
        }
        draw();
        el.addEventListener('click', function (e) {
            var pick = e.target.closest('[data-ld-pick]');
            if (pick) { cur = Number(pick.getAttribute('data-ld-pick')) || 0; draw(); return; }
            if (e.target.closest('[data-ld-close]')) { closeDetail(); return; }
            if (e.target.closest('[data-ld-go]')) {
                var ad = ads[cur];
                closeDetail();
                openAd(ad);
            }
        });
        document.body.appendChild(el);
        if (global.FLAdSheets && FLAdSheets.fitH5) FLAdSheets.fitH5(el, 'bottom');
    }
    function closeDetail() {
        var el = document.getElementById(DETAIL_ID);
        if (el) el.parentNode.removeChild(el);
    }
    function sheetOpen() {
        return !!(document.getElementById(DETAIL_ID) || document.getElementById('flAdSheet'));
    }

    /* ---------- 有效曝光（≥50% 露出且 ≥1 秒） ---------- */

    function markEffective(ad) {
        if (!ad) return;
        var key = 'fl_ad_eff_sess_' + ad.id + '_live_room';
        try { if (sessionStorage.getItem(key) === '1') return; sessionStorage.setItem(key, '1'); } catch (e) { /* ignore */ }
        try { FLAdService.recordImpression(ad.id, null, 'live_room'); } catch (e2) { /* ignore */ }
    }
    function armEffective() {
        clearTimeout(state.visTimer);
        if (!state.visible || state.collapsed) return;
        var ad = state.ads[state.idx];
        state.visTimer = setTimeout(function () {
            if (state.visible && !state.collapsed && state.ads[state.idx] === ad) markEffective(ad);
        }, EFFECTIVE_MS);
    }
    function observe(el) {
        if (state.io) state.io.disconnect();
        if (!('IntersectionObserver' in global)) { state.visible = true; armEffective(); return; }
        state.io = new IntersectionObserver(function (entries) {
            var en = entries[entries.length - 1];
            state.visible = en.isIntersecting && en.intersectionRatio >= 0.5;
            armEffective();
        }, { threshold: [0, 0.5, 1] });
        state.io.observe(el);
    }

    /* ---------- 渲染 ---------- */

    function anchor() {
        var playerAb = document.getElementById('ldAbPlayer');
        if (playerAb && playerAb.parentNode) return { parent: playerAb.parentNode, before: playerAb.nextSibling };
        var playerA = document.getElementById('livePlayer');
        if (playerA && playerA.parentNode) return { parent: playerA.parentNode, before: playerA.nextSibling };
        var stage = document.querySelector('.lv-stage');
        if (stage) return { parent: stage, before: document.querySelector('.lv-dock') };
        return null;
    }

    function slideHtml(ad, i, role) {
        return '<div class="ad-live-slide' + (i === state.idx ? ' is-on' : '') + '" data-slide="' + i + '" role="img" aria-label="' + esc(adTitle(ad)) + '"' +
            ' style="background-image:url(\'' + esc(matUrl(ad, role)) + '\')"></div>';
    }

    function paint() {
        var el = document.getElementById(PROMO_ID);
        if (!el) return;
        var slides = el.querySelectorAll('.ad-live-slide');
        for (var i = 0; i < slides.length; i++) slides[i].classList.toggle('is-on', i === state.idx);
        var dots = el.querySelectorAll('.ad-live-dot');
        for (var j = 0; j < dots.length; j++) dots[j].classList.toggle('is-on', j === state.idx);
        var picks = document.querySelectorAll('#' + PROTO_ID + ' [data-proto-pick]');
        for (var k = 0; k < picks.length; k++) picks[k].setAttribute('aria-pressed', String(k === state.idx));
        armEffective();
    }

    function startRotate() {
        clearInterval(state.timer);
        if (state.ads.length < 2) return;
        state.timer = setInterval(function () {
            if (state.hover || document.hidden || sheetOpen() || state.collapsed) return;
            state.idx = (state.idx + 1) % state.ads.length;
            paint();
        }, ROTATE_MS);
    }

    /** 原型标注（不属于广告本身，线上没有）：当前轮播第几条、各自的落地类型，点按可直接切换查看 */
    function landingName(ad) { return isCard(ad) ? '创作者卡片' : ad.source === 'platform' ? '打开网页' : '外部网页'; }
    function protoHtml(ads) {
        return '<span class="ad-live-proto-hd">原型示意 · ' + (ads.length > 1 ? ads.length + ' 条轮播，15 秒切换' : '仅 1 条，不轮播') +
            '（示意各落地；频次及规则以线上为准）</span>' +
            ads.map(function (a, i) {
                return '<button type="button" data-proto-pick="' + i + '" aria-pressed="' + (i === state.idx) + '">' + (i + 1) + ' · ' +
                    (a.source === 'platform' ? '直播间内推广' : '主播广告') + ' · ' + landingName(a) + '</button>';
            }).join('');
    }
    function mountProto(ads, h5, promo) {
        var old = document.getElementById(PROTO_ID);
        if (old) old.parentNode.removeChild(old);
        var p = document.createElement('div');
        p.id = PROTO_ID;
        p.className = 'ad-live-proto' + (h5 ? ' is-h5' : '');
        p.innerHTML = protoHtml(ads);
        p.addEventListener('click', function (e) {
            var b = e.target.closest('[data-proto-pick]');
            if (!b) return;
            e.stopPropagation();
            state.idx = Number(b.getAttribute('data-proto-pick')) || 0;
            paint();
            startRotate();
        });
        promo.parentNode.insertBefore(p, promo.nextSibling);
    }

    function remove() {
        var pr = document.getElementById(PROTO_ID);
        if (pr) pr.parentNode.removeChild(pr);
        var el = document.getElementById(PROMO_ID);
        if (el) el.parentNode.removeChild(el);
        var stage = document.querySelector('.lv-stage');
        if (stage) stage.classList.remove('has-live-ad');
        clearInterval(state.timer);
        if (state.io) state.io.disconnect();
    }

    function render() {
        if (dismissed()) { remove(); return; }
        var ads = liveAds();
        var key = ads.map(function (a) { return a.id; }).join('|');
        if (!ads.length) { state.ads = []; state.key = ''; remove(); return; }
        if (key === state.key && document.getElementById(PROMO_ID)) return;
        var at = anchor();
        if (!at) return;
        remove();
        state.ads = ads;
        state.key = key;
        state.idx = 0;
        var h5 = isH5();
        var el = document.createElement('div');
        el.id = PROMO_ID;
        el.setAttribute('data-ad-ids', key);
        el.setAttribute('data-ad-slot', 'live_room');
        el.setAttribute('role', 'complementary');
        el.setAttribute('aria-label', '直播间广告');
        /* 照线上（Web LiveWatch + HomeDeliveredAd live；H5 HomeAdBanner live）：只有素材图，
         * 不叠「广告」角标、轮播圆点；Web 没有关闭按钮，H5 只有收起按钮 */
        if (h5) {
            el.className = 'ad-live-entry';
            el.innerHTML = '<button type="button" class="ad-live-entry-media" aria-label="查看广告">' +
                ads.map(function (a, i) { return slideHtml(a, i, 'live_entry'); }).join('') +
                '</button>' +
                '<button type="button" class="ad-live-entry-toggle" aria-expanded="true" aria-label="收起广告"><span class="ad-live-caret" aria-hidden="true"></span></button>';
        } else {
            el.className = 'ad-live-promo';
            el.innerHTML = ads.map(function (a, i) { return slideHtml(a, i, 'live_web'); }).join('');
        }
        el.addEventListener('click', function (e) {
            e.stopPropagation();
            if (e.target.closest('.ad-live-promo-close')) {
                try { sessionStorage.setItem(DISMISS_KEY, '1'); } catch (e1) { /* ignore */ }
                remove();
                toast('已关闭直播间广告（本次浏览）');
                return;
            }
            if (e.target.closest('.ad-live-entry-toggle')) {
                state.collapsed = !state.collapsed;
                el.classList.toggle('is-collapsed', state.collapsed);
                var tg = el.querySelector('.ad-live-entry-toggle');
                tg.setAttribute('aria-expanded', String(!state.collapsed));
                tg.setAttribute('aria-label', state.collapsed ? '展开广告' : '收起广告');
                armEffective();
                return;
            }
            var ad = state.ads[state.idx];
            if (!ad) return;
            /* H5：创作者卡片直接弹卡片；外链广告先看详情弹层（照线上） */
            if (h5 && !isCard(ad)) { openDetail(state.idx); return; }
            openAd(ad);
        });
        el.addEventListener('mouseenter', function () { state.hover = true; });
        el.addEventListener('mouseleave', function () { state.hover = false; });
        at.parent.insertBefore(el, at.before);
        mountProto(ads, h5, el);
        var stage = document.querySelector('.lv-stage');
        if (stage && h5) stage.classList.add('has-live-ad');
        observe(el);
        startRotate();
    }

    global.FLAdLiveDisplayRefresh = render;
    global.addEventListener('fl-ad-store-changed', function () { setTimeout(render, 50); });
    document.addEventListener('visibilitychange', armEffective);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(render, 200); });
    else setTimeout(render, 200);
})(typeof window !== 'undefined' ? window : this);
