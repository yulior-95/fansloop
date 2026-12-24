/**
 * 广告主自助创建广告向导（H5、Web 共用）
 *
 * 流程、字段、文案照线上（2026-12-23 读线上 dev 源码核对）：
 *   Web：FansLoop-web src/views/settings/SettingsAds.vue
 *        步骤「广告位 → 信息与跳转 → 素材 → 套餐 → 支付」，信息流文案在「素材」步
 *   H5 ：FansLoop-Cloud-Vue3-H5 src/components/AdCreateForm.vue
 *        步骤「广告位 → 基础信息 → 素材 → 套餐 → 支付」，信息流文案在「基础信息」步
 * 在线上基础上按 docs/ad-source-landing-spec.md v1.6 调整：
 *   - 广告位单选；「直播间推广」改名「我的直播间推广」，只有开播资格的主播可选（§5.4）
 *   - 落地按广告位给选项：首页 Banner、信息流 5 项，我的直播间推广 2 项（§5.1–5.3）
 *   - 数字商品：搜创作者 → 选商品（§5.6）；外链显示来源参数预览（§6.5）
 * 依赖：FLAdStore、FLAdService、FLAdLanding；数字商品需 DigitalAssetsStore。
 */
(function (global) {
    'use strict';

    var SLOT_ORDER = ['feed_video', 'home_banner', 'live_room'];
    var DAY = 86400000;

    /* ---------- 两端文案（线上原文；v1.6 新增项另注） ---------- */
    var COPY = {
        web: {
            steps: ['广告位', '信息与跳转', '素材', '套餐', '支付'],
            placement: '投放位置', placementPh: '请选择广告位',
            slotNames: { feed_video: '短视频信息流', home_banner: '首页 Banner', live_room: '我的直播间推广' },
            title: '广告标题', titlePh: '例如：春季品牌推广', brand: '品牌名称',
            landing: '用户点击广告后去哪',
            landingLabels: {},
            url: '网页地址', urlPh: 'https://',
            creatorSearch: '搜索并选择创作者', creatorSearchPh: '输入创作者昵称搜索…',
            productCreatorSearch: '搜索并选择创作者', productCreatorSearchPh: '输入创作者昵称搜索…',
            creatorBindHint: '广告绑定创作者主页，不指定具体直播场次。',
            copy: '信息流文案', copyPh: '会展示在信息流图文 / 视频帖的文案位置', copyHint: '仅信息流广告展示这段文案。',
            logo: '品牌头像 / LOGO', logoHint: '固定 1:1，推荐 200 × 200、400 × 400 px，边长至少 200 px。支持 JPG、PNG 或 WebP。',
            logoUpload: '上传 LOGO', logoReplace: '更换 LOGO', logoRequired: '上传后才能进入下一步。',
            display: '广告展示内容', ratioGuide: '比例均为宽:高。推荐尺寸供制作参考，其他符合固定比例的尺寸也可上传。',
            upload: '点击上传展示内容', addMore: '添加展示素材', sample: '使用示例素材', remove: '移除',
            pkg: '投放套餐', pkgPh: '请选择套餐', start: '投放开始时间',
            next: '下一步', prev: '上一步', cancel: '取消', pay: '确认支付并提审'
        },
        h5: {
            steps: ['广告位', '基础信息', '素材', '套餐', '支付'],
            placement: '广告位', placementPh: '选择广告位',
            slotNames: { feed_video: '短视频信息流', home_banner: '首页 Banner', live_room: '我的直播间推广' },
            title: '广告标题', titlePh: '例如：春季品牌推广', brand: '品牌名称',
            landing: '落地类型',
            /* H5 线上叫「外部链接」「创作者主页」，新增项沿用同一叫法 */
            landingLabels: { external: '外部链接', creator: '创作者主页', creator_subscribe: '创作者主页 · 自动弹出订阅' },
            url: '落地链接', urlPh: 'https://',
            creatorSearch: '搜索创作者用户名', creatorSearchPh: '输入用户名或昵称',
            productCreatorSearch: '搜索创作者用户名', productCreatorSearchPh: '输入用户名或昵称',
            creatorBindHint: '',
            copy: '信息流文案', copyPh: '会展示在信息流图文 / 视频帖的文案位置', copyHint: '',
            logo: '品牌 LOGO', logoHint: '固定 1:1，至少 200 × 200 px，推荐 200 × 200 或 400 × 400 px，支持 JPG、PNG 或 WebP',
            logoUpload: '上传 LOGO', logoReplace: '更换 LOGO', logoRequired: '',
            display: '广告素材', ratioGuide: '',
            upload: '选择素材', addMore: '继续添加', sample: '原型演示：填入示例素材', remove: '移除',
            pkg: '投放套餐', pkgPh: '选择套餐', start: '投放开始时间',
            next: '下一步', prev: '上一步', cancel: '', pay: '支付并提交审核'
        }
    };

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function money(n) {
        var v = Math.round(Number(n || 0) * 100) / 100;
        return v.toFixed(2).replace(/\.00$/, '');
    }
    function pad(n) { return String(n).padStart(2, '0'); }
    function localValue(d) {
        return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    }
    function showTime(v) { return String(v || '').replace('T', ' '); }
    function L() { return global.FLAdLanding; }
    function rule(slot, role) { return FLAdService.materialRuleFor(slot, role); }
    function mb(bytes) { return Math.round(bytes / (1024 * 1024)); }

    /** 按广告位要上传的分项素材（线上 Web 的 liveMaterialSpecs、H5 的 bannerSpecs / liveSpecs） */
    function roleSpecs(slot) {
        var r = FLAdService.MATERIAL_RULES[slot];
        if (!r || !r.roles) return [];
        return Object.keys(r.roles).map(function (role) {
            var x = r.roles[role];
            return { role: role, label: x.label, ratio: x.ratio, aspectLabel: x.aspectLabel, recommended: x.recommendedSize, maxMb: mb(x.maxImageBytes), sampleSize: x.sampleSize };
        });
    }

    function readImage(file) {
        return new Promise(function (resolve, reject) {
            var reader = new FileReader();
            reader.onerror = function () { reject(new Error('无法读取广告图片「' + file.name + '」，请重新选择图片。')); };
            reader.onload = function () {
                var img = new Image();
                img.onload = function () {
                    resolve({ url: reader.result, mimeType: file.type, sizeBytes: file.size, width: img.naturalWidth, height: img.naturalHeight, kind: 'image', name: file.name });
                };
                img.onerror = function () { reject(new Error('无法读取广告图片「' + file.name + '」，请重新选择图片。')); };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
        });
    }
    function readVideo(file) {
        return new Promise(function (resolve, reject) {
            var url = URL.createObjectURL(file);
            var v = document.createElement('video');
            v.preload = 'metadata';
            v.onloadedmetadata = function () {
                resolve({ url: url, mimeType: file.type, sizeBytes: file.size, width: v.videoWidth, height: v.videoHeight, kind: 'video', durationMs: Math.round(v.duration * 1000), name: file.name });
            };
            v.onerror = function () { reject(new Error('无法读取视频，请重新选择。')); };
            v.src = url;
        });
    }
    function readMedia(file) {
        return /^video\//.test(file.type) ? readVideo(file) : readImage(file);
    }
    function sampleImage(w, h, text, color) {
        var c = document.createElement('canvas');
        c.width = w; c.height = h;
        var g = c.getContext('2d');
        var grad = g.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, color || '#6d28d9');
        grad.addColorStop(1, '#db2777');
        g.fillStyle = grad;
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#fff';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = '600 ' + Math.max(14, Math.round(Math.min(w, h) * 0.16)) + 'px sans-serif';
        g.fillText(text, w / 2, h / 2);
        var url = c.toDataURL('image/jpeg', 0.8);
        return { url: url, mimeType: 'image/jpeg', sizeBytes: Math.round(url.length * 0.75), width: w, height: h, kind: 'image', name: 'sample.jpg', sample: true };
    }

    /* ---------- 向导 ---------- */

    function mount(root, opts) {
        if (!root) return;
        opts = opts || {};
        var end = opts.end === 'h5' ? 'h5' : 'web';
        var T = COPY[end];
        var uid = opts.uid || '';
        var step = 1;
        var payKey = 'pay-' + Date.now();
        var paying = false;
        var d = {
            slot: '', title: '', brandName: '', copy: '', landing: '', landingUrl: '',
            creatorId: '', productId: '', logo: null, media: [], roles: {},
            packageId: '', startAt: localValue(new Date(Date.now() + 10 * 60000)), password: ''
        };

        function toast(msg) {
            if (global.FLAdUser && FLAdUser.toast) { FLAdUser.toast(msg); return; }
            var el = document.getElementById('adToast');
            if (!el) { alert(msg); return; }
            el.textContent = msg; el.classList.add('show');
            clearTimeout(el._t); el._t = setTimeout(function () { el.classList.remove('show'); }, 2200);
        }

        function slotOptions() {
            var slots = FLAdStore.getSlots().filter(function (s) { return s.enabled; });
            return SLOT_ORDER.filter(function (c) { return slots.some(function (s) { return s.code === c; }); });
        }
        function landingOptions() {
            if (!d.slot) return [];
            return L().optionsForSlot(d.slot).map(function (o) {
                return { value: o.value, label: T.landingLabels[o.value] || o.label, hint: o.hint };
            });
        }
        function packages() {
            return (FLAdStore.load().packages || []).filter(function (p) { return p.slotCode === d.slot && p.enabled !== false; });
        }
        function pkg() {
            return packages().filter(function (p) { return p.id === d.packageId; })[0] || null;
        }
        function endAt() {
            var p = pkg();
            if (!p || !d.startAt) return '';
            var s = new Date(d.startAt);
            return isNaN(s.getTime()) ? '' : localValue(new Date(s.getTime() + p.durationDays * DAY));
        }
        function account() {
            try { return FLAdStore.load().account || { balance: 0, frozen: 0 }; } catch (e) { return { balance: 0, frozen: 0 }; }
        }
        function isCreatorLanding(v) { return v === 'creator' || v === 'creator_subscribe' || v === 'live' || v === 'creator_card' || v === 'product'; }

        /* ---------- 骨架 ---------- */
        root.innerHTML =
            '<div class="acw" data-end="' + end + '">' +
            '<div class="ad-wizard-steps acw-steps" aria-label="创建广告步骤">' +
            T.steps.map(function (s, i) { return '<span data-step="' + (i + 1) + '">' + (i + 1) + ' ' + s + '</span>'; }).join('') +
            '</div>' +
            '<form class="ad-form acw-form" novalidate>' +
            '<div class="acw-body"></div>' +
            '<p class="acw-error" role="alert" hidden></p>' +
            '<div class="ad-step-actions acw-actions"></div>' +
            '</form></div>';
        var body = root.querySelector('.acw-body');
        var actions = root.querySelector('.acw-actions');
        var errEl = root.querySelector('.acw-error');
        var form = root.querySelector('form');
        form.addEventListener('submit', function (e) { e.preventDefault(); onNext(); });

        function setError(msg, focusSel) {
            errEl.hidden = !msg;
            errEl.textContent = msg || '';
            root.querySelectorAll('.is-invalid').forEach(function (n) { n.classList.remove('is-invalid'); });
            if (msg) {
                var f = focusSel ? root.querySelector(focusSel) : null;
                var field = f && f.closest ? (f.closest('.ad-field') || f) : null;
                if (field) field.classList.add('is-invalid');
                if (f && f.focus) { try { f.focus({ preventScroll: true }); } catch (e) { f.focus(); } }
                (field || errEl).scrollIntoView({ block: 'center', behavior: 'smooth' });
                toast(msg);
            }
        }

        function render() {
            root.querySelectorAll('.acw-steps span').forEach(function (s) {
                var n = Number(s.getAttribute('data-step'));
                s.classList.toggle('on', n <= step);
                s.classList.toggle('is-current', n === step);
            });
            errEl.hidden = true;
            body.innerHTML = [renderStep1, renderStep2, renderStep3, renderStep4, renderStep5][step - 1]();
            actions.innerHTML =
                (step > 1 ? '<button type="button" class="btn btn-secondary" data-acw="prev">' + T.prev + '</button>' : '') +
                (step < 5
                    ? '<button type="submit" class="btn btn-primary"><i class="fa-solid fa-arrow-right" aria-hidden="true"></i> ' + T.next + '</button>'
                    : '<button type="submit" class="btn btn-primary" data-acw="pay"' + (payDisabled() ? ' disabled' : '') + '><i class="fa-solid fa-lock" aria-hidden="true"></i> ' + T.pay + '</button>') +
                (T.cancel ? '<button type="button" class="btn btn-secondary" data-acw="cancel">' + T.cancel + '</button>' : '');
            bindStep();
        }

        /* ---------- 第 1 步：广告位 ---------- */
        function renderStep1() {
            var qual = L().liveQualified();
            var opts = slotOptions().map(function (c) {
                var off = c === 'live_room' && !qual;
                return '<option value="' + c + '"' + (d.slot === c ? ' selected' : '') + (off ? ' disabled' : '') + '>' +
                    esc(T.slotNames[c] + (off ? '（仅开播主播）' : '')) + '</option>';
            }).join('');
            var note = '';
            if (d.slot === 'live_room') note = '只在你自己的直播间展示，观众看你直播时可见；没开播时不展示、不计曝光。';
            else if (!qual) note = '「我的直播间推广」只有开通直播的主播可以投放；广告只在你自己的直播间展示。';
            return '<div class="ad-field"><label for="acwSlot">' + T.placement + '</label>' +
                '<select id="acwSlot" required><option value="" disabled' + (d.slot ? '' : ' selected') + '>' + T.placementPh + '</option>' + opts + '</select>' +
                (note ? '<p class="ad-muted ad-field-help acw-slot-note' + (d.slot === 'live_room' ? ' is-live' : '') + '">' + esc(note) + '</p>' : '') +
                '<p class="acw-demo">原型演示：当前账号' + (qual ? '有' : '没有') + '开播资格 · <button type="button" data-acw="toggle-qual">切换为' + (qual ? '没有' : '有') + '开播资格</button></p>' +
                '</div>' +
                (d.slot ? previewHtml() : '');
        }

        /* ---------- 第 1 步展示样式预览：照线上组件逐个还原，只在第 1 步出现（第 3 步不再放预览）
         * Web：线上 LiveAdPreview / HomeBannerPreview / 信息流 ad-target-preview
         * H5：线上 AdPlacementPreview「广告位展示示意」，可切 H5 / Web
         * 交互照线上：图章点开 / 关闭弹框；直播入口点开广告详情；H5 入口可收起 ---------- */
        var pv = { plat: 'h5', popup: false, detail: false, collapsed: false };
        function previewHtml() {
            return end === 'web' ? webPreview() : h5Preview();
        }
        function toolbar() { return '<div class="acwp-toolbar" aria-hidden="true"><i></i><span></span><i></i></div>'; }
        function webPreview() {
            var h = '<h3>展示样式预览</h3>';
            if (d.slot === 'live_room') {
                var phone = function (after) {
                    var open = after || pv.detail;
                    return '<figure class="acwp-fig"><figcaption><i class="fa-solid fa-mobile-screen" aria-hidden="true"></i> ' + (after ? 'H5 点击广告后' : 'H5 广告入口') + '</figcaption>' +
                        '<div class="acwp-screen acwp-phone">' + toolbar() + '<div class="acwp-player">直播画面</div>' +
                        '<div class="acwp-mchat"><span>弹幕</span><div class="acwp-lines" aria-hidden="true"><i></i><i></i></div>' +
                        (after ? '' : '<button type="button" class="acwp-entry" data-pv="detail-open" aria-expanded="' + pv.detail + '" aria-label="展开广告详情预览"><span>广告</span></button>') + '</div>' +
                        '<div class="acwp-composer">发弹幕</div>' +
                        (open ? '<div class="acwp-shade" aria-hidden="true"></div><section class="acwp-detail" aria-label="广告详情预览"><header><strong>广告详情</strong>' +
                            (after ? '<span aria-hidden="true">×</span>' : '<button type="button" data-pv="detail-close" aria-label="关闭广告详情预览">×</button>') +
                            '</header><div class="acwp-detail-art">广告详情图</div></section>' : '') +
                        '</div></figure>';
                };
                return '<section class="acwp acwp-web is-k-live" aria-label="直播间广告展示样式预览">' + h + '<p class="acwp-desc">该广告位在 Web / H5 直播间的展示示意。</p><div class="acwp-grid is-live">' +
                    '<figure class="acwp-fig"><figcaption><i class="fa-solid fa-display" aria-hidden="true"></i> Web 桌面端</figcaption><div class="acwp-screen">' + toolbar() +
                    '<div class="acwp-room"><div><div class="acwp-player">直播画面</div><div class="acwp-banner"><span>广告横幅</span></div><div class="acwp-box">主播信息</div></div>' +
                    '<div class="acwp-box acwp-chat">弹幕<div class="acwp-lines" aria-hidden="true"><i></i><i></i><i></i></div></div></div></div></figure>' +
                    phone(false) + phone(true) + '</div></section>';
            }
            if (d.slot === 'home_banner') {
                return '<section class="acwp acwp-web is-k-banner">' + h + '<p class="acwp-desc">首页 Banner 在 Web 和 H5 的展示效果。</p><div class="acwp-grid is-banner">' +
                    '<figure class="acwp-fig"><figcaption><i class="fa-solid fa-display" aria-hidden="true"></i> Web 桌面端</figcaption><div class="acwp-screen">' + toolbar() +
                    '<div class="acwp-desk"><div class="acwp-rail" aria-hidden="true"><i></i><i></i><i></i></div><div class="acwp-stream">' +
                    '<div class="acwp-tabs"><strong>推荐</strong><span>关注</span><span>直播</span></div>' +
                    '<div class="acwp-webart"><strong>首页横幅</strong><small>广告</small></div>' +
                    '<div class="acwp-post" aria-hidden="true"><i></i><span></span><b></b></div></div></div></div></figure>' +
                    '<figure class="acwp-fig"><figcaption><i class="fa-solid fa-mobile-screen" aria-hidden="true"></i> H5 手机端</figcaption><div class="acwp-screen acwp-phone">' + toolbar() +
                    '<div class="acwp-tabs"><strong>推荐</strong><span>关注</span><button type="button" class="acwp-chip" data-pv="popup" aria-expanded="' + pv.popup + '"><span>图章</span></button></div>' +
                    '<div class="acwp-stream" aria-hidden="true"><div class="acwp-post"><i></i><span></span><b></b></div><div class="acwp-post"><i></i><span></span><b></b></div></div>' +
                    '<div class="acwp-bnav" aria-hidden="true"><i class="fa-solid fa-house"></i><i class="fa-solid fa-compass"></i><i class="fa-regular fa-user"></i></div>' +
                    (pv.popup ? '<div class="acwp-popup-layer"><div class="acwp-popup"><strong>H5 弹框</strong><button type="button" data-pv="popup-close" aria-label="关闭弹框预览">×</button></div></div>' : '') +
                    '</div></figure></div></section>';
            }
            return '<section class="acwp acwp-web is-k-feed">' + h + '<p class="acwp-desc">该广告位在 WEB / H5 首页的展示示意。</p><div class="acwp-grid is-feed">' +
                ['Web', 'H5'].map(function (p) {
                    var m = p === 'H5';
                    return '<figure class="acwp-fig' + (m ? ' is-mobile' : '') + '"><figcaption><i class="fa-solid ' + (m ? 'fa-mobile-screen' : 'fa-display') + '" aria-hidden="true"></i>' + (m ? 'H5 手机端' : 'Web 桌面端') + '</figcaption>' +
                        '<div class="acwp-screen' + (m ? ' acwp-tscreen-m' : '') + '">' + toolbar() + '<div class="acwp-tpage">' +
                        (m ? '' : '<div class="acwp-rail" aria-hidden="true"><i></i><i></i><i></i></div>') +
                        '<div class="acwp-tstream"><div class="acwp-tabs"><b>推荐</b><span>关注</span><span>直播</span></div>' +
                        '<div class="acwp-organic" aria-hidden="true"><span></span><i></i></div>' +
                        '<div class="acwp-feedpost"><div class="acwp-feedbrand"><i class="fa-solid fa-bullhorn" aria-hidden="true"></i><b>品牌名称</b><span>赞助内容</span></div>' +
                        '<div class="acwp-feedvideo"><i class="fa-solid fa-play" aria-hidden="true"></i></div>' +
                        '<div class="acwp-feedcta"><span>查看详情 <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></span></div></div>' +
                        '</div></div></div></figure>';
                }).join('') + '</div></section>';
        }
        function h5Preview() {
            var kind = d.slot === 'home_banner' ? 'banner' : d.slot === 'live_room' ? 'live' : 'feed';
            var h = '<section class="acwp acwp-h5" aria-label="广告位展示示意"><h3>广告位展示示意</h3>' +
                '<div class="acwp-switch" role="group" aria-label="预览平台">' +
                '<button type="button" data-pv="plat-h5" aria-pressed="' + (pv.plat === 'h5') + '"><i class="fa-solid fa-mobile-screen" aria-hidden="true"></i> H5</button>' +
                '<button type="button" data-pv="plat-web" aria-pressed="' + (pv.plat === 'web') + '"><i class="fa-solid fa-desktop" aria-hidden="true"></i> Web</button></div>' +
                '<div class="acwp-platforms">';
            if (pv.plat === 'h5') {
                h += '<figure class="acwp-sfig"><div class="acwp-scene acwp-sphone' + (kind === 'feed' ? ' is-feed' : '') + '">' +
                    '<header class="acwp-shead"><i class="fa-solid ' + (kind === 'live' ? 'fa-chevron-left' : 'fa-magnifying-glass') + '" aria-hidden="true"></i><strong>' + (kind === 'live' ? '直播间' : '推荐') + '</strong>' + (kind === 'live' ? '' : '<span>关注</span>') + '</header>';
                if (kind === 'banner') {
                    h += '<div class="acwp-homemedia" aria-hidden="true"><i class="fa-solid fa-play"></i></div>' +
                        '<button type="button" class="acwp-sample acwp-schip" data-pv="popup" aria-label="切换弹框预览" aria-expanded="' + pv.popup + '"><span>图章</span></button>' +
                        (pv.popup ? '<div class="acwp-sshade"><div class="acwp-sample acwp-spopup"><button type="button" class="acwp-sclose" data-pv="popup-close" aria-label="关闭示例弹框">×</button><strong>首页广告</strong></div></div>' : '');
                } else if (kind === 'live') {
                    h += '<div class="acwp-ph acwp-sphoneplayer"><i class="fa-solid fa-video" aria-hidden="true"></i>直播画面</div>' +
                        '<div class="acwp-smchat"><span>弹幕</span><div class="acwp-slines" aria-hidden="true"><i></i><i></i></div><div class="acwp-scomposer">说点什么…</div></div>' +
                        '<div class="acwp-sentry' + (pv.collapsed ? ' is-collapsed' : '') + '">' +
                        (pv.collapsed ? '' : '<button type="button" class="acwp-sample acwp-sentry-art" data-pv="detail-open" aria-label="打开广告详情"><span>广告</span></button>') +
                        '<button type="button" class="acwp-sentry-toggle" data-pv="collapse" aria-expanded="' + !pv.collapsed + '" aria-label="' + (pv.collapsed ? '展开示例广告' : '收起示例广告') + '">' + (pv.collapsed ? '▴' : '▾') + '</button></div>' +
                        '<div class="acwp-sgift" aria-label="礼物"><i class="fa-solid fa-gift" aria-hidden="true"></i></div>' +
                        (pv.detail ? '<div class="acwp-sshade is-detail"><section class="acwp-ssheet" aria-label="广告详情示例"><header><strong>广告详情</strong><button type="button" class="acwp-sclose" data-pv="detail-close" aria-label="关闭示例详情">×</button></header>' +
                            '<div class="acwp-sscroll"><div class="acwp-sample acwp-sdetail"><span>详情素材</span></div></div><div class="acwp-sactions"><span>查看详情 ↗</span></div></section></div>' : '');
                } else {
                    h += '<div class="acwp-sfeedctl"><span>广告</span><span>‹ 1 / 3 ›</span><span>×</span></div>' +
                        '<div class="acwp-sample acwp-sfeedart"><i class="fa-solid fa-photo-film" aria-hidden="true"></i>广告素材</div><footer class="acwp-sfoot">标题与文案</footer>';
                }
                if (kind !== 'live') h += '<div class="acwp-snav" aria-hidden="true"><i class="fa-solid fa-house"></i><i class="fa-regular fa-heart"></i><i class="fa-solid fa-plus"></i><i class="fa-regular fa-comment"></i><i class="fa-regular fa-user"></i></div>';
                h += '</div><p>' + (kind === 'banner' ? '首页右上角图章及打开后的弹框' : kind === 'live' ? '广告在礼物按钮上方，可收起' : '推荐信息流中的整屏广告') + '</p></figure>';
            } else {
                h += '<figure class="acwp-sfig"><div class="acwp-scene acwp-sdesk"><header class="acwp-shead"><span class="acwp-sdots" aria-hidden="true">● ● ●</span>' + (kind === 'live' ? '直播间' : '推荐') + '</header>';
                if (kind === 'live') {
                    h += '<div class="acwp-slive"><div class="acwp-smain"><div class="acwp-ph acwp-sdeskplayer"><i class="fa-solid fa-video" aria-hidden="true"></i>直播画面</div>' +
                        '<div class="acwp-sample acwp-swebl"><span>广告</span></div><footer class="acwp-sfootin">主播信息</footer></div>' +
                        '<div class="acwp-sdeskchat">聊天区<div class="acwp-slines" aria-hidden="true"><i></i><i></i><i></i></div></div></div>';
                } else {
                    h += '<div class="acwp-shome"><aside class="acwp-sside" aria-hidden="true"><i class="fa-solid fa-house"></i><i class="fa-regular fa-compass"></i><i class="fa-regular fa-user"></i></aside><div class="acwp-smain">' +
                        '<div class="acwp-srtabs"><strong>推荐</strong><span>关注</span><span>直播</span></div>' +
                        (kind === 'banner' ? '<div class="acwp-sample acwp-swebbanner"><span>横幅广告</span></div>' : '') +
                        '<div class="acwp-sorganic" aria-hidden="true"><div class="acwp-sav"></div><div class="acwp-slines"><i></i><i></i></div></div>' +
                        (kind === 'feed' ? '<div class="acwp-swebfeed"><div class="acwp-sbrand"><span class="acwp-sav"><i class="fa-solid fa-bullhorn" aria-hidden="true"></i></span><strong>品牌名称</strong><small>广告</small></div>' +
                            '<div class="acwp-sample"><i class="fa-solid fa-photo-film" aria-hidden="true"></i>广告素材</div><div>查看详情 ↗</div></div>' : '') +
                        '</div></div>';
                }
                h += '</div><p>' + (kind === 'banner' ? '推荐页内容列表上方的 8:1 横幅' : kind === 'live' ? '直播主体下方、主播信息上方' : '插入推荐内容之间的广告卡片') + '</p></figure>';
            }
            return h + '</div></section>';
        }
        function bindPreview() {
            root.querySelectorAll('[data-pv]').forEach(function (b) {
                b.onclick = function () {
                    var a = b.getAttribute('data-pv');
                    if (a === 'plat-h5' || a === 'plat-web') { pv.plat = a.slice(5); pv.popup = false; pv.detail = false; }
                    else if (a === 'popup') pv.popup = !pv.popup;
                    else if (a === 'popup-close') pv.popup = false;
                    else if (a === 'detail-open') pv.detail = true;
                    else if (a === 'detail-close') pv.detail = false;
                    else if (a === 'collapse') { pv.collapsed = !pv.collapsed; pv.detail = false; }
                    var box = root.querySelector('.acwp');
                    if (!box) return;
                    var tmp = document.createElement('div');
                    tmp.innerHTML = previewHtml();
                    box.replaceWith(tmp.firstChild);
                    bindPreview();
                };
            });
        }

        /* ---------- 第 2 步：信息与跳转 / 基础信息 ---------- */
        function renderStep2() {
            var opts = landingOptions();
            if (!opts.some(function (o) { return o.value === d.landing; })) d.landing = opts[0] ? opts[0].value : '';
            var cur = opts.filter(function (o) { return o.value === d.landing; })[0];
            var h = '<div class="ad-field"><label for="acwTitle">' + T.title + '</label><input id="acwTitle" maxlength="120" required placeholder="' + T.titlePh + '" value="' + esc(d.title) + '"></div>' +
                '<div class="ad-field"><label for="acwBrand">' + T.brand + '</label><input id="acwBrand" maxlength="120" required value="' + esc(d.brandName) + '"></div>';
            if (end === 'h5' && d.slot === 'feed_video') h += copyField();
            h += '<div class="ad-field"><label for="acwLanding">' + T.landing + '</label><select id="acwLanding">' +
                opts.map(function (o) { return '<option value="' + o.value + '"' + (o.value === d.landing ? ' selected' : '') + '>' + esc(o.label) + '</option>'; }).join('') +
                '</select>' + (cur && cur.hint ? '<p class="ad-muted ad-field-help">' + esc(cur.hint) + '</p>' : '') + '</div>';
            if (d.landing === 'external') {
                h += '<div class="ad-field"><label for="acwUrl">' + T.url + '</label><input id="acwUrl" type="url" maxlength="2048" required placeholder="' + T.urlPh + '" value="' + esc(d.landingUrl) + '">' +
                    '<div class="ad-utm-preview acw-utm"></div></div>';
            } else {
                h += creatorField();
                if (d.landing === 'product') h += productField();
                h += '<p class="ad-muted ad-field-help acw-landing-preview" hidden></p><p class="ad-field-help ad-landing-warn acw-landing-warn" hidden></p>';
            }
            return h;
        }
        function copyField() {
            return '<div class="ad-field"><label for="acwCopy">' + T.copy + '</label><textarea id="acwCopy" maxlength="1000" rows="4" required placeholder="' + T.copyPh + '">' + esc(d.copy) + '</textarea>' +
                (T.copyHint ? '<p class="ad-muted ad-field-help">' + T.copyHint + '</p>' : '') + '</div>';
        }
        function creatorField() {
            /* 照线上：搜索框一直在，选中后框内显示昵称并出现「已选择 X」；再输入即清除已选，重新搜索 */
            var forProduct = d.landing === 'product' || d.landing === 'creator_card';
            var label = forProduct ? T.productCreatorSearch : T.creatorSearch;
            var ph = forProduct ? T.productCreatorSearchPh : T.creatorSearchPh;
            var c = d.creatorId ? L().findCreator(d.creatorId) : null;
            var hint = d.landing === 'live' ? '直播间加热不指定具体直播场次，创作者开播时才投放。'
                : d.landing === 'creator_card' ? '可以选任意创作者，包括你自己。'
                    : d.landing === 'product' ? '先选创作者，再从 TA 橱窗里已上架的商品中选一件。可以推广别人的商品。'
                        : T.creatorBindHint;
            var q = c ? c.name : (d.creatorQuery || '');
            return '<div class="ad-field acw-creator"><label for="acwCreatorQ">' + label + '</label>' +
                '<div class="acw-creator-search"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input type="search" id="acwCreatorQ" autocomplete="off" placeholder="' + ph + '" value="' + esc(q) + '"></div>' +
                (hint ? '<p class="ad-muted ad-field-help">' + esc(hint) + '</p>' : '') +
                '<p class="acw-creator-selected" role="status"' + (c ? '' : ' hidden') + '>' + (c ? '已选择 ' + esc(c.name) : '') + '</p>' +
                '<p class="ad-muted ad-field-help acw-creator-status" role="status" hidden></p>' +
                '<ul class="acw-creator-options" hidden></ul></div>';
        }
        function productField() {
            if (!d.creatorId) return '';
            var list = L().listProducts(d.creatorId);
            var c = L().findCreator(d.creatorId);
            var items = list.map(function (p) {
                var ok = L().productBuyable(p);
                var left = global.DigitalAssetsStore && DigitalAssetsStore.remaining ? DigitalAssetsStore.remaining(p) : null;
                var meta = L().productTypeLabel(p) + ' · ' + money(p.priceUsdt) + ' USDT' + (left != null ? ' · 限量剩余 ' + left : '');
                return '<button type="button" class="acw-product' + (d.productId === p.id ? ' is-on' : '') + '" data-product="' + esc(p.id) + '"' + (ok ? '' : ' disabled') + '>' +
                    '<span class="acw-product-cover" style="background-image:url(\'' + esc(p.coverUrl) + '\')"></span>' +
                    '<span class="acw-product-txt"><strong>' + esc(p.title) + '</strong><small>' + esc(ok ? meta : (p.status === 'sold_out' || left === 0 ? '已售罄，不能投放' : '暂不可购买')) + '</small></span>' +
                    '<span class="acw-product-mark" aria-hidden="true"></span></button>';
            }).join('');
            return '<div class="ad-field acw-products-field"><label>选择商品</label>' +
                (items ? '<div class="acw-products" role="listbox">' + items + '</div>'
                    : '<p class="ad-muted ad-field-help">' + esc((c ? c.name : '该创作者') + ' 的橱窗暂无已上架商品，请换一位创作者。') + '</p>') +
                '</div>';
        }

        /* ---------- 第 3 步：素材 ---------- */
        function renderStep3() {
            var h = '';
            if (end === 'web' && d.slot === 'feed_video') h += copyField();
            var LR = FLAdService.BRAND_LOGO_RULE;
            h += '<section class="ad-field acw-logo"><h3>' + T.logo + '</h3><p class="ad-muted ad-field-help">' + T.logoHint + '</p>' +
                '<div class="ad-brand-logo-row"><div class="ad-brand-logo-preview' + (d.logo ? ' has-img' : '') + '"' + (d.logo ? ' style="background-image:url(\'' + esc(d.logo.url) + '\')"' : '') + '>' + (d.logo ? '' : '<i class="fa-regular fa-image"></i>') + '</div>' +
                '<div><input type="file" id="acwLogoFile" accept="image/jpeg,image/png,image/webp" hidden>' +
                '<button type="button" class="btn btn-secondary btn-sm" data-acw="pick-logo"><i class="fa-solid fa-upload"></i> ' + (d.logo ? T.logoReplace : T.logoUpload) + '</button>' +
                (!d.logo && T.logoRequired ? '<p class="ad-muted ad-field-help">' + T.logoRequired + '</p>' : '') + '</div></div></section>';
            h += '<section class="ad-field acw-media"><h3>' + T.display + '</h3>' + (T.ratioGuide ? '<p class="ad-muted ad-field-help">' + T.ratioGuide + '</p>' : '') +
                (d.landing === 'product' ? '<p class="ad-muted ad-field-help acw-price-tip">提示：素材里不要写价格，价格由系统按实时价格显示。</p>' : '');
            var specs = roleSpecs(d.slot);
            if (specs.length) {
                if (d.slot === 'live_room') h += '<p class="ad-muted ad-field-help">' + esc(FLAdService.MATERIAL_RULES.live_room.hint) + '</p>';
                h += '<div class="acw-roles" data-count="' + specs.length + '">' + specs.map(function (s) {
                    var m = d.roles[s.role];
                    return '<div class="acw-role"><input type="file" hidden accept="image/jpeg,image/png,image/webp" data-role-file="' + s.role + '">' +
                        '<button type="button" class="acw-role-pick' + (m ? ' has-img' : '') + '" data-role-pick="' + s.role + '">' +
                        (m ? '<span class="acw-role-img" style="background-image:url(\'' + esc(m.url) + '\')"></span>' : '<span class="ad-upload-ic"><i class="fa-solid fa-cloud-arrow-up"></i></span>') +
                        '<span class="acw-role-txt"><strong>' + (m ? '更换' : '点击上传') + esc(s.label) + '</strong>' +
                        '<span>固定 ' + s.aspectLabel + '，推荐 ' + esc(s.recommended) + '。单张不超过 ' + s.maxMb + ' MB。</span></span></button></div>';
                }).join('') + '</div>' +
                    '<button type="button" class="btn btn-secondary btn-sm acw-sample" data-acw="sample"><i class="fa-solid fa-flask"></i> ' + T.sample + '</button>';
            } else {
                var r = rule('feed_video');
                h += '<div class="ad-upload-zone acw-drop"><input type="file" id="acwMediaFile" hidden multiple accept="' + FLAdService.materialAccept('feed_video') + '">' +
                    '<button type="button" class="acw-drop-pick" data-acw="pick-media"><span class="ad-upload-ic"><i class="fa-solid fa-cloud-arrow-up"></i></span>' +
                    '<strong>' + (d.media.length ? T.addMore : T.upload) + '</strong><span>' + esc(r.hint) + '</span></button>' +
                    '<button type="button" class="btn btn-secondary btn-sm" data-acw="sample"><i class="fa-solid fa-flask"></i> ' + T.sample + '</button></div>' +
                    (d.media.length ? '<div class="acw-media-list">' + d.media.map(function (m, i) {
                        return '<div class="acw-media-item">' + (m.kind === 'video' ? '<video src="' + esc(m.url) + '" muted controls></video>' : '<img src="' + esc(m.url) + '" alt="广告素材预览">') +
                            '<button type="button" class="btn btn-secondary btn-sm" data-remove="' + i + '">' + T.remove + '</button></div>';
                    }).join('') + '</div>' : '');
            }
            h += '</section>';
            return h;
        }

        /* ---------- 第 4 步：套餐 ---------- */
        function renderStep4() {
            var list = packages();
            var p = pkg();
            var sel = '<div class="ad-field"><label for="acwPkg">' + T.pkg + '</label><select id="acwPkg" required><option value="" disabled' + (p ? '' : ' selected') + '>' + T.pkgPh + '</option>' +
                list.map(function (x) {
                    return '<option value="' + esc(x.id) + '"' + (p && p.id === x.id ? ' selected' : '') + '>' + esc(x.name + ' · ' + x.durationDays + ' 天 · ' + money(x.priceUsdt) + ' USDT') + '</option>';
                }).join('') + '</select>' +
                (end === 'web' && p ? '<p class="ad-muted ad-field-help">目标有效曝光 ' + p.effectiveImpressions + ' 人，最高费用 ' + money(p.priceUsdt) + ' USDT。</p>' : '') + '</div>';
            var start = '<div class="ad-field"><label for="acwStart">' + T.start + '</label><input id="acwStart" type="datetime-local" required value="' + esc(d.startAt) + '">' +
                (end === 'web' && endAt() ? '<p class="ad-muted ad-field-help">预计结束时间：' + showTime(endAt()) + '</p>' : '') + '</div>';
            /* 线上 H5：开始时间在上、套餐在下，下方汇总 */
            return end === 'h5' ? start + sel + h5Summary() : sel + start;
        }
        function h5Summary() {
            var p = pkg();
            if (!p) return '';
            var bal = Number(account().balance || 0);
            return '<div class="acw-h5-summary"><strong>' + esc(p.name) + ' · ' + money(p.priceUsdt) + ' USDT</strong>' +
                '<p>目标有效曝光 ' + p.effectiveImpressions + '</p>' +
                (endAt() ? '<p>预计结束（北京时间） ' + showTime(endAt()) + '</p>' : '') +
                '<p>钱包可用余额 ' + money(bal) + ' USDT</p><p>预计支付后可用 ' + money(bal - p.priceUsdt) + ' USDT</p></div>';
        }

        /* ---------- 第 5 步：支付 ---------- */
        function insufficient() {
            var p = pkg();
            return !!p && Number(account().balance || 0) < Number(p.priceUsdt);
        }
        function payDisabled() { return !pkg() || insufficient() || paying; }
        function renderStep5() {
            var p = pkg();
            var acc = account();
            var after = Number(acc.balance || 0) - Number(p ? p.priceUsdt : 0);
            var h;
            if (end === 'web') {
                h = '<section class="ad-pay-card"><div class="ad-pay-card-hd"><i class="fa-solid fa-receipt" aria-hidden="true"></i><div><h4>确认支付</h4><p>支付成功后才会创建广告并提交审核</p></div></div>' +
                    '<div class="ad-pay-rows">' +
                    '<div class="ad-pay-row"><span>广告名称</span><strong>' + esc(d.title) + '</strong></div>' +
                    '<div class="ad-pay-row"><span>套餐</span><strong>' + esc(p ? p.name : '—') + '</strong></div>' +
                    '<div class="ad-pay-row"><span>投放天数</span><strong>' + (p ? p.durationDays + ' 天' : '—') + '</strong></div>' +
                    '<div class="ad-pay-row"><span>投放开始时间</span><strong>' + esc(showTime(d.startAt)) + '</strong></div>' +
                    '<div class="ad-pay-row ad-pay-row--price"><span>应付金额</span><strong>' + money(p ? p.priceUsdt : 0) + ' <small>USDT</small></strong></div>' +
                    '</div><div class="ad-pay-balance">' +
                    '<div><span>可用余额</span><b>' + money(acc.balance) + ' USDT</b></div>' +
                    '<div><span>已冻结</span><b>' + money(acc.frozen) + ' USDT</b></div>' +
                    '<div class="' + (insufficient() ? 'is-warn' : 'is-ok') + '"><span>支付后可用</span><b>' + money(after) + ' USDT</b></div></div></section>' +
                    (insufficient() ? '<p class="acw-warn">可用余额不足，请充值后刷新余额。</p><p><button type="button" class="btn btn-secondary btn-sm" data-acw="refresh-balance">刷新余额</button></p>' : '');
            } else {
                h = h5Summary() +
                    (insufficient() ? '<p class="acw-warn">USDT 余额不足，充值后才可支付 <a href="wallet-recharge.html" data-acw="topup">去充值</a></p>' : '');
            }
            h += '<div class="ad-field"><label for="acwPwd">资金密码</label><input id="acwPwd" type="password" autocomplete="off" maxlength="128" inputmode="numeric" value="' + esc(d.password) + '">' +
                '<p class="ad-muted ad-field-help">原型演示：输入任意 6 位数字。</p></div>' +
                '<p class="ad-muted acw-pay-line" role="status"></p>';
            return h;
        }

        /* ---------- 绑定 ---------- */
        function bindStep() {
            var q = function (s) { return root.querySelector(s); };
            if (step === 1) {
                q('#acwSlot').onchange = function () {
                    if (this.value !== d.slot) {
                        d.slot = this.value; d.landing = ''; d.copy = ''; d.media = []; d.roles = {}; d.packageId = '';
                        d.creatorId = ''; d.productId = ''; d.creatorQuery = '';
                        pv = { plat: 'h5', popup: false, detail: false, collapsed: false };
                    }
                    render();
                };
                bindPreview();
            }
            if (step === 2) {
                q('#acwTitle').oninput = function () { d.title = this.value.trim(); };
                q('#acwBrand').oninput = function () { d.brandName = this.value.trim(); };
                if (q('#acwCopy')) q('#acwCopy').oninput = function () { d.copy = this.value.trim(); };
                q('#acwLanding').onchange = function () {
                    var prevNeedsProduct = d.landing === 'product';
                    d.landing = this.value;
                    if (prevNeedsProduct !== (d.landing === 'product')) d.productId = '';
                    render();
                };
                if (q('#acwUrl')) {
                    q('#acwUrl').oninput = function () { d.landingUrl = this.value.trim(); syncUtm(); };
                    syncUtm();
                }
                bindCreatorSearch();
                syncLandingPreview();
            }
            if (step === 3) {
                if (q('#acwCopy')) q('#acwCopy').oninput = function () { d.copy = this.value.trim(); };
                var logoFile = q('#acwLogoFile');
                q('[data-acw="pick-logo"]').onclick = function () { logoFile.click(); };
                logoFile.onchange = function () {
                    var f = this.files && this.files[0];
                    this.value = '';
                    if (!f) return;
                    if (['image/jpeg', 'image/png', 'image/webp'].indexOf(f.type) < 0 || f.size > FLAdService.BRAND_LOGO_RULE.maxImageBytes) {
                        setError('请选择不超过 12 MB 的 JPG、PNG 或 WebP 图片。'); return;
                    }
                    readImage(f).then(function (m) {
                        if (m.width !== m.height || m.width < FLAdService.BRAND_LOGO_RULE.minSide) {
                            setError('品牌标识须为边长至少 200 px 的正方形图片。'); return;
                        }
                        d.logo = m; render();
                    }).catch(function (e) { setError(e.message); });
                };
                root.querySelectorAll('[data-role-pick]').forEach(function (b) {
                    b.onclick = function () { root.querySelector('[data-role-file="' + b.getAttribute('data-role-pick') + '"]').click(); };
                });
                root.querySelectorAll('[data-role-file]').forEach(function (inp) {
                    inp.onchange = function () {
                        var f = this.files && this.files[0];
                        var role = this.getAttribute('data-role-file');
                        this.value = '';
                        if (!f) return;
                        readImage(f).then(function (m) {
                            m.role = role;
                            var v = FLAdService.validateMaterial(d.slot, m, role);
                            if (!v.ok) { setError(v.message); return; }
                            m.validated = true;
                            d.roles[role] = m; render();
                        }).catch(function (e) { setError(e.message); });
                    };
                });
                var mediaFile = q('#acwMediaFile');
                if (mediaFile) {
                    q('[data-acw="pick-media"]').onclick = function () { mediaFile.click(); };
                    mediaFile.onchange = function () {
                        var files = Array.prototype.slice.call(this.files || []);
                        this.value = '';
                        addMedia(files);
                    };
                    root.querySelectorAll('[data-remove]').forEach(function (b) {
                        b.onclick = function () { d.media.splice(Number(b.getAttribute('data-remove')), 1); render(); };
                    });
                }
                var sampleBtn = q('[data-acw="sample"]');
                if (sampleBtn) sampleBtn.onclick = fillSamples;
            }
            if (step === 4) {
                q('#acwPkg').onchange = function () { d.packageId = this.value; render(); };
                q('#acwStart').onchange = function () { d.startAt = this.value; render(); };
            }
            if (step === 5) {
                q('#acwPwd').oninput = function () { d.password = this.value; };
                var rb = q('[data-acw="refresh-balance"]');
                if (rb) rb.onclick = function () { render(); toast('余额已刷新'); };
                var tu = q('[data-acw="topup"]');
                if (tu) tu.onclick = function (e) { e.preventDefault(); if (global.FLAdUser) FLAdUser.adGo('wallet'); };
            }
            var prev = q('[data-acw="prev"]');
            if (prev) prev.onclick = function () { step -= 1; render(); root.scrollIntoView({ block: 'start' }); };
            var cancel = q('[data-acw="cancel"]');
            if (cancel) cancel.onclick = function () { if (opts.onCancel) opts.onCancel(); };
            var tq = q('[data-acw="toggle-qual"]');
            if (tq) tq.onclick = function () {
                L().setLiveQualified(!L().liveQualified());
                if (d.slot === 'live_room' && !L().liveQualified()) d.slot = '';
                render();
            };
        }

        function addMedia(files) {
            if (!files.length) return;
            var r = rule('feed_video');
            var videos = files.filter(function (f) { return /^video\//.test(f.type); });
            var hasVideo = d.media.some(function (m) { return m.kind === 'video'; });
            if ((videos.length && (videos.length < files.length || d.media.length)) || (hasVideo && files.length)) {
                setError('图片与视频不可混用，请先移除已有的另一类素材。'); return;
            }
            if (videos.length > 1) { setError('素材类型或数量不符合广告位要求，请选择多张图片或允许的单个视频。'); return; }
            if (!videos.length && d.media.length + files.length > r.maxImages) { setError('图片最多 ' + r.maxImages + ' 张'); return; }
            for (var i = 0; i < files.length; i++) {
                var f = files[i];
                var isV = /^video\//.test(f.type);
                if (isV && ['video/mp4', 'video/webm'].indexOf(f.type) < 0) { setError('请选择 MP4 或 WebM 格式的视频。'); return; }
                if (!isV && ['image/jpeg', 'image/png', 'image/webp'].indexOf(f.type) < 0) { setError('图片格式或大小不符合广告位要求。'); return; }
                var max = isV ? r.maxVideoBytes : r.maxImageBytes;
                if (f.size > max) { setError(f.name + ' 超过 ' + mb(max) + ' MB。'); return; }
            }
            Promise.all(files.map(readMedia)).then(function (list) {
                for (var j = 0; j < list.length; j++) {
                    var v = FLAdService.validateMaterial('feed_video', list[j]);
                    if (!v.ok) { setError(v.message); return; }
                    list[j].validated = true;
                }
                d.media = d.media.concat(list);
                render();
            }).catch(function (e) { setError(e.message || '无法读取广告素材。'); });
        }

        function fillSamples() {
            if (!d.logo) d.logo = sampleImage(400, 400, 'LOGO', '#7c3aed');
            var specs = roleSpecs(d.slot);
            if (specs.length) {
                specs.forEach(function (s) {
                    if (d.roles[s.role]) return;
                    var m = sampleImage(s.sampleSize[0], s.sampleSize[1], s.label, s.role === 'h5_chip' ? '#0ea5e9' : '#6d28d9');
                    m.role = s.role; m.validated = true;
                    d.roles[s.role] = m;
                });
            } else if (!d.media.length) {
                var m0 = sampleImage(720, 1280, '广告示例素材');
                m0.validated = true;
                d.media = [m0];
            }
            render();
            toast('已填入示例素材');
        }

        function syncUtm() {
            var box = root.querySelector('.acw-utm');
            if (!box) return;
            var pos = d.slot === 'home_banner' ? '<投放位置>' : L().placementsOfSlot(d.slot)[0];
            box.innerHTML = '<span class="ad-utm-preview-l">观众点击后实际打开：</span>' +
                '<code class="ad-utm-preview-url">' + esc(L().utmPreview(d.landingUrl || 'https://example.com/', '<创建后生成>', pos)) + '</code>' +
                '<span class="ad-utm-preview-note">系统会自动附加来源参数，方便你在自己的统计里看到来自 GOODFANS 的流量，无需手动添加。' +
                (d.slot === 'home_banner' ? '投放位置按点击处取 web_banner、h5_chip 或 h5_popup。' : '') + '</span>';
        }

        function syncLandingPreview() {
            var pv = root.querySelector('.acw-landing-preview');
            var warn = root.querySelector('.acw-landing-warn');
            if (!pv) return;
            var c = d.creatorId ? L().findCreator(d.creatorId) : null;
            var text = '';
            var w = '';
            if (c) {
                if (d.landing === 'creator') text = '点击后进入：' + c.name + ' 的主页';
                else if (d.landing === 'creator_subscribe') {
                    text = '点击后进入：' + c.name + ' 的主页，自动弹出订阅并显示「订阅 TA」按钮';
                    if (!c.subEnabled) w = '该创作者尚未开通订阅，不能选「自动弹出订阅」。请换一位创作者，或改选「进入创作者主页」。';
                } else if (d.landing === 'live') {
                    text = '点击后进入：' + c.name + ' 的直播间';
                    if (!c.isLive) w = c.name + ' 当前未开播：未开播时这条广告不展示、不计曝光，开播后自动投放。';
                } else if (d.landing === 'creator_card') text = '观众点击后：在你的直播间里弹出 ' + c.name + ' 的创作者卡片';
                else if (d.landing === 'product') {
                    var p = d.productId ? L().findProduct(d.productId) : null;
                    text = p ? '点击后：在当前页弹出商品《' + p.title + '》，可直接购买' : '';
                }
            }
            pv.hidden = !text; pv.textContent = text;
            warn.hidden = !w; warn.textContent = w;
        }

        function bindCreatorSearch() {
            root.querySelectorAll('[data-product]').forEach(function (b) {
                b.onclick = function () { d.productId = b.getAttribute('data-product'); render(); };
            });
            var input = root.querySelector('#acwCreatorQ');
            var list = root.querySelector('.acw-creator-options');
            var status = root.querySelector('.acw-creator-status');
            var picked = root.querySelector('.acw-creator-selected');
            if (!input || !list) return;
            var timer = 0;
            function clearList() { list.hidden = true; list.innerHTML = ''; status.hidden = true; status.textContent = ''; }
            function search() {
                var key = input.value.trim().toLowerCase();
                clearList();
                if (!key || d.creatorId) return;
                status.hidden = false; status.textContent = '正在搜索…';
                clearTimeout(timer);
                timer = setTimeout(function () {
                    var all = L().listCreators();
                    if (d.landing === 'product') all = all.filter(function (c) { return !!c.productUid; });
                    var hits = all.filter(function (c) {
                        return (c.name + ' ' + c.handle + ' ' + (c.keywords || '') + ' ' + c.role).toLowerCase().indexOf(key) >= 0;
                    }).slice(0, 12);
                    if (!hits.length) { status.textContent = '没有找到匹配的创作者。'; return; }
                    status.hidden = true; status.textContent = '';
                    list.hidden = false;
                    list.innerHTML = hits.map(function (c) {
                        var tag = d.landing === 'live' ? (c.isLive ? '<em class="is-live">直播中</em>' : '<em>未开播</em>')
                            : d.landing === 'creator_subscribe' && !c.subEnabled ? '<em>未开通订阅</em>' : '';
                        return '<li><button type="button" data-creator="' + esc(c.id) + '"><span class="acw-creator-opt"><strong>' + esc(c.name) + '</strong><small>' + esc(c.handle) + '</small></span>' + tag + '</button></li>';
                    }).join('');
                }, 300);
            }
            input.addEventListener('input', function () {
                d.creatorQuery = input.value;
                if (d.creatorId) {
                    d.creatorId = ''; d.productId = '';
                    picked.hidden = true; picked.textContent = '';
                    var pf = root.querySelector('.acw-products-field');
                    if (pf) pf.remove();
                    syncLandingPreview();
                }
                search();
            });
            input.addEventListener('keydown', function (e) { if (e.key === 'Enter') e.preventDefault(); });
            list.addEventListener('click', function (e) {
                var b = e.target.closest('[data-creator]');
                if (!b) return;
                d.creatorId = b.getAttribute('data-creator'); d.productId = '';
                var c = L().findCreator(d.creatorId);
                d.creatorQuery = c ? c.name : '';
                render();
            });
        }

        /* ---------- 校验（提示照线上原文；v1.6 新增见方案 §11.2） ---------- */
        function validate() {
            if (step === 1) {
                if (!d.slot) return setError('请选择投放位置。', '#acwSlot'), false;
                if (d.slot === 'live_room' && !L().liveQualified()) return setError('只有开通直播的主播可以投放我的直播间推广', '#acwSlot'), false;
                return true;
            }
            if (step === 2) {
                if (!d.title) return setError('请填写广告标题', '#acwTitle'), false;
                if (!d.brandName) return setError('请填写品牌名称', '#acwBrand'), false;
                if (end === 'h5' && d.slot === 'feed_video' && !d.copy) return setError('请填写信息流文案', '#acwCopy'), false;
                if (d.landing === 'external') {
                    if (!d.landingUrl) return setError('请填写网页地址', '#acwUrl'), false;
                    if (!/^https:\/\//i.test(d.landingUrl)) return setError('请填写以 https:// 开头的网页地址', '#acwUrl'), false;
                    var v = FLAdService.validateLink(d.landingUrl);
                    if (!v.ok) return setError(v.message, '#acwUrl'), false;
                    if (d.landingUrl.length > L().URL_RAW_MAX) return setError('网页地址过长，请缩短', '#acwUrl'), false;
                    return true;
                }
                if (!d.creatorId) return setError(d.landing === 'product' ? '请先搜索并选择创作者' : '请搜索并选择要推广的创作者', '#acwCreatorQ'), false;
                if (d.landing === 'creator_subscribe') {
                    var sc = L().findCreator(d.creatorId);
                    if (sc && !sc.subEnabled) return setError('该创作者尚未开通订阅，不能选「自动弹出订阅」。请换一位创作者，或改选「进入创作者主页」。', '#acwCreatorQ'), false;
                }
                if (d.landing === 'product') {
                    var p = d.productId ? L().findProduct(d.productId) : null;
                    if (!p) return setError('请选择要推广的商品', '.acw-products-field'), false;
                    if (!L().productBuyable(p)) return setError('该商品当前不可购买，不能投放', '.acw-products-field'), false;
                }
                return true;
            }
            if (step === 3) {
                if (end === 'web' && d.slot === 'feed_video' && !d.copy) return setError('请填写信息流文案', '#acwCopy'), false;
                if (!d.logo) return setError('请上传品牌标识和广告展示内容。', '.acw-logo'), false;
                var specs = roleSpecs(d.slot);
                if (specs.length) {
                    var miss = specs.filter(function (s) { return !d.roles[s.role]; });
                    if (miss.length) {
                        return setError(d.slot === 'home_banner' ? '请同时选择 Web 横幅、H5 图章和 H5 弹框。' : '请上传有效的' + miss[0].label + '。', '.acw-roles'), false;
                    }
                } else if (!d.media.length) return setError('请上传品牌标识和广告展示内容。', '.acw-drop'), false;
                return true;
            }
            if (step === 4) {
                if (!pkg() || !d.startAt) return setError('请选择套餐和投放开始时间。', !pkg() ? '#acwPkg' : '#acwStart'), false;
                if (new Date(d.startAt).getTime() < Date.now() - 60000) return setError('投放开始时间不能早于当前时间', '#acwStart'), false;
                return true;
            }
            return true;
        }

        function onNext() {
            if (paying) return;
            if (step === 5) { pay(); return; }
            if (!validate()) return;
            step += 1;
            render();
            root.scrollIntoView({ block: 'start' });
        }

        /* ---------- 支付并提审 ---------- */
        function adFields() {
            var lf = L().fieldsFromValue(d.landing);
            var c = d.creatorId ? L().findCreator(d.creatorId) : null;
            var mats;
            if (roleSpecs(d.slot).length) {
                mats = roleSpecs(d.slot).map(function (s) { return d.roles[s.role]; });
            } else mats = d.media.slice();
            mats = mats.map(function (m) {
                return { url: m.url, mimeType: m.mimeType, sizeBytes: m.sizeBytes, width: m.width, height: m.height, kind: m.kind, role: m.role || '', validated: true };
            });
            var main = mats.filter(function (m) { return m.role === 'web_banner' || m.role === 'live_web'; })[0] || mats[0];
            var p = pkg();
            return {
                advertiserUid: uid, source: 'user', name: d.title, title: d.title, brandName: d.brandName,
                type: d.slot === 'live_room' ? '直播引流' : '品牌曝光',
                copy: d.slot === 'feed_video' ? d.copy : '',
                slotCode: d.slot, slotCodes: [d.slot],
                landingType: lf.landingType, landingAction: lf.landingAction,
                landingUrl: d.landing === 'external' ? d.landingUrl : '',
                landingCreatorId: d.landing === 'external' ? '' : d.creatorId,
                landingProductId: d.landing === 'product' ? d.productId : '',
                creator: c ? c.name : '',
                materials: mats, materialUrl: main ? main.url : '',
                materialMeta: { validated: true, kind: mats[0] ? mats[0].kind : 'image', count: mats.length, width: main && main.width, height: main && main.height },
                brandLogoUrl: d.logo ? d.logo.url : '', brandLogoMeta: d.logo ? { width: d.logo.width, height: d.logo.height, mimeType: d.logo.mimeType } : null,
                startAt: d.startAt, endAt: endAt(), durationDays: p ? p.durationDays : 0, packageIds: p ? [p.id] : [],
                billing: 'fixed_package', audience: { mode: 'all' },
                auditStatus: 'none', deliveryStatus: 'pending_start', payStatus: 'none',
                stats: { impressions: 0, effectiveImpressions: 0, clicks: 0, spend: 0, conversions: 0 },
                auditLog: [], contentVersion: 1, versions: [], createdAt: new Date().toISOString()
            };
        }

        function pay() {
            var line = root.querySelector('.acw-pay-line');
            if (!/^\d{6}$/.test(String(d.password || '').trim())) return setError('请输入资金密码', '#acwPwd');
            if (insufficient()) return setError(end === 'web' ? '可用余额不足，请充值后刷新余额。' : 'USDT 余额不足，充值后才可支付');
            paying = true;
            var btn = root.querySelector('[data-acw="pay"]');
            if (btn) btn.disabled = true;
            if (line) line.textContent = '支付处理中…';
            var created = FLAdService.createAndPayAd(adFields(), d.packageId, uid, payKey);
            if (!created.ok) {
                paying = false;
                if (btn) btn.disabled = false;
                if (line) line.textContent = '';
                setError(created.message || '支付请求暂未完成。');
                return;
            }
            var adId = created.data.adId;
            var tries = 0;
            (function poll() {
                tries += 1;
                var ad = FLAdStore.getAd(adId);
                if (ad && ad.payStatus === 'paid') {
                    if (ad.auditStatus !== 'pending_review') {
                        var sub = FLAdService.submitForReview(adId);
                        if (!sub.ok) { paying = false; if (line) line.textContent = '支付成功，但提审失败：' + (sub.message || '请稍后在详情重试'); return; }
                    }
                    if (line) line.textContent = '支付成功，广告已提交审核。';
                    toast('支付成功，广告已提交审核。');
                    setTimeout(function () { paying = false; if (opts.onDone) opts.onDone(adId); }, 700);
                    return;
                }
                if (tries < 10) { setTimeout(poll, 400); return; }
                paying = false;
                if (btn) btn.disabled = false;
                if (FLAdService.discardUnpaidAd) FLAdService.discardUnpaidAd(adId);
                payKey = 'pay-' + Date.now();
                if (line) line.textContent = '';
                setError('支付结果待确认，请稍后重试。');
            })();
        }

        render();
        return { reset: function () { step = 1; render(); } };
    }

    global.FLAdCreateWizard = { mount: mount, COPY: COPY };
})(typeof window !== 'undefined' ? window : this);
