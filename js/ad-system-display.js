/**
 * 广告展示 · H5 首页 Banner 轮播 + Feed 密度插入
 * 不修改既有 DOM 结构，仅在容器内插入节点。
 * 注意：home.html 会 rebuild #homeFeedTrack，须在 Feed 就绪后重注。
 */
(function () {
    if (!window.FLAdStore) return;

    var bannerTimer = null;
    var injectScheduled = false;

    function toast(msg) {
        if (window.FLAdUser && FLAdUser.toast) FLAdUser.toast(msg);
        else if (window.DigitalH5Nav && DigitalH5Nav.toast) DigitalH5Nav.toast(msg);
        else alert(msg);
    }

    function openAdReport(ad) {
        if (!window.FL_ContentReport || !FL_ContentReport.open) {
            toast('举报组件未加载');
            return;
        }
        FL_ContentReport.open({
            type: 'ad',
            title: '举报广告',
            contentId: ad.id,
            contentTitle: ad.title || ad.name || ad.id,
            toast: toast,
            onDone: function () {
                /* 已写入 FLAdStore.risk，后台「广告风控」可见 */
            }
        });
    }

    function deliveryRules(slot) {
        try {
            return (window.FLAdService && FLAdService.DELIVERY_RULES && FLAdService.DELIVERY_RULES[slot]) || {};
        } catch (e) {
            return {};
        }
    }

    function isVideoUrl(url) {
        return /\.(mp4|webm|mov)(\?|$)/i.test(String(url || ''));
    }

    /** 信息流按钮按落地变文案（docs/ad-source-landing-spec.md §5.5） */
    function feedCtaLabel(ad) {
        return window.FLAdLanding ? FLAdLanding.ctaLabel(ad) : '查看详情';
    }
    function feedCtaIcon(ad) {
        var v = window.FLAdLanding ? FLAdLanding.landingValue(ad) : 'external';
        if (v === 'creator') return 'fa-user';
        if (v === 'creator_follow') return 'fa-user-plus';
        if (v === 'creator_subscribe') return 'fa-crown';
        if (v === 'live') return 'fa-tower-broadcast';
        if (v === 'product') return 'fa-bag-shopping';
        return 'fa-arrow-up-right-from-square';
    }

    function coverOf(ad) {
        var mats = ad.materials || [];
        var i;
        for (i = 0; i < mats.length; i++) {
            if (mats[i] && mats[i].poster) return mats[i].poster;
        }
        for (i = 0; i < mats.length; i++) {
            if (mats[i] && mats[i].url && mats[i].type !== 'video' && mats[i].kind !== 'video' && !isVideoUrl(mats[i].url)) {
                return mats[i].url;
            }
        }
        if (ad.materialUrl && !isVideoUrl(ad.materialUrl)) return ad.materialUrl;
        if (mats[0] && mats[0].url && !isVideoUrl(mats[0].url)) return mats[0].url;
        return ad.materialUrl || '';
    }

    function materialsOf(ad) {
        if (ad.materials && ad.materials.length) return ad.materials;
        if (ad.materialUrl) {
            return [{
                url: ad.materialUrl,
                type: ad.materialType || (isVideoUrl(ad.materialUrl) ? 'video' : 'image')
            }];
        }
        return [];
    }

    /** Banner：每条广告取素材帧（规范为每广告 1 张；兼容历史多图） */
    function bannerImageSlides(ads) {
        var maxPerAd = 1;
        try {
            var rule = window.FLAdService && FLAdService.MATERIAL_RULES && FLAdService.MATERIAL_RULES.home_banner;
            if (rule && rule.maxImages) maxPerAd = rule.maxImages;
        } catch (e) { /* ignore */ }
        var slides = [];
        (ads || []).forEach(function (ad) {
            var imgs = materialsOf(ad).filter(function (m) {
                return m && m.url && m.type !== 'video' && m.kind !== 'video' && !isVideoUrl(m.url);
            }).slice(0, maxPerAd);
            if (!imgs.length) {
                var fallback = coverOf(ad);
                if (fallback) slides.push({ ad: ad, url: fallback });
                return;
            }
            imgs.forEach(function (m) {
                slides.push({ ad: ad, url: m.url });
            });
        });
        return slides;
    }

    function startBannerCarousel(wrap, slides) {
        if (!wrap || !slides || slides.length < 2) return;
        var dots = document.createElement('div');
        dots.className = 'ad-home-banner-dots';
        slides.forEach(function (_, i) {
            var d = document.createElement('span');
            d.className = 'ad-home-banner-dot' + (i === 0 ? ' is-on' : '');
            dots.appendChild(d);
        });
        wrap.appendChild(dots);
        var idx = 0;
        var rotateMs = deliveryRules('home_banner').rotateMs || 5000;
        clearBannerTimer();
        bannerTimer = setInterval(function () {
            var els = wrap.querySelectorAll('.ad-home-banner');
            var dotEls = wrap.querySelectorAll('.ad-home-banner-dot');
            if (els.length < 2) return;
            els[idx].classList.remove('is-on');
            if (dotEls[idx]) dotEls[idx].classList.remove('is-on');
            idx = (idx + 1) % els.length;
            els[idx].classList.add('is-on');
            if (dotEls[idx]) dotEls[idx].classList.add('is-on');
            recordImpressionOnce(els[idx].getAttribute('data-ad-id'), 'home_banner');
        }, rotateMs);
    }

    function deliveringAds(slot) {
        try {
            return (window.FLAdService
                ? FLAdService.getDeliveringAds(slot)
                : FLAdStore.getDeliveringAds(slot)) || [];
        } catch (err) {
            return [];
        }
    }

    function pickSlotAds(slot) {
        var rules = deliveryRules(slot);
        var max = rules.maxPerSession || 3;
        var list = deliveringAds(slot);
        if (!list.length) {
            try {
                var all = (FLAdStore.getAds && FLAdStore.getAds()) || (FLAdStore.load().ads || []);
                list = all.filter(function (a) {
                    return a.slotCode === slot &&
                        a.auditStatus === 'approved' &&
                        (a.deliveryStatus === 'delivering' || a.deliveryStatus === 'active') &&
                        (a.payStatus === 'paid' || a.payStatus === 'none') &&
                        !a.userDeleted;
                });
                if (window.FLAdService && FLAdService.rankAdsForDelivery) {
                    list = FLAdService.rankAdsForDelivery(list, slot, {});
                }
            } catch (e) {
                list = [];
            }
        }
        /* 原型演示：首页 Banner、信息流的条数已在 rankAdsForDelivery 里按「每种落地都看得到」放宽，这里不再截到 maxPerSession */
        if (slot === 'feed_video' || slot === 'home_banner') return list;
        return list.slice(0, max);
    }

    function recordImpressionOnce(adId, slotCode) {
        if (!adId || !window.FLAdService || !FLAdService.recordImpression) return;
        slotCode = slotCode || '';
        var key = 'fl_ad_imp_sess_' + adId + (slotCode ? ('_' + slotCode) : '');
        try {
            if (sessionStorage.getItem(key) === '1') return;
            sessionStorage.setItem(key, '1');
        } catch (e) { /* ignore */ }
        FLAdService.recordImpression(adId, null, slotCode);
    }

    function clearBannerTimer() {
        if (bannerTimer) {
            clearInterval(bannerTimer);
            bannerTimer = null;
        }
    }

    function removeInjected() {
        clearBannerTimer();
        /* flAdLivePromo 由 ad-system-display-live.js 独立管理，勿在此移除 */
        ['flAdHomeBanner', 'flAdFeedCard', 'flAdWebBanner', 'flAdWebFeed'].forEach(function (id) {
            var el = document.getElementById(id);
            if (el) el.remove();
        });
        document.querySelectorAll(
            '.feed-page.ad-feed-card, .ad-home-banner-carousel, [id^="flAdFeedCard-"]'
        ).forEach(function (el) {
            el.remove();
        });
    }

    function refresh() {
        removeInjected();
        inject();
    }

    function bannerDismissed() {
        try { return sessionStorage.getItem('fl_ad_banner_closed') === '1'; } catch (e) { return false; }
    }

    function dismissBanner(wrap) {
        try { sessionStorage.setItem('fl_ad_banner_closed', '1'); } catch (e) { /* ignore */ }
        clearBannerTimer();
        if (wrap && wrap.parentNode) wrap.remove();
        toast('已关闭首页广告（本次浏览）');
    }

    function bannerHost() {
        /* 竖滑首页：插在顶部操作栏之后，绝不盖住搜索/推荐 Tab */
        var topNav = document.querySelector('.top-nav');
        if (topNav && topNav.parentNode) {
            return { parent: topNav.parentNode, before: topNav.nextSibling };
        }
        var host = document.querySelector('[data-ad-banner-host], .ad-banner-host, .app-content');
        if (host) return { parent: host, before: host.firstChild };
        return null;
    }

    function placeBannerBelowTopNav(wrap) {
        if (!wrap) return;
        /* absolute 相对 body（375 机身）；用 top-nav 相对机身的底部，避免挡住操作栏 */
        var topNav = document.querySelector('.top-nav');
        var body = document.body;
        var bodyTop = body.getBoundingClientRect().top;
        var navBottom = topNav
            ? (topNav.getBoundingClientRect().bottom - bodyTop)
            : 92;
        wrap.style.left = '12px';
        wrap.style.right = '12px';
        wrap.style.width = 'auto';
        wrap.style.top = Math.round(Math.max(0, navBottom) + 12) + 'px';
    }

    function injectBanner() {
        /* H5 首页改由图章 + 弹框渲染，不再铺整条 Banner */
        if (document.body && document.body.classList.contains('fl-h5-home')) return;
        if (window.FLAdChipOwnsHomeBanner) return;
        var banners = pickSlotAds('home_banner');
        var host = bannerHost();
        var slides = bannerImageSlides(banners);
        if (!slides.length || !host || bannerDismissed()) return;
        if (document.getElementById('flAdHomeBanner')) return;

        var wrap = document.createElement('div');
        wrap.id = 'flAdHomeBanner';
        wrap.className = 'ad-home-banner-carousel ad-home-banner-carousel--h5 ad-home-banner-carousel--dock';
        wrap.setAttribute('data-ad-slot', 'home_banner');

        slides.forEach(function (item, i) {
            var ad = item.ad;
            var el = document.createElement('div');
            el.className = 'ad-home-banner' + (i === 0 ? ' is-on' : '');
            el.setAttribute('data-ad-id', ad.id);
            el.setAttribute('data-mat-idx', String(i));
            el.setAttribute('aria-label', '广告 ' + (ad.title || ''));
            el.innerHTML =
                '<span class="tag">广告</span>' +
                '<div class="ad-home-banner-inner ad-home-banner-inner--full">' +
                '<div class="ad-home-banner-art" role="img" aria-label="' + (ad.title || '').replace(/"/g, '&quot;').replace(/</g, '&lt;') + '" style="background-image:url(\'' + String(item.url || '').replace(/'/g, '%27') + '\')"></div>' +
                '</div>';
            el.onclick = function () {
                if (window.FLAdService && FLAdService.openAdLanding) {
                    var res = FLAdService.openAdLanding(ad, { source: 'banner' });
                    if (res && res.ok === false) toast(res.message || '无法打开链接');
                    else if (res && res.data && res.data.message) toast(res.data.message);
                    return;
                }
                if (window.FLAdService && FLAdService.recordClick) FLAdService.recordClick(ad.id);
                var url = ad.landingUrl || '';
                if (ad.landingType === 'external' && url) {
                    var href = /^https?:\/\//i.test(url) ? url : ('https://' + url);
                    try { window.open(href, '_blank', 'noopener,noreferrer'); } catch (e) { /* ignore */ }
                    return;
                }
                toast(url ? ('跳转：' + url) : '广告跳转');
            };
            wrap.appendChild(el);
            if (i === 0) recordImpressionOnce(ad.id, 'home_banner');
        });

        var closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'ad-home-banner-close';
        closeBtn.setAttribute('aria-label', '关闭广告');
        closeBtn.innerHTML = '&times;';
        closeBtn.onclick = function (e) {
            e.preventDefault();
            e.stopPropagation();
            dismissBanner(wrap);
        };
        wrap.appendChild(closeBtn);

        startBannerCarousel(wrap, slides);

        host.parent.insertBefore(wrap, host.before);
        placeBannerBelowTopNav(wrap);
        if (!window.__flAdBannerDockBound) {
            window.__flAdBannerDockBound = true;
            window.addEventListener('resize', function () {
                placeBannerBelowTopNav(document.getElementById('flAdHomeBanner'));
            });
            window.addEventListener('orientationchange', function () {
                setTimeout(function () {
                    placeBannerBelowTopNav(document.getElementById('flAdHomeBanner'));
                }, 80);
            });
        }
    }

    function injectFeed() {
        var feedAds = pickSlotAds('feed_video');
        var track = document.getElementById('homeFeedTrack') || document.querySelector('.feed-track');
        if (!feedAds.length || !track) return;
        if (track.querySelector('.feed-page.ad-feed-card')) return;
        var pages = track.querySelectorAll('.feed-page:not(.ad-feed-card)');
        if (!pages.length) return;

        var ruleGap = deliveryRules('feed_video').minContentBetween || 5;
        function relayoutFeedPages() {
            Array.prototype.forEach.call(track.querySelectorAll('.feed-page'), function (p, i) {
                p.style.transform = 'translateY(' + (i * 100) + '%)';
                p.setAttribute('data-feed-index', String(i));
            });
        }
        var contentCount = track.querySelectorAll('.feed-page:not(.ad-feed-card)').length;
        /* 内容条数不够时缩短间隔，避免广告全堆在末尾、滑不到 */
        var interval = Math.min(ruleGap, Math.max(2, Math.floor(contentCount / (feedAds.length + 1)) || 2));
        feedAds.forEach(function (feedAd, i) {
            var page = document.createElement('div');
            page.className = 'feed-page ad-feed-card';
            page.id = 'flAdFeedCard-' + feedAd.id;
            page.setAttribute('data-ad-id', feedAd.id);
            var feedCover = coverOf(feedAd);
            var escH = function (v) { return String(v || '').replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
            /* 照线上 H5（HomeAdBanner feed-ad）：整屏素材黑底等比显示，左上「广告」、右上 ×，底部深色卡片放标题和文案，整张可点；
             * 没有右侧「不感兴趣 / 举报」和底部按钮。v1.6：数字商品广告在卡片里加商品条 */
            page.innerHTML =
                '<div class="feed-video ad-feed-media16" style="background:#080808 url(\'' + feedCover.replace(/'/g, '%27') + '\') center/contain no-repeat;height:100%"></div>' +
                '<span class="ad-label ad-label--feed">广告</span>' +
                '<button type="button" class="ad-feed-x16" data-ad-hide="1" aria-label="关闭广告">×</button>' +
                '<div class="ad-feed-caption16">' +
                '<strong>' + escH(feedAd.title) + '</strong>' +
                (feedAd.copy ? '<p>' + escH(feedAd.copy) + '</p>' : '') +
                (window.FLAdLanding && FLAdLanding.productBarHtml ? FLAdLanding.productBarHtml(feedAd) : '') +
                '</div>' +
                '<button type="button" class="ad-cta" data-ad-cta="1" hidden aria-label="' + feedCtaLabel(feedAd) + '"></button>';

            var livePages = track.querySelectorAll('.feed-page:not(.ad-feed-card)');
            var insertAt = interval * (i + 1) - 1;
            if (livePages.length > insertAt) track.insertBefore(page, livePages[insertAt]);
            else if (livePages.length) track.insertBefore(page, livePages[livePages.length - 1].nextSibling);
            else track.appendChild(page);

            recordImpressionOnce(feedAd.id, 'feed_video');
            /* 点按钮与点图片效果相同（docs/ad-source-landing-spec.md §5.5） */
            var feedArt = page.querySelector('.feed-video');
            if (feedArt) {
                feedArt.style.cursor = 'pointer';
                feedArt.onclick = function (e) {
                    e.stopPropagation();
                    page.querySelector('[data-ad-cta]').click();
                };
            }
            var prodBar = page.querySelector('[data-ad-product]');
            if (prodBar) prodBar.onclick = function (e) {
                e.stopPropagation();
                page.querySelector('[data-ad-cta]').click();
            };
            page.querySelector('[data-ad-cta]').onclick = function (e) {
                e.stopPropagation();
                if (window.FLAdService && FLAdService.openAdLanding) {
                    var res = FLAdService.openAdLanding(feedAd, { source: 'feed', placement: 'feed_video' });
                    if (res && res.ok === false) toast(res.message || '无法打开链接');
                    else if (res && res.data && res.data.message) toast(res.data.message);
                    return;
                }
                if (window.FLAdService && FLAdService.recordClick) FLAdService.recordClick(feedAd.id);
                var url = feedAd.landingUrl || '';
                if (feedAd.landingType === 'external' && url) {
                    var href = /^https?:\/\//i.test(url) ? url : ('https://' + url);
                    try { window.open(href, '_blank', 'noopener,noreferrer'); } catch (err) { /* ignore */ }
                    return;
                }
                toast(url ? ('广告跳转：' + url) : '广告跳转');
            };
            page.querySelector('[data-ad-hide]').onclick = function (e) {
                e.stopPropagation();
                page.remove();
                relayoutFeedPages();
            };
            var cap = page.querySelector('.ad-feed-caption16');
            if (cap) cap.onclick = function (e) {
                if (e.target.closest('[data-ad-product]')) return;
                e.stopPropagation();
                page.querySelector('[data-ad-cta]').click();
            };
        });
        relayoutFeedPages();
    }

    function inject() {
        injectBanner();
        injectFeed();
    }

    function scheduleInject() {
        if (injectScheduled) return;
        injectScheduled = true;
        setTimeout(function () {
            injectScheduled = false;
            refresh();
        }, 0);
        setTimeout(refresh, 400);
        setTimeout(refresh, 1200);
    }

    window.FLAdDisplayRefresh = refresh;
    window.addEventListener('fl-ad-store-changed', scheduleInject);
    window.addEventListener('fl-home-feed-ready', scheduleInject);

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', scheduleInject);
    } else {
        scheduleInject();
    }
})();
