/**
 * H5 首页：推荐页弹框 → 缩回右上角图章 → 图章左右滑动轮播。
 * 只在 pages/home.html（body.fl-h5-home）运行。不渲染整条 Banner。
 */
(function () {
    window.FLAdChipOwnsHomeBanner = true;

    var VISIT_KEY = 'fl_ad_pop_visit';
    var CLOSED_KEY = 'fl_ad_banner_closed';
    var SEARCH_RE = /(google\.|bing\.|baidu\.|sogou\.|so\.com|duckduckgo\.|yahoo\.|yandex\.)/i;

    var mem = { visit: false, closed: false, visitId: '' };
    var chipEl = null;
    var maskEl = null;
    var popEl = null;
    var queue = [];
    var index = 0;
    var leadId = '';
    var rotateTimer = null;
    var hold = false;
    var popupOpen = false;
    var shrinking = false;
    var opening = false;
    var booted = false;
    var shownChip = {};

    function ssGet(key) {
        try { return sessionStorage.getItem(key); } catch (e) { return null; }
    }
    function ssSet(key, val) {
        try { sessionStorage.setItem(key, val); } catch (e) { /* ignore */ }
    }
    function ssDel(key) {
        try { sessionStorage.removeItem(key); } catch (e) { /* ignore */ }
    }

    try {
        var nav = performance.getEntriesByType('navigation')[0];
        if (nav && nav.type === 'reload') ssDel(CLOSED_KEY);
    } catch (eNav) { /* ignore */ }

    function closed() {
        var v = ssGet(CLOSED_KEY);
        if (v === '1') return true;
        if (v === null && mem.closed) return true;
        return false;
    }
    function markClosed() {
        mem.closed = true;
        ssSet(CLOSED_KEY, '1');
    }
    function visitDone() {
        if (ssGet(VISIT_KEY) === '1') return true;
        return mem.visit;
    }
    function markVisit() {
        mem.visit = true;
        ssSet(VISIT_KEY, '1');
    }
    function visitId() {
        var id = ssGet('fl_ad_visit_id');
        if (id) return id;
        if (mem.visitId) return mem.visitId;
        mem.visitId = 'v' + Date.now().toString(36);
        ssSet('fl_ad_visit_id', mem.visitId);
        return mem.visitId;
    }

    function rules() {
        try {
            if (window.FLAdService && FLAdService.homeBannerRuntime) return FLAdService.homeBannerRuntime();
        } catch (e) { /* ignore */ }
        return {
            popupEnabled: true, popupStaySec: 3, popupMaskCloses: true, popupPerAdDaily: 3,
            popupMinIntervalMs: 3600000, popupDailyTotal: null, popupSkipSearch: true,
            rotateMs: 5000, chipSlideMs: 300, maxPerSession: 5, closable: true
        };
    }

    function reducedMotion() {
        try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
    }

    function toast(msg) {
        if (window.FLAdUser && FLAdUser.toast) FLAdUser.toast(msg);
        else if (window.DigitalH5Nav && DigitalH5Nav.toast) DigitalH5Nav.toast(msg);
    }

    function event(name, fields) {
        try {
            if (window.FLAdService && FLAdService.recordAdEvent) FLAdService.recordAdEvent(name, fields || {});
        } catch (e) { /* ignore */ }
    }

    function roleUrl(ad, role) {
        try {
            if (window.FLAdService && FLAdService.materialUrlByRole) return FLAdService.materialUrlByRole(ad, role) || '';
        } catch (e) { /* ignore */ }
        return '';
    }

    function currentTab() {
        var on = document.querySelector('.top-nav .cat.active[data-feed-tab]');
        return on ? on.getAttribute('data-feed-tab') : 'rec';
    }

    function overlayOpen() {
        return !!document.querySelector('.home-overlay.show, .home-sheet.show, .live-room-overlay.show, #liveRoomOverlay.show');
    }

    function shortViewport() {
        var h = window.innerHeight || 0;
        var w = window.innerWidth || 0;
        return h > 0 && h < 480 || (w > h && h < 640);
    }

    function fromSearch() {
        var ref = '';
        try { ref = document.referrer || ''; } catch (e) { ref = ''; }
        return SEARCH_RE.test(ref);
    }

    function visitSource() {
        var ref = '';
        try { ref = document.referrer || ''; } catch (e) { ref = ''; }
        if (!ref) return 'direct';
        if (SEARCH_RE.test(ref)) return 'search';
        try {
            if (new URL(ref).host === location.host) return 'internal';
        } catch (e2) { /* ignore */ }
        return 'external';
    }

    function delivering() {
        var list = [];
        try {
            list = (window.FLAdService && FLAdService.getDeliveringAds)
                ? (FLAdService.getDeliveringAds('home_banner') || [])
                : [];
        } catch (e) { list = []; }
        var max = rules().maxPerSession || 5;
        return list.filter(function (ad) { return !!roleUrl(ad, 'h5_chip'); }).slice(0, max);
    }

    function preload(url, ms) {
        return new Promise(function (resolve) {
            if (!url) { resolve(false); return; }
            var done = false;
            var img = new Image();
            var timer = setTimeout(function () {
                if (done) return;
                done = true;
                resolve(false);
            }, ms || 1500);
            img.onload = function () {
                if (done) return;
                done = true;
                clearTimeout(timer);
                resolve(true);
            };
            img.onerror = function () {
                if (done) return;
                done = true;
                clearTimeout(timer);
                resolve(false);
            };
            img.src = url;
        });
    }

    function ensureDom() {
        var host = document.querySelector('.top-nav');
        if (!host) return;
        if (!chipEl) {
            chipEl = document.createElement('div');
            chipEl.id = 'flAdHomeChip';
            chipEl.className = 'fl-ad-chip';
            chipEl.hidden = true;
            chipEl.innerHTML =
                '<button type="button" class="fl-ad-chip-x" aria-label="关闭广告">&times;</button>' +
                '<div class="fl-ad-chip-stage"><div class="fl-ad-chip-track"></div></div>' +
                '<span class="fl-ad-chip-tag">广告</span>' +
                '<div class="fl-ad-chip-dots"></div>' +
                '<span class="fl-ad-chip-halo" aria-hidden="true"></span>';
            host.appendChild(chipEl);
            chipEl.querySelector('.fl-ad-chip-x').addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                closeChip();
            });
            chipEl.querySelector('.fl-ad-chip-stage').addEventListener('click', function () {
                if (popupOpen || shrinking) return;
                var ad = queue[index];
                if (ad) openLanding(ad, 'chip');
            });
            chipEl.addEventListener('pointerdown', function () { hold = true; });
            chipEl.addEventListener('pointerup', function () { hold = false; });
            chipEl.addEventListener('pointercancel', function () { hold = false; });
            chipEl.addEventListener('pointerleave', function () { hold = false; });
        }
        if (!maskEl) {
            maskEl = document.createElement('div');
            maskEl.className = 'fl-ad-mask';
            maskEl.hidden = true;
            document.body.appendChild(maskEl);
            maskEl.addEventListener('click', function () {
                if (!popupOpen || shrinking) return;
                if (rules().popupMaskCloses === false) return;
                shrinkPopup('mask');
            });
        }
        if (!popEl) {
            popEl = document.createElement('div');
            popEl.className = 'fl-ad-pop';
            popEl.hidden = true;
            popEl.setAttribute('role', 'dialog');
            popEl.setAttribute('aria-label', '广告');
            popEl.innerHTML =
                '<button type="button" class="fl-ad-pop-x" aria-label="关闭广告">' +
                '<svg viewBox="0 0 36 36" aria-hidden="true"><circle class="fl-ad-pop-ring" cx="18" cy="18" r="16"></circle></svg>' +
                '<span>&times;</span></button>' +
                '<span class="fl-ad-pop-tag">广告</span>' +
                '<div class="fl-ad-pop-art"></div>';
            document.body.appendChild(popEl);
            popEl.querySelector('.fl-ad-pop-x').addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                shrinkPopup('close_btn');
            });
            popEl.querySelector('.fl-ad-pop-art').addEventListener('click', function () {
                var ad = popEl._ad;
                if (ad) openLanding(ad, 'popup');
            });
        }
    }

    function renderChip(jump) {
        ensureDom();
        if (!chipEl) return;
        if (closed() || !queue.length) {
            chipEl.hidden = true;
            stopRotate();
            return;
        }
        if (typeof jump === 'number') index = jump;
        if (index >= queue.length) index = 0;
        if (index < 0) index = 0;
        var track = chipEl.querySelector('.fl-ad-chip-track');
        var dots = chipEl.querySelector('.fl-ad-chip-dots');
        var closeBtn = chipEl.querySelector('.fl-ad-chip-x');
        track.style.transition = 'none';
        track.innerHTML = queue.map(function (ad) {
            var url = roleUrl(ad, 'h5_chip');
            return '<div class="fl-ad-chip-slide" style="background-image:url(\'' + String(url).replace(/'/g, '%27') + '\')"></div>';
        }).join('');
        var slideMs = rules().chipSlideMs || 300;
        track.style.transform = 'translateX(' + (-index * 56) + 'px)';
        requestAnimationFrame(function () {
            track.style.transition = reducedMotion() ? 'opacity 0.25s linear' : ('transform ' + slideMs + 'ms ease-in-out');
        });
        if (queue.length >= 2) {
            dots.hidden = false;
            dots.innerHTML = queue.map(function (_, i) {
                return '<i class="' + (i === index ? 'is-on' : '') + '"></i>';
            }).join('');
        } else {
            dots.hidden = true;
            dots.innerHTML = '';
        }
        closeBtn.hidden = rules().closable === false;
        chipEl.hidden = false;
        armChipShow(queue[index]);
        startRotate();
    }

    function stepChip() {
        if (popupOpen || shrinking || hold) return;
        if (document.visibilityState && document.visibilityState !== 'visible') return;
        if (queue.length < 2 || !chipEl || chipEl.hidden) return;
        var from = queue[index];
        var track = chipEl.querySelector('.fl-ad-chip-track');
        var next = index + 1;
        if (next >= queue.length) {
            var firstUrl = roleUrl(queue[0], 'h5_chip');
            var clone = document.createElement('div');
            clone.className = 'fl-ad-chip-slide';
            clone.style.backgroundImage = "url('" + String(firstUrl).replace(/'/g, '%27') + "')";
            track.appendChild(clone);
            track.style.transform = 'translateX(' + (-queue.length * 56) + 'px)';
            var slideMs = rules().chipSlideMs || 300;
            setTimeout(function () {
                track.style.transition = 'none';
                index = 0;
                if (clone.parentNode) clone.parentNode.removeChild(clone);
                track.style.transform = 'translateX(0px)';
                paintDots();
                var to = queue[0];
                event('ad_chip_rotate', { fromAdId: from && from.id, toAdId: to && to.id, index: 0 });
                armChipShow(to);
            }, reducedMotion() ? 200 : slideMs + 20);
            return;
        }
        index = next;
        track.style.transform = 'translateX(' + (-index * 56) + 'px)';
        paintDots();
        event('ad_chip_rotate', { fromAdId: from && from.id, toAdId: queue[index] && queue[index].id, index: index });
        armChipShow(queue[index]);
    }

    function paintDots() {
        if (!chipEl) return;
        var dots = chipEl.querySelectorAll('.fl-ad-chip-dots i');
        Array.prototype.forEach.call(dots, function (d, i) {
            d.classList.toggle('is-on', i === index);
        });
    }

    function armChipShow(ad) {
        if (!ad || shownChip[ad.id]) return;
        setTimeout(function () {
            if (!queue[index] || queue[index].id !== ad.id || popupOpen) return;
            if (shownChip[ad.id]) return;
            shownChip[ad.id] = 1;
            event('ad_chip_show', { adId: ad.id, index: index, total: queue.length, slot: 'home_banner' });
            try {
                if (window.FLAdService && FLAdService.recordImpression) {
                    var key = 'fl_ad_imp_sess_' + ad.id;
                    if (ssGet(key) !== '1') {
                        ssSet(key, '1');
                        FLAdService.recordImpression(ad.id);
                    }
                }
            } catch (e) { /* ignore */ }
        }, 1000);
    }

    function stopRotate() {
        if (rotateTimer) {
            clearInterval(rotateTimer);
            rotateTimer = null;
        }
    }
    function startRotate() {
        stopRotate();
        if (queue.length < 2) return;
        var ms = rules().rotateMs || 5000;
        rotateTimer = setInterval(stepChip, ms);
    }

    function orderQueue(raw) {
        var list = raw.slice();
        if (leadId) {
            var hit = -1;
            list.forEach(function (ad, i) { if (ad.id === leadId) hit = i; });
            if (hit > 0) {
                var lead = list.splice(hit, 1)[0];
                list.unshift(lead);
            }
        }
        return list;
    }

    function rebuild(opts) {
        opts = opts || {};
        var prev = queue[index] && queue[index].id;
        queue = orderQueue(delivering());
        if (!queue.length) {
            renderChip();
            return;
        }
        if (opts.jumpLead && leadId) {
            index = 0;
        } else if (prev) {
            var keep = 0;
            queue.forEach(function (ad, i) { if (ad.id === prev) keep = i; });
            index = keep;
        }
        renderChip();
    }

    function closeChip() {
        if (popupOpen || shrinking) return;
        if (!chipEl || chipEl.hidden) return;
        var ad = queue[index];
        markClosed();
        chipEl.hidden = true;
        stopRotate();
        event('ad_chip_close', { adId: ad && ad.id, slot: 'home_banner' });
        toast('已关闭首页图章（刷新后恢复）');
    }

    function openLanding(ad, source) {
        if (!ad || opening) return;
        opening = true;
        event(source === 'popup' ? 'ad_popup_click' : 'ad_chip_click', {
            adId: ad.id,
            slot: 'home_banner',
            index: index,
            total: queue.length,
            landingType: ad.landingType || ''
        });
        var res = null;
        try {
            if (window.FLAdService && FLAdService.openAdLanding) res = FLAdService.openAdLanding(ad, { source: source });
        } catch (e) { res = null; }
        if (res && res.ok === false) {
            opening = false;
            toast(res.message || '无法打开链接');
            return;
        }
        if (source === 'popup') {
            hidePopup();
            markVisit();
        }
        setTimeout(function () { opening = false; }, 900);
    }

    function hidePopup() {
        popupOpen = false;
        shrinking = false;
        document.body.classList.remove('fl-ad-pop-open');
        if (maskEl) maskEl.hidden = true;
        if (popEl) {
            popEl.hidden = true;
            popEl.classList.remove('is-in');
        }
        startRotate();
    }

    function shrinkPopup(reason) {
        if (!popupOpen || shrinking) return;
        shrinking = true;
        var ad = popEl && popEl._ad;
        var started = popEl && popEl._shownAt ? popEl._shownAt : Date.now();
        event('ad_popup_close', {
            adId: ad && ad.id,
            slot: 'home_banner',
            reason: reason || 'timeout',
            stayMs: Date.now() - started
        });
        var reduce = reducedMotion();
        var flyTarget = chipEl && chipEl.querySelector('.fl-ad-chip-stage');
        if (reduce || !popEl || !flyTarget) {
            hidePopup();
            event('ad_popup_shrink_end', { adId: ad && ad.id, ms: reduce ? 200 : 0 });
            landChip();
            return;
        }
        var from = popEl.getBoundingClientRect();
        var to = flyTarget.getBoundingClientRect();
        var fly = document.createElement('div');
        fly.className = 'fl-ad-fly';
        fly.style.backgroundImage = popEl.querySelector('.fl-ad-pop-art').style.backgroundImage;
        document.body.appendChild(fly);
        var chipUrl = ad ? roleUrl(ad, 'h5_chip') : '';
        popEl.style.visibility = 'hidden';
        if (maskEl) maskEl.classList.add('is-out');
        var ghosts = [];
        var g;
        for (g = 0; g < 3; g++) {
            var ghost = fly.cloneNode(false);
            ghost.style.opacity = String(0.18 - g * 0.04);
            document.body.appendChild(ghost);
            ghosts.push(ghost);
        }
        var frames = [
            { left: from.left + 'px', top: from.top + 'px', width: from.width + 'px', height: from.height + 'px', borderRadius: '16px', opacity: 1 },
            { left: to.left + 'px', top: to.top + 'px', width: '56px', height: '28px', borderRadius: '6px', opacity: 1, backgroundImage: chipUrl ? ("url('" + chipUrl + "')") : fly.style.backgroundImage }
        ];
        var anim = fly.animate(frames, { duration: 400, easing: 'cubic-bezier(0.45, 0.05, 0.25, 1)', fill: 'forwards' });
        ghosts.forEach(function (ghost, i) {
            ghost.animate(frames, { duration: 400, delay: 30 * (i + 1), easing: 'ease-in-out', fill: 'forwards' });
        });
        anim.onfinish = function () {
            fly.remove();
            ghosts.forEach(function (ghost) { ghost.remove(); });
            hidePopup();
            if (popEl) popEl.style.visibility = '';
            event('ad_popup_shrink_end', { adId: ad && ad.id, ms: 400 });
            landChip();
        };
    }

    function landChip() {
        if (!chipEl || chipEl.hidden) return;
        chipEl.classList.remove('is-land');
        void chipEl.offsetWidth;
        chipEl.classList.add('is-land');
        setTimeout(function () { if (chipEl) chipEl.classList.remove('is-land'); }, 650);
    }

    function showPopup(ad) {
        ensureDom();
        if (!popEl || !maskEl || !ad) return;
        var url = roleUrl(ad, 'h5_popup');
        var stay = Math.max(1, Number(rules().popupStaySec) || 3);
        popEl._ad = ad;
        popEl._shownAt = Date.now();
        popEl.querySelector('.fl-ad-pop-art').style.backgroundImage = "url('" + String(url).replace(/'/g, '%27') + "')";
        var ring = popEl.querySelector('.fl-ad-pop-ring');
        if (ring) ring.style.animationDuration = stay + 's';
        maskEl.hidden = false;
        maskEl.classList.remove('is-out');
        popEl.hidden = false;
        popEl.classList.remove('is-in');
        document.body.classList.add('fl-ad-pop-open');
        popupOpen = true;
        stopRotate();
        requestAnimationFrame(function () { popEl.classList.add('is-in'); });
        var st = null;
        try { st = FLAdService.recordPopupShow(ad.id); } catch (e) { st = null; }
        var nth = st && st.byAd ? st.byAd[ad.id] : 1;
        event('ad_popup_show', {
            adId: ad.id,
            slot: 'home_banner',
            visitId: visitId(),
            nth: nth,
            source: visitSource()
        });
        clearTimeout(popEl._timer);
        popEl._timer = setTimeout(function () {
            if (popupOpen && popEl._ad === ad) shrinkPopup('timeout');
        }, stay * 1000);
    }

    function pickPopupAd(list) {
        var eligible = [];
        list.forEach(function (ad) {
            if (!roleUrl(ad, 'h5_popup') || !roleUrl(ad, 'h5_chip')) return;
            var gate = { ok: true };
            try { gate = FLAdService.popupGate(ad.id); } catch (e) { gate = { ok: true }; }
            if (gate.ok) eligible.push(ad);
        });
        if (!eligible.length) return null;
        var last = '';
        try { last = (FLAdService.readPopupState().lastAdId) || ''; } catch (e2) { last = ''; }
        if (eligible.length > 1 && eligible[0].id === last) {
            var pa = eligible[0].source === 'platform' ? 99 : Number(eligible[0].priority || 5);
            var pb = eligible[1].source === 'platform' ? 99 : Number(eligible[1].priority || 5);
            if (pa === pb) return eligible[1];
        }
        return eligible[0];
    }

    function evaluatePopup() {
        if (visitDone()) return;
        markVisit();
        var r = rules();
        if (!r.popupEnabled) return;
        if (currentTab() !== 'rec') return;
        if (overlayOpen() || shortViewport()) return;
        if (r.popupSkipSearch && fromSearch()) return;
        var ad = pickPopupAd(queue);
        if (!ad) return;
        var url = roleUrl(ad, 'h5_popup');
        preload(url, 1500).then(function (ok) {
            if (!ok) {
                event('ad_asset_error', { adId: ad.id, role: 'h5_popup', reason: 'timeout_or_error' });
                return;
            }
            if (currentTab() !== 'rec' || overlayOpen()) return;
            leadId = ad.id;
            rebuild({ jumpLead: true });
            showPopup(ad);
        });
    }

    function boot() {
        if (booted) return;
        if (!document.body || !document.body.classList.contains('fl-h5-home')) return;
        booted = true;
        ensureDom();
        rebuild();
        evaluatePopup();
        window.addEventListener('fl-ad-store-changed', function () { rebuild(); });
        document.addEventListener('visibilitychange', function () {
            if (document.visibilityState === 'visible') startRotate();
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && popupOpen) shrinkPopup('close_btn');
        });
        document.addEventListener('click', function (e) {
            var tab = e.target && e.target.closest && e.target.closest('[data-feed-tab]');
            if (tab && popupOpen) shrinkPopup('tab_switch');
        });
        var obs = new MutationObserver(function () {
            if (popupOpen && overlayOpen()) shrinkPopup('overlay');
        });
        obs.observe(document.body, { attributes: true, subtree: true, attributeFilter: ['class'] });
        window.addEventListener('pageshow', function (e) {
            if (e.persisted && popupOpen) hidePopup();
        });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();
