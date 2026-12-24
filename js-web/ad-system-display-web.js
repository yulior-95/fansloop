/**
 * WEB 首页 · 广告展示
 * - home_banner：主栏顶部轮播（与 H5 同位能力）
 * - feed_video：竖滑原生帖，按投放密度插入
 */
(function () {
    if (!window.FLAdStore) return;

    var bannerTimer = null;

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/"/g, '&quot;');
    }

    function toast(msg) {
        if (typeof window.toast === 'function') window.toast(msg);
        else if (window.FLAdUser && FLAdUser.toast) FLAdUser.toast(msg);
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
            onDone: function () { /* 已写入 FLAdStore.risk */ }
        });
    }

    function deliveryRules(slot) {
        try {
            return (window.FLAdService && FLAdService.DELIVERY_RULES && FLAdService.DELIVERY_RULES[slot]) || {};
        } catch (e) {
            return {};
        }
    }

    function materialsOf(ad) {
        if (ad.materials && ad.materials.length) return ad.materials;
        if (ad.materialUrl) {
            return [{
                url: ad.materialUrl,
                type: ad.materialType || (/(\.mp4|\.webm|\.mov)(\?|$)/i.test(ad.materialUrl) ? 'video' : 'image')
            }];
        }
        return [];
    }

    function coverOf(ad) {
        var list = materialsOf(ad);
        return list[0] && list[0].url ? list[0].url : '';
    }

    function isVideoMat(m) {
        if (!m) return false;
        if (m.type === 'video' || m.kind === 'video') return true;
        return /(\.mp4|\.webm|\.mov)(\?|$)/i.test(m.url || '');
    }

    /** Web 横幅只取 web_banner；缺角色的旧图仍当作横幅。不取 H5 图章 / 弹框。 */
    function bannerImageSlides(ads) {
        var slides = [];
        (ads || []).forEach(function (ad) {
            var url = '';
            if (window.FLAdService && FLAdService.materialUrlByRole) {
                url = FLAdService.materialUrlByRole(ad, 'web_banner');
            }
            if (!url) {
                var imgs = materialsOf(ad).filter(function (m) {
                    return m && m.url && !isVideoMat(m) && m.role !== 'h5_chip' && m.role !== 'h5_popup';
                });
                url = (imgs[0] && imgs[0].url) || coverOf(ad);
            }
            if (url) slides.push({ ad: ad, url: url });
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
        /* 鼠标悬停、键盘聚焦时暂停轮播：避免点下去的瞬间换成下一张，落到别的广告 */
        var paused = false;
        wrap.addEventListener('mouseenter', function () { paused = true; });
        wrap.addEventListener('mouseleave', function () { paused = false; });
        wrap.addEventListener('focusin', function () { paused = true; });
        wrap.addEventListener('focusout', function () { paused = false; });
        clearBannerTimer();
        bannerTimer = setInterval(function () {
            if (paused) return;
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

    /** 按钮文案按落地变化（docs/ad-source-landing-spec.md §5.5） */
    function ctaLabel(ad) {
        return window.FLAdLanding ? FLAdLanding.ctaLabel(ad) : '查看详情';
    }

    function ctaIcon(ad) {
        var v = window.FLAdLanding ? FLAdLanding.landingValue(ad) : 'external';
        if (v === 'creator') return 'fa-user';
        if (v === 'creator_follow') return 'fa-user-plus';
        if (v === 'creator_subscribe') return 'fa-crown';
        if (v === 'live') return 'fa-tower-broadcast';
        if (v === 'product') return 'fa-bag-shopping';
        return 'fa-arrow-up-right-from-square';
    }

    function ctaGlassHtml(ad) {
        var tipId = 'devAdCtaTip_' + (ad.id || 'x');
        var tip =
            '按钮文案随落地变化：外部网页「查看详情」、进入主播主页「查看主页」、' +
            '自动弹出订阅「订阅 TA」、进入直播间「进入直播间」、数字商品「查看商品」（素材下方加商品条：标题 + 实时价格，点击弹商品半屏）。头部、底部两个按钮同一文案。' +
            '点击只跳转落地页，不在信息流里直接关注或订阅。外链点击时追加 utm_source=goodfans、utm_medium=ad、' +
            'utm_campaign=广告 ID、utm_content=feed_video；站内落地追加 gf_src、gf_sid、gf_pos、gf_act、gf_dt（下发凭证）。';
        return (
            '<span class="dev-glass-wrap dev-glass-wrap--feed dev-glass-wrap--pop-below ad-cta-glass">' +
            '<span class="dev-glass-sphere" tabindex="0" aria-describedby="' + tipId + '">' +
            '<span class="dev-glass-sphere-shine"></span>' +
            '<span class="dev-glass-sphere-txt">To 研发</span></span>' +
            '<span class="dev-glass-pop" id="' + tipId + '" role="tooltip">' + esc(tip) + '</span></span>'
        );
    }

    /** 照线上：信息流头部显示广告填写的「品牌名称」，没填再用广告主资料 */
    function advertiserBrand(ad) {
        if (ad && ad.brandName) return ad.brandName;
        try {
            var data = FLAdStore.load();
            var adv = (data.advertisers || []).filter(function (a) {
                return a.uid === ad.advertiserUid;
            })[0];
            if (adv && adv.companyName) return adv.companyName;
        } catch (e) { /* ignore */ }
        return ad.companyName || '品牌广告';
    }

    function advertiserAvatarHtml(ad, brand) {
        if (ad.brandLogoUrl) {
            return (
                '<div class="av av-md ad-feed-av has-logo" style="background-image:url(\'' +
                esc(ad.brandLogoUrl) +
                '\')" title="' + esc(brand || '') + '"></div>'
            );
        }
        var initial = String(brand || '广').charAt(0);
        return (
            '<div class="av av-md ad-feed-av" aria-hidden="true" title="' +
            esc(brand || '') +
            '">' + esc(initial) + '</div>'
        );
    }

    /** source：'feed' → feed_video；'web_banner' → Web 首页横幅 */
    function openLanding(ad, source) {
        if (window.FLAdService && FLAdService.openAdLanding) {
            var res = FLAdService.openAdLanding(ad, {
                source: source || '',
                placement: source === 'feed' ? 'feed_video' : (source === 'web_banner' ? 'web_banner' : '')
            });
            if (res && res.ok === false) toast(res.message || '无法打开链接');
            else if (res && res.data && res.data.message) toast(res.data.message);
            return;
        }
        var url = ad.landingUrl || '';
        if (ad.landingType === 'external' && url) {
            var href = /^https?:\/\//i.test(url) ? url : ('https://' + url);
            try { window.open(href, '_blank', 'noopener,noreferrer'); } catch (e) { /* ignore */ }
            return;
        }
        if (ad.landingType === 'creator' || ad.landingType === 'live') {
            toast(url ? ('进入主播主页：' + url) : '进入主播主页');
            return;
        }
        toast(url ? ('广告跳转：' + url) : '广告跳转');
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

    /** 频控打满时原型仍兜底展示投放中广告，但仍遵守单次会话上限 */
    function pickSlotAds(slot, ads) {
        var rules = deliveryRules(slot);
        var max = rules.maxPerSession || 3;
        var list = (ads || []).filter(function (a) { return a.slotCode === slot; });
        if (!list.length) {
            try {
                var all = (FLAdStore.getAds && FLAdStore.getAds()) || (FLAdStore.load().ads || []);
                list = all.filter(function (a) {
                    return a.slotCode === slot &&
                        a.auditStatus === 'approved' &&
                        (a.deliveryStatus === 'delivering' || a.deliveryStatus === 'active') &&
                        (a.payStatus === 'paid' || a.payStatus === 'none');
                });
                if (window.FLAdService && FLAdService.rankAdsForDelivery) {
                    list = FLAdService.rankAdsForDelivery(list, slot, {});
                }
            } catch (err) {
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
        } catch (err) { /* ignore */ }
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
        var banner = document.getElementById('flAdWebBanner');
        if (banner) banner.remove();
        document.querySelectorAll('.feed-stack-slide--ad, #flAdWebFeedSlide').forEach(function (el) {
            el.remove();
        });
    }

    function buildMediaHtml(ad) {
        var mats = materialsOf(ad);
        if (!mats.length) {
            return '<div class="post-media-wrap"><div class="post-media post-media--center ad-feed-media-empty">暂无素材</div></div>';
        }
        var first = mats[0];
        if (isVideoMat(first)) {
            var poster = (mats[1] && mats[1].url) || first.poster || coverOf(ad);
            return (
                '<div class="post-media-wrap">' +
                '<div class="post-media post-media--center post-media--video feed-video-wrap">' +
                '<video class="feed-stack-video" playsinline muted loop preload="metadata"' +
                (poster ? ' poster="' + esc(poster) + '"' : '') + '>' +
                '<source src="' + esc(first.url) + '" type="video/mp4"></video>' +
                '<div class="post-media-play feed-video-play-overlay" aria-hidden="true"><i class="fa-solid fa-play"></i></div>' +
                '</div></div>'
            );
        }
        var images = mats.filter(function (m) { return !isVideoMat(m); }).slice(0, 4);
        if (images.length >= 2) {
            return (
                '<div class="post-media-wrap"><div class="post-media post-media--center grid-2">' +
                images.map(function (m) {
                    return '<img class="ad-feed-img" src="' + esc(m.url) + '" alt="' + esc(ad.title || '') + '">';
                }).join('') +
                '</div></div>'
            );
        }
        return (
            '<div class="post-media-wrap"><div class="post-media post-media--center">' +
            '<img class="ad-feed-img" src="' + esc(images[0].url) + '" alt="' + esc(ad.title || '') + '">' +
            '</div></div>'
        );
    }

    function buildFeedAdSlide(ad) {
        var brand = advertiserBrand(ad);
        var copy = String(ad.copy || '').trim();
        var cta = ctaLabel(ad);
        var slide = document.createElement('div');
        slide.className = 'feed-stack-slide feed-stack-slide--ad';
        slide.id = 'flAdWebFeedSlide-' + ad.id;
        slide.setAttribute('data-feed-id', 'stack-rec-ad-' + ad.id);
        slide.setAttribute('data-ad-id', ad.id);

        var textHtml = copy
            ? '<div class="post-text">' + esc(copy) + '</div>'
            : '';

        slide.innerHTML =
            '<article class="post-card post-card--immersive ad-feed-card" data-post-type="ad" data-ad-id="' + esc(ad.id) + '">' +
            '<div class="post-head ad-feed-head">' +
            advertiserAvatarHtml(ad, brand) +
            '<div class="pi-info">' +
            '<div class="name">' + esc(brand) + ' <span class="ad-label">广告</span></div>' +
            /* 照线上 Web（HomeDeliveredAd 信息流）：顶栏只有头像、品牌名、「广告」；按钮只在底部 */
            '<div class="pi-meta-row">' + ctaGlassHtml(ad) + '</div></div>' +
            '</div>' +
            '<div class="post-card-body ad-feed-body">' +
            textHtml +
            buildMediaHtml(ad) +
            (window.FLAdLanding && FLAdLanding.productBarHtml ? FLAdLanding.productBarHtml(ad) : '') +
            '</div>' +
            '<div class="post-actions ad-feed-foot">' +
            '<button type="button" class="a-btn ad-cta" data-ad-cta="1"><i class="fa-solid ' + ctaIcon(ad) + '"></i><span>' + esc(cta) + '</span></button>' +
            '<button type="button" class="a-btn" data-ad-hide="1"><i class="fa-regular fa-eye-slash"></i><span>不感兴趣</span></button>' +
            '<button type="button" class="a-btn" data-ad-report="1"><i class="fa-regular fa-flag"></i><span>举报</span></button>' +
            '</div>' +
            '</article>';

        /* 2026-12-24：点广告图片与点底部按钮效果相同，打开落地（主播主页、订阅、直播间、商品、外链都一样）；
           广告图片不再走贴文的「点图放大」。视频仍是点击播放 / 暂停 */
        slide.querySelectorAll('[data-ad-cta], [data-ad-product], .ad-feed-img').forEach(function (btn) {
            btn.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                openLanding(ad, 'feed');
            });
        });
        var hide = slide.querySelector('[data-ad-hide]');
        if (hide) hide.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            slide.remove();
            if (typeof window.FL_refreshFeedStacks === 'function') window.FL_refreshFeedStacks();
            toast('将减少此类广告（原型）');
        });
        var report = slide.querySelector('[data-ad-report]');
        if (report) report.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            openAdReport(ad);
        });
        return slide;
    }

    function bannerHost() {
        var tabs = document.getElementById('feedTabs');
        if (tabs && tabs.parentNode) return { parent: tabs.parentNode, before: tabs.nextSibling };
        var col = document.querySelector('.feed-main-col');
        if (col) return { parent: col, before: col.firstChild };
        return null;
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

    function injectBannerAds(ads) {
        var banners = pickSlotAds('home_banner', ads);
        var host = bannerHost();
        var slides = bannerImageSlides(banners);
        if (!slides.length || !host || bannerDismissed()) return;
        if (document.getElementById('flAdWebBanner')) return;

        var wrap = document.createElement('div');
        wrap.id = 'flAdWebBanner';
        wrap.className = 'ad-home-banner-carousel ad-home-banner-carousel--web';
        wrap.setAttribute('data-ad-slot', 'home_banner');

        slides.forEach(function (item, i) {
            var ad = item.ad;
            var slide = document.createElement('button');
            slide.type = 'button';
            slide.className = 'ad-home-banner' + (i === 0 ? ' is-on' : '');
            slide.setAttribute('data-ad-id', ad.id);
            slide.setAttribute('data-mat-idx', String(i));
            slide.setAttribute('aria-label', '广告 ' + (ad.title || '品牌推广'));
            /* 落地「进入直播间」（直播间加热）的横幅在「广告」旁标 LIVE（2026-12-24 定） */
            slide.innerHTML =
                '<span class="ad-home-banner-tags"><span class="tag">广告</span>' + (ad.landingType === 'live' ? '<span class="ad-live-badge" aria-label="直播中">LIVE</span>' : '') + '</span>' +
                '<div class="ad-home-banner-inner ad-home-banner-inner--full">' +
                '<div class="ad-home-banner-art" role="img" aria-label="' + esc(ad.title || '品牌推广') + '" style="background-image:url(\'' + esc(item.url) + '\')"></div>' +
                '</div>';
            slide.addEventListener('click', function () { openLanding(ad, 'web_banner'); });
            wrap.appendChild(slide);
            if (i === 0) recordImpressionOnce(ad.id, 'home_banner');
        });

        var closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'ad-home-banner-close';
        closeBtn.setAttribute('aria-label', '关闭广告');
        closeBtn.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
        closeBtn.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            dismissBanner(wrap);
        });
        wrap.appendChild(closeBtn);

        startBannerCarousel(wrap, slides);
        host.parent.insertBefore(wrap, host.before);
    }

    function injectFeedAds(ads) {
        var feedAds = pickSlotAds('feed_video', ads);
        var track = document.getElementById('feedStackTrack');
        if (!feedAds.length || !track) return;
        if (track.querySelector('.feed-stack-slide--ad')) return;
        var ruleGap = deliveryRules('feed_video').minContentBetween || 5;
        var contentCount = track.querySelectorAll('.feed-stack-slide:not(.feed-stack-slide--ad)').length;
        /* 内容不够时缩短间隔，首条广告尽早出现，避免滑很久才看到投放中广告 */
        var interval = Math.min(ruleGap, Math.max(2, Math.floor(contentCount / (feedAds.length + 1)) || 2));
        feedAds.forEach(function (feedAd, i) {
            var slide = buildFeedAdSlide(feedAd);
            var slides = track.querySelectorAll('.feed-stack-slide:not(.feed-stack-slide--ad)');
            var insertAt = interval * (i + 1) - 1;
            if (slides.length > insertAt) track.insertBefore(slide, slides[insertAt]);
            else if (slides.length) track.insertBefore(slide, slides[slides.length - 1].nextSibling);
            else track.appendChild(slide);
            recordImpressionOnce(feedAd.id, 'feed_video');
        });
        if (typeof window.FL_refreshFeedStacks === 'function') window.FL_refreshFeedStacks();
    }

    function run() {
        var all = deliveringAds();
        injectBannerAds(all.length ? all : deliveringAds('home_banner'));
        injectFeedAds(all.length ? all : deliveringAds('feed_video'));
    }

    function refresh() {
        removeInjected();
        run();
    }

    function scheduleRun() {
        setTimeout(run, 500);
        setTimeout(run, 1200);
    }

    window.FLAdDisplayRefresh = refresh;
    window.addEventListener('fl-ad-store-changed', function () {
        removeInjected();
        scheduleRun();
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', scheduleRun);
    } else {
        scheduleRun();
    }
})();
