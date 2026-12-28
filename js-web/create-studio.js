/**

 * 创建内容工作室 · 类型切换 / 预览 / 媒体 / 定价 / 发布

 */

(function () {

    var currentType = 'image';

    var videoUploaded = false;

    var MAX_MEDIA = 9;

    var LS_DRAFT_PREFIX = 'fl_cr_draft_';

    var pendingEditMode = false;

    var pendingEditRow = null;

    var editorZone = document.getElementById('createEditorZone');

    var typeGrid = document.getElementById('createTypeGrid');



    var toast = document.getElementById('crToast');

    var drawer = document.getElementById('previewDrawer');

    var pvHead = document.getElementById('pvHeadLabel');

    var pvBodyTitle = document.getElementById('pvBodyTitle');

    var pvBodyText = document.getElementById('pvBodyText');

    var pvImgs = document.getElementById('pvImgs');

    var pvVideo = document.getElementById('pvVideo');

    var successOverlay = document.getElementById('pubSuccessOverlay');



    var mediaGrid = document.getElementById('mediaPreviewGrid');

    var mediaAddBtn = document.getElementById('mediaAddBtn');

    var mediaFileInput = document.getElementById('mediaFileInput');



    var priceGrid = document.getElementById('priceGrid');

    var rowPpvPrice = document.getElementById('rowPpvPrice');

    var inputPpvPrice = document.getElementById('inputPpvPrice');

    var priceSubDisplay = document.getElementById('priceSubDisplay');

    var pricePpvDisplay = document.getElementById('pricePpvDisplay');

    /** 订阅价来自创作者会员档位，创建页不可改 */
    var PLAN_SUB_PRICE = '28';

    function hasSubscriptionPriceConfigured() {
        return !!(window.CreatorSubscriptionStore && CreatorSubscriptionStore.hasConfiguredPrice());
    }

    function refreshPlanSubPrice() {
        var m = window.CreatorSubscriptionStore && CreatorSubscriptionStore.getMonthlyPrice
            ? CreatorSubscriptionStore.getMonthlyPrice()
            : null;
        PLAN_SUB_PRICE = m != null ? String(m) : '28';
    }

    function promptSetSubscriptionPrice() {
        showToast('请先前往设置页面设置会员订阅价格');
        setTimeout(function () {
            if (window.confirm('尚未设置会员订阅价格，是否前往「会员订阅设置」？')) {
                location.href = 'settings-subscription.html';
            }
        }, 320);
    }

    var createMonetizeCard = document.getElementById('createMonetizeCard');

    var pvBadges = document.getElementById('pvBadges');

    var pvPaywall = document.getElementById('pvPaywall');

    var pvPaywallSub = document.getElementById('pvPaywallSub');

    var pvPaywallCta = document.getElementById('pvPaywallCta');



    var DEMO_POOL = [

        'https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=400&q=80',

        'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=400&q=80',

        'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=400&q=80',

        'https://images.unsplash.com/photo-1518837695005-2083093ee35b?w=400&q=80'

    ];



    refreshPlanSubPrice();
    var pricing = hasSubscriptionPriceConfigured()
        ? { free: false, sub: true, ppv: false }
        : { free: true, sub: false, ppv: false };



    function showToast(msg) {
        if (!toast) return;
        toast.textContent = msg;
        toast.classList.add('show');
        setTimeout(function () { toast.classList.remove('show'); }, 2400);
    }
    window.crShowToast = showToast;



    function getEditorTitle() {

        var panel = document.getElementById('panel' + currentType.charAt(0).toUpperCase() + currentType.slice(1));

        return panel ? panel.querySelector('.title-input')?.value || '' : '';

    }



    function getEditorText() {

        var panel = document.getElementById('panel' + currentType.charAt(0).toUpperCase() + currentType.slice(1));

        return panel ? panel.querySelector('.editor-text')?.value || '' : '';

    }



    function renderPreviewImages(urls) {

        if (!pvImgs) return;

        pvImgs.innerHTML = '';

        (urls || []).forEach(function (url) {

            var cell = document.createElement('div');

            cell.style.backgroundImage = "url('" + url + "')";

            pvImgs.appendChild(cell);

        });

        pvImgs.style.display = urls && urls.length ? 'grid' : 'none';

    }



    function openPreview(opts) {

        opts = opts || {};

        if (pvHead) pvHead.textContent = opts.head || '订阅者视角';

        if (pvBodyTitle) pvBodyTitle.textContent = opts.title || getEditorTitle() || '未命名';

        if (pvBodyText) pvBodyText.textContent = opts.text || getEditorText() || '';



        var isVideo = opts.kind === 'video';

        if (pvVideo) {

            if (isVideo && opts.videoPoster) {

                pvVideo.style.backgroundImage = "url('" + opts.videoPoster + "')";

                pvVideo.classList.add('show');

                pvVideo.setAttribute('aria-hidden', 'false');

            } else {

                pvVideo.classList.remove('show');

                pvVideo.style.backgroundImage = '';

                pvVideo.setAttribute('aria-hidden', 'true');

            }

        }



        if (isVideo) {

            renderPreviewImages([]);

        } else if (opts.images && opts.images.length) {

            renderPreviewImages(opts.images);

        } else if (opts.hideImgs) {

            renderPreviewImages([]);

        } else {

            var urls = [];

            mediaGrid?.querySelectorAll('.mp-cell:not(.add)').forEach(function (c) {

                var src = c.getAttribute('data-src') || '';

                if (src) urls.push(src);

            });

            renderPreviewImages(urls);

        }



        if (window.FLCreatorWatermark) {
            var wmOn = currentType !== 'live' && window.FLCreatorWatermark.isCreateEnabled();
            var wmText = window.FLCreatorWatermark.createText();
            if (pvVideo) {
                if (wmOn && pvVideo.classList.contains('show')) window.FLCreatorWatermark.mount(pvVideo, wmText);
                else window.FLCreatorWatermark.remove(pvVideo);
            }
            if (pvImgs) {
                if (wmOn && pvImgs.style.display !== 'none') window.FLCreatorWatermark.mount(pvImgs, wmText);
                else window.FLCreatorWatermark.remove(pvImgs);
            }
        }

        if (!opts.skipMonetize) applyPreviewMonetization(opts);

        drawer.classList.add('show');

        drawer.setAttribute('aria-hidden', 'false');

    }



    function getSubPrice() {

        return PLAN_SUB_PRICE;

    }



    function getPpvPrice() {

        return inputPpvPrice?.value || '5';

    }



    /** 发布前置校验：图文 / 视频必须选到三级内容类别 */
    function requireCategory(type) {

        var CAT = window.FL_CreateCategory;

        if (!CAT) {
            showToast('分类组件未加载，请刷新页面后再发布');
            return false;
        }

        if (!CAT.get(type)) {
            showToast('请先选择内容分类（一级 + 二级）');
            CAT.open(type);
            return false;
        }

        if (!CAT.getAiLabel(type)) {
            showToast('请选择 AI 标记后再发布');
            var field = document.querySelector('[data-cat-extra="' + type + '"] [data-field="ai"]');
            if (field) {
                field.classList.add('is-invalid');
                field.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            return false;
        }

        if (CAT.commitTags && !CAT.commitTags(type)) return false;

        return true;

    }

    function categorySentence(type) {

        var CAT = window.FL_CreateCategory;

        var label = CAT ? CAT.getLabel(type) : '';

        return label ? '已归类到「' + label + '」。' : '';

    }

    function getPublishPricingMessage(kind) {

        var ppv = getPpvPrice();

        var label = kind === 'video' ? '视频' : '图文';

        var CAT = window.FL_CreateCategory;
        var rating = CAT && CAT.getRating ? CAT.getRating(kind) : 'all';
        var note = rating === 'adult'
            ? '仅对已开启 18+ 的成年用户可见。'
            : rating === 'sensitive'
                ? '敏感内容默认模糊显示，用户点开后才能查看。'
                : '';
        if (note) {
            return (pricing.free ? label + '已免费发布。' : getPublishPricingMessageBase(kind, pricing, ppv, label)) + note;
        }
        return getPublishPricingMessageBase(kind, pricing, ppv, label);
    }

    function getPublishPricingMessageBase(kind, pricing, ppv, label) {
        if (pricing.free) return label + '已公开发布，所有人可在发现页查看完整内容。';

        if (pricing.sub && pricing.ppv) {

            return label + '已发布：订阅者可优先观看，未订阅粉丝付 ' + ppv + ' USDT 可按篇购买。';

        }

        if (pricing.ppv) return '按篇购买' + label + '已发布，未订阅粉丝付 ' + ppv + ' USDT 即可查看。';

        return label + '已发布，订阅者将在 Feed 中看到你的内容。';

    }



    function applyPreviewMonetization(opts) {

        opts = opts || {};

        var badges = [];

        var catLabel = opts.categoryLabel != null
            ? opts.categoryLabel
            : (window.FL_CreateCategory ? window.FL_CreateCategory.getLabel(currentType) : '');

        if (catLabel) badges.push({ cls: 'cat', text: catLabel });

        if (opts.pricingFree || pricing.free) badges.push({ cls: 'free', text: '免费公开' });

        if (opts.pricingSub || pricing.sub) badges.push({ cls: 'sub', text: '订阅专属' });

        if (opts.pricingPpv || pricing.ppv) badges.push({ cls: 'ppv', text: '按篇 ' + (opts.ppvPrice || getPpvPrice()) + ' USDT' });



        if (pvBadges) {

            pvBadges.innerHTML = badges.map(function (b) {

                return '<span class="pm-badge ' + b.cls + '">' + b.text + '</span>';

            }).join('');

            pvBadges.style.display = badges.length ? 'flex' : 'none';

        }



        var showPaywall = opts.showPaywall != null ? opts.showPaywall : (!pricing.free && pricing.ppv);

        var head = opts.head;

        if (!head) {

            if (pricing.free) head = '公域访客视角';

            else if (pricing.ppv && !pricing.sub) head = '未订阅粉丝视角';

            else head = '订阅者视角';

        }

        if (pvHead) pvHead.textContent = head;



        if (pvPaywall) {

            pvPaywall.classList.toggle('show', showPaywall);

            pvPaywall.setAttribute('aria-hidden', showPaywall ? 'false' : 'true');

        }

        if (showPaywall) {

            var ppv = opts.ppvPrice || getPpvPrice();

            if (pvPaywallSub) {

                pvPaywallSub.textContent = pricing.sub

                    ? '你已订阅可直接观看；未订阅粉丝付 ' + ppv + ' USDT 即可看完整内容'

                    : '付 ' + ppv + ' USDT 即可看完整内容';

            }

            if (pvPaywallCta) pvPaywallCta.textContent = '购买 ' + ppv + ' USDT';

        }

    }



    function closePreview() {

        drawer.classList.remove('show');

        drawer.setAttribute('aria-hidden', 'true');

    }



    function openSuccess(msg) {

        var el = document.getElementById('pubSuccessMsg');

        if (el && msg) el.textContent = msg;

        if (successOverlay) successOverlay.classList.add('show');

    }



    function closeSuccess() {

        if (successOverlay) successOverlay.classList.remove('show');

    }



    function countMediaCells() {

        return mediaGrid ? mediaGrid.querySelectorAll('.mp-cell:not(.add)').length : 0;

    }



    function syncCoverTag() {

        if (!mediaGrid) return;

        mediaGrid.querySelectorAll('.mp-cell:not(.add)').forEach(function (c, i) {

            c.classList.toggle('cover-tag', i === 0);

        });

    }



    function syncActionBarMedia() { /* 已移除统计文案 */ }

    function hasDraft(type) {

        try { return !!localStorage.getItem(LS_DRAFT_PREFIX + type); } catch (e) { return false; }

    }

    function getDraftPayload(type) {

        try {

            var raw = localStorage.getItem(LS_DRAFT_PREFIX + type);

            return raw ? JSON.parse(raw) : null;

        } catch (e) { return null; }

    }

    function loadDraftForType(type) {

        if (type === 'live') return;

        var payload = getDraftPayload(type);

        if (!payload) return;

        var panel = document.getElementById('panel' + type.charAt(0).toUpperCase() + type.slice(1));

        if (!panel) return;

        var titleEl = panel.querySelector('.title-input');

        var textEl = panel.querySelector('.editor-text');

        if (titleEl && payload.title != null) titleEl.value = payload.title;

        if (textEl && payload.text != null) textEl.value = payload.text;

        if (payload.categoryId && window.FL_CreateCategory) {

            window.FL_CreateCategory.set(type, payload.categoryId);

        }

    }

    function saveDraftForType(type) {

        if (type === 'live') return;

        var panel = document.getElementById('panel' + type.charAt(0).toUpperCase() + type.slice(1));

        if (!panel) return;

        var payload = {

            title: panel.querySelector('.title-input')?.value || '',

            text: panel.querySelector('.editor-text')?.value || '',

            categoryId: window.FL_CreateCategory ? window.FL_CreateCategory.get(type) : null,
            primaryCategory: window.FL_CreateCategory ? window.FL_CreateCategory.getRoot(type) : null,
            rating: window.FL_CreateCategory ? window.FL_CreateCategory.getRating(type) : null,
            aiLabel: window.FL_CreateCategory ? window.FL_CreateCategory.getAiLabel(type) : null,
            tags: window.FL_CreateCategory ? window.FL_CreateCategory.getTags(type) : [],
            hashtags: window.FL_CreateCategory && window.FL_CreateCategory.getHashtags ? window.FL_CreateCategory.getHashtags(type) : [],
            // 语言与地区：选填，值为标签库 locale 族里的标签名，没选为空串（规格 §3.4）
            lang: window.FL_CreateCategory && window.FL_CreateCategory.getLocale ? window.FL_CreateCategory.getLocale(type).lang : '',
            region: window.FL_CreateCategory && window.FL_CreateCategory.getLocale ? window.FL_CreateCategory.getLocale(type).region : '',

            savedAt: Date.now()

        };

        try { localStorage.setItem(LS_DRAFT_PREFIX + type, JSON.stringify(payload)); } catch (e) {}

    }

    function clearDraftForType(type) {

        try { localStorage.removeItem(LS_DRAFT_PREFIX + type); } catch (e) {}

    }

    function syncActionBarButtons() {

        var bar = document.getElementById('createActionBar');

        var saveDraftBtn = document.getElementById('btnSaveDraft');

        var clearDraftBtn = document.getElementById('btnClearDraft');

        var draftGlass = document.getElementById('draftDevGlassWrap');

        var pubBtn = document.getElementById('btnPublishMain');

        if (bar) bar.classList.toggle('is-pending-edit', pendingEditMode);

        if (pendingEditMode) {

            if (saveDraftBtn) saveDraftBtn.style.display = 'none';

            if (clearDraftBtn) clearDraftBtn.style.display = 'none';

            if (draftGlass) draftGlass.style.display = 'none';

            if (pubBtn) pubBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> 重新提交审核';

            return;

        }

        var isLive = currentType === 'live';

        var editorOpen = editorZone?.classList.contains('is-open');

        var has = !isLive && hasDraft(currentType);

        var showDraftActions = editorOpen && !isLive;

        if (saveDraftBtn) saveDraftBtn.style.display = showDraftActions && !has ? '' : 'none';

        if (clearDraftBtn) clearDraftBtn.style.display = showDraftActions && has ? '' : 'none';

        if (draftGlass) draftGlass.style.display = showDraftActions ? '' : 'none';

        var previewBtn = document.getElementById('btnPreviewPublish');

        if (previewBtn) previewBtn.style.display = (!isLive && editorOpen) ? '' : 'none';

        if (pubBtn) {

            if (currentType === 'live') {

                if (window.crUpdatePublishButton) window.crUpdatePublishButton('live');

                else pubBtn.innerHTML = '<i class="fa-solid fa-tower-broadcast"></i> 进入主播直播间';

            } else if (currentType === 'video') {

                pubBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> 提交视频审核';

            } else {

                pubBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> 立即发布';

            }

        }

    }



    function syncMonetizeVisibility() {

        if (!createMonetizeCard) return;

        var hide = currentType === 'live' || pendingEditMode;

        createMonetizeCard.classList.toggle('is-hidden', hide);

    }

    function openCreateEditor(type) {

        if (pendingEditMode && type !== currentType) {

            showToast('审核编辑中不可切换内容类型，请先保存或取消编辑');

            return;

        }

        if (editorZone) editorZone.classList.add('is-open');

        setType(type);

        setTimeout(function () {

            editorZone?.scrollIntoView({ behavior: 'smooth', block: 'start' });

        }, 60);

    }

    function fillPendingContentFromBtn(btn, kind) {

        var panel = document.getElementById('panel' + kind.charAt(0).toUpperCase() + kind.slice(1));

        if (!panel) return;

        var title = btn.getAttribute('data-title') || '';

        var desc = btn.getAttribute('data-desc') || '';

        var titleEl = panel.querySelector('.title-input');

        var textEl = panel.querySelector('.editor-text') || panel.querySelector('#liveNowDesc');

        if (titleEl) titleEl.value = title;

        if (textEl && desc) textEl.value = desc;

        if (kind === 'image' && mediaGrid && mediaAddBtn) {

            var urls = [];

            ['data-img1', 'data-img2', 'data-img3', 'data-img4'].forEach(function (attr) {

                var u = btn.getAttribute(attr);

                if (u) urls.push(u);

            });

            if (urls.length) {

                mediaGrid.querySelectorAll('.mp-cell:not(.add)').forEach(function (c) { c.remove(); });

                urls.forEach(function (u) { addMediaFromUrl(u); });

            }

        }

        if (kind === 'video') {

            var poster = btn.getAttribute('data-video-poster');

            var vz = document.getElementById('videoUploadZone');

            var st = document.getElementById('videoStatus');

            if (poster && vz) {

                videoUploaded = true;

                vz.classList.add('has-video');

                vz.style.backgroundImage = "url('" + poster + "')";

                if (st) st.textContent = '已载入审核稿件关联画面（原型）';

            }

        }

    }

    function enterPendingEdit(btn) {

        pendingEditMode = true;

        pendingEditRow = btn.closest('tr');

        var kind = btn.getAttribute('data-kind') || 'image';

        var title = btn.getAttribute('data-title') || '';

        var kindLabel = kind === 'video' ? '视频' : kind === 'live' ? '直播' : '图文';

        typeGrid?.classList.add('type-locked');

        if (editorZone) editorZone.classList.add('is-open');

        setType(kind);

        requestAnimationFrame(function () {

            requestAnimationFrame(function () {

                fillPendingContentFromBtn(btn, kind);

                syncActionBarButtons();

                showToast('已选中「' + kindLabel + '」并载入「' + title + '」到下方编辑器');

                typeGrid?.scrollIntoView({ behavior: 'smooth', block: 'center' });

                setTimeout(function () {

                    editorZone?.scrollIntoView({ behavior: 'smooth', block: 'start' });

                }, 120);

            });

        });

    }

    function exitPendingEdit(restorePublish) {

        pendingEditMode = false;

        pendingEditRow = null;

        typeGrid?.classList.remove('type-locked');

        syncActionBarButtons();

        if (restorePublish !== false) setType(currentType);

    }

    function initPendingRowActions() {

        document.querySelectorAll('#pending tbody tr[data-pending-status]').forEach(function (tr) {

            var status = tr.getAttribute('data-pending-status');

            var editBtn = tr.querySelector('.btn-edit');

            var cancelBtn = tr.querySelector('.btn-cancel');

            if (editBtn) {

                if (status === 'rejected') {

                    editBtn.classList.remove('is-hidden');

                    editBtn.disabled = false;

                } else {

                    editBtn.classList.add('is-hidden');

                    editBtn.disabled = true;

                }

            }

            if (cancelBtn) {

                cancelBtn.classList.toggle('is-hidden', status !== 'rejected' && status !== 'reviewing');

            }

        });

    }



    function createMediaCell(src) {

        var cell = document.createElement('div');

        cell.className = 'mp-cell';

        cell.setAttribute('data-src', src);

        cell.style.backgroundImage = "url('" + src + "')";

        var del = document.createElement('span');

        del.className = 'del';

        del.setAttribute('role', 'button');

        del.setAttribute('tabindex', '0');

        del.title = '删除';

        del.innerHTML = '<i class="fa-solid fa-xmark"></i>';

        cell.appendChild(del);

        return cell;

    }



    function addMediaFromUrl(src) {

        if (!mediaGrid || !mediaAddBtn) return;

        if (countMediaCells() >= MAX_MEDIA) {

            showToast('最多上传 ' + MAX_MEDIA + ' 张图片');

            return;

        }

        mediaGrid.insertBefore(createMediaCell(src), mediaAddBtn);

        syncCoverTag();

        syncActionBarMedia();

    }



    function removeMediaCell(cell) {

        if (!mediaGrid || !cell || cell.classList.contains('add')) return;

        cell.remove();

        if (countMediaCells() === 0) {

            addMediaFromUrl(DEMO_POOL[0]);

            showToast('至少保留一张图片，已恢复示例图');

        }

        syncCoverTag();

        syncActionBarMedia();

    }



    function initMediaGallery() {

        if (!mediaGrid) return;



        mediaGrid.addEventListener('click', function (e) {

            var del = e.target.closest('.del');

            if (del) {

                e.stopPropagation();

                removeMediaCell(del.closest('.mp-cell'));

                return;

            }

            if (e.target.closest('#mediaAddBtn') || e.target.closest('.mp-cell.add')) {

                if (countMediaCells() >= MAX_MEDIA) {

                    showToast('最多上传 ' + MAX_MEDIA + ' 张图片');

                    return;

                }

                mediaFileInput?.click();

            }

        });



        mediaAddBtn?.addEventListener('keydown', function (e) {

            if (e.key === 'Enter' || e.key === ' ') {

                e.preventDefault();

                mediaFileInput?.click();

            }

        });



        mediaFileInput?.addEventListener('change', function () {

            var files = mediaFileInput.files;

            if (!files || !files.length) return;

            Array.prototype.forEach.call(files, function (file, i) {

                if (countMediaCells() >= MAX_MEDIA) return;

                var reader = new FileReader();

                reader.onload = function (ev) {

                    addMediaFromUrl(ev.target.result);

                };

                reader.readAsDataURL(file);

            });

            mediaFileInput.value = '';

            showToast('图片已添加（原型）');

        });



        // 双击添加区：从图库池追加（无文件选择时演示）

        mediaAddBtn?.addEventListener('dblclick', function (e) {

            e.preventDefault();

            var url = DEMO_POOL[countMediaCells() % DEMO_POOL.length];

            addMediaFromUrl(url);

            showToast('已从图库添加示例图');

        });

    }



    function getPriceCell(mode) {

        return priceGrid?.querySelector('.price-cell[data-mode="' + mode + '"]');

    }



    function syncPriceUI() {

        var freeEl = getPriceCell('free');

        var subEl = getPriceCell('sub');

        var ppvEl = getPriceCell('ppv');

        var paidActive = pricing.sub || pricing.ppv;



        if (freeEl) {

            freeEl.classList.toggle('selected', pricing.free);

            freeEl.classList.toggle('disabled', paidActive);

        }

        if (subEl) {
            subEl.classList.toggle('checked', pricing.sub);
            var locked = !hasSubscriptionPriceConfigured();
            subEl.classList.toggle('is-locked', locked);
            subEl.setAttribute('aria-disabled', locked ? 'true' : 'false');
            var subHint = subEl.querySelector('.sub');
            if (subHint && locked) {
                subHint.setAttribute('data-locked-hint', '1');
                subHint.textContent = '未设置会员价 · 请先到设置页配置';
            } else if (subHint && subHint.getAttribute('data-locked-hint') === '1') {
                subHint.removeAttribute('data-locked-hint');
                subHint.textContent = '仅订阅者可见 · 价格在会员档位设置';
            }
        }

        if (ppvEl) ppvEl.classList.toggle('checked', pricing.ppv);



        if (rowPpvPrice) rowPpvPrice.classList.toggle('show', pricing.ppv);



        if (priceSubDisplay) priceSubDisplay.textContent = PLAN_SUB_PRICE;

        if (pricePpvDisplay && inputPpvPrice) pricePpvDisplay.textContent = inputPpvPrice.value || '5';

    }



    function togglePriceMode(mode) {

        if (mode === 'free') {

            if (pricing.free) return;

            pricing = { free: true, sub: false, ppv: false };

        } else if (mode === 'sub') {

            if (!pricing.sub && !hasSubscriptionPriceConfigured()) {
                promptSetSubscriptionPrice();
                return;
            }

            pricing.free = false;

            pricing.sub = !pricing.sub;

            if (!pricing.sub && !pricing.ppv) pricing.free = true;

        } else if (mode === 'ppv') {

            pricing.free = false;

            pricing.ppv = !pricing.ppv;

            if (!pricing.sub && !pricing.ppv) pricing.free = true;

        }

        syncPriceUI();

    }



    function initPricing() {

        if (!priceGrid) return;

        refreshPlanSubPrice();
        if (!hasSubscriptionPriceConfigured() && pricing.sub) {
            pricing = { free: true, sub: false, ppv: false };
        }

        syncPriceUI();



        priceGrid.addEventListener('click', function (e) {

            var cell = e.target.closest('.price-cell');

            if (!cell || cell.classList.contains('disabled')) return;

            togglePriceMode(cell.getAttribute('data-mode'));

        });



        priceGrid.addEventListener('keydown', function (e) {

            if (e.key !== 'Enter' && e.key !== ' ') return;

            var cell = e.target.closest('.price-cell');

            if (!cell || cell.classList.contains('disabled')) return;

            e.preventDefault();

            togglePriceMode(cell.getAttribute('data-mode'));

        });



        inputPpvPrice?.addEventListener('input', syncPriceUI);

    }



    function setType(type) {

        currentType = type;

        document.querySelectorAll('.type-card').forEach(function (c) {

            c.classList.toggle('selected', c.getAttribute('data-type') === type);

        });

        ['image', 'video', 'live'].forEach(function (t) {

            var panel = document.getElementById('panel' + t.charAt(0).toUpperCase() + t.slice(1));

            if (panel) panel.style.display = t === type ? 'block' : 'none';
        });
        if (window.crToggleLiveOnlyUI) window.crToggleLiveOnlyUI(type === 'live');
        var wmRow = document.getElementById('rowContentWatermark');
        if (wmRow) wmRow.style.display = type === 'live' ? 'none' : '';

        if (editorZone?.classList.contains('is-open') && type !== 'live') loadDraftForType(type);

        syncMonetizeVisibility();

        syncActionBarButtons();

    }



    document.querySelectorAll('.type-card[data-type]').forEach(function (card) {

        card.addEventListener('click', function () {

            openCreateEditor(card.getAttribute('data-type'));

        });

    });



    document.getElementById('pvClose')?.addEventListener('click', closePreview);

    drawer?.addEventListener('click', function (e) { if (e.target === drawer) closePreview(); });



    document.querySelectorAll('.btn-pending-preview').forEach(function (btn) {

        btn.addEventListener('click', function () {

            var title = btn.getAttribute('data-title') || '';

            var kind = btn.getAttribute('data-kind') || 'image';

            var desc = btn.getAttribute('data-desc') || '此为待审核内容的发布效果预览（原型）。';

            var images = [];

            ['data-img1', 'data-img2', 'data-img3', 'data-img4'].forEach(function (attr) {

                var u = btn.getAttribute(attr);

                if (u) images.push(u);

            });

            openPreview({

                kind: kind,

                title: title,

                text: desc,

                categoryLabel: btn.getAttribute('data-category') || '',

                videoPoster: btn.getAttribute('data-video-poster') || '',

                images: kind === 'image' ? images : []

            });

        });

    });



    document.getElementById('btnPreviewPublish')?.addEventListener('click', function () {

        if (pendingEditMode || currentType === 'live') return;

        openPreview({

            kind: currentType === 'video' ? 'video' : 'image',

            title: getEditorTitle(),

            text: getEditorText(),

            videoPoster: currentType === 'video'

                ? (document.getElementById('videoUploadZone')?.style.backgroundImage || '').replace(/^url\(['"]?|['"]?\)$/g, '')

                : ''

        });

    });



    document.getElementById('btnPublishMain')?.addEventListener('click', function () {

        if (pendingEditMode) {

            openSuccess('修改已重新提交审核，通过后将更新线上内容（原型）。');

            if (pendingEditRow) {

                var titleCell = pendingEditRow.cells[1];

                if (titleCell) {

                    var panel = document.getElementById('panel' + currentType.charAt(0).toUpperCase() + currentType.slice(1));

                    var t = panel?.querySelector('.title-input')?.value;

                    if (t) titleCell.textContent = t;

                }

                pendingEditRow.setAttribute('data-pending-status', 'reviewing');

                var stCell = pendingEditRow.cells[3];

                if (stCell) stCell.innerHTML = '<span class="status-pill reviewing"><i class="fa-solid fa-spinner fa-spin"></i> 审核中</span>';

                initPendingRowActions();

            }

            exitPendingEdit();

            return;

        }

        if (currentType === 'live') {
            if (window.crIsLivePreview && window.crIsLivePreview()) {
                var pt = document.getElementById('livePreviewTime')?.value || '';
                var label = pt ? pt.replace('T', ' ') : '待定';
                openSuccess('直播预告已作为图文动态发布到 Feed，计划开播时间 ' + label + '，请注意开播时间。');
                showToast('直播预告已发布（图文）');
            } else {
                // 规格 §7.1：开播必选分级和内容一级
                if (window.FL_LIVE_CATEGORY && !window.FL_LIVE_CATEGORY.validate(showToast)) return;
                var liveMeta = null;
                if (window.LiveMetaStore && window.LiveMetaStore.saveFromCreateForm) {
                    liveMeta = window.LiveMetaStore.saveFromCreateForm();
                }
                if (window.FL_LIVE_CATEGORY) {
                    window.FL_LIVE_CATEGORY.publishLivePost(liveMeta && liveMeta.title ? { title: liveMeta.title } : null);
                }
                location.href = 'create-live-host.html';
            }
            return;
        }

        if (currentType === 'video') {

            if (!videoUploaded) {

                showToast('请先上传视频文件');

                return;

            }

            if (!requireCategory('video')) return;

            if (window.FLCreatorWatermark) window.FLCreatorWatermark.rememberFromCreate();

            openSuccess('视频已提交审核。' + categorySentence('video') + getPublishPricingMessage('video'));

            return;

        }

        if (!requireCategory('image')) return;

        if (window.FLCreatorWatermark) window.FLCreatorWatermark.rememberFromCreate();

        openSuccess(categorySentence('image') + getPublishPricingMessage('image'));

    });



    document.getElementById('pubSuccessClose')?.addEventListener('click', closeSuccess);

    successOverlay?.addEventListener('click', function (e) {

        if (e.target === successOverlay) closeSuccess();

    });



    var videoZone = document.getElementById('videoUploadZone');

    var videoInput = document.getElementById('videoFileInput');

    if (videoZone && videoInput) {

        videoZone.addEventListener('click', function () { videoInput.click(); });

        videoInput.addEventListener('change', function () {

            if (videoInput.files && videoInput.files[0]) {

                videoUploaded = true;

                videoZone.classList.add('has-video');

                videoZone.style.backgroundImage = "url('https://picsum.photos/seed/video-upload-thumb/1200/675')";

                var st = document.getElementById('videoStatus');

                if (st) st.textContent = '已选择：' + videoInput.files[0].name;

                syncActionBarButtons();

            }

        });

    }



    var pendingCancelOverlay = document.getElementById('pendingCancelOverlay');

    var pendingCancelSub = document.getElementById('pendingCancelSub');

    var pendingCancelTargetRow = null;

    function openPendingCancelModal(btn) {

        pendingCancelTargetRow = btn.closest('tr');

        var t = btn.getAttribute('data-title') || '';

        if (pendingCancelSub) {

            pendingCancelSub.textContent = t

                ? '将取消「' + t + '」的审核申请，确认后该条从列表移除。'

                : '取消后该条将从待审核列表移除（原型演示）。';

        }

        if (pendingCancelOverlay) {

            pendingCancelOverlay.classList.add('show');

            pendingCancelOverlay.setAttribute('aria-hidden', 'false');

        }

    }

    function closePendingCancelModal() {

        pendingCancelTargetRow = null;

        if (pendingCancelOverlay) {

            pendingCancelOverlay.classList.remove('show');

            pendingCancelOverlay.setAttribute('aria-hidden', 'true');

        }

    }

    function updatePendingListCount() {

        var n = document.querySelectorAll('#pending tbody tr[data-pending-status]').length;

        var tag = document.querySelector('#pending .tag-warning');

        if (tag) tag.innerHTML = '<i class="fa-solid fa-clock"></i> ' + n + ' 条（待审核 / 不通过）';

    }

    document.getElementById('pendingCancelDismiss')?.addEventListener('click', closePendingCancelModal);

    pendingCancelOverlay?.addEventListener('click', function (e) {

        if (e.target === pendingCancelOverlay) closePendingCancelModal();

    });

    document.getElementById('pendingCancelConfirm')?.addEventListener('click', function () {

        var tr = pendingCancelTargetRow;

        if (!tr) { closePendingCancelModal(); return; }

        var t = tr.querySelector('.btn-cancel')?.getAttribute('data-title') || '';

        if (pendingEditMode && pendingEditRow === tr) exitPendingEdit();

        tr.remove();

        updatePendingListCount();

        closePendingCancelModal();

        showToast(t ? '已取消「' + t + '」' : '已取消发布内容');

    });

    document.querySelectorAll('.pending-actions .btn-cancel').forEach(function (btn) {

        btn.addEventListener('click', function () {

            if (btn.classList.contains('is-hidden')) return;

            openPendingCancelModal(btn);

        });

    });

    document.querySelectorAll('.pending-actions .btn-edit').forEach(function (btn) {

        btn.addEventListener('click', function () {

            if (btn.disabled || btn.classList.contains('is-hidden')) return;

            enterPendingEdit(btn);

        });

    });

    document.getElementById('btnPendingSaveEdit')?.addEventListener('click', function () {

        if (!pendingEditMode) return;

        showToast('审核内容修改已保存（原型，未重新提审）');

    });

    document.getElementById('btnPendingCancelEdit')?.addEventListener('click', function () {

        if (!pendingEditMode) return;

        if (!confirm('放弃本次编辑？未保存的修改将丢失。')) return;

        exitPendingEdit();

        showToast('已取消编辑');

    });

    document.getElementById('btnSaveDraft')?.addEventListener('click', function () {

        if (pendingEditMode || currentType === 'live') return;

        saveDraftForType(currentType);

        syncActionBarButtons();

        showToast('「' + (currentType === 'video' ? '视频' : currentType === 'live' ? '直播' : '图文') + '」草稿已保存（每类型仅 1 份）');

    });

    document.getElementById('btnClearDraft')?.addEventListener('click', function () {

        if (pendingEditMode || currentType === 'live') return;

        if (!confirm('确定清除当前类型的草稿？')) return;

        clearDraftForType(currentType);

        var panel = document.getElementById('panel' + currentType.charAt(0).toUpperCase() + currentType.slice(1));

        if (panel) {

            var titleEl = panel.querySelector('.title-input');

            var textEl = panel.querySelector('.editor-text');

            if (titleEl) titleEl.value = '';

            if (textEl) textEl.value = '';

        }

        syncActionBarButtons();

        showToast('已清除当前类型草稿');

    });



    initMediaGallery();

    initPricing();

    initPendingRowActions();

    ['image', 'video', 'live'].forEach(function (t) {

        var panel = document.getElementById('panel' + t.charAt(0).toUpperCase() + t.slice(1));

        if (panel) panel.style.display = 'none';

    });

    document.querySelectorAll('.type-card[data-type]').forEach(function (c) { c.classList.remove('selected'); });

    syncActionBarButtons();

    function applyPricingFromQuery() {

        var params = new URLSearchParams(window.location.search);

        var p = (params.get('pricing') || '').toLowerCase();

        if (!p || !priceGrid) return;

        if (p === 'free') pricing = { free: true, sub: false, ppv: false };

        else if (p === 'ppv') pricing = { free: false, sub: false, ppv: true };

        else if (p === 'sub+ppv' || p === 'sub_ppv') pricing = { free: false, sub: true, ppv: true };

        else if (p === 'sub') pricing = { free: false, sub: true, ppv: false };

        if (pricing.sub && !hasSubscriptionPriceConfigured()) {
            pricing = { free: true, sub: false, ppv: false };
        }

        var ppvVal = params.get('ppvPrice');

        if (ppvVal && inputPpvPrice) inputPpvPrice.value = ppvVal;

        syncPriceUI();

    }



    (function applyCreateTypeFromQuery() {
        var params = new URLSearchParams(window.location.search);
        var t = params.get('type');
        applyPricingFromQuery();
        if (t === 'image' || t === 'video' || t === 'live') {
            openCreateEditor(t);
        }
    })();

})();


