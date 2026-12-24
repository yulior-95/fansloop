/**
 * 用户端 · 广告中心 / 创编 / 详情（H5 & WEB 共用）
 */
(function (global) {
    if (!global.FLAdStore || !global.FLAdService) return;
    /** 始终取当前登录账号的广告主体，禁止写死演示 UID 导致串号 */
    function UID() {
        return FLAdStore.currentAdUid ? FLAdStore.currentAdUid() : FLAdStore.DEMO_UID;
    }

    function adGo(view, params) {
        params = params || {};
        if (global.FLAdSettings && FLAdSettings.isSettingsAdPage()) {
            FLAdSettings.go(view, params);
            return;
        }
        if (document.body.getAttribute('data-ad-shell') === 'settings' || (document.body.classList.contains('page-settings') && document.querySelector('.set-grid'))) {
            if (global.FLSettingsAdEmbed && FLSettingsAdEmbed.open) {
                FLSettingsAdEmbed.open(view, params);
                return;
            }
            var sp = new URLSearchParams();
            sp.set('panel', 'ad');
            if (view !== 'center') sp.set('view', view);
            if (params.id) sp.set('id', params.id);
            location.href = 'settings.html?' + sp.toString();
            return;
        }
        var q = params.id ? '?id=' + encodeURIComponent(params.id) : '';
        if (view === 'center') location.href = 'ad-center.html';
        else location.href = 'ad-' + view + '.html' + q;
    }

    function ensureAdToast() {
        var el = document.getElementById('adToast');
        if (el) return el;
        el = document.createElement('div');
        el.id = 'adToast';
        el.setAttribute('role', 'status');
        document.body.appendChild(el);
        if (!document.getElementById('adToastStyle')) {
            var ts = document.createElement('style');
            ts.id = 'adToastStyle';
            ts.textContent = '#adToast{position:fixed;top:72px;left:50%;transform:translateX(-50%);z-index:10050;max-width:min(92vw,420px);padding:10px 16px;border-radius:10px;background:rgba(17,17,17,.94);color:#fff;font-size:13.5px;line-height:1.4;box-shadow:0 10px 28px rgba(0,0,0,.35);opacity:0;pointer-events:none;transition:opacity .18s}#adToast.show{opacity:1}';
            document.head.appendChild(ts);
        }
        return el;
    }

    function toast(msg) {
        var el = ensureAdToast();
        el.textContent = msg;
        el.classList.add('show');
        clearTimeout(el._adToastTimer);
        el._adToastTimer = setTimeout(function () { el.classList.remove('show'); }, 2800);
    }

    function markFieldInvalid(el) {
        if (!el) return;
        var field = el.closest ? el.closest('.ad-field, .field') : null;
        document.querySelectorAll('.ad-field.is-invalid, .field.is-invalid').forEach(function (n) {
            n.classList.remove('is-invalid');
        });
        if (field) field.classList.add('is-invalid');
        try {
            if (el.focus) el.focus({ preventScroll: false });
        } catch (err) {
            try { el.focus(); } catch (e2) { /* ignore */ }
        }
        try {
            if (el.scrollIntoView) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        } catch (err2) { /* ignore */ }
    }

    function requireField(selector, message) {
        var el = qs(selector);
        var val = el ? String(el.value || '').trim() : '';
        if (!val) {
            markFieldInvalid(el || qs(selector.replace('[name=', '#').replace(']', '')) || null);
            toast(message);
            return false;
        }
        return true;
    }

    function qs(s, r) { return (r || document).querySelector(s); }

    function label(map, key) { return map[key] || key; }

    function esc(s) {
        if (s == null) return '';
        return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    }

    /** 广告主端广告位叫法（v1.6 §5.4）：live_room 叫「我的直播间推广」，平台广告叫「直播间内推广」 */
    function slotName(code, ad) {
        if (code === 'live_room') return ad && ad.source === 'platform' ? '直播间内推广' : '我的直播间推广';
        var slots = FLAdStore.getSlots();
        for (var i = 0; i < slots.length; i++) {
            if (slots[i].code === code) return slots[i].name;
        }
        return code || '—';
    }

    function slotNamesOf(ad) {
        var codes = (FLAdService.normalizeSlotCodes && FLAdService.normalizeSlotCodes(ad)) ||
            (ad && ad.slotCodes) || (ad && ad.slotCode ? [ad.slotCode] : []);
        if (!codes.length) return '—';
        return codes.map(function (c) { return slotName(c, ad); }).join(' + ');
    }

    /** 外部网页广告：按投放位置列出带来源参数的链接（方案 §6.5，2026-12-23 定）。广告 ID 生成后才有，草稿也显示 */
    function sourceLinksHtml(ad, h5) {
        var L = global.FLAdLanding;
        if (!L || !ad || ad.landingType !== 'external' || !ad.landingUrl) return '';
        var codes = (FLAdService.normalizeSlotCodes && FLAdService.normalizeSlotCodes(ad)) ||
            (ad.slotCodes) || (ad.slotCode ? [ad.slotCode] : []);
        var poses = [];
        codes.forEach(function (c) {
            L.placementsOfSlot(c).forEach(function (p) { if (poses.indexOf(p) < 0) poses.push(p); });
        });
        if (!poses.length) return '';
        var rows = poses.map(function (pos) {
            var url = L.utmPreview(ad.landingUrl, ad.id, pos);
            return '<li class="ad-srclink-row"><div class="ad-srclink-hd"><span>' + esc(L.PLACEMENTS[pos] || pos) + '</span>' +
                '<button type="button" class="btn btn-secondary btn-sm ad-srclink-copy" data-ad-copy-link="' + esc(url) + '" aria-label="复制' + esc(L.PLACEMENTS[pos] || pos) + '的链接">' +
                '<i class="fa-regular fa-copy" aria-hidden="true"></i> 复制</button></div>' +
                '<code class="ad-srclink-url">' + esc(url) + '</code></li>';
        }).join('');
        var note = '观众点击广告时，系统会自动在你的落地地址后附加这些参数，你不需要另外投放或填写这些链接。' +
            '在你自己的统计工具里，可按 utm_campaign=' + ad.id + ' 查看本广告带来的访问，按 utm_content 区分投放位置。';
        return '<div class="ad-detail-section ad-srclink' + (h5 ? ' is-h5' : '') + '">' +
            (h5 ? '<h3>带来源参数的链接</h3>' : '<div class="ad-detail-section-hd">带来源参数的链接</div>') +
            '<p class="ad-muted ad-srclink-note">' + esc(note) + '</p>' +
            '<ul class="ad-srclink-list">' + rows + '</ul></div>';
    }

    /* ===== 广告详情「修改 / 编辑广告」表单（照线上）=====
     * Web SettingsAds.vue detail-edit：广告标题、信息流文案（信息流）、品牌名称、落地方式、网页地址 / 创作者用户 ID、
     *   品牌标识（替换 Logo）、信息流素材整组替换或图片素材逐张替换（一次一张）；「保存修改」「取消修改」
     * H5 AdCreateForm 编辑模式：「编辑广告」，广告位（不可改）、标题、品牌、文案、替换品牌 LOGO、替换各素材、落地类型；
     *   「保存修改」，已暂停时为「保存并重新提审」，已驳回且已付款时另有「保存并重新提审」
     * v1.6 新增的落地（自动弹出订阅、直播间加热、数字商品、创作者卡片）沿用同一表单 */
    var EDIT_LANDING_LABEL = {
        web: { external: '外部网页', creator: '创作者主页', creator_subscribe: '创作者主页 · 自动弹出订阅', live: '进入直播间', product: '数字商品', creator_card: '创作者卡片' },
        h5: { external: '外部链接', creator: '创作者主页', creator_subscribe: '创作者主页 · 自动弹出订阅', live: '进入直播间', product: '数字商品', creator_card: '创作者卡片' }
    };
    var EDIT_ROLE_SPECS = {
        home_banner: ['web_banner', 'h5_chip', 'h5_popup'],
        live_room: ['live_web', 'live_entry', 'live_detail']
    };
    function editSpecHint(slotCode, role) {
        var r = FLAdService.materialRuleFor ? FLAdService.materialRuleFor(slotCode, role) : null;
        if (!r) return '';
        var mb = r.maxImageBytes ? Math.round(r.maxImageBytes / 1048576) : 0;
        return '固定 ' + (r.aspectLabel || '') + '，推荐 ' + (r.recommendedSize || '') + (mb ? '，不超过 ' + mb + ' MB' : '');
    }
    function editFormHtml(ad, web, ctx) {
        var L = global.FLAdLanding;
        var end = web ? 'web' : 'h5';
        var cur = L ? L.landingValue(ad) : ad.landingType;
        var opts = L ? L.optionsForSlot(ad.slotCode).map(function (o) { return o.value; }) : ['external'];
        if (opts.indexOf(cur) < 0) opts.unshift(cur);
        var optHtml = opts.map(function (v) {
            return '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(EDIT_LANDING_LABEL[end][v] || (L ? L.landingLabel({ landingType: v }) : v)) + '</option>';
        }).join('');
        var titleVal = ad.title || ad.name || '';
        var mats = (ad.materials || []).filter(Boolean);
        var roles = EDIT_ROLE_SPECS[ad.slotCode];
        var accImg = 'image/jpeg,image/png,image/webp';
        var accFeed = 'image/jpeg,image/png,image/webp,video/mp4,video/webm';
        if (web) {
            var matPart;
            if (ctx.isFeed) {
                matPart = '<h3>信息流素材</h3><p class="ad-muted">可替换整组图片或单个视频。固定 9:16，推荐 720 × 1280、1080 × 1920 px。</p>' +
                    '<label class="adw-upload"><input type="file" id="adEditFeedFiles" multiple accept="' + accFeed + '"><i class="fa-solid fa-upload" aria-hidden="true"></i><span>替换展示素材</span></label>' +
                    '<div class="adw-pending" id="adEditFeedPending"></div>';
            } else {
                matPart = '<h3>图片素材</h3><p class="ad-muted">选择要替换的图片，预览确认后点击“保存修改”。一次可替换一张图片。</p>' +
                    mats.map(function (m, i) {
                        if (m.kind === 'video') return '';
                        var spec = roles && m.role ? FLAdService.materialRuleFor(ad.slotCode, m.role) : null;
                        var meta = ad.slotCode === 'live_room' ? ((spec && spec.label) || '旧版直播素材') : '图片 ' + (i + 1);
                        var hint = ad.slotCode === 'home_banner' || ad.slotCode === 'live_room'
                            ? ((spec && spec.label ? spec.label + '：' : '') + editSpecHint(ad.slotCode, m.role)) : '';
                        return '<div class="adw-mat-row"><img src="' + esc(m.url || '') + '" alt="当前素材" data-mat-img="' + i + '">' +
                            '<div><div class="adw-mat-meta">' + esc(meta) + '</div>' + (hint ? '<p class="ad-muted">' + esc(hint) + '</p>' : '') +
                            '<label class="adw-upload"><input type="file" data-mat-idx="' + i + '" accept="' + accImg + '"><i class="fa-solid fa-upload" aria-hidden="true"></i><span>替换图片</span></label>' +
                            '<p class="adw-mat-pending" data-mat-pending="' + i + '" hidden>新图片待保存</p></div></div>';
                    }).join('');
            }
            return '<form class="adw-edit" id="adEditForm" data-section="edit" novalidate hidden>' +
                (ctx.statusHint ? '<p class="form-error">' + esc(ctx.statusHint) + '</p>' : '') +
                '<label for="adEditTitle">广告标题</label><input id="adEditTitle" required maxlength="120" value="' + esc(titleVal) + '">' +
                (ctx.isFeed ? '<label for="adEditCopy">信息流文案</label><textarea id="adEditCopy" maxlength="1000" rows="3">' + esc(ad.copy || '') + '</textarea>' : '') +
                '<label for="adEditBrand">品牌名称</label><input id="adEditBrand" required maxlength="120" value="' + esc(ad.brandName || '') + '">' +
                '<label for="adEditLanding">落地方式</label><select id="adEditLanding">' + optHtml + '</select>' +
                '<div id="adEditTarget"></div>' +
                '<div class="adw-material-editor"><h3>品牌标识</h3><div class="adw-logo-row">' +
                '<img class="adw-logo" id="adEditLogoImg" src="' + esc(ad.brandLogoUrl || '') + '" alt="品牌标识预览"' + (ad.brandLogoUrl ? '' : ' hidden') + '>' +
                '<div><label class="adw-upload"><input type="file" id="adEditLogoFile" accept="' + accImg + '"><i class="fa-solid fa-upload" aria-hidden="true"></i><span id="adEditLogoLabel">替换 Logo</span></label>' +
                '<p class="ad-muted">固定 1:1，推荐 200 × 200、400 × 400 px，边长至少 200 px。支持 JPG、PNG 或 WebP。</p></div></div>' +
                '<p class="ad-muted">比例均为宽:高。推荐尺寸供制作参考，其他符合固定比例的尺寸也可上传。</p>' +
                matPart + '</div>' +
                '<p class="form-error" id="adEditError" role="alert" hidden></p>' +
                '<div class="adw-edit-actions"><button type="submit" class="adw-action is-primary"><i class="fa-solid fa-check" aria-hidden="true"></i>保存修改</button>' +
                '<button type="button" class="adw-plain" id="adEditCancel">取消修改</button></div></form>';
        }
        var specLabels = roles
            ? roles.map(function (role) {
                var r = FLAdService.materialRuleFor(ad.slotCode, role) || {};
                return '<label>替换 ' + esc(r.label || role) + '<small>' + esc(editSpecHint(ad.slotCode, role)) + '</small>' +
                    '<input type="file" data-role="' + esc(role) + '" accept="' + accImg + '"></label>';
            }).join('')
            : '<label>替换广告素材<small>' + esc((FLAdService.materialRuleFor('feed_video') || {}).hint || '') + '</small>' +
              '<small>选择新文件会替换整组素材，请一次选齐。</small>' +
              '<input type="file" id="adEditFeedFiles" multiple accept="' + accFeed + '"></label>';
        return '<section class="adh-edit" id="adEditForm" hidden><h2>编辑广告</h2><form novalidate>' +
            '<label>广告位<select disabled><option>' + esc(slotNamesOf(ad)) + '</option></select></label>' +
            '<label>广告标题<input id="adEditTitle" required maxlength="120" value="' + esc(titleVal) + '"></label>' +
            '<label>品牌名称<input id="adEditBrand" required maxlength="120" value="' + esc(ad.brandName || '') + '"></label>' +
            (ctx.isFeed ? '<label>信息流文案<textarea id="adEditCopy" maxlength="1000">' + esc(ad.copy || '') + '</textarea></label>' : '') +
            '<label>' + (ad.brandLogoUrl ? '替换品牌 LOGO' : '品牌 LOGO') + '<small>固定 1:1，至少 200 × 200 px，推荐 200 × 200 或 400 × 400 px，支持 JPG、PNG 或 WebP</small>' +
            '<input type="file" id="adEditLogoFile" accept="' + accImg + '"></label>' +
            '<img class="adh-edit-logo" id="adEditLogoImg" alt="品牌 LOGO 预览" hidden>' +
            specLabels +
            '<label>落地类型<select id="adEditLanding">' + optHtml + '</select></label>' +
            '<div id="adEditTarget"></div>' +
            '<div class="adh-rejection" id="adEditError" role="alert" hidden></div>' +
            (ctx.aCode === 3 && ctx.order ? '<button type="button" class="adh-edit-submit" data-edit-act="resubmit">保存并重新提审</button>' : '') +
            '<button type="button" data-edit-act="save">' + (ctx.dCode === 3 ? '保存并重新提审' : '保存修改') + '</button>' +
            '</form></section>';
    }

    function bindEditForm(root, id, web, opts) {
        var form = root.querySelector('#adEditForm');
        if (!form) return;
        var L = global.FLAdLanding;
        var ad0 = FLAdStore.getAd(id) || {};
        var st = { logo: null, feed: null, replace: null, roles: {}, creatorId: ad0.landingCreatorId || '', creatorName: '' };
        function $(sel) { return form.querySelector(sel); }
        function showErr(msg) {
            var el = $('#adEditError');
            if (!el) { toast(msg); return; }
            el.innerHTML = web ? esc(msg) : '<strong><i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i> 请检查以下提示</strong><p>' + esc(msg) + '</p>';
            el.hidden = false;
        }
        function clearErr() { var el = $('#adEditError'); if (el) el.hidden = true; }
        function isCreatorKind(v) { return v === 'creator' || v === 'creator_subscribe' || v === 'live' || v === 'creator_card'; }
        function renderTarget() {
            var v = $('#adEditLanding').value;
            var box = $('#adEditTarget');
            var cur = FLAdStore.getAd(id) || ad0;
            if (v === 'external') {
                box.innerHTML = web
                    ? '<label for="adEditUrl">网页地址</label><input id="adEditUrl" type="url" required maxlength="2048" value="' + esc(cur.landingUrl || '') + '">'
                    : '<label>落地链接<input id="adEditUrl" type="url" required maxlength="2048" value="' + esc(cur.landingUrl || '') + '"></label>';
            } else if (v === 'product') {
                box.innerHTML = web
                    ? '<label for="adEditProduct">商品 ID</label><input id="adEditProduct" value="' + esc(cur.landingProductId || '') + '">'
                    : '<label>商品 ID<input id="adEditProduct" value="' + esc(cur.landingProductId || '') + '"></label>';
            } else if (web) {
                box.innerHTML = '<label for="adEditCreator">创作者用户 ID</label><input id="adEditCreator" required value="' + esc(cur.landingCreatorId || '') + '">';
            } else {
                box.innerHTML = '<div class="adh-creator-picker"><label>搜索创作者用户名<input id="adEditCreatorQ" type="search" autocomplete="off" placeholder="输入用户名或昵称"></label>' +
                    '<p role="status" id="adEditCreatorSel">' + (st.creatorId ? (st.creatorName ? '已选择 ' + esc(st.creatorName) : '已保留原创作者') : '') + '</p>' +
                    '<ul class="adh-creator-options" id="adEditCreatorOpts"></ul></div>';
                var q = $('#adEditCreatorQ');
                q.oninput = function () {
                    st.creatorId = ''; st.creatorName = '';
                    var kw = q.value.trim().toLowerCase();
                    var list = kw && L ? L.listCreators().filter(function (c) {
                        return c.name.toLowerCase().indexOf(kw) >= 0 || (c.handle || '').toLowerCase().indexOf(kw) >= 0;
                    }).slice(0, 12) : [];
                    $('#adEditCreatorSel').textContent = kw && !list.length ? '没有找到匹配的创作者。' : '';
                    $('#adEditCreatorOpts').innerHTML = list.map(function (c) {
                        return '<li><button type="button" data-pick="' + esc(c.id) + '"><strong>' + esc(c.name) + '</strong>' +
                            (c.handle && c.handle !== c.name ? '<small>' + esc(c.handle) + '</small>' : '') + '</button></li>';
                    }).join('');
                };
                q.onkeydown = function (e) { if (e.key === 'Enter') e.preventDefault(); };
                $('#adEditCreatorOpts').onclick = function (e) {
                    var b = e.target.closest('[data-pick]');
                    if (!b) return;
                    var c = L.findCreator(b.getAttribute('data-pick'));
                    if (!c) return;
                    st.creatorId = c.id; st.creatorName = c.name;
                    q.value = c.name;
                    $('#adEditCreatorOpts').innerHTML = '';
                    $('#adEditCreatorSel').textContent = '已选择 ' + c.name;
                };
            }
        }
        $('#adEditLanding').onchange = function () { if (!isCreatorKind(this.value)) { st.creatorId = ''; } renderTarget(); };
        renderTarget();
        var logoInput = $('#adEditLogoFile');
        if (logoInput) logoInput.onchange = function () {
            var f = logoInput.files && logoInput.files[0];
            if (!f) return;
            readBrandLogoFile(f).then(function (item) {
                if (item.width !== item.height) throw new Error('品牌标识须为 1:1 正方形，边长至少 200 px');
                st.logo = item.url;
                var img = $('#adEditLogoImg');
                if (img) { img.src = item.url; img.hidden = false; }
                var lab = $('#adEditLogoLabel');
                if (lab) lab.textContent = '重新选择 Logo';
                clearErr();
            }).catch(function (err) { logoInput.value = ''; showErr((err && err.message) || '品牌标识无法使用'); });
        };
        var feedInput = $('#adEditFeedFiles');
        if (feedInput) feedInput.onchange = function () {
            var files = Array.prototype.slice.call(feedInput.files || []);
            if (!files.length) return;
            var vids = files.filter(function (f) { return /^video\//.test(f.type); });
            if (vids.length && files.length > 1) { feedInput.value = ''; showErr('视频只能上传 1 个，且不能与图片混用'); return; }
            if (!vids.length && files.length > 6) { feedInput.value = ''; showErr('最多上传 6 张图片'); return; }
            Promise.all(files.map(function (f) { return readFileAsMaterial(f, 'feed_video'); })).then(function (items) {
                st.feed = items;
                var box = $('#adEditFeedPending');
                if (box) box.innerHTML = items.map(function (m) {
                    return m.kind === 'video' ? '<video src="' + esc(m.url) + '" muted playsinline></video>' : '<img src="' + esc(m.url) + '" alt="待保存的信息流素材">';
                }).join('');
                clearErr();
            }).catch(function (err) { feedInput.value = ''; showErr((err && err.message) || '素材无法使用'); });
        };
        form.querySelectorAll('[data-mat-idx]').forEach(function (inp) {
            inp.onchange = function () {
                var f = inp.files && inp.files[0];
                if (!f) return;
                var idx = Number(inp.getAttribute('data-mat-idx'));
                var cur = (FLAdStore.getAd(id) || ad0).materials[idx] || {};
                readFileAsMaterial(f, ad0.slotCode, cur.role || '').then(function (item) {
                    /* 一次只替换一张：换别的图时撤回上一张 */
                    if (st.replace && st.replace.idx !== idx) {
                        var prevImg = form.querySelector('[data-mat-img="' + st.replace.idx + '"]');
                        if (prevImg) prevImg.src = st.replace.oldUrl;
                        var prevP = form.querySelector('[data-mat-pending="' + st.replace.idx + '"]');
                        if (prevP) prevP.hidden = true;
                    }
                    var img = form.querySelector('[data-mat-img="' + idx + '"]');
                    st.replace = { idx: idx, item: item, oldUrl: st.replace && st.replace.idx === idx ? st.replace.oldUrl : (img ? img.src : '') };
                    if (img) img.src = item.url;
                    var pend = form.querySelector('[data-mat-pending="' + idx + '"]');
                    if (pend) pend.hidden = false;
                    clearErr();
                }).catch(function (err) { inp.value = ''; showErr((err && err.message) || '图片无法使用'); });
            };
        });
        form.querySelectorAll('input[type="file"][data-role]').forEach(function (inp) {
            inp.onchange = function () {
                var f = inp.files && inp.files[0];
                if (!f) return;
                var role = inp.getAttribute('data-role');
                readFileAsMaterial(f, ad0.slotCode, role).then(function (item) {
                    item.role = role;
                    st.roles[role] = item;
                    clearErr();
                }).catch(function (err) { inp.value = ''; showErr((err && err.message) || '素材无法使用'); });
            };
        });
        function close() {
            form.hidden = true;
            if (opts && opts.onToggle) opts.onToggle(false);
        }
        var cancel = $('#adEditCancel');
        if (cancel) cancel.onclick = close;
        function save(resubmit) {
            clearErr();
            var cur = FLAdStore.getAd(id) || ad0;
            var title = String(($('#adEditTitle') || {}).value || '').trim();
            var brand = String(($('#adEditBrand') || {}).value || '').trim();
            if (!title) { showErr('请填写广告标题'); return; }
            if (!brand) { showErr('请填写品牌名称'); return; }
            var v = $('#adEditLanding').value;
            var fields = L ? L.fieldsFromValue(v) : { landingType: v, landingAction: 'none' };
            var patch = { brandName: brand, landingType: fields.landingType, landingAction: fields.landingAction };
            var isFeed = (FLAdService.adHasSlot && FLAdService.adHasSlot(cur, 'feed_video')) || cur.slotCode === 'feed_video';
            if (isFeed) { patch.title = title; patch.copy = String(($('#adEditCopy') || {}).value || '').trim(); }
            else patch.name = title;
            if (v === 'external') {
                var url = String(($('#adEditUrl') || {}).value || '').trim();
                var lv = FLAdService.validateLink(url);
                if (!lv.ok) { showErr(lv.message); return; }
                patch.landingUrl = url; patch.landingCreatorId = ''; patch.landingProductId = '';
            } else if (v === 'product') {
                var pid = String(($('#adEditProduct') || {}).value || '').trim();
                var prod = L && L.findProduct(pid);
                if (!prod) { showErr('找不到该商品，请核对商品 ID'); return; }
                if (!L.productBuyable(prod)) { showErr('商品当前不可购买，不能投放'); return; }
                var pc = L.creatorOfProduct(prod);
                patch.landingProductId = pid; patch.landingCreatorId = pc ? pc.id : ''; patch.landingUrl = '';
            } else {
                var cid = web ? String(($('#adEditCreator') || {}).value || '').trim() : st.creatorId;
                if (!cid) { showErr(web ? '请填写创作者用户 ID' : '请搜索并选择创作者'); return; }
                var cv = L ? L.validateCreatorUid(cid) : { ok: true };
                if (!cv.ok) { showErr(cv.message.replace('主播用户 UID', '创作者用户 ID').replace('不是主播', '不是创作者')); return; }
                patch.landingCreatorId = cid; patch.landingUrl = ''; patch.landingProductId = '';
            }
            /* 线上保存前先确认原素材完整（originalMaterialsIncomplete）；原型老种子的信息流广告没有品牌标识，提审会失败，先拦下 */
            if (isFeed && !st.logo && !cur.brandLogoUrl) { showErr('原广告缺少品牌标识，请先替换品牌标识后再保存。'); return; }
            if (st.logo) patch.brandLogoUrl = st.logo;
            var mats = (cur.materials || []).map(function (m) { return Object.assign({}, m); });
            var changed = false;
            if (st.feed) { mats = st.feed.map(function (m) { return Object.assign({ role: '' }, m); }); changed = true; }
            if (st.replace) { mats[st.replace.idx] = Object.assign({}, mats[st.replace.idx], st.replace.item, { role: (mats[st.replace.idx] || {}).role || '' }); changed = true; }
            Object.keys(st.roles).forEach(function (role) {
                var i = -1;
                mats.forEach(function (m, k) { if (m.role === role) i = k; });
                if (i >= 0) mats[i] = Object.assign({}, mats[i], st.roles[role]);
                else mats.push(st.roles[role]);
                changed = true;
            });
            if (changed) { patch.materials = mats; patch.materialUrl = (mats[0] && mats[0].url) || ''; }
            var r = FLAdService.updateAdContent(id, patch);
            if (!r.ok) { showErr(r.message || '保存失败'); return; }
            /* 已通过的广告改了内容会自动转为审核中（updateAdContent → bumpContentVersion），不用再提审；
             * 已驳回且已付款时，H5「保存并重新提审」/ Web「重新提交审核」才提交审核 */
            if (resubmit) {
                var sr = FLAdService.submitForReview(id);
                if (!sr.ok) { showErr('已保存，但提交审核失败：' + sr.message); return; }
            }
            close();
            if (opts && opts.onSaved) opts.onSaved();
        }
        if (web) form.onsubmit = function (e) { e.preventDefault(); save(false); };
        form.querySelectorAll('[data-edit-act]').forEach(function (b) {
            b.onclick = function () { save(b.getAttribute('data-edit-act') === 'resubmit'); };
        });
    }

    function copyToClipboard(text, done) {
        function fallback() {
            var ta = document.createElement('textarea');
            ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
            document.body.appendChild(ta); ta.select();
            var ok = false;
            try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
            ta.remove();
            done(ok);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
        } else fallback();
    }

    function fmtDateRange(start, end) {
        function d(iso) {
            if (!iso) return '—';
            return iso.slice(0, 10).replace(/-/g, '/');
        }
        if (!start && !end) return '排期未定';
        return d(start) + ' – ' + d(end);
    }

    function isApprovedAdvertiser(status) {
        return status === 'approved';
    }

    function badgeClass(kind, key) {
        if (kind === 'audit') {
            if (key === 'rejected') return 'audit-reject';
            if (key === 'pending_review') return 'audit-pending';
            if (key === 'approved') return 'audit-ok';
            if (key === 'draft') return 'audit-draft';
        }
        if (kind === 'pay') {
            if (key === 'unpaid') return 'pay-unpaid';
        }
        if (kind === 'del') {
            if (key === 'delivering' || key === 'active') return 'del-live';
            if (key === 'paused') return 'del-pause';
            if (key === 'ended' || key === 'removed') return 'del-end';
        }
        return '';
    }

    /** 用户可见的单一主状态（避免审核/支付/投放三枚角标叠在一起看不懂） */
    function resolvePrimaryStatus(ad) {
        if (ad.payStatus === 'unpaid' || ad.payStatus === 'failed') {
            var sch = FLAdService.assertSchedulePayable ? FLAdService.assertSchedulePayable(ad) : { ok: true };
            if (!sch.ok) {
                return { key: 'unpaid_expired', label: '待支付', hint: '排期已过期，请先修改后再支付', cls: 'pay-unpaid' };
            }
            return { key: 'unpaid', label: '待支付', hint: '请先完成套餐支付', cls: 'pay-unpaid' };
        }
        var ticket = (FLAdStore.getRefunds ? FLAdStore.getRefunds() : []).filter(function (t) {
            return t.adId === ad.id && t.status === 'pending';
        })[0];
        if (ticket) {
            return { key: 'refund_pending', label: '退款审核中', hint: '处理完成前不可修改 / 恢复', cls: 'audit-pending' };
        }
        if (ad.auditStatus === 'rejected') {
            return { key: 'rejected', label: '审核失败', hint: '请修改后重新提交上架审核', cls: 'audit-reject' };
        }
        if (!ad.auditStatus || ad.auditStatus === 'draft' || ad.auditStatus === 'none' || ad.auditStatus === 'revoked') {
            return { key: 'none', label: '未提交', hint: '完善信息后支付并提交上架审核', cls: 'audit-draft' };
        }
        if (ad.auditStatus === 'pending_review') {
            return { key: 'pending_review', label: '待审核', hint: '等待平台上架审核', cls: 'audit-pending' };
        }
        if (ad.deliveryStatus === 'removed') {
            return { key: 'removed', label: '已下架', hint: '进入详情可删除', cls: 'del-end' };
        }
        if (ad.deliveryStatus === 'ended') {
            return { key: 'ended', label: '已结束', hint: '进入详情可删除', cls: 'del-end' };
        }
        if (ad.deliveryStatus === 'paused') {
            return { key: 'paused', label: '已暂停', hint: '可恢复投放，或修改 / 申请退款', cls: 'del-pause' };
        }
        if (ad.deliveryStatus === 'delivering' || ad.deliveryStatus === 'active') {
            return { key: 'delivering', label: '投放中', hint: '临时停投请先暂停', cls: 'del-live' };
        }
        if (ad.auditStatus === 'approved') {
            return { key: 'pending_start', label: '待开始', hint: '到达开始时间后自动投放', cls: 'audit-ok' };
        }
        return { key: 'other', label: '处理中', hint: '', cls: '' };
    }

    function pickAdOrder(adId, ad) {
        var list = FLAdStore.getOrders(UID()).filter(function (o) { return o.adId === adId; });
        if (!list.length) return null;
        var open = list.filter(function (o) {
            return o.payStatus === 'unpaid' || o.payStatus === 'failed' || o.payStatus === 'processing';
        })[0];
        if (ad && (ad.payStatus === 'unpaid' || ad.payStatus === 'failed')) {
            if (open) return open;
        }
        var active = list.filter(function (o) {
            return o.payStatus === 'paid' || o.payStatus === 'partial_refunded' || o.payStatus === 'refund_processing';
        })[0];
        if (active) return active;
        if (open) return open;
        if (ad && ad.orderId) {
            var byId = list.filter(function (o) { return o.id === ad.orderId; })[0];
            if (byId && byId.payStatus !== 'refunded') return byId;
        }
        return open || active || null;
    }

    function renderAdRowHtml(a) {
        FLAdStore.load();
        var isH5 = document.body.classList.contains('page-settings-h5');
        var thumb = a.materialUrl
            ? "background-image:url('" + esc(a.materialUrl) + "')"
            : 'background-color:var(--bg-inset,#1a1a24)';
        var line2 = esc(a.title || a.type || '');
        var st = resolvePrimaryStatus(a);
        var showHint = !!(st.hint && (st.key === 'unpaid' || st.key === 'unpaid_expired' || st.key === 'rejected' || st.key === 'refund_pending'));
        var badges =
            '<span class="ad-badge ' + esc(st.cls) + '">' + esc(st.label) + '</span>' +
            (showHint ? '<span class="ad-row-next">' + esc(st.hint) + '</span>' : '');
        var subParts = isH5
            ? [slotNamesOf(a), fmtDateRange(a.startAt, a.endAt)]
            : [slotNamesOf(a), fmtDateRange(a.startAt, a.endAt)];
        if (!isH5 && a.packageName) subParts.push(a.packageName);
        var imp = a.stats && a.stats.impressions ? a.stats.impressions : 0;
        if (!isH5 && imp > 0) subParts.push(imp.toLocaleString() + ' 曝光');
        var price = a.priceUsdt != null ? a.priceUsdt : (a.budgetTotal || '');
        var side =
            '<div class="ad-row-side">' +
            (price !== '' ? '<span class="ad-row-price">' + esc(String(price)) + ' USDT</span>' : '') +
            (!isH5 && a.stats && a.stats.spend ? '<span class="ad-row-stat">消耗 ' + esc(a.stats.spend.toLocaleString()) + '</span>' : '') +
            '</div>';
        return '<article class="ad-row" data-ad-id="' + esc(a.id) + '">' +
            '<div class="thumb" style="' + thumb + '"></div>' +
            '<div class="meta">' +
            '<div class="ad-row-head"><div class="t">' + esc(a.name) + '</div>' +
            (isH5 ? '' : '<span class="ad-row-id">' + esc(a.id) + '</span>') +
            '</div>' +
            (!isH5 && line2 ? '<div class="ad-row-line2">' + line2 + '</div>' : '') +
            '<div class="ad-row-badges">' + badges + '</div>' +
            '<div class="ad-row-sub">' + esc(subParts.join(' · ')) + '</div>' +
            '</div>' + side + '</article>';
    }

    function roleMeta(status) {
        var st = status || 'none';
        if (st === 'approved') {
            return { pill: 'is-ok', icon: 'fa-circle-check', text: '广告主 · 已通过' };
        }
        if (st === 'pending') {
            return { pill: 'is-warn', icon: 'fa-hourglass-half', text: '广告主 · 审核中' };
        }
        if (st === 'rejected') {
            return { pill: 'is-warn', icon: 'fa-circle-xmark', text: '广告主 · 已驳回' };
        }
        if (st === 'restricted' || st === 'disabled') {
            return { pill: 'is-warn', icon: 'fa-ban', text: '广告主 · ' + label(FLAdStore.ADVERTISER_STATUS, st) };
        }
        return { pill: 'is-muted', icon: 'fa-user', text: '普通用户' };
    }

    function resetAdvertiserForDemo() {
        if (!confirm('重置当前账号的广告主资质？将回到未申请状态，便于重新走申请流程（原型演示）。')) return;
        if (FLAdStore.clearAdvertiserQual) FLAdStore.clearAdvertiserQual(UID());
        toast('已重置广告主资质，可重新申请');
        try { renderCenter(); } catch (e) { /* ignore */ }
        try { adGo('center'); } catch (e2) { /* ignore */ }
    }

    function renderRoleStrip(sum) {
        var strip = qs('#adRoleStrip');
        if (!strip) return;
        var st = sum.advertiserStatus || 'none';
        /* 未申请前不展示「普通用户」身份条，引导只走下方权益卡 */
        if (st === 'none') {
            strip.innerHTML = '';
            strip.hidden = true;
            return;
        }
        strip.hidden = false;
        var m = roleMeta(st);
        var email = '';
        try { email = (global.GoodfansAuth && GoodfansAuth.getEmail && GoodfansAuth.getEmail()) || ''; } catch (eMail) { /* ignore */ }
        var demoHint = '';
        if (email === 'test01@qq.com' || (FLAdStore.isDemoAdUid && FLAdStore.isDemoAdUid(UID()))) {
            demoHint = '<span class="ad-role-demo-hint" title="当前登录账号">' + esc(email || '演示账号') + '</span>';
        }
        strip.innerHTML =
            '<span class="pill ' + m.pill + '"><i class="fa-solid ' + m.icon + '"></i> ' + m.text + '</span>' +
            demoHint +
            '<button type="button" class="ad-role-reset" id="adBtnResetAdvertiser" title="原型：重置广告主资质，便于再测申请流程">' +
            '<i class="fa-solid fa-rotate-left"></i> 重置广告主</button>';
        var resetBtn = qs('#adBtnResetAdvertiser');
        if (resetBtn) resetBtn.onclick = resetAdvertiserForDemo;
    }

    function syncNoticeNav(sum) {
        var noticesBtn = qs('#adBtnNotices');
        var dot = qs('#adNoticeDot');
        var approved = isApprovedAdvertiser(sum.advertiserStatus);
        if (noticesBtn) {
            noticesBtn.hidden = !approved;
            noticesBtn.style.display = approved ? '' : 'none';
            noticesBtn.setAttribute('aria-hidden', approved ? 'false' : 'true');
        }
        if (dot) {
            var unread = 0;
            if (approved && FLAdStore.getNotices) {
                unread = (FLAdStore.getNotices(UID()) || []).filter(function (n) { return !n.read; }).length;
            }
            dot.hidden = unread < 1;
        }
    }

    function syncCenterToolbar(sum) {
        var st = sum.advertiserStatus || 'none';
        var approved = st === 'approved';
        var isNone = st === 'none';
        var canApply = st === 'rejected';
        var head = qs('.ad-center-head');
        var createBtn = qs('#adBtnCreate');
        var applyBtn = qs('#adBtnApplyQual');

        /* 未成为广告主前：顶栏创建/申请均不提供（申请入口在权益卡；通知在导航右侧） */
        if (head) {
            head.hidden = isNone;
            if (isNone) head.setAttribute('aria-hidden', 'true');
            else head.removeAttribute('aria-hidden');
        }

        function setOpsVisible(el, on) {
            if (!el) return;
            el.hidden = !on;
            el.style.display = on ? '' : 'none';
            el.setAttribute('aria-hidden', on ? 'false' : 'true');
        }

        setOpsVisible(createBtn, approved);
        syncNoticeNav(sum);
        if (createBtn) {
            createBtn.disabled = !approved;
            createBtn.title = approved ? '' : (FLAdService.canCreatePaidAd(UID()).message || '请先开通广告主');
        }
        setOpsVisible(applyBtn, canApply);
    }

    function tryCreate() {
        var gate = FLAdService.canCreatePaidAd(UID());
        if (!gate.ok) {
            toast(gate.message);
            if (sumNeedsApply()) adGo('apply');
            return;
        }
        adGo('create');
    }

    function sumNeedsApply() {
        var sum = FLAdStore.accountSummary(UID());
        return sum.advertiserStatus === 'none' || sum.advertiserStatus === 'rejected';
    }

    function centerGate() {
        var sum = FLAdStore.accountSummary(UID());
        var banner = qs('#adQualBanner');
        if (banner) {
            banner.hidden = true;
            banner.innerHTML = '';
            if (sum.advertiserStatus === 'rejected') {
                var adv = FLAdService.advertiser(UID());
                if (adv && adv.rejectReason) {
                    banner.hidden = false;
                    banner.innerHTML = '<span class="ad-qual-reason">' + esc(adv.rejectReason) + '</span>';
                }
            } else if (sum.advertiserStatus === 'none') {
                banner.hidden = true;
            } else if (sum.advertiserStatus === 'pending') {
                banner.hidden = false;
                banner.innerHTML = '<span class="ad-qual-reason">资质审核中，通过后可创建广告</span>';
            } else if (sum.advertiserStatus === 'restricted' || sum.advertiserStatus === 'disabled') {
                banner.hidden = false;
                banner.innerHTML = '<span class="ad-qual-reason">账户' + esc(label(FLAdStore.ADVERTISER_STATUS, sum.advertiserStatus)) + '，请联系平台处理</span>';
            }
        }
        ensureAdCenterPromo();
        var overview = qs('#adCenterOverview');
        var listPanel = qs('#adCenterListPanel');
        var promo = qs('#adCenterPromo');
        var grid = qs('.ad-center-wrap .ad-web-grid');
        var approved = isApprovedAdvertiser(sum.advertiserStatus);
        var isNone = sum.advertiserStatus === 'none';
        var isPending = sum.advertiserStatus === 'pending';
        if (overview) overview.hidden = !approved;
        /* 仅已通过广告主展示「我的广告」；审核中/未申请/驳回等不展示投放列表假数据 */
        if (listPanel) listPanel.hidden = !approved;
        if (promo) promo.hidden = !isNone;
        if (grid) {
            grid.classList.toggle('ad-web-grid--solo', !approved);
            grid.classList.toggle('ad-web-grid--promo-only', isNone);
            grid.classList.toggle('ad-web-grid--pending', isPending);
        }
        bindPromoApplyBtn();
    }

    function ensureAdCenterPromo() {
        var grid = qs('.ad-center-wrap .ad-web-grid');
        if (!grid || qs('#adCenterPromo') || !global.AD_CENTER_PROMO_HTML) return;
        grid.insertAdjacentHTML('afterbegin', global.AD_CENTER_PROMO_HTML);
    }

    function bindPromoApplyBtn() {
        var btn = qs('#adPromoApplyBtn');
        if (!btn || btn.getAttribute('data-bound') === '1') return;
        btn.setAttribute('data-bound', '1');
        btn.addEventListener('click', function () { adGo('apply'); });
    }

    function renderCenter() {
        if (FLAdService.purgeUnpaidUserAds) FLAdService.purgeUnpaidUserAds(UID());
        if (FLAdService.expireStalePendingReviewAds) FLAdService.expireStalePendingReviewAds();
        var sum = FLAdStore.accountSummary(UID());
        centerGate();
        renderRoleStrip(sum);
        syncCenterToolbar(sum);
        if (isApprovedAdvertiser(sum.advertiserStatus)) {
            var map = {
                adBal: sum.available != null ? sum.available : sum.balance,
                adFrozen: sum.frozen,
                adActive: sum.activeCount,
                adPending: sum.pendingAudit,
                adImp: sum.impressions,
                adClk: sum.clicks,
                adSpend: sum.spent || sum.spend
            };
            Object.keys(map).forEach(function (id) {
                var el = document.getElementById(id);
                if (el) el.textContent = typeof map[id] === 'number' ? map[id].toLocaleString() : map[id];
            });
            var payChip = document.getElementById('adPendingPay');
            if (payChip) {
                var chip = payChip.closest('.ad-overview-chip');
                if (chip) chip.hidden = true;
            }
        }
        var legacyStatus = qs('#adAdvStatus');
        if (legacyStatus) legacyStatus.textContent = label(FLAdStore.ADVERTISER_STATUS, sum.advertiserStatus);
        if (isApprovedAdvertiser(sum.advertiserStatus)) renderList('adListMount', '');
        else {
            var mount = document.getElementById('adListMount');
            if (mount) mount.innerHTML = '';
        }
    }

    function renderList(mountId, filter) {
        var mount = document.getElementById(mountId);
        if (!mount) return;
        var list = FLAdStore.getAds({ uid: UID(), excludeUserDeleted: true }).map(function (a) {
            return (FLAdService.healAdPayOrderConsistency && FLAdService.healAdPayOrderConsistency(a.id)) || a;
        }).filter(Boolean).filter(function (a) {
            return a.source !== 'platform' &&
                a.payStatus !== 'unpaid' && a.payStatus !== 'failed' && a.payStatus !== 'processing';
        });
        if (filter === 'pending_review') {
            list = list.filter(function (a) { return resolvePrimaryStatus(a).key === 'pending_review'; });
        } else if (filter === 'pending_start') {
            list = list.filter(function (a) { return resolvePrimaryStatus(a).key === 'pending_start'; });
        } else if (filter === 'active') {
            list = list.filter(function (a) { return resolvePrimaryStatus(a).key === 'delivering'; });
        } else if (filter === 'paused') {
            /* 退款审核中虽可能仍为 paused 投放态，但不进「已暂停」筛，避免与底栏矩阵混淆 */
            list = list.filter(function (a) { return resolvePrimaryStatus(a).key === 'paused'; });
        } else if (filter === 'ended' || filter === 'removed') {
            list = list.filter(function (a) {
                var k = resolvePrimaryStatus(a).key;
                return k === 'ended' || k === 'removed';
            });
        } else if (filter === 'rejected') {
            list = list.filter(function (a) { return resolvePrimaryStatus(a).key === 'rejected'; });
        } else if (filter === 'unpaid') {
            list = [];
        }
        if (!list.length) {
            var sum = FLAdStore.accountSummary(UID());
            var hint = sum.advertiserStatus === 'none'
                ? '成为广告主并通过审核后，可在此管理您的广告'
                : (sum.advertiserStatus === 'pending' ? '资质审核中，暂无可投放广告' : '暂无广告');
            mount.innerHTML = '<div class="ad-center-empty">' + hint + '</div>';
            return;
        }
        mount.innerHTML = list.map(function (a) { return renderAdRowHtml(a); }).join('');
        mount.querySelectorAll('[data-ad-id]').forEach(function (row) {
            row.onclick = function () { adGo('detail', { id: row.getAttribute('data-ad-id') }); };
        });
    }

    function bindFilters() { /* 筛选由 document 委托处理 */ }

    function isH5SettingsAd() {
        return document.body.classList.contains('page-settings-h5');
    }

    function qualNavigate(action) {
        if (action === 'kyc') {
            location.href = isH5SettingsAd() ? 'kyc.html' : 'kyc-intro.html';
            return;
        }
        if (action === 'login') {
            location.href = isH5SettingsAd() ? 'login.html' : 'modal-login-main.html';
        }
    }

    function ensureApplyMarkup() {
        var glassMount = qs('#adApplyGlassMount');
        if (glassMount && global.AD_APPLY_GLASS_HTML && !glassMount.querySelector('.dev-glass-wrap')) {
            glassMount.innerHTML = global.AD_APPLY_GLASS_HTML;
        }
        var tip = qs('#adApplyPrereqTip');
        if (tip && global.AD_APPLY_PREREQ_TIP) tip.innerHTML = global.AD_APPLY_PREREQ_TIP;
        var mount = qs('#adApplyBody');
        if (mount && !mount.querySelector('#adApplyForm') && global.AD_APPLY_FORM_INNER) {
            mount.innerHTML = global.AD_APPLY_FORM_INNER;
        }
        if (global.FL_devGlassViewportRefresh) global.FL_devGlassViewportRefresh();
    }

    function fillTermsSheet() {
        var body = qs('#adTermsSheetBody');
        var terms = global.AD_ADVERTISER_TERMS;
        if (!body || !terms) return;
        body.innerHTML = '<p class="ad-muted" style="margin:0 0 12px">更新日期：' + esc(terms.updated) + '</p>' +
            terms.sections.map(function (s) {
                return '<h5 class="ad-terms-h">' + esc(s.h) + '</h5><p class="ad-terms-p">' + esc(s.p) + '</p>';
            }).join('');
    }

    function openTermsSheet() {
        fillTermsSheet();
        var sheet = qs('#adTermsSheet');
        if (sheet) sheet.hidden = false;
    }

    function closeTermsSheet() {
        var sheet = qs('#adTermsSheet');
        if (sheet) sheet.hidden = true;
    }

    var applyBlockAction = null;

    function openApplyBlockSheet(blockers) {
        blockers = blockers || [];
        var body = qs('#adApplyBlockBody');
        if (!body) return;
        body.innerHTML = '<p class="ad-muted">请先完成以下事项：</p><ul class="ad-block-list">' +
            blockers.map(function (b) { return '<li>' + esc(b.message) + '</li>'; }).join('') + '</ul>';
        applyBlockAction = blockers[0] && blockers[0].action ? blockers[0].action : null;
        var goBtn = qs('#adApplyBlockGo');
        if (goBtn) {
            goBtn.hidden = !applyBlockAction;
            goBtn.textContent = applyBlockAction === 'kyc' ? '去验证' : (applyBlockAction === 'login' ? '去登录' : '去完成');
        }
        var sheet = qs('#adApplyBlockSheet');
        if (sheet) sheet.hidden = false;
    }

    function closeApplyBlockSheet() {
        var sheet = qs('#adApplyBlockSheet');
        if (sheet) sheet.hidden = true;
        applyBlockAction = null;
    }

    function bindApplyUiOnce() {
        if (document.body.getAttribute('data-ad-apply-bound') === '1') return;
        document.body.setAttribute('data-ad-apply-bound', '1');
        qs('#adTermsOpen') && (qs('#adTermsOpen').onclick = function (e) { e.preventDefault(); openTermsSheet(); });
        ['adTermsSheetClose', 'adTermsSheetX', 'adTermsSheetOk'].forEach(function (id) {
            var el = qs('#' + id);
            if (el) el.onclick = closeTermsSheet;
        });
        qs('#adApplyBlockClose') && (qs('#adApplyBlockClose').onclick = closeApplyBlockSheet);
        qs('#adApplyBlockLater') && (qs('#adApplyBlockLater').onclick = closeApplyBlockSheet);
        qs('#adApplyBlockGo') && (qs('#adApplyBlockGo').onclick = function () {
            var act = applyBlockAction;
            closeApplyBlockSheet();
            if (act) qualNavigate(act);
        });
    }

    function initApply() {
        ensureApplyMarkup();
        bindApplyUiOnce();
        var form = qs('#adApplyForm');
        if (!form) return;
        if (form.getAttribute('data-submit-bound') === '1') return;
        form.setAttribute('data-submit-bound', '1');
        form.onsubmit = function (e) {
            e.preventDefault();
            var pre = FLAdService.checkAdvertiserApplyPrerequisites(UID());
            if (!pre.ok) {
                openApplyBlockSheet(pre.blockers);
                toast(pre.message || '暂不满足申请条件');
                return;
            }
            var fd = new FormData(form);
            var r = FLAdService.applyAdvertiser(UID(), {
                companyName: fd.get('companyName'),
                contact: fd.get('contact'),
                agreedToTerms: !!fd.get('agreeTerms')
            });
            if (!r.ok) {
                pre = FLAdService.checkAdvertiserApplyPrerequisites(UID());
                if (!pre.ok) openApplyBlockSheet(pre.blockers);
            }
            toast(r.ok ? '已提交，请等待审核（原型）' : r.message);
            if (r.ok) setTimeout(function () { adGo('center'); }, 800);
        };
    }

    function initWallet() {
        var uid = UID();
        var acc = FLAdStore.getAccountPocket ? FLAdStore.getAccountPocket(uid) : FLAdStore.load().account;
        var available = acc.balance || 0;
        var frozen = acc.frozen || 0;
        ['wTotal', 'wBal', 'wFrozen', 'wSpent', 'wRefunded'].forEach(function (id, i) {
            var el = qs('#' + id);
            if (!el) return;
            el.textContent = [available + frozen, available, frozen, acc.spent || 0, acc.refunded || 0][i];
        });
        var list = qs('#wFinList');
        if (list) {
            var finLabel = { recharge: '充值', refund: '退款', freeze: '冻结', spend: '消耗', pay: '支付', ad_purchase: '购买套餐', unfreeze: '解冻', adjust: '调账' };
            var finStatus = { success: '成功', pending: '处理中', processing: '处理中', failed: '失败', cancelled: '已取消' };
            list.innerHTML = (FLAdStore.load().finance || []).filter(function (f) {
                return !f.uid || f.uid === uid;
            }).slice(0, 20).map(function (f) {
                var ti = finLabel[f.type] || f.type;
                var st = finStatus[f.status] || f.status || '';
                return '<div class="ad-row" style="cursor:default"><div class="meta"><div class="t">' + ti + ' · ' + esc(f.orderNo) + '</div><div class="s">' +
                    (f.amount > 0 ? '+' : '') + f.amount + ' USDT · ' + st + ' · ' + f.at.slice(0, 16) + '</div></div></div>';
            }).join('');
        }
        qs('#wRecharge') && (qs('#wRecharge').onclick = function () {
            var r = FLAdService.mockRecharge(500, UID());
            toast(r.ok ? '模拟充值 +500 USDT（原型）' : r.message);
            initWallet();
        });
    }

    var openAdSelect = null;

    function closeAdSelect() {
        if (!openAdSelect) return;
        openAdSelect.wrap.classList.remove('is-open');
        if (openAdSelect.panel && openAdSelect.panel.parentNode) openAdSelect.panel.parentNode.removeChild(openAdSelect.panel);
        openAdSelect = null;
    }

    function syncAdSelectLabel(wrap, native) {
        if (!wrap || !native) return;
        var lbl = wrap.querySelector('.ad-select-label');
        if (!lbl) return;
        var opt = native.options[native.selectedIndex];
        lbl.textContent = opt ? opt.textContent : '请选择';
        wrap.classList.toggle('is-empty', !opt || !native.value);
    }

    function openAdSelectPanel(wrap, native) {
        closeAdSelect();
        var panel = document.createElement('div');
        panel.className = 'ad-select-panel';
        panel.setAttribute('role', 'listbox');
        Array.prototype.forEach.call(native.options, function (opt) {
            if (opt.disabled && opt.value === '') return;
            var row = document.createElement('button');
            row.type = 'button';
            row.className = 'ad-select-option' + (opt.value === native.value ? ' is-on' : '') + (opt.disabled ? ' is-disabled' : '');
            row.setAttribute('role', 'option');
            row.textContent = opt.textContent;
            if (opt.disabled) {
                row.disabled = true;
            } else {
                row.addEventListener('click', function (e) {
                    e.preventDefault();
                    e.stopPropagation();
                    native.value = opt.value;
                    try {
                        native.dispatchEvent(new Event('change', { bubbles: true }));
                    } catch (err) {
                        var ev = document.createEvent('HTMLEvents');
                        ev.initEvent('change', true, false);
                        native.dispatchEvent(ev);
                    }
                    syncAdSelectLabel(wrap, native);
                    closeAdSelect();
                });
            }
            panel.appendChild(row);
        });
        wrap.appendChild(panel);
        wrap.classList.add('is-open');
        openAdSelect = { wrap: wrap, panel: panel, native: native };
    }

    function enhanceAdSelect(native) {
        if (!native || native.tagName !== 'SELECT') return;
        if (native.getAttribute('data-ad-select') === '1') {
            syncAdSelectLabel(native._adSelectWrap, native);
            return;
        }
        native.setAttribute('data-ad-select', '1');
        native.classList.add('ad-select-native-hidden');
        var wrap = document.createElement('div');
        wrap.className = 'ad-select';
        wrap.innerHTML =
            '<button type="button" class="ad-select-trigger" aria-haspopup="listbox">' +
            '<span class="ad-select-label"></span><i class="fa-solid fa-chevron-down ad-select-chevron" aria-hidden="true"></i>' +
            '</button>';
        native.parentNode.insertBefore(wrap, native);
        wrap.appendChild(native);
        native._adSelectWrap = wrap;
        syncAdSelectLabel(wrap, native);
        wrap.querySelector('.ad-select-trigger').addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            if (wrap.classList.contains('is-open')) closeAdSelect();
            else openAdSelectPanel(wrap, native);
        });
        native.addEventListener('change', function () {
            syncAdSelectLabel(wrap, native);
        });
    }

    function enhanceAdFormSelects(root) {
        var scope = root || document;
        scope.querySelectorAll('#adCreateForm select, .ad-form select').forEach(enhanceAdSelect);
    }

    if (!document.documentElement.getAttribute('data-ad-select-doc')) {
        document.documentElement.setAttribute('data-ad-select-doc', '1');
        document.addEventListener('click', function () { closeAdSelect(); });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') closeAdSelect();
        });
    }

    /** 套餐选项文案：信息流·7天·有效曝光次数100次——10USDT */
    function formatPackageOptionLabel(p) {
        if (!p) return '—';
        if (p.packageName && p.priceUsdt != null) {
            return p.packageName + '——' + p.priceUsdt + 'USDT';
        }
        var name = p.name;
        if (!name || String(name).indexOf('有效曝光') < 0) {
            var slotShort = p.slotCode === 'home_banner' ? '首页Banner' : (p.slotCode === 'live_room' ? '直播间' : '信息流');
            name = slotShort + '·' + (p.durationDays || 7) + '天·有效曝光次数' + (p.effectiveImpressions || 0) + '次';
        }
        return name + '——' + p.priceUsdt + 'USDT';
    }

    function currentBundle() {
        var sel = qs('[name="packageId"]');
        if (!sel || !sel.value) return null;
        var r = FLAdService.resolvePackageBundle(sel.value, currentSlotCodes());
        return r && r.ok ? r.data : null;
    }

    function populatePackages() {
        var sel = qs('[name="packageId"]');
        if (!sel) return;
        var codes = currentSlotCodes();
        var daysList = (FLAdService.availablePackageDays && FLAdService.availablePackageDays(codes)) || [];
        var opts = [];
        daysList.forEach(function (days) {
            var r = FLAdService.composePackageBundle(codes, days);
            if (!r.ok) return;
            var b = r.data;
            opts.push({
                value: b.packageId,
                label: formatPackageOptionLabel(b)
            });
        });
        sel.innerHTML = opts.length
            ? opts.map(function (o) {
                return '<option value="' + esc(o.value) + '">' + esc(o.label) + '</option>';
            }).join('')
            : '<option value="">所选广告位暂无共同可售天数档</option>';
        updatePackageMeta();
        sel.onchange = function () {
            updatePackageMeta();
            syncScheduleEndFromPackage();
        };
        enhanceAdSelect(sel);
    }

    function slotLabel(code) {
        var sl = FLAdStore.getSlots().filter(function (x) { return x.code === code; })[0];
        return sl ? sl.name : code;
    }

    function updatePackageMeta() {
        var el = qs('#adPackageMeta');
        var box = qs('#adPackageBreakdown');
        var b = currentBundle();
        if (!el) return;
        if (!b) {
            el.textContent = currentSlotCodes().length ? '请选择套餐档位' : '请先选择投放位置';
            if (box) { box.hidden = true; box.innerHTML = ''; }
            return;
        }
        var cover = b.slotCodes.indexOf('home_banner') >= 0 ? ' · 含 Web 横幅与 H5 图章 / 弹框展示' : '';
        el.textContent = '一口价 · ' + b.durationDays + ' 天 · 共享有效曝光总池 ' + (b.effectiveImpressions || 0) +
            ' 次（同用户同位多次只计 1；跨位各计 1）· 一次支付 ' + b.priceUsdt + ' USDT' + cover;
        if (box) {
            var rows = (b.packages || []).map(function (p) {
                return '<div class="ad-package-breakdown-row"><span>' + esc(slotLabel(p.slotCode)) +
                    '</span><strong>' + esc(String(p.effectiveImpressions || 0)) + ' 次 · ' +
                    esc(String(p.priceUsdt)) + ' USDT</strong></div>';
            }).join('');
            box.innerHTML = rows +
                '<div class="ad-package-breakdown-row ad-package-breakdown-total"><span>合计</span><strong>' +
                esc(String(b.effectiveImpressions || 0)) + ' 次 · ' + esc(String(b.priceUsdt)) + ' USDT</strong></div>';
            box.hidden = !rows;
        }
    }

    function renderPayConfirm(draft) {
        var box = qs('#adPayConfirmBox');
        if (!box) return;
        var b = currentBundle();
        var acc = FLAdStore.load().account;
        var name = draft.name || (qs('[name="name"]') || {}).value || '—';
        var price = b ? b.priceUsdt : '—';
        var enough = b && Number(acc.balance) >= Number(b.priceUsdt);
        box.innerHTML =
            '<div class="ad-pay-card">' +
            '<div class="ad-pay-card-hd"><i class="fa-solid fa-receipt" aria-hidden="true"></i><div><h4>确认支付</h4><p>支付成功后才会创建广告并提交审核</p></div></div>' +
            '<div class="ad-pay-rows">' +
            '<div class="ad-pay-row"><span>广告名称</span><strong>' + esc(name) + '</strong></div>' +
            '<div class="ad-pay-row"><span>广告位</span><strong>' + esc(b ? b.slotCodes.map(slotLabel).join(' + ') : '—') + '</strong></div>' +
            '<div class="ad-pay-row"><span>套餐</span><strong>' + esc(b ? formatPackageOptionLabel(b) : '—') + '</strong></div>' +
            '<div class="ad-pay-row"><span>投放天数</span><strong>' + esc(b ? (b.durationDays + ' 天') : '—') + '</strong></div>' +
            '<div class="ad-pay-row"><span>有效曝光总池</span><strong>' + esc(b ? ((b.effectiveImpressions || 0) + ' 次') : '—') + '</strong></div>' +
            '<div class="ad-pay-row ad-pay-row--price"><span>应付金额</span><strong>' + esc(String(price)) + ' <small>USDT</small></strong></div>' +
            '</div>' +
            '<div class="ad-pay-balance">' +
            '<div><span>可用余额</span><b>' + esc(String(acc.balance)) + ' USDT</b></div>' +
            '<div><span>已冻结</span><b>' + esc(String(acc.frozen || 0)) + ' USDT</b></div>' +
            '<div class="' + (enough ? 'is-ok' : 'is-warn') + '"><span>支付后可用</span><b>' +
            (b ? esc(String(Math.round((Number(acc.balance) - Number(b.priceUsdt)) * 100) / 100)) : '—') +
            ' USDT</b></div>' +
            '</div>' +
            '</div>';
    }

    /**
     * 主播目录（docs/ad-source-landing-spec.md §5.3）：可选任意主播，按昵称搜索。
     * value 为主播用户 UID（存 landingCreatorId）。
     */
    function demoCreators() {
        var L = global.FLAdLanding;
        if (!L) return [];
        return L.listCreators().map(function (c) {
            return {
                value: c.id,
                label: c.name,
                sub: c.role,
                av: c.av,
                keywords: (c.name + ' ' + c.handle + ' ' + (c.keywords || '') + ' ' + c.role).toLowerCase()
            };
        });
    }

    function creatorChipHtml(item) {
        return '<span class="ad-creator-av" style="background-image:url(\'' + esc(item.av || '').replace(/'/g, '%27') + '\')" aria-hidden="true"></span>';
    }

    function bindCreatorSearch() {
        var root = qs('#adCreatorSearch');
        var query = qs('#adCreatorQuery');
        var hidden = qs('#adFCreator') || qs('[name="creator"]');
        var picked = qs('#adCreatorPicked');
        var drop = qs('#adCreatorDrop');
        if (!root || !query || !hidden || !picked || !drop) return;
        var catalog = demoCreators();
        root._adCreatorCatalog = catalog;
        if (root.getAttribute('data-bound') === '1') {
            if (hidden.value) {
                var keep = catalog.filter(function (c) { return c.value === hidden.value; })[0];
                if (keep) {
                    picked.hidden = false;
                    picked.innerHTML = creatorChipHtml(keep) +
                        '<div class="ad-creator-picked-main"><strong>' + esc(keep.label) + '</strong><span>' + esc(keep.sub || '') + '</span></div>' +
                        '<button type="button" class="ad-creator-clear" id="adCreatorClear" aria-label="清除已选主播"><i class="fa-solid fa-xmark"></i></button>';
                }
            }
            return;
        }
        root.setAttribute('data-bound', '1');

        var dropHome = drop.parentNode;

        function clearDropPlace() {
            drop.classList.remove('is-fixed');
            drop.style.left = '';
            drop.style.top = '';
            drop.style.bottom = '';
            drop.style.width = '';
            drop.style.maxHeight = '';
            if (dropHome && drop.parentNode !== dropHome) dropHome.appendChild(drop);
        }

        function hideDrop() {
            drop.hidden = true;
            drop.innerHTML = '';
            root.classList.remove('is-open');
            clearDropPlace();
        }

        function placeDrop() {
            if (drop.hidden) return;
            if (drop.parentNode !== document.body) document.body.appendChild(drop);
            var anchor = query.getBoundingClientRect();
            var gap = 6;
            var maxH = 260;
            var spaceBelow = Math.max(0, window.innerHeight - anchor.bottom - gap - 8);
            var spaceAbove = Math.max(0, anchor.top - gap - 8);
            var openUp = spaceAbove >= 160 && (spaceBelow < 180 || spaceAbove > spaceBelow);
            var avail = openUp ? spaceAbove : spaceBelow;
            var height = Math.min(maxH, Math.max(140, avail));
            drop.classList.add('is-fixed');
            drop.style.left = Math.round(anchor.left) + 'px';
            drop.style.width = Math.round(anchor.width) + 'px';
            drop.style.maxHeight = Math.round(height) + 'px';
            if (openUp) {
                drop.style.top = 'auto';
                drop.style.bottom = Math.round(window.innerHeight - anchor.top + gap) + 'px';
            } else {
                drop.style.bottom = 'auto';
                drop.style.top = Math.round(anchor.bottom + gap) + 'px';
            }
        }

        function setPicked(item) {
            if (!item) {
                hidden.value = '';
                picked.hidden = true;
                picked.innerHTML = '';
                query.value = '';
                hideDrop();
                syncLandingFields();
                return;
            }
            hidden.value = item.value;
            picked.hidden = false;
            picked.innerHTML = creatorChipHtml(item) +
                '<div class="ad-creator-picked-main"><strong>' + esc(item.label) + '</strong><span>' + esc(item.sub || '') + '</span></div>' +
                '<button type="button" class="ad-creator-clear" id="adCreatorClear" aria-label="清除已选主播"><i class="fa-solid fa-xmark"></i></button>';
            query.value = '';
            hideDrop();
            syncLandingFields();
        }

        function renderDrop(q, forceSuggest) {
            var key = String(q || '').trim().toLowerCase();
            var hits;
            if (!key) {
                if (!forceSuggest) {
                    hideDrop();
                    return;
                }
                hits = catalog.slice(0, 8);
            } else {
                hits = catalog.filter(function (c) {
                    return (c.keywords || '').indexOf(key) >= 0 || (c.label || '').toLowerCase().indexOf(key) >= 0;
                }).slice(0, 8);
            }
            if (!hits.length) {
                drop.hidden = false;
                root.classList.add('is-open');
                drop.innerHTML = '<div class="ad-creator-empty">未找到「' + esc(q) + '」，换个昵称试试</div>';
                placeDrop();
                return;
            }
            drop.hidden = false;
            root.classList.add('is-open');
            drop.innerHTML = (forceSuggest && !key
                ? '<div class="ad-creator-empty" style="padding:6px 12px 4px">可选主播（点选或继续输入筛选）</div>'
                : '') + hits.map(function (c) {
                return '<button type="button" class="ad-creator-option" data-value="' + esc(c.value) + '">' +
                    creatorChipHtml(c) +
                    '<span class="ad-creator-option-txt"><strong>' + esc(c.label) + '</strong><span>' + esc(c.sub || '') + '</span></span></button>';
            }).join('');
            placeDrop();
        }

        query.addEventListener('input', function () {
            renderDrop(query.value, true);
        });
        query.addEventListener('focus', function () {
            renderDrop(query.value, true);
        });
        query.addEventListener('click', function () {
            renderDrop(query.value, true);
        });
        drop.addEventListener('click', function (e) {
            var btn = e.target.closest('.ad-creator-option');
            if (!btn) return;
            e.preventDefault();
            var val = btn.getAttribute('data-value');
            var item = (root._adCreatorCatalog || catalog).filter(function (c) { return c.value === val; })[0];
            if (item) setPicked(item);
        });
        picked.addEventListener('click', function (e) {
            if (!e.target.closest('#adCreatorClear')) return;
            e.preventDefault();
            setPicked(null);
            query.focus();
        });
        document.addEventListener('click', function (e) {
            if (!root.contains(e.target) && !drop.contains(e.target)) {
                hideDrop();
            }
        });
        window.addEventListener('resize', function () {
            if (!drop.hidden) placeDrop();
        });
        var stage = document.getElementById('adSettingsStage');
        if (stage) {
            stage.addEventListener('scroll', function () {
                if (!drop.hidden) placeDrop();
            }, { passive: true });
        }

        if (hidden.value) {
            var existing = catalog.filter(function (c) { return c.value === hidden.value; })[0];
            if (existing) setPicked(existing);
        }
    }

    function populateCreatorSelect() {
        bindCreatorSearch();
    }

    /** 落地下拉按广告位过滤（§5.2）：直播间推广位没有「进入直播间」 */
    function populateLandingSelect() {
        var sel = qs('[name="landingType"]');
        var L = global.FLAdLanding;
        if (!sel || !L) return;
        var prev = sel.value || 'creator';
        /* 多选广告位取交集；勾了直播间广告只剩「打开外部网页」（§5.2） */
        var opts = L.optionsForSlots ? L.optionsForSlots(currentSlotCodes()) : L.optionsForSlot(currentSlotCode());
        sel.innerHTML = opts.map(function (o) {
            return '<option value="' + esc(o.value) + '">' + esc(o.label) + '</option>';
        }).join('');
        var fallback = opts.some(function (o) { return o.value === 'creator'; }) ? 'creator' : (opts[0] ? opts[0].value : '');
        sel.value = opts.some(function (o) { return o.value === prev; }) ? prev : fallback;
        enhanceAdSelect(sel);
        var note = qs('#adLandingLiveRoomNote');
        if (!note) {
            var field = sel.closest ? sel.closest('.ad-field') : null;
            if (field) {
                note = document.createElement('p');
                note.id = 'adLandingLiveRoomNote';
                note.className = 'ad-muted ad-field-help';
                field.appendChild(note);
            }
        }
        if (note) {
            var withLive = hasSlotSelected('live_room');
            note.hidden = !withLive;
            note.textContent = withLive
                ? '已选直播间广告：只能打开外部网页。直播间广告展示在其他主播的直播间里，不能用来推广主播或直播间；要推广主播，请只选信息流或首页 Banner。'
                : '';
        }
    }

    function isCreatorLanding(value) {
        return value === 'creator' || value === 'creator_follow' || value === 'creator_subscribe' || value === 'live';
    }

    function syncLandingFields() {
        var typeEl = qs('[name="landingType"]');
        var creatorField = qs('#adLandingCreatorField') || qs('#adLandingLiveField');
        var urlField = qs('#adLandingUrlField');
        var value = typeEl ? typeEl.value : 'creator';
        var isCreator = !typeEl || isCreatorLanding(value);
        if (creatorField) creatorField.hidden = !isCreator;
        if (urlField) urlField.hidden = isCreator;
        var L = global.FLAdLanding;
        if (!L) return;
        /* 落地预览（§11.1） */
        var preview = qs('#adLandingPreview');
        var warn = qs('#adLandingWarn');
        var hidden = qs('#adFCreator') || qs('[name="creator"]');
        var c = hidden && hidden.value ? L.findCreator(hidden.value) : null;
        if (preview) {
            if (isCreator && c) {
                var where = value === 'live' ? c.name + '的直播间（点击时未开播则进主页）' : c.name + '的主页';
                var act = value === 'creator_follow' ? '，显示「关注 TA」按钮'
                    : value === 'creator_subscribe' ? '，自动弹出订阅并显示「订阅 TA」按钮' : '';
                preview.textContent = '点击后进入：' + where + act;
                preview.hidden = false;
            } else {
                preview.hidden = true;
            }
        }
        if (warn) {
            var noSub = isCreator && c && value === 'creator_subscribe' && !c.subEnabled;
            warn.hidden = !noSub;
            if (noSub) warn.textContent = '该创作者尚未开通订阅，不能选「自动弹出订阅」，请改选「进入创作者主页」';
        }
        syncUtmPreview();
    }

    /** 外链 UTM 预览（§6.5） */
    function syncUtmPreview() {
        var box = qs('#adUtmPreview');
        var L = global.FLAdLanding;
        if (!box || !L) return;
        var urlEl = qs('[name="landingUrl"]');
        var raw = urlEl ? String(urlEl.value || '').trim() : '';
        var slot = currentSlotCode();
        var pos = slot === 'home_banner' ? '<投放位置>' : L.placementsOfSlot(slot)[0];
        box.innerHTML =
            '<span class="ad-utm-preview-l">观众点击后实际打开：</span>' +
            '<code class="ad-utm-preview-url">' + esc(L.utmPreview(raw || 'https://example.com/', '<创建后生成>', pos)) + '</code>' +
            '<span class="ad-utm-preview-note">系统会自动附加来源参数，方便你在自己的统计里看到来自 GOODFANS 的流量，无需手动添加。' +
            (slot === 'home_banner' ? '投放位置按点击处取 web_banner、h5_chip 或 h5_popup。' : '') + '</span>';
    }

    /** 按广告位显隐：含信息流时要标题/文案/LOGO */
    function syncCopyField() {
        var isFeed = hasSlotSelected('feed_video');
        var titleField = qs('#adTitleField');
        var titleEl = qs('#adFTitle') || qs('[name="title"]');
        var copyField = qs('#adCopyField');
        var copyEl = qs('#adFCopy') || qs('[name="copy"]');
        var logoField = qs('#adBrandLogoField');
        if (titleField) titleField.hidden = !isFeed;
        if (copyField) copyField.hidden = !isFeed;
        if (logoField) logoField.hidden = !isFeed;
        if (!isFeed) {
            if (titleEl) titleEl.value = '';
            if (copyEl) copyEl.value = '';
        }
    }

    function slotPreviewLabel(slot) {
        if (slot === 'home_banner') return '首页 Banner';
        if (slot === 'live_room') return '直播间广告';
        return '短视频信息流';
    }

    function previewAdBar(label) {
        return '<div class="ad-style-mock-banner"><span class="ad-style-mock-badge">广告</span><strong>' + label + '</strong></div>';
    }

    function previewWebFrame(label) {
        return '<div class="ad-style-mock-browser">' +
            '<div class="ad-style-mock-chrome"><i></i><i></i><i></i><span></span></div>' +
            previewAdBar(label) +
            '<div class="ad-style-mock-tabs"><b>推荐</b><span>关注</span><span>直播</span></div>' +
            '<div class="ad-style-mock-line"></div>' +
            '</div>';
    }

    /** 创编步骤 2：按广告位切换 WEB / H5 展示样式示意 */
    function syncSlotStylePreview() {
        var root = qs('#adSlotStylePreview');
        var h5 = qs('#adSlotPreviewH5');
        var web = qs('#adSlotPreviewWeb');
        if (!root || !h5 || !web) return;
        var slot = currentSlotCode();
        var label = slotPreviewLabel(slot);
        root.hidden = false;
        root.setAttribute('data-slot', slot);
        web.innerHTML = previewWebFrame(label);
        if (slot === 'home_banner') {
            h5.innerHTML =
                '<div class="ad-style-mock-phone">' +
                '<div class="ad-style-mock-statusbar"></div>' +
                '<div class="ad-style-mock-nav"><span class="ad-style-mock-chip">广告</span></div>' +
                '<div class="ad-style-mock-pop">H5 弹框</div>' +
                '<p class="ad-style-mock-note">图章 56×28，多条可左右滑动</p>' +
                '<div class="ad-style-mock-line"></div><div class="ad-style-mock-line short"></div>' +
                '</div>';
            return;
        }
        h5.innerHTML =
            '<div class="ad-style-mock-phone">' +
            '<div class="ad-style-mock-statusbar"></div>' +
            previewAdBar(label) +
            '<div class="ad-style-mock-line"></div><div class="ad-style-mock-line short"></div>' +
            '</div>';
    }

    function populateSlotSelect() {
        var box = qs('#adFSlotChecks');
        var hidden = qs('#adFSlot') || qs('[name="slotCode"]');
        if (!box) return;
        var meta = {
            feed_video: { name: '短视频信息流', desc: '推荐 Feed 原生广告卡', icon: 'fa-clapperboard' },
            home_banner: { name: '首页 Banner', desc: 'Web 横幅 · H5 图章/弹框', icon: 'fa-panorama' },
            live_room: { name: '直播间广告', desc: '直播页底部推广条', icon: 'fa-tower-broadcast' }
        };
        var slots = FLAdStore.getSlots().filter(function (s) {
            return s.enabled && (s.userAllowed || s.code === 'live_room');
        });
        var prev = currentSlotCodes();
        if (!prev.length && slots[0]) prev = [slots[0].code];
        box.innerHTML = slots.map(function (s) {
            var m = meta[s.code] || { name: s.name, desc: '投放广告位', icon: 'fa-rectangle-ad' };
            var on = prev.indexOf(s.code) >= 0;
            return '<label class="ad-slot-check' + (on ? ' is-on' : '') + '">' +
                '<input type="checkbox" name="slotCodes" value="' + esc(s.code) + '"' + (on ? ' checked' : '') + '>' +
                '<span class="ad-slot-check-ui">' +
                '<span class="ad-slot-check-ic" aria-hidden="true"><i class="fa-solid ' + m.icon + '"></i></span>' +
                '<span class="ad-slot-check-txt">' +
                '<span class="ad-slot-check-name">' + esc(m.name) + '</span>' +
                '<span class="ad-slot-check-desc">' + esc(m.desc) + '</span>' +
                '</span>' +
                '<span class="ad-slot-check-mark" aria-hidden="true"></span>' +
                '</span></label>';
        }).join('');
        function syncHidden() {
            var codes = currentSlotCodes();
            if (hidden) hidden.value = codes[0] || '';
            box.querySelectorAll('.ad-slot-check').forEach(function (lab) {
                var inp = lab.querySelector('input');
                lab.classList.toggle('is-on', !!(inp && inp.checked));
            });
        }
        box.onchange = function () {
            syncHidden();
            onSlotSelectionChanged();
        };
        syncHidden();
    }

    function currentSlotCodes() {
        var box = qs('#adFSlotChecks');
        if (box && box.querySelectorAll('input[name="slotCodes"]').length) {
            var checked = [];
            box.querySelectorAll('input[name="slotCodes"]:checked').forEach(function (el) {
                if (el.value) checked.push(el.value);
            });
            return checked;
        }
        var slot = qs('#adFSlot') || qs('[name="slotCode"]');
        return slot && slot.value ? [slot.value] : [];
    }

    function hasSlotSelected(code) {
        return currentSlotCodes().indexOf(code) >= 0;
    }

    function currentSlotCode() {
        var codes = currentSlotCodes();
        return codes[0] || 'feed_video';
    }

    function onSlotSelectionChanged() {
        populateLandingSelect();
        syncLandingFields();
        populatePackages();
        updateMaterialHint();
        syncCopyField();
        syncSlotStylePreview();
        syncScheduleEndFromPackage();
        var zone = qs('#adMaterialZone');
        var roleBox = qs('#adBannerRoleBox');
        if (roleBox) roleBox.hidden = !hasSlotSelected('home_banner');
        if (zone) {
            /* Banner 专有角色区与通用上传区可并存 */
            zone.hidden = hasSlotSelected('home_banner') && currentSlotCodes().length === 1;
        }
    }

    function materialMaxImages(slotCode) {
        var rule = FLAdService.MATERIAL_RULES && FLAdService.MATERIAL_RULES[slotCode];
        return (rule && rule.maxImages) || 6;
    }

    function syncDraftMaterials(draft) {
        var list = Array.isArray(draft.materials) ? draft.materials : [];
        draft.materials = list;
        if (!list.length) {
            draft.materialUrl = '';
            draft.materialMeta = { validated: false, kind: '', count: 0 };
            return;
        }
        var webMat = null;
        list.forEach(function (m) {
            if (!webMat && m && (m.role === 'web_banner' || !m.role)) webMat = m;
        });
        if (!webMat) webMat = list[0];
        draft.materialUrl = webMat ? webMat.url : '';
        draft.materialMeta = {
            mimeType: list[0].mimeType,
            sizeBytes: list[0].sizeBytes,
            width: list[0].width,
            height: list[0].height,
            kind: list[0].kind,
            count: list.length,
            validated: list.every(function (m) { return m.validated; })
        };
    }

    function updateMaterialHint() {
        var hint = qs('#adMaterialHint');
        var formats = qs('#adMaterialFormats') || qs('.ad-upload-formats');
        var help = qs('#adMaterialFieldHelp');
        var input = qs('#adMaterialInput');
        var codes = currentSlotCodes();
        var slotCode = currentSlotCode();
        var rule = FLAdService.MATERIAL_RULES && FLAdService.MATERIAL_RULES[slotCode];
        var maxImg = materialMaxImages(hasSlotSelected('feed_video') ? 'feed_video' : slotCode);
        var onlyBanner = codes.length === 1 && codes[0] === 'home_banner';
        var onlyLive = codes.length === 1 && codes[0] === 'live_room';
        if (hint) {
            if (onlyLive) {
                hint.textContent = '直播间广告仅 1 张图，不可视频。须精确上传 1440×160（9:1）。';
            } else if (onlyBanner) {
                hint.textContent = '请在下方分别上传 Web 横幅、H5 图章、H5 弹框三套图。';
            } else if (codes.length > 1) {
                hint.textContent = '已选多广告位：请按各位要求分别备齐素材（信息流图/视频、Banner 三套图、直播间 1440×160）。';
            } else {
                hint.textContent = rule ? rule.hint : '请上传广告展示内容';
            }
        }
        if (help) {
            var parts = [];
            if (hasSlotSelected('home_banner')) {
                parts.push('首页 Banner 须同时上传 <strong>三套图</strong>：Web 横幅 2400×300、H5 图章 168×84、H5 弹框 840×1120。');
            }
            if (hasSlotSelected('live_room')) {
                parts.push('直播间须精确上传 <strong>1440×160</strong> 横幅图（不可视频）。');
            }
            if (hasSlotSelected('feed_video')) {
                parts.push('信息流：图片可多选，或 1 个视频；需品牌 LOGO 与文案。');
            }
            if (parts.length) {
                help.innerHTML = parts.join('<br>');
            } else {
                help.textContent = '观众实际看到的画面。图片可一次选多张；视频只能上传 1 个，且不可与图片混用。';
            }
        }
        if (formats) {
            if (onlyBanner) {
                formats.textContent = '三套都要传 · Web 2400×300 · 图章 168×84 · 弹框 840×1120';
            } else if (onlyLive) {
                formats.textContent = '仅 1 张图 · 禁视频 · 必须 1440×160（9:1）';
            } else if (hasSlotSelected('feed_video')) {
                formats.textContent = '图片可多选（最多 ' + maxImg + ' 张）· 视频仅 1 个';
            } else if (rule && rule.allowVideo) {
                formats.textContent = '图片可多选（最多 ' + maxImg + ' 张）· 视频仅 1 个';
            } else {
                formats.textContent = maxImg <= 1
                    ? '仅 1 张图片'
                    : ('图片可多选（最多 ' + maxImg + ' 张）');
            }
        }
        if (input && FLAdService.materialAccept) {
            var acceptSlot = hasSlotSelected('feed_video') ? 'feed_video' : (onlyLive ? 'live_room' : slotCode);
            input.accept = FLAdService.materialAccept(acceptSlot);
            input.multiple = onlyBanner || onlyLive ? false : maxImg > 1;
        }
        var zone = qs('#adMaterialZone');
        var roleBox = qs('#adBannerRoleBox');
        if (zone) zone.hidden = onlyBanner;
        if (roleBox) roleBox.hidden = !hasSlotSelected('home_banner');
    }

    var BANNER_ROLES = [
        { role: 'web_banner', title: 'Web 横幅', spec: '2400×300 · 8:1 · ≤500KB' },
        { role: 'h5_chip', title: 'H5 图章', spec: '168×84 · 2:1 · ≤50KB' },
        { role: 'h5_popup', title: 'H5 弹框', spec: '840×1120 · 3:4 · ≤300KB' }
    ];

    function bannerRoleOf(draft, role) {
        var list = (draft && draft.materials) || [];
        var i;
        for (i = 0; i < list.length; i++) {
            if (list[i] && list[i].role === role) return list[i];
        }
        return null;
    }

    function renderBannerRoles(draft) {
        var box = qs('#adBannerRoleBox');
        if (!box) return;
        BANNER_ROLES.forEach(function (spec) {
            var card = box.querySelector('[data-role="' + spec.role + '"]');
            if (!card) return;
            var mat = bannerRoleOf(draft, spec.role);
            var preview = card.querySelector('.ad-role-preview');
            var status = card.querySelector('.ad-role-status');
            if (preview) {
                preview.style.backgroundImage = mat && mat.url ? ("url('" + String(mat.url).replace(/'/g, '%27') + "')") : '';
            }
            if (status) status.textContent = mat ? ('已上传 ' + mat.width + '×' + mat.height) : '未上传';
        });
        applyBannerEnd();
    }

    function bannerRoleBoxHtml() {
        return '<label class="ad-role-end-label" for="adMaterialEnd">广告素材</label>' +
            '<select id="adMaterialEnd" class="ad-select-native">' +
            '<option value="h5">H5 · 图章 168×84 + 弹框 840×1120</option>' +
            '<option value="web_banner">Web 横幅 · 2400×300 · ≤500KB</option>' +
            '</select>' +
            '<p class="ad-role-end-help"></p>' +
            BANNER_ROLES.map(function (spec) {
            return '<div class="ad-role-card" data-role="' + spec.role + '">' +
                '<h4>' + spec.title + '</h4>' +
                '<p>' + spec.spec + ' · JPG/PNG/WebP</p>' +
                '<div class="ad-role-preview"></div>' +
                '<div class="ad-role-actions">' +
                '<button type="button" class="btn btn-secondary btn-sm" data-role-pick="' + spec.role + '">上传</button>' +
                '<button type="button" class="btn btn-secondary btn-sm" data-role-clear="' + spec.role + '">删除</button>' +
                '<span class="ad-role-status">未上传</span>' +
                '</div>' +
                '<input type="file" data-role-input="' + spec.role + '" accept="image/jpeg,image/png,image/webp" hidden>' +
                '</div>';
        }).join('') +
            '<button type="button" class="btn btn-secondary btn-sm" id="adBannerRoleDemo"><i class="fa-solid fa-flask"></i> 填入当前尺寸示例</button>';
    }

    function selectedBannerEnd() {
        var sel = qs('#adMaterialEnd');
        return sel && sel.value === 'web_banner' ? 'web_banner' : 'h5';
    }

    function applyBannerEnd() {
        var box = qs('#adBannerRoleBox');
        if (!box) return;
        var end = selectedBannerEnd();
        box.querySelectorAll('.ad-role-card').forEach(function (card) {
            var role = card.getAttribute('data-role');
            var show = end === 'h5' ? (role === 'h5_chip' || role === 'h5_popup') : role === 'web_banner';
            card.hidden = !show;
        });
        var help = box.querySelector('.ad-role-end-help');
        if (help) {
            help.textContent = end === 'h5'
                ? '选择 H5 后按尺寸提供两张图：图章 168×84（≤50KB）、弹框 840×1120（≤300KB）。提交前 Web 横幅也要上传。'
                : 'Web 横幅须精确为 2400×300（≤500KB）。H5 图章和弹框请改选 H5，再按对应尺寸上传。';
        }
    }

    function fillBannerSamples(draft, roles) {
        Promise.all(roles.map(canvasRoleSample)).then(function (items) {
            var next = (draft.materials || []).filter(function (m) {
                return roles.indexOf(m.role) < 0;
            });
            draft.materials = next.concat(items);
            syncDraftMaterials(draft);
            renderBannerRoles(draft);
            toast(roles.length > 1 ? '已按 H5 尺寸填入图章和弹框' : '已按 Web 横幅尺寸填入示例');
        }).catch(function (err) {
            toast((err && err.message) || '示例素材生成失败');
        });
    }

    function ensureBannerRoleBox(draft) {
        var box = qs('#adBannerRoleBox');
        if (!box) {
            var zone = qs('#adMaterialZone');
            if (!zone || !zone.parentNode) return;
            box = document.createElement('div');
            box.id = 'adBannerRoleBox';
            box.className = 'ad-banner-roles';
            zone.parentNode.insertBefore(box, zone.nextSibling);
        }
        if (!box.querySelector('[data-role="h5_chip"]')) box.innerHTML = bannerRoleBoxHtml();
        box.hidden = !hasSlotSelected('home_banner');
        if (box.getAttribute('data-bound') === '1') {
            renderBannerRoles(draft);
            return;
        }
        box.setAttribute('data-bound', '1');
        box.addEventListener('click', function (e) {
            var pick = e.target.closest('[data-role-pick]');
            var clear = e.target.closest('[data-role-clear]');
            if (pick) {
                e.preventDefault();
                var input = box.querySelector('[data-role-input="' + pick.getAttribute('data-role-pick') + '"]');
                if (input) input.click();
                return;
            }
            if (clear) {
                e.preventDefault();
                var role = clear.getAttribute('data-role-clear');
                draft.materials = (draft.materials || []).filter(function (m) { return m.role !== role; });
                syncDraftMaterials(draft);
                renderBannerRoles(draft);
                return;
            }
            if (e.target.closest('#adBannerRoleDemo')) {
                e.preventDefault();
                fillBannerSamples(draft, selectedBannerEnd() === 'h5' ? ['h5_chip', 'h5_popup'] : ['web_banner']);
            }
        });
        var endSel = box.querySelector('#adMaterialEnd');
        if (endSel && endSel.getAttribute('data-bound') !== '1') {
            endSel.setAttribute('data-bound', '1');
            endSel.addEventListener('change', function () { applyBannerEnd(); });
        }
        applyBannerEnd();
        BANNER_ROLES.forEach(function (spec) {
            var input = box.querySelector('[data-role-input="' + spec.role + '"]');
            if (!input) return;
            input.addEventListener('change', function () {
                var file = input.files && input.files[0];
                input.value = '';
                if (!file) return;
                readFileAsMaterial(file, 'home_banner', spec.role).then(function (item) {
                    item.role = spec.role;
                    var next = (draft.materials || []).filter(function (m) { return m.role !== spec.role; });
                    next.push(item);
                    draft.materials = next;
                    syncDraftMaterials(draft);
                    renderBannerRoles(draft);
                    toast(spec.title + '已上传');
                }).catch(function (err) {
                    toast((err && err.message) || '素材校验失败');
                });
            });
        });
        renderBannerRoles(draft);
    }

    function renderMaterialGallery(draft) {
        var zone = qs('#adMaterialZone');
        var preview = qs('#adMaterialPreview');
        var placeholder = qs('#adMaterialPlaceholder');
        var changeBtn = qs('#adMaterialChange');
        var list = Array.isArray(draft.materials) ? draft.materials : [];
        var has = list.length > 0;
        var kind = has ? list[0].kind : '';
        if (preview) {
            preview.innerHTML = '';
            preview.style.backgroundImage = '';
            preview.classList.toggle('is-video', kind === 'video');
            preview.classList.toggle('is-gallery', kind === 'image' && list.length > 0);
            if (!has) {
                preview.hidden = true;
            } else if (kind === 'video') {
                preview.hidden = false;
                preview.innerHTML = '<video src="' + String(list[0].url).replace(/"/g, '&quot;') + '" muted playsinline controls></video>' +
                    '<button type="button" class="ad-mat-remove" data-mat-remove="0" aria-label="移除视频"><i class="fa-solid fa-xmark"></i></button>';
            } else {
                preview.hidden = false;
                preview.innerHTML = '<div class="ad-mat-thumbs">' + list.map(function (m, i) {
                    return '<div class="ad-mat-thumb" data-i="' + i + '">' +
                        '<span class="ad-mat-thumb-bg" style="background-image:url(\'' + String(m.url).replace(/'/g, '%27') + '\')"></span>' +
                        '<button type="button" class="ad-mat-remove" data-mat-remove="' + i + '" aria-label="移除图片"><i class="fa-solid fa-xmark"></i></button>' +
                        '</div>';
                }).join('') + '</div>';
            }
        }
        if (placeholder) placeholder.hidden = has;
        if (changeBtn) {
            var max = materialMaxImages(currentSlotCode());
            if (!has) {
                changeBtn.hidden = true;
            } else if (kind === 'video') {
                changeBtn.hidden = false;
                changeBtn.innerHTML = '<i class="fa-solid fa-arrows-rotate"></i> 更换视频';
            } else if (list.length >= max) {
                changeBtn.hidden = false;
                changeBtn.innerHTML = '<i class="fa-solid fa-arrows-rotate"></i> 已满 ' + max + ' 张，点此重选';
            } else {
                changeBtn.hidden = false;
                changeBtn.innerHTML = '<i class="fa-solid fa-plus"></i> 继续添加图片（' + list.length + '/' + max + '）';
            }
        }
        if (zone) zone.classList.toggle('has-file', has);
    }

    function readFileAsMaterial(file, slotCode, role) {
        return new Promise(function (resolve, reject) {
            var sizeRule = FLAdService.materialRuleFor ? FLAdService.materialRuleFor(slotCode, role) : null;
            var isVid = /^video\//.test(file.type || '');
            if (!isVid && sizeRule && sizeRule.maxImageBytes && file.size > sizeRule.maxImageBytes) {
                reject(new Error((sizeRule.label ? sizeRule.label + '：' : '') + '图片过大，需 ≤' + Math.round(sizeRule.maxImageBytes / 1024) + 'KB'));
                return;
            }
            var kind = isVid ? 'video' : 'image';
            var reader = new FileReader();
            reader.onerror = function () { reject(new Error(kind === 'video' ? '无法读取视频' : '无法读取图片')); };
            reader.onload = function () {
                var dataUrl = reader.result;
                if (kind === 'video') {
                    var video = document.createElement('video');
                    video.preload = 'metadata';
                    video.onloadedmetadata = function () {
                        URL.revokeObjectURL(video.src);
                        var v = FLAdService.validateMaterial(slotCode, {
                            mimeType: file.type, sizeBytes: file.size,
                            width: video.videoWidth, height: video.videoHeight, role: role || ''
                        }, role);
                        if (!v.ok) { reject(new Error(v.message)); return; }
                        resolve({
                            url: dataUrl, mimeType: file.type, sizeBytes: file.size,
                            width: video.videoWidth, height: video.videoHeight,
                            kind: 'video', validated: true
                        });
                    };
                    video.onerror = function () { reject(new Error('无法读取视频')); };
                    video.src = URL.createObjectURL(file);
                    return;
                }
                var img = new Image();
                img.onload = function () {
                    var v = FLAdService.validateMaterial(slotCode, {
                        mimeType: file.type, sizeBytes: file.size,
                        width: img.width, height: img.height, role: role || ''
                    }, role);
                    if (!v.ok) { reject(new Error(v.message)); return; }
                    resolve({
                        url: dataUrl, mimeType: file.type, sizeBytes: file.size,
                        width: img.width, height: img.height,
                        kind: 'image', validated: true
                    });
                };
                img.onerror = function () { reject(new Error('无法读取图片')); };
                img.src = dataUrl;
            };
            reader.readAsDataURL(file);
        });
    }

    function renderBrandLogoPreview(draft) {
        var preview = qs('#adBrandLogoPreview');
        var clearBtn = qs('#adBrandLogoClear');
        var hint = qs('#adBrandLogoHint');
        var url = draft && draft.brandLogoUrl ? String(draft.brandLogoUrl) : '';
        if (preview) {
            if (url) {
                preview.style.backgroundImage = "url('" + url.replace(/'/g, '%27') + "')";
                preview.classList.add('has-logo');
                preview.innerHTML = '';
            } else {
                preview.style.backgroundImage = '';
                preview.classList.remove('has-logo');
                preview.innerHTML = '<i class="fa-regular fa-image"></i>';
            }
        }
        if (clearBtn) clearBtn.hidden = !url;
        if (hint) hint.textContent = url ? '将显示在信息流广告顶栏' : '未上传时不可进入下一步';
    }

    function readBrandLogoFile(file) {
        return new Promise(function (resolve, reject) {
            if (!file || !/^image\/(jpeg|png|webp)$/i.test(file.type)) {
                reject(new Error('请上传 JPG / PNG / WebP 图片'));
                return;
            }
            if (file.size > 2 * 1024 * 1024) {
                reject(new Error('LOGO 需小于 2MB'));
                return;
            }
            var reader = new FileReader();
            reader.onerror = function () { reject(new Error('无法读取图片')); };
            reader.onload = function () {
                var dataUrl = reader.result;
                var img = new Image();
                img.onload = function () {
                    if (img.width < 200 || img.height < 200) {
                        reject(new Error('LOGO 边长需 ≥ 200px'));
                        return;
                    }
                    resolve({
                        url: dataUrl,
                        mimeType: file.type,
                        sizeBytes: file.size,
                        width: img.width,
                        height: img.height
                    });
                };
                img.onerror = function () { reject(new Error('无法读取图片')); };
                img.src = dataUrl;
            };
            reader.readAsDataURL(file);
        });
    }

    function bindBrandLogoUpload(draft) {
        var input = qs('#adBrandLogoInput');
        var pick = qs('#adBrandLogoPick');
        var clearBtn = qs('#adBrandLogoClear');
        if (!input || input.getAttribute('data-bound') === '1') {
            renderBrandLogoPreview(draft);
            return;
        }
        input.setAttribute('data-bound', '1');
        if (pick) {
            pick.addEventListener('click', function (e) {
                e.preventDefault();
                input.click();
            });
        }
        if (clearBtn) {
            clearBtn.addEventListener('click', function (e) {
                e.preventDefault();
                draft.brandLogoUrl = '';
                draft.brandLogoMeta = null;
                renderBrandLogoPreview(draft);
            });
        }
        input.addEventListener('change', function () {
            var file = input.files && input.files[0];
            input.value = '';
            if (!file) return;
            readBrandLogoFile(file).then(function (item) {
                draft.brandLogoUrl = item.url;
                draft.brandLogoMeta = {
                    mimeType: item.mimeType,
                    sizeBytes: item.sizeBytes,
                    width: item.width,
                    height: item.height,
                    validated: true
                };
                renderBrandLogoPreview(draft);
                toast('品牌 LOGO 已上传');
            }).catch(function (err) {
                toast((err && err.message) || 'LOGO 上传失败');
            });
        });
        renderBrandLogoPreview(draft);
    }

    function canvasRoleSample(role) {
        var spec = FLAdService.materialRuleFor('home_banner', role);
        var w = spec.sampleSize[0];
        var h = spec.sampleSize[1];
        var canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        var ctx = canvas.getContext('2d');
        ctx.fillStyle = role === 'h5_chip' ? '#0ea5e9' : (role === 'h5_popup' ? '#db2777' : '#6d28d9');
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#ffffff';
        ctx.font = Math.max(14, Math.round(h * 0.08)) + 'px sans-serif';
        ctx.fillText(spec.label || role, 24, Math.round(h * 0.5));
        return new Promise(function (resolve, reject) {
            canvas.toBlob(function (blob) {
                if (!blob) { reject(new Error('示例素材生成失败')); return; }
                var reader = new FileReader();
                reader.onload = function () {
                    var item = {
                        url: reader.result,
                        mimeType: 'image/jpeg',
                        sizeBytes: blob.size,
                        width: w,
                        height: h,
                        kind: 'image',
                        role: role,
                        validated: true
                    };
                    var v = FLAdService.validateMaterial('home_banner', item, role);
                    if (!v.ok) { reject(new Error(v.message)); return; }
                    resolve(item);
                };
                reader.readAsDataURL(blob);
            }, 'image/jpeg', 0.72);
        });
    }

    function useDemoMaterial(draft) {
        var slotCode = currentSlotCode();
        if (slotCode === 'home_banner') {
            Promise.all(['web_banner', 'h5_chip', 'h5_popup'].map(canvasRoleSample)).then(function (items) {
                draft.materials = items;
                syncDraftMaterials(draft);
                renderBannerRoles(draft);
                toast('已填入三套示例素材（原型）');
            }).catch(function (err) {
                toast((err && err.message) || '示例素材生成失败');
            });
            return;
        }
        var demoUrl = slotCode === 'home_banner'
            ? 'https://picsum.photos/seed/ad-banner-wide/2400/300'
            : (slotCode === 'live_room'
                ? 'https://picsum.photos/seed/ad-live-promo/1440/160'
                : 'https://picsum.photos/seed/ad-feed-demo/720/1280');
        var demoSize = slotCode === 'home_banner'
            ? { w: 2400, h: 300 }
            : (slotCode === 'live_room' ? { w: 1440, h: 160 } : { w: 720, h: 1280 });
        var img = new Image();
        img.onload = function () {
            var meta = {
                url: demoUrl,
                mimeType: 'image/jpeg',
                sizeBytes: 120 * 1024,
                width: img.naturalWidth || demoSize.w,
                height: img.naturalHeight || demoSize.h,
                kind: 'image',
                validated: true
            };
            var v = FLAdService.validateMaterial(slotCode, meta);
            if (!v.ok) {
                toast(v.message || '示例素材不符合当前广告位规范');
                return;
            }
            draft.materials = [meta];
            syncDraftMaterials(draft);
            renderMaterialGallery(draft);
            toast('已填入示例素材（原型）');
        };
        img.onerror = function () {
            toast('示例素材加载失败');
        };
        img.src = demoUrl;
    }

    function bindMaterialUpload(draft) {
        var input = qs('#adMaterialInput');
        var zone = qs('#adMaterialZone');
        if (!input || input.getAttribute('data-bound') === '1') {
            renderMaterialGallery(draft);
            return;
        }
        input.setAttribute('data-bound', '1');
        if (!Array.isArray(draft.materials)) draft.materials = [];

        function openPicker(replaceAll) {
            input.setAttribute('data-replace-all', replaceAll ? '1' : '0');
            try {
                input.click();
            } catch (err) {
                toast('无法打开文件选择器，请用下方「使用示例素材」');
            }
        }

        if (zone) {
            zone.addEventListener('click', function (e) {
                var removeBtn = e.target.closest('[data-mat-remove]');
                if (removeBtn) {
                    e.preventDefault();
                    e.stopPropagation();
                    var idx = Number(removeBtn.getAttribute('data-mat-remove'));
                    if (!isNaN(idx)) {
                        draft.materials.splice(idx, 1);
                        syncDraftMaterials(draft);
                        renderMaterialGallery(draft);
                    }
                    return;
                }
                if (e.target.closest('#adMaterialDemo')) {
                    e.preventDefault();
                    e.stopPropagation();
                    useDemoMaterial(draft);
                    return;
                }
                if (e.target.closest('#adMaterialChange')) {
                    e.preventDefault();
                    var list = draft.materials || [];
                    var max = materialMaxImages(currentSlotCode());
                    var replace = !list.length || list[0].kind === 'video' || list.length >= max;
                    openPicker(replace);
                    return;
                }
                /* 视频控件 / 缩略图本体不抢点击；预览空白区与占位区均可再次唤起选择器 */
                if (e.target.closest('video') || e.target.closest('.ad-mat-remove')) return;
                if (e.target === input) return;
                var listNow = draft.materials || [];
                var maxNow = materialMaxImages(currentSlotCode());
                var replaceAll = !listNow.length || listNow[0].kind === 'video' || listNow.length >= maxNow;
                openPicker(replaceAll);
            });
            zone.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openPicker(!(draft.materials && draft.materials.length));
                }
            });
            ;['dragenter', 'dragover'].forEach(function (ev) {
                zone.addEventListener(ev, function (e) {
                    e.preventDefault();
                    e.stopPropagation();
                    zone.classList.add('is-drag');
                });
            });
            ;['dragleave', 'drop'].forEach(function (ev) {
                zone.addEventListener(ev, function (e) {
                    e.preventDefault();
                    e.stopPropagation();
                    zone.classList.remove('is-drag');
                });
            });
            zone.addEventListener('drop', function (e) {
                var files = e.dataTransfer && e.dataTransfer.files;
                if (!files || !files.length) return;
                try {
                    var dt = new DataTransfer();
                    Array.prototype.forEach.call(files, function (f) { dt.items.add(f); });
                    input.files = dt.files;
                } catch (err) { /* ignore */ }
                input.setAttribute('data-replace-all', draft.materials && draft.materials.length ? '0' : '1');
                input.dispatchEvent(new Event('change', { bubbles: true }));
            });
        }

        input.onchange = function () {
            var files = input.files ? Array.prototype.slice.call(input.files) : [];
            if (!files.length) return;
            var slotCode = currentSlotCode();
            var replaceAll = input.getAttribute('data-replace-all') === '1';
            var hasVideo = files.some(function (f) { return /^video\//.test(f.type); });
            var hasImage = files.some(function (f) { return /^image\//.test(f.type); });
            if (hasVideo && hasImage) {
                toast('图片与视频不能混传，请分开选择');
                input.value = '';
                return;
            }
            if (hasVideo) {
                files = files.slice(0, 1);
                replaceAll = true;
            }
            var existing = Array.isArray(draft.materials) ? draft.materials.slice() : [];
            if (!replaceAll && existing.length && existing[0].kind === 'video') {
                toast('已有视频素材，请先移除后再添加图片');
                input.value = '';
                return;
            }
            if (!replaceAll && existing.length && hasVideo) {
                toast('已有图片素材，上传视频将替换全部图片');
                replaceAll = true;
            }
            var base = replaceAll ? [] : existing.filter(function (m) { return m.kind === 'image'; });
            var max = materialMaxImages(slotCode);
            if (!hasVideo && base.length >= max) {
                toast('最多上传 ' + max + ' 张图片');
                input.value = '';
                return;
            }
            if (!hasVideo) files = files.slice(0, Math.max(0, max - base.length));
            if (!files.length) {
                toast('最多上传 ' + max + ' 张图片');
                input.value = '';
                return;
            }
            Promise.all(files.map(function (f) { return readFileAsMaterial(f, slotCode); }))
                .then(function (items) {
                    draft.materials = hasVideo ? items : base.concat(items);
                    syncDraftMaterials(draft);
                    renderMaterialGallery(draft);
                    toast(hasVideo ? '视频校验通过' : ('已添加 ' + items.length + ' 张图片（共 ' + draft.materials.length + ' 张）'));
                    input.value = '';
                })
                .catch(function (err) {
                    toast((err && err.message) || '素材校验失败');
                    input.value = '';
                });
        };
        renderMaterialGallery(draft);
    }

    function toDatetimeLocalValue(d) {
        var pad = function (n) { return String(n).padStart(2, '0'); };
        return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    }

    function syncScheduleEndFromPackage() {
        var startEl = qs('[name="startAt"]');
        var endEl = qs('[name="endAt"]');
        var b = currentBundle();
        if (!startEl || !endEl || !b || !startEl.value) return;
        var start = new Date(startEl.value);
        if (isNaN(start.getTime())) return;
        endEl.value = toDatetimeLocalValue(new Date(start.getTime() + b.durationDays * 86400000));
        endEl.readOnly = true;
        var hint = qs('#adScheduleHint');
        if (hint) hint.textContent = '结束时间 = 开始 + ' + b.durationDays + ' 天（套餐「' + b.packageName + '」）';
    }

    /** 创建广告：线上流程向导（js/ad-create-wizard.js）；页面没有挂载点时退回旧向导 */
    function mountCreateWizard() {
        var mountEl = qs('#adCreateMount');
        if (!mountEl || !global.FLAdCreateWizard) { initWizard(); return; }
        var gate = FLAdService.canCreatePaidAd(UID());
        if (!gate.ok && !location.search.includes('demo=1')) {
            toast(gate.message);
            setTimeout(function () { adGo('center'); }, 600);
            return;
        }
        FLAdCreateWizard.mount(mountEl, {
            end: isH5SettingsAd() || !/\/pages-web\//.test(location.pathname) ? 'h5' : 'web',
            uid: UID(),
            onCancel: function () { adGo('center'); },
            onDone: function (adId) { adGo('detail', { id: adId }); }
        });
    }

    /**
     * 旧创建向导（v1.4–v1.5：多选广告位、共享总池、组合套餐）。
     * 2026-12-23 起两端改用 js/ad-create-wizard.js（流程照线上），这里只在页面没有 #adCreateMount 时兜底，不再维护。
     */
    function initWizard() {
        var form = qs('#adCreateForm');
        if (!form) return;
        var gate = FLAdService.canCreatePaidAd(UID());
        if (!gate.ok && !location.search.includes('demo=1')) {
            toast(gate.message);
            setTimeout(function () { adGo('center'); }, 600);
            return;
        }
        if (form.getAttribute('data-wizard-bound') === '1') {
            populateSlotSelect();
            populateLandingSelect();
            populateCreatorSelect();
            syncLandingFields();
            syncCopyField();
            onSlotSelectionChanged();
            enhanceAdFormSelects(form);
            if (form._adWizard && form._adWizard.reset) form._adWizard.reset();
            return;
        }
        form.setAttribute('data-wizard-bound', '1');
        var step = 1;
        var draft = {
            advertiserUid: UID(), source: 'user', auditStatus: 'none', deliveryStatus: 'pending_start',
            payStatus: 'none', stats: { impressions: 0, clicks: 0, spend: 0, conversions: 0 },
            auditLog: [], contentVersion: 1, versions: [], materials: [], materialUrl: '', materialMeta: { validated: false },
            brandLogoUrl: '', brandLogoMeta: null,
            createdAt: new Date().toISOString()
        };
        var payKey = 'pay-' + Date.now();
        function clearFieldErrors() {
            form.querySelectorAll('.ad-field.is-invalid, .field.is-invalid').forEach(function (n) {
                n.classList.remove('is-invalid');
            });
        }
        function showStep(n) {
            step = n;
            clearFieldErrors();
            form.querySelectorAll('.ad-step-panel').forEach(function (p) { p.classList.toggle('on', Number(p.getAttribute('data-step')) === n); });
            document.querySelectorAll('.ad-wizard-steps span').forEach(function (s) { s.classList.toggle('on', Number(s.getAttribute('data-step')) <= n); });
            if (n === 1) syncSlotStylePreview();
            if (n === 2 || n === 3) syncCopyField();
            if (n === 4) syncScheduleEndFromPackage();
            if (n === 5) renderPayConfirm(draft);
        }
        function currentStep() {
            var on = form.querySelector('.ad-step-panel.on');
            var n = on ? Number(on.getAttribute('data-step')) : step;
            return n || step;
        }
        function validateStep(n) {
            clearFieldErrors();
            if (n === 1) {
                if (!currentSlotCodes().length) {
                    markFieldInvalid(qs('#adSlotField') || qs('#adFSlotChecks'));
                    toast('请至少选择一个投放位置');
                    return false;
                }
                if (!requireField('[name="landingType"]', '请选择用户点广告后去哪')) return false;
                var landingType = (qs('[name="landingType"]') || {}).value || 'creator';
                if (hasSlotSelected('live_room') && landingType !== 'external') {
                    markFieldInvalid(qs('[name="landingType"]'));
                    toast('直播间广告只能跳转外部网页，不能推广主播或直播间');
                    return false;
                }
                if (isCreatorLanding(landingType)) {
                    var creatorSel = qs('#adFCreator') || qs('[name="creator"]');
                    if (!creatorSel || !String(creatorSel.value || '').trim()) {
                        markFieldInvalid(qs('#adCreatorQuery') || qs('#adLandingCreatorField'));
                        toast('请搜索并选择要推广的主播');
                        return false;
                    }
                } else {
                    var urlEl = qs('[name="landingUrl"]');
                    var url = urlEl ? String(urlEl.value || '').trim() : '';
                    if (!url) {
                        markFieldInvalid(urlEl);
                        toast('请填写网页地址');
                        return false;
                    }
                    var v = FLAdService.validateLink(url);
                    if (!v.ok) {
                        markFieldInvalid(urlEl);
                        toast(v.message);
                        return false;
                    }
                    if (!/^https?:\/\//i.test(url)) {
                        markFieldInvalid(urlEl);
                        toast('请填写以 https:// 开头的网页地址');
                        return false;
                    }
                    if (global.FLAdLanding && url.length > FLAdLanding.URL_RAW_MAX) {
                        markFieldInvalid(urlEl);
                        toast('网页地址过长，请缩短');
                        return false;
                    }
                }
                return true;
            }
            if (n === 2) {
                syncCopyField();
                if (!requireField('[name="name"]', '请填写广告名称')) return false;
                if (!requireField('[name="type"]', '请选择广告类型')) return false;
                if (hasSlotSelected('feed_video')) {
                    if (!requireField('[name="title"]', '请填写对外标题')) return false;
                } else {
                    var titleEl = qs('#adFTitle') || qs('[name="title"]');
                    if (titleEl) titleEl.value = '';
                }
                return true;
            }
            if (n === 3) {
                syncCopyField();
                if (hasSlotSelected('feed_video')) {
                    if (!requireField('[name="copy"]', '请填写信息流文案')) return false;
                    if (!draft.brandLogoUrl) {
                        markFieldInvalid(qs('#adBrandLogoRow') || qs('#adBrandLogoField'));
                        toast('请上传品牌头像 / LOGO');
                        return false;
                    }
                } else {
                    draft.brandLogoUrl = '';
                    draft.brandLogoMeta = null;
                    draft.title = '';
                }
                syncDraftMaterials(draft);
                if (hasSlotSelected('home_banner')) {
                    var missingBanner = BANNER_ROLES.filter(function (spec) { return !bannerRoleOf(draft, spec.role); });
                    if (missingBanner.length) {
                        markFieldInvalid(qs('#adBannerRoleBox') || qs('#adMaterialZone'));
                        toast('请上传' + missingBanner[0].title + '（' + missingBanner[0].spec + '）');
                        return false;
                    }
                }
                if (hasSlotSelected('feed_video') || hasSlotSelected('live_room')) {
                    var nonBannerMats = (draft.materials || []).filter(function (m) {
                        return m && m.validated && m.role !== 'web_banner' && m.role !== 'h5_chip' && m.role !== 'h5_popup';
                    });
                    if (!nonBannerMats.length) {
                        markFieldInvalid(qs('#adMaterialZone'));
                        toast(hasSlotSelected('live_room') && !hasSlotSelected('feed_video')
                            ? '请上传直播间横幅（1440×160）'
                            : '请上传广告展示内容（可多张图片，或 1 个视频）');
                        return false;
                    }
                }
                if (!(draft.materials && draft.materials.length && draft.materialMeta && draft.materialMeta.validated)) {
                    markFieldInvalid(qs('#adMaterialZone'));
                    toast('请上传符合规范的素材');
                    return false;
                }
                return true;
            }
            if (n === 4) {
                if (!currentBundle()) {
                    markFieldInvalid(qs('[name="packageId"]'));
                    toast('请选择套餐档位');
                    return false;
                }
                if (!requireField('[name="packageId"]', '请选择套餐')) return false;
                if (!requireField('[name="startAt"]', '请选择投放开始时间')) return false;
                syncScheduleEndFromPackage();
                if (!requireField('[name="endAt"]', '结束时间未能根据套餐计算，请重选套餐')) return false;
                return true;
            }
            return true;
        }
        form._adWizard = {
            showStep: showStep,
            reset: function () {
                draft.materials = [];
                draft.materialUrl = '';
                draft.materialMeta = { validated: false };
                draft.id = '';
                payKey = 'pay-' + Date.now();
                renderMaterialGallery(draft);
                renderBannerRoles(draft);
                showStep(1);
            }
        };
        form.querySelectorAll('[data-next]').forEach(function (b) {
            b.onclick = function () {
                step = currentStep();
                if (!validateStep(step)) return;
                if (step < 5) showStep(step + 1);
            };
        });
        form.querySelectorAll('[data-prev]').forEach(function (b) {
            b.onclick = function () {
                step = currentStep();
                if (step > 1) showStep(step - 1);
            };
        });
        form.addEventListener('input', function (e) {
            var field = e.target && e.target.closest ? e.target.closest('.ad-field.is-invalid, .field.is-invalid') : null;
            if (field) field.classList.remove('is-invalid');
        });
        form.addEventListener('change', function (e) {
            var field = e.target && e.target.closest ? e.target.closest('.ad-field.is-invalid, .field.is-invalid') : null;
            if (field) field.classList.remove('is-invalid');
        });
        populateSlotSelect();
        populateLandingSelect();
        populateCreatorSelect();
        syncLandingFields();
        syncCopyField();
        syncSlotStylePreview();
        var landingSel = qs('[name="landingType"]');
        if (landingSel) {
            landingSel.addEventListener('change', syncLandingFields);
        }
        var landingUrlEl = qs('[name="landingUrl"]');
        if (landingUrlEl) landingUrlEl.addEventListener('input', syncUtmPreview);
        onSlotSelectionChanged();
        updateMaterialHint();
        bindBrandLogoUpload(draft);
        ensureBannerRoleBox(draft);
        bindMaterialUpload(draft);
        updateMaterialHint();
        var startEl = qs('[name="startAt"]');
        if (startEl) {
            if (!startEl.value) startEl.value = toDatetimeLocalValue(new Date());
            startEl.addEventListener('change', syncScheduleEndFromPackage);
            syncScheduleEndFromPackage();
        }

        var paying = false;
        qs('#adMockPay') && (qs('#adMockPay').onclick = function () {
            if (paying) { toast('支付处理中，请勿重复点击（幂等演示）'); return; }
            collect(draft);
            draft.id = '';
            var pkgId = qs('[name="packageId"]').value;
            paying = true;
            qs('#adMockPay').disabled = true;
            var line = qs('#adPayResultLine');
            if (line) line.textContent = '支付处理中，正在创建广告…';
            var created = FLAdService.createAndPayAd(draft, pkgId, UID(), payKey);
            if (!created.ok) {
                paying = false;
                qs('#adMockPay').disabled = false;
                if (line) line.textContent = created.message || '创建失败';
                toast(created.message || '创建失败');
                return;
            }
            draft.id = created.data.adId;
            toast(created.data.processing ? '支付处理中…' : (created.message || '处理中'));
            var orderId = created.data.orderId;
            var tries = 0;
            function poll() {
                tries++;
                var paidAd = FLAdStore.getAd(draft.id);
                if (paidAd && paidAd.payStatus === 'paid') {
                    paying = false;
                    qs('#adMockPay').disabled = false;
                    draft.payStatus = paidAd.payStatus;
                    draft.auditStatus = paidAd.auditStatus;
                    if (draft.auditStatus !== 'pending_review') {
                        var sub = FLAdService.submitForReview(draft.id);
                        if (!sub.ok) {
                            if (line) line.textContent = '支付成功，但提审失败：' + (sub.message || '请稍后在详情重试');
                            toast(sub.message || '提审失败');
                            return;
                        }
                        draft.auditStatus = 'pending_review';
                    }
                    if (line) line.textContent = '支付成功，广告已创建并提交审核。';
                    toast('支付成功，已提交审核');
                    setTimeout(function () { adGo('detail', { id: draft.id }); }, 700);
                    return;
                }
                var st = orderId ? FLAdService.queryPayStatus(orderId) : { ok: false };
                var o = st.ok ? st.data.order : null;
                if (!paidAd || (o && o.payStatus === 'failed') || (st.ok === false && tries > 2 && !paidAd)) {
                    paying = false;
                    qs('#adMockPay').disabled = false;
                    if (FLAdService.discardUnpaidAd && draft.id) FLAdService.discardUnpaidAd(draft.id);
                    draft.id = '';
                    payKey = 'pay-' + Date.now();
                    if (line) line.textContent = '支付未成功，广告未创建。可调整后重试。';
                    toast('支付未成功，广告未创建');
                    return;
                }
                if (tries < 10) setTimeout(poll, 400);
                else {
                    paying = false;
                    qs('#adMockPay').disabled = false;
                    if (paidAd && paidAd.payStatus !== 'paid' && FLAdService.discardUnpaidAd) {
                        FLAdService.discardUnpaidAd(draft.id);
                        draft.id = '';
                        payKey = 'pay-' + Date.now();
                    }
                    if (line) line.textContent = '结果查询超时；若未扣款请重试，已扣款请在列表核对。';
                }
            }
            setTimeout(poll, 500);
        });
        function collect(d) {
            var f = qs('#adCreateForm');
            if (!f) return;
            var codes = currentSlotCodes();
            var b = currentBundle();
            d.name = f.name.value;
            d.type = f.type.value;
            d.title = f.title.value;
            d.copy = (hasSlotSelected('feed_video') && f.copy) ? f.copy.value : '';
            d.slotCodes = codes.slice();
            d.slotCode = codes[0] || '';
            if (b) {
                d.durationDays = b.durationDays;
                d.packageIds = b.packageIds;
            }
            /* 下拉值 → landingType + landingAction（§5.1）；直播间保持 live，不再改成主页 */
            var landingValue = f.landingType.value;
            var lf = global.FLAdLanding ? FLAdLanding.fieldsFromValue(landingValue)
                : { landingType: landingValue === 'external' ? 'external' : 'creator', landingAction: 'none' };
            d.landingType = lf.landingType;
            d.landingAction = lf.landingAction;
            if (isCreatorLanding(landingValue)) {
                var creatorSel = qs('#adFCreator') || qs('[name="creator"]');
                var cid = creatorSel ? String(creatorSel.value || '').trim() : '';
                var cRow = cid && global.FLAdLanding ? FLAdLanding.findCreator(cid) : null;
                d.landingCreatorId = cid;
                d.creator = cRow ? cRow.name : '';
                d.landingUrl = '';
            } else {
                d.landingCreatorId = '';
                d.creator = '';
                d.landingUrl = f.landingUrl.value;
            }
            syncDraftMaterials(d);
            d.startAt = f.startAt.value;
            d.endAt = f.endAt.value;
            d.billing = 'fixed_package';
            d.audience = { mode: 'all' };
        }
        enhanceAdFormSelects(form);
        showStep(1);
    }

    function initDetail(params) {
        params = params || {};
        var id = params.id || new URLSearchParams(location.search).get('id');
        var ad = id && FLAdStore.getAd(id);
        if (!ad || ad.userDeleted) {
            toast(ad && ad.userDeleted ? '该广告已从列表删除' : '广告不存在');
            adGo('center');
            return;
        }
        if (ad.source === 'user' && ad.advertiserUid && ad.advertiserUid !== UID()) {
            toast('无权查看该广告');
            adGo('center');
            return;
        }
        if (FLAdService.expireStalePendingReviewAds) FLAdService.expireStalePendingReviewAds();
        ad = FLAdStore.getAd(id) || ad;
        if (!ad || ad.userDeleted) {
            toast(ad && ad.userDeleted ? '该广告已从列表删除' : '广告不存在');
            adGo('center');
            return;
        }
        FLAdService.syncDeliveryFromTime(ad);
        FLAdStore.upsertAd(ad);
        if (FLAdService.healAdPayOrderConsistency) {
            ad = FLAdService.healAdPayOrderConsistency(id) || ad;
        }
        if (!ad) {
            toast('广告不存在');
            adGo('center');
            return;
        }
        var root = qs('#adDetailRoot');
        if (!root) return;
        var order = pickAdOrder(id, ad);
        var refundQuote = null;
        if (order && (ad.payStatus === 'paid' || ad.payStatus === 'partial_refunded')) {
            refundQuote = FLAdService.syncOrderRefundable(order.id);
        }
        if (order && !ad.packageName && order.packageName) {
            ad.packageName = order.packageName;
            FLAdStore.upsertAd(ad);
        }
        /* 与 WEB 共用：按下架/投放态互斥展示提示，避免运营下架误走用户退款文案 */
        function healRemovedMeta(a) {
            if (!a || a.deliveryStatus !== 'removed') return a;
            var fee = a.removedFeeAction;
            var by = a.removedBy;
            var reason = String(a.removedReason || '');
            if (!by) {
                if (fee === 'forfeit' || fee === 'refund_remaining' || /运营|平台|违规/.test(reason)) {
                    by = 'platform';
                    if (!fee || fee === 'user') fee = 'forfeit';
                } else {
                    by = reason.indexOf('用户') >= 0 ? 'user' : (reason ? 'platform' : 'user');
                    if (by === 'platform' && (!fee || fee === 'user')) fee = 'forfeit';
                }
                a.removedBy = by;
                a.removedFeeAction = fee || (by === 'platform' ? 'forfeit' : 'user');
                try { FLAdStore.upsertAd(a); } catch (eHeal) { /* ignore */ }
            }
            return a;
        }
        healRemovedMeta(ad);

        /* ===== 详情状态照线上（Web SettingsAds.vue、H5 AdsCenterView.vue） =====
         * 审核 aCode：0 未提交 / 1 审核中 / 2 已通过 / 3 已驳回；投放 dCode：0 未排期 / 1 待开始 / 2 投放中 / 3 已暂停 / 4 已结束 / 5 已下架
         * 原型退款单 pending=待审核、processing=处理中、rejected=退款申请未通过、approved/done=已完成 */
        var aCode = ad.auditStatus === 'pending_review' ? 1 : ad.auditStatus === 'approved' ? 2 : ad.auditStatus === 'rejected' ? 3 : 0;
        var dCode = { pending_start: 1, delivering: 2, active: 2, paused: 3, ended: 4, removed: 5 }[ad.deliveryStatus];
        if (dCode == null || (aCode !== 2 && dCode === 1)) dCode = 0;
        var RF_STATUS = { pending: '待审核', processing: '处理中', rejected: '退款申请未通过', approved: '已完成', done: '已完成' };
        var orderRefunds = order ? (FLAdStore.getRefunds ? FLAdStore.getRefunds() : []).filter(function (t) {
            return t.orderId === order.id;
        }) : [];
        var refundLocked = orderRefunds.some(function (t) { return t.status === 'pending' || t.status === 'processing'; });
        var refundCompleted = ad.endReason === 'REFUNDED' || orderRefunds.some(function (t) { return t.status === 'approved' || t.status === 'done'; });
        var orderPaid = !!order && ['paid', 'partial_refunded', 'refunded'].indexOf(order.payStatus) >= 0;
        var statusText = refundCompleted ? '已退款' : aCode === 0 ? '未提交' : aCode === 1 ? '审核中' : aCode === 3 ? '广告审核未通过'
            : (['未排期', '待开始', '投放中', '已暂停', '已结束', '已下架'][dCode] || '状态未知');
        var statusKey = refundCompleted ? 'refunded' : (aCode === 2 ? String(dCode) : 'audit-' + aCode);
        var statusHint = refundCompleted ? '退款已完成，投放已关闭。'
            : refundLocked ? '退款处理中，暂不可修改广告。处理结果会显示在退款进度中。'
            : aCode === 3 ? (ad.rejectReason ? '驳回原因：' + ad.rejectReason : '广告未通过审核。')
            : (dCode === 5 && ad.removedReason) ? ad.removedReason
            : aCode === 1 ? '广告正在审核，审核通过后将按排期投放。'
            : dCode === 2 ? '如需申请退款，请先暂停投放。'
            : dCode === 3 ? '广告已暂停。修改后需重新审核，审核通过后可恢复投放。' : '';
        var noticeRejected = aCode === 3 && !refundCompleted && !refundLocked;
        var canRefund = orderPaid && order.payStatus !== 'refunded' && [0, 1, 3].indexOf(dCode) >= 0 &&
            !orderRefunds.some(function (t) { return t.status !== 'rejected'; });
        var quote = canRefund && refundQuote && refundQuote.ok ? refundQuote : null;
        var quoteHint = quote ? '已消耗 ' + quote.consumedDays + ' 天，剩余 ' + quote.remainingDays + ' 天。退款金额以提交时的服务端报价为准。' : '';
        /* Web editableDetail；H5 canEdit（线上 H5 不看退款状态） */
        var editableWeb = !refundLocked && !refundCompleted &&
            ((dCode === 0 && (aCode === 3 || (aCode === 0 && !order))) || (dCode === 3 && orderPaid && (aCode === 2 || aCode === 3)));
        var editableH5 = (dCode === 0 && (aCode === 0 || aCode === 3)) || (dCode === 3 && (aCode === 2 || aCode === 3));
        function money(v) { return v == null || v === '' || !isFinite(Number(v)) ? '—' : String(v); }
        function bj16(v) {
            if (!v) return '';
            var d0 = new Date(v);
            if (isNaN(d0.getTime())) return String(v).slice(0, 16).replace('T', ' ');
            return d0.toLocaleString('sv-SE', { timeZone: 'Asia/Shanghai', hour12: false }).slice(0, 16);
        }
        var refundedSum = orderRefunds.filter(function (t) { return t.status === 'approved' || t.status === 'done'; })
            .reduce(function (sum, t) { return sum + Number(t.amount || 0); }, 0);
        var funds = [
            ['实付', order ? (orderPaid ? (order.priceSnapshot != null ? order.priceSnapshot : order.paidAmount) : 0) : null],
            ['冻结', order ? (order.frozen != null ? order.frozen : 0) : null],
            ['已退', order ? Math.max(refundedSum, Number(order.refundedAmount || 0)).toFixed(2) : null],
            ['当前可退', quote ? quote.maxRefundNow.toFixed(2) : null]
        ];
        var refundNote = quoteHint || (refundCompleted ? '退款已完成。' : !order ? '暂无可用的退款报价。' : refundLocked ? '请等待退款处理完成。'
            : dCode === 2 ? '投放中暂不可申请退款，请先暂停投放。' : '当前无可用报价。退款条件及金额以服务端为准。');
        var payText = !order ? (ad.payStatus === 'unpaid' ? '未支付' : '状态待确认')
            : ({ paid: '已支付', partial_refunded: '已支付', refunded: '已支付', unpaid: '待支付', failed: '支付失败', closed: '已关闭' }[order.payStatus] || '状态未知');
        var orderHtml =
            '<section class="adw-sec"><h3>订单与资金</h3>' +
            '<dl class="adw-funds">' + funds.map(function (f) {
                return '<div><dt>' + f[0] + '</dt><dd>' + esc(money(f[1])) + (f[1] != null ? ' <small>USDT</small>' : '') + '</dd></div>';
            }).join('') + '</dl>' +
            '<div class="adw-refund-note"><strong>可退说明</strong><p>' + esc(refundNote) + '</p></div>' +
            '<p class="adw-order-meta">订单号 ' + esc(order ? order.id : '—') + ' · ' + esc(payText) + '</p></section>';
        var refundRecordsHtml = orderRefunds.length
            ? '<section class="adw-sec" data-section="refund"><h3>退款进度</h3>' + orderRefunds.map(function (t) {
                var finished = t.status === 'approved' || t.status === 'done';
                return '<div class="adw-refund-record"><strong>' + esc(RF_STATUS[t.status] || '状态未知') + '</strong>' +
                    '<p>' + esc(t.id) + ' · ' + esc(String(t.amount)) + ' USDT</p>' +
                    (t.reviewNote ? '<p>' + esc(t.reviewNote) + '</p>' : '') +
                    (finished && t.reviewedAt ? '<p>' + esc(bj16(t.reviewedAt)) + '</p>' : '') +
                    (finished ? '<a href="transactions.html">查看钱包流水</a>' : '') + '</div>';
            }).join('') + '</section>'
            : '';

        /* 详情顶部照线上：
         * Web（SettingsAds.vue）：状态、标题、品牌、「广告 ID · 广告位」在上，下面按素材逐张列出（带名称，点开看大图）
         * H5（AdsCenterView.vue）：审核 / 投放两个状态标签、标题、品牌、排期；文案、驳回原因、「广告素材」图集；不展示「投放信息」「订单与资金」，
         *   这些在「查看订单统计与退款」里看 */
        var webDetail = !!(global.FLAdLanding && FLAdLanding.isWebContext && FLAdLanding.isWebContext());
        var detailMats = (ad.materials || []).filter(Boolean);
        /* 原型老种子只有 materialUrl、没有 materials：按一张素材显示（线上详情总会返回 materials） */
        if (!detailMats.length && ad.materialUrl) detailMats = [{ url: ad.materialUrl, kind: /\.(mp4|webm)(\?|$)/i.test(ad.materialUrl) ? 'video' : 'image', role: '' }];
        function detailMaterialCards() {
            var specs = null;
            var roleOf = function (m) { return m && m.role; };
            if (ad.slotCode === 'home_banner' || detailMats.some(function (m) { return /^(web_banner|h5_chip|h5_popup)$/.test(roleOf(m)); })) {
                specs = [['web_banner', 'Web 横幅'], ['h5_chip', 'H5 图章'], ['h5_popup', 'H5 弹框']];
            } else if (ad.slotCode === 'live_room' || detailMats.some(function (m) { return /^live_/.test(roleOf(m)); })) {
                specs = [['live_web', 'Web 横幅'], ['live_entry', 'H5 入口图'], ['live_detail', 'H5 详情图']];
            }
            if (specs) {
                return specs.map(function (sp, i) {
                    var m = detailMats.filter(function (x) { return x.role === sp[0]; })[0];
                    if (!m && i === 0) m = detailMats.filter(function (x) { return !x.role; })[0];
                    return { label: sp[1], role: sp[0], m: m || null };
                });
            }
            var imgN = 0;
            return detailMats.map(function (m, i) {
                return { label: m.kind === 'video' ? (webDetail ? '广告视频' : '素材 ' + (i + 1)) : (webDetail ? '广告图片 ' + (++imgN) : '素材 ' + (i + 1)), role: '', m: m };
            });
        }
        var cardsList = detailMaterialCards();
        var headHtml;
        if (webDetail) {
            headHtml =
                '<div class="adw-hero">' +
                '<div class="adw-hero-main">' +
                '<span class="adw-status" data-status="' + esc(statusKey) + '">' + esc(statusText) + '</span>' +
                '<h3 class="adw-title">' + esc(ad.title || ad.name) + '</h3>' +
                (ad.brandName ? '<p class="adw-brand">' + esc(ad.brandName) + '</p>' : '') +
                '<p class="adw-meta">广告 ID ' + esc(ad.id) + ' · ' + esc(slotNamesOf(ad)) + '</p>' +
                '</div>' +
                '<section class="adw-materials" aria-label="广告展示素材">' +
                (cardsList.length ? cardsList.map(function (c) {
                    var url = c.m && c.m.url;
                    var isV = c.m && c.m.kind === 'video';
                    return '<figure class="adw-material"><figcaption>' + esc(c.label) + '</figcaption>' +
                        (url
                            ? '<button type="button" class="adw-media-trigger" data-media="' + esc(url) + '" data-kind="' + (isV ? 'video' : 'image') + '" aria-label="预览' + esc(c.label) + '">' +
                                (isV ? '<video src="' + esc(url) + '" muted playsinline preload="metadata"></video>' : '<img src="' + esc(url) + '" alt="">') +
                                '<i class="fa-solid ' + (isV ? 'fa-play' : 'fa-magnifying-glass-plus') + '" aria-hidden="true"></i></button>'
                            : '<p class="ad-muted">详情未返回此素材</p>') +
                        '</figure>';
                }).join('') : '<p class="ad-muted">详情未返回广告素材。</p>') +
                '</section></div>';
        } else {
            var auditMap = { none: '草稿', draft: '草稿', pending_review: '待审核', approved: '审核通过', rejected: '已驳回' };
            var delivMap = { pending_start: '待开始', delivering: '投放中', active: '投放中', paused: '已暂停', ended: '已结束', removed: '已下架' };
            var aLabel = auditMap[ad.auditStatus] || '—';
            var dLabel = ['未排期', '待开始', '投放中', '已暂停', '已结束', '已下架'][dCode];
            /* 照线上 adDateLabel：按北京时间显示「YYYY-MM-DD HH:mm」 */
            var dt = function (v) {
                if (!v) return '';
                var d0 = new Date(v);
                if (isNaN(d0.getTime())) return String(v).slice(0, 16).replace('T', ' ');
                return d0.toLocaleString('sv-SE', { timeZone: 'Asia/Shanghai', hour12: false }).slice(0, 16);
            };
            headHtml =
                '<header class="adh-heading"><div class="adh-status">' +
                '<span class="adh-chip"' + (ad.auditStatus === 'pending_review' ? ' data-state="pending"' : '') + '>' + esc(aLabel) + '</span>' +
                '<span class="adh-chip"' + (dLabel === '投放中' ? ' data-state="active"' : '') + '>' + esc(dLabel) + '</span>' +
                '</div><h2>' + esc(ad.title || ad.name) + '</h2>' +
                (ad.brandName ? '<p>' + esc(ad.brandName) + '</p>' : '') +
                (ad.startAt ? '<p>' + esc(dt(ad.startAt)) + ' — ' + esc(dt(ad.endAt) || '—') + '</p>' : '') +
                '</header>' +
                '<p class="adh-landing"><span>落地方式</span>' + esc(landingSummary(ad)) + '</p>' +
                (ad.copy ? '<p class="adh-copy">' + esc(ad.copy) + '</p>' : '') +
                (ad.auditStatus === 'rejected' && ad.rejectReason
                    ? '<div class="adh-rejection"><strong><i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i> 审核驳回原因</strong><p>' + esc(ad.rejectReason) + '</p></div>' : '') +
                (cardsList.some(function (c) { return c.m && c.m.url; })
                    ? '<div class="adh-materials"><h3>广告素材</h3><div class="adh-gallery">' + cardsList.filter(function (c) { return c.m && c.m.url; }).map(function (c) {
                        var isV = c.m.kind === 'video';
                        return '<figure' + (c.role === 'web_banner' || c.role === 'live_web' ? ' class="wide"' : '') + '><div class="adh-media">' +
                            (isV ? '<video src="' + esc(c.m.url) + '" controls playsinline preload="metadata"></video>' : '<img src="' + esc(c.m.url) + '" alt="' + esc(c.label) + '" loading="lazy">') +
                            '</div><figcaption>' + esc(c.label) + '</figcaption></figure>';
                    }).join('') + '</div></div>' : '') +
                sourceLinksHtml(ad, true);
        }

        var landingShort = (function () {
            var v = global.FLAdLanding ? FLAdLanding.landingValue(ad) : ad.landingType;
            return { external: '外部网页', creator: '创作者主页', creator_subscribe: '创作者主页 · 自动弹出订阅', live: '直播间（直播间加热）', product: '数字商品', creator_card: '创作者卡片' }[v] || landingSummary(ad);
        })();
        var pkgDays = order && (order.durationDays || order.days);
        var pkgName = (order && order.packageName) || ad.packageName || '';
        var pkgText = pkgName ? pkgName + (pkgDays && !new RegExp(pkgDays + '\\s*天').test(pkgName) ? ' · ' + pkgDays + ' 天' : '') : '—';
        var isFeedAd = (FLAdService.adHasSlot && FLAdService.adHasSlot(ad, 'feed_video')) || ad.slotCode === 'feed_video';
        var webBody = !webDetail ? '' :
            (statusHint
                ? '<div class="adw-notice' + (noticeRejected ? ' is-rejected' : '') + '" data-section="review"><i class="fa-solid ' + (noticeRejected ? 'fa-circle-exclamation' : 'fa-circle-info') + '" aria-hidden="true"></i>' +
                  '<div><strong>' + esc(refundCompleted ? '已退款' : refundLocked ? '退款处理中' : statusText) + '</strong><p>' + esc(statusHint) + '</p></div></div>'
                : '') +
            '<div class="adw-sections">' +
            '<section class="adw-sec" data-section="delivery"><h3>投放信息</h3>' +
            (dCode === 3 && quote ? '<p class="ad-muted adw-hint">' + esc(quoteHint) + '</p>' : '') +
            '<dl class="adw-fields">' +
            '<div><dt>套餐</dt><dd>' + esc(pkgText) + '</dd></div>' +
            '<div><dt>排期</dt><dd>' + esc(ad.startAt && ad.endAt ? bj16(ad.startAt) + ' 至 ' + bj16(ad.endAt) : '暂无投放排期') + '</dd></div>' +
            '<div><dt>广告位</dt><dd>' + esc(slotNamesOf(ad)) + '</dd></div>' +
            '<div><dt>落地方式</dt><dd>' + esc(landingShort) + '</dd></div>' +
            landingTargetRow(ad) +
            '<div><dt>对外标题</dt><dd>' + esc(ad.title || ad.name || '—') + '</dd></div>' +
            (ad.copy ? '<div><dt>信息流文案</dt><dd class="adw-copy">' + esc(ad.copy) + '</dd></div>' : '') +
            (ad.landingType === 'external' && ad.landingUrl ? '<div><dt>落地地址</dt><dd>' + esc(ad.landingUrl) + '</dd></div>' : '') +
            '</dl></section>' +
            sourceLinksHtml(ad, false) +
            orderHtml + refundRecordsHtml +
            '</div>';
        var webActions = !webDetail ? '' :
            '<p class="form-error adw-op-error" id="adOpError" role="alert" hidden></p>' +
            '<div id="adDetailStatsAnchor"></div>' +
            (aCode === 2 && order ? '<button type="button" class="adw-action adw-stats" data-ad-act="stats"><i class="fa-solid fa-chart-column" aria-hidden="true"></i>查看投放数据</button>' : '') +
            (!refundLocked
                ? '<footer class="adw-actions" id="adDetailFooter">' +
                  (editableWeb ? '<button type="button" class="adw-action" data-ad-act="edit"><i class="fa-solid fa-pen-to-square" aria-hidden="true"></i>修改</button>' : '') +
                  (aCode === 0 && !refundCompleted ? '<button type="button" class="adw-action is-primary" data-ad-act="pay"><i class="fa-solid fa-wallet" aria-hidden="true"></i>' + (order ? '查看支付状态' : '选择套餐') + '</button>' : '') +
                  (editableWeb && aCode === 3 && orderPaid ? '<button type="button" class="adw-action is-primary" data-ad-act="resubmit"><i class="fa-solid fa-paper-plane" aria-hidden="true"></i>重新提交审核</button>' : '') +
                  (aCode === 2 && (dCode === 2 || dCode === 3)
                    ? '<button type="button" class="adw-action ' + (dCode === 2 ? 'adw-pause' : 'adw-resume') + '" data-ad-act="' + (dCode === 2 ? 'pause' : 'resume') + '"><i class="fa-solid ' + (dCode === 2 ? 'fa-pause' : 'fa-play') + '" aria-hidden="true"></i>' + (dCode === 2 ? '暂停投放' : '恢复投放') + '</button>' : '') +
                  (canRefund ? '<button type="button" class="adw-plain" data-ad-act="refund">申请退款</button>' : '') +
                  (dCode === 4 || dCode === 5 ? '<button type="button" class="adw-action adw-remove" data-ad-act="delete"><i class="fa-solid fa-trash-can" aria-hidden="true"></i>删除</button>' : '') +
                  '</footer>'
                : '');
        var h5Actions = webDetail ? '' :
            ((order || editableH5 || dCode === 2 || dCode === 3)
                ? '<div class="adh-actions">' +
                  (order ? '<button type="button" class="adh-order" data-ad-act="stats">查看订单统计与退款 <i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button>' : '') +
                  (editableH5 ? '<button type="button" data-ad-act="edit"><i class="fa-solid fa-pen" aria-hidden="true"></i> 编辑广告</button>' : '') +
                  (dCode === 2 || dCode === 3
                    ? '<button type="button"' + (dCode === 2 ? ' class="adh-pause"' : '') + ' data-ad-act="' + (dCode === 2 ? 'pause' : 'resume') + '"><i class="fa-solid ' + (dCode === 2 ? 'fa-pause' : 'fa-play') + '" aria-hidden="true"></i> ' + (dCode === 2 ? '暂停投放' : '恢复投放') + '</button>' : '') +
                  '</div>'
                : '') +
            '<div class="adh-rejection" id="adOpError" role="alert" tabindex="-1" hidden></div>';

        root.innerHTML =
            '<div class="ad-detail' + (webDetail ? ' adw-detail' : ' adh-detail') + '">' +
            headHtml + webBody +
            editFormHtml(ad, webDetail, { statusHint: aCode === 3 ? statusHint : '', isFeed: isFeedAd, order: order, aCode: aCode, dCode: dCode }) +
            webActions + h5Actions +
            (webDetail ? '' : '<div id="adDetailStatsAnchor"></div>') +
            '<div class="ad-detail-section ad-refund-panel" id="adRefundPanel" hidden>' +
            '<div class="ad-detail-section-hd">退款与进度</div>' +
            '<p class="ad-muted ad-refund-hint" id="adRefundHint"></p>' +
            '<p class="ad-muted ad-refund-hint">提交退款申请后，广告的投放和结算会受到限制，退款需审核处理。</p>' +
            '<div class="ad-field"><label for="adRefundReason">退款原因（4–200 字）</label>' +
            '<textarea id="adRefundReason" rows="3" minlength="4" maxlength="200"></textarea></div>' +
            '<div class="ad-step-actions">' +
            '<button type="button" class="btn btn-secondary" id="adRefundCancel">关闭</button>' +
            '<button type="button" class="btn btn-primary" id="adRefundSubmit">提交退款申请</button>' +
            '</div></div>' +
            '</div>';

        root.querySelectorAll('[data-ad-copy-link]').forEach(function (btn) {
            btn.onclick = function () {
                copyToClipboard(btn.getAttribute('data-ad-copy-link'), function (ok) {
                    toast(ok ? '链接已复制' : '复制失败，请手动选中链接复制');
                });
            };
        });
        /* 照线上 Web：点素材看大图（detail-media-dialog），右上「关闭」 */
        root.querySelectorAll('.adw-media-trigger').forEach(function (btn) {
            btn.onclick = function () {
                var url = btn.getAttribute('data-media');
                var isV = btn.getAttribute('data-kind') === 'video';
                var dlg = document.createElement('div');
                dlg.className = 'adw-media-dialog';
                dlg.setAttribute('role', 'dialog');
                dlg.setAttribute('aria-label', '广告素材预览');
                dlg.innerHTML = '<div class="adw-media-content"><button type="button" class="btn btn-secondary btn-sm" aria-label="关闭素材预览">关闭</button>' +
                    (isV ? '<video src="' + esc(url) + '" controls autoplay playsinline></video>' : '<img src="' + esc(url) + '" alt="广告素材大图">') + '</div>';
                var close = function () { dlg.remove(); document.removeEventListener('keydown', onKey); };
                var onKey = function (e) { if (e.key === 'Escape') close(); };
                dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });
                dlg.querySelector('button').onclick = close;
                document.addEventListener('keydown', onKey);
                document.body.appendChild(dlg);
                dlg.querySelector('button').focus();
            };
        });
        /* 照线上：「查看投放数据」（Web）在详情里展开；H5「查看订单统计与退款」在详情下方展开「统计与退款」 */
        function openStats() {
            var box = qs('#adDetailStats');
            if (!box) {
                box = document.createElement('div');
                box.id = 'adDetailStats';
                box.className = 'ad-detail-section';
                var anchor = qs('#adDetailStatsAnchor');
                if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(box, anchor);
                else root.appendChild(box);
            }
            box.innerHTML = webDetail ? detailStatsHtml(FLAdStore.getAd(id)) : h5ReportingHtml(FLAdStore.getAd(id));
            if (!webDetail) bindH5Reporting(box, id);
            try { box.scrollIntoView({ behavior: 'smooth', block: webDetail ? 'nearest' : 'start' }); } catch (eS) { /* ignore */ }
        }
        function showOpError(title, msg) {
            var el = qs('#adOpError');
            if (!el) { toast(msg); return; }
            el.innerHTML = webDetail ? esc(msg) : '<strong>' + esc(title) + '</strong><p>' + esc(msg) + '</p>';
            el.hidden = false;
            try { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'center' }); } catch (eF) { /* ignore */ }
        }
        /* 照线上：暂停 / 恢复不弹确认，成功后刷新详情；失败在详情里提示（H5「暂停投放失败」「恢复投放失败」） */
        function toggleDelivery(pausing) {
            var r = pausing ? FLAdService.pauseAd(id, '用户暂停') : FLAdService.resumeAd(id);
            if (r.ok) { initDetail({ id: id }); return; }
            showOpError(pausing ? '暂停投放失败' : '恢复投放失败', r.message || '请求失败，请重试');
        }
        function openRefundPanel() {
            var orderRow = FLAdStore.getOrders(UID()).filter(function (o) { return o.adId === id; })[0];
            if (!orderRow) { toast('无关联订单'); return; }
            var q = FLAdService.syncOrderRefundable(orderRow.id);
            if (!q.ok) { toast(q.message); return; }
            if (q.maxRefundNow <= 0) { toast('当前无可退金额'); return; }
            var panel = qs('#adRefundPanel');
            var hint = qs('#adRefundHint');
            if (hint) {
                /* 照线上 refundEstimateLead/Amount/Tail；预计扣除 = 按有效曝光已结算的金额（§13.5），手续费 0% */
                hint.innerHTML = '已消耗 ' + q.consumedDays + ' 天，剩余 ' + q.remainingDays + ' 天；预计退回 <b>' + q.maxRefundNow.toFixed(2) + ' USDT</b>' +
                    '，预计扣除 ' + (q.settledAmount != null ? q.settledAmount.toFixed(2) : '0.00') + ' USDT，手续费比例 ' + Math.round((q.feeRate || 0) * 100) + '%。最终金额以服务端审核及处理结果为准。';
            }
            if (panel) {
                panel.hidden = false;
                try { panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { /* ignore */ }
            }
            var reasonEl = qs('#adRefundReason');
            if (reasonEl) { reasonEl.value = ''; reasonEl.focus(); }
            panel && (panel._refundOrderId = orderRow.id);
        }
        qs('#adRefundCancel') && (qs('#adRefundCancel').onclick = function () {
            var panel = qs('#adRefundPanel');
            if (panel) panel.hidden = true;
        });
        qs('#adRefundSubmit') && (qs('#adRefundSubmit').onclick = function () {
            var panel = qs('#adRefundPanel');
            var orderId = panel && panel._refundOrderId;
            if (!orderId) {
                var ord = FLAdStore.getOrders(UID()).filter(function (o) { return o.adId === id; })[0];
                orderId = ord && ord.id;
            }
            if (!orderId) { toast('无关联订单'); return; }
            var reasonEl = qs('#adRefundReason');
            var reason = reasonEl ? String(reasonEl.value || '').trim() : '';
            if (!reason || reason.length < 4) { toast('请填写退款原因（4–200 字）'); return; }
            var r = FLAdService.requestRefund(orderId, reason);
            toast(r.ok ? '退款申请已提交，等待财务审核' : r.message);
            if (r.ok) initDetail({ id: id });
        });
        root.querySelectorAll('[data-ad-act]').forEach(function (btn) {
            btn.onclick = function () {
                var act = btn.getAttribute('data-ad-act');
                if (act === 'stats') openStats();
                else if (act === 'pause') toggleDelivery(true);
                else if (act === 'resume') toggleDelivery(false);
                else if (act === 'edit') toggleEditForm(btn);
                else if (act === 'refund') openRefundPanel();
                else if (act === 'pay') toast('原型：广告在支付成功后才生成，支付流程见「创建广告」第 5 步');
                else if (act === 'resubmit') {
                    var r = FLAdService.submitForReview(id);
                    if (r.ok) initDetail({ id: id });
                    else showOpError('重新提交审核失败', r.message);
                } else if (act === 'delete') {
                    if (!confirm('从我的广告列表删除这条广告？订单和投放记录仍会保留。')) return;
                    var d = FLAdService.deleteAdForUser(id);
                    if (d.ok) adGo('center');
                    else showOpError('删除失败', d.message || '删除失败');
                }
            };
        });
        bindEditForm(root, id, webDetail, {
            onSaved: function () { initDetail({ id: id }); },
            onToggle: function (open) {
                var footer = qs('#adDetailFooter');
                if (footer) footer.hidden = !!open;
                var edBtn = root.querySelector('[data-ad-act="edit"]');
                if (edBtn && !webDetail) edBtn.innerHTML = open ? '<i class="fa-solid fa-xmark" aria-hidden="true"></i> 收起编辑' : '<i class="fa-solid fa-pen" aria-hidden="true"></i> 编辑广告';
            }
        });
        function toggleEditForm() {
            var form = qs('#adEditForm');
            if (!form) return;
            var open = form.hidden;
            form.hidden = !open;
            var footer = qs('#adDetailFooter');
            if (footer) footer.hidden = open;
            var edBtn = root.querySelector('[data-ad-act="edit"]');
            if (edBtn && !webDetail) edBtn.innerHTML = open ? '<i class="fa-solid fa-xmark" aria-hidden="true"></i> 收起编辑' : '<i class="fa-solid fa-pen" aria-hidden="true"></i> 编辑广告';
            if (open) {
                try { form.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (eE) { /* ignore */ }
                var t0 = form.querySelector('#adEditTitle');
                if (t0) t0.focus({ preventScroll: true });
            }
        }
        /* 旧的页面底部按钮条（原型原有）不再使用：按钮照线上放在详情内容里 */
        var detailView = document.querySelector('.ad-set-view[data-ad-view="detail"]');
        var opsBar = (detailView && (detailView.querySelector('.ad-detail-ops') || detailView.querySelector('.ad-set-actions'))) ||
            qs('.ad-detail-ops') || qs('.ad-set-actions');
        if (opsBar) { opsBar.hidden = true; opsBar.style.display = 'none'; }
    }

    function resolveNoticeAdId(n) {
        if (!n) return '';
        if (n.adId) return n.adId;
        if (n.orderId && FLAdStore.getOrders) {
            var ord = FLAdStore.getOrders(UID()).filter(function (o) { return o.id === n.orderId; })[0];
            if (ord && ord.adId) return ord.adId;
        }
        return '';
    }

    function noticeTargetAd(n) {
        var adId = resolveNoticeAdId(n);
        if (!adId) return { adId: '', ad: null, state: 'none' };
        var ad = FLAdStore.getAd(adId);
        if (!ad) return { adId: adId, ad: null, state: 'missing' };
        if (ad.userDeleted) return { adId: adId, ad: ad, state: 'deleted' };
        return { adId: adId, ad: ad, state: 'ok' };
    }

    function ensureNoticeReadAllBtn() {
        var btn = qs('#adNoticeReadAll');
        if (btn) return btn;
        var ssh = document.querySelector('.ad-set-view[data-ad-view="notices"] .ssh');
        if (ssh) {
            btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn btn-secondary ad-notice-read-all';
            btn.id = 'adNoticeReadAll';
            btn.textContent = '全部已读';
            btn.hidden = true;
            ssh.appendChild(btn);
            return btn;
        }
        var noticesView = document.querySelector('.ad-set-view[data-ad-view="notices"]');
        var mount = qs('#adNoticeList');
        if (!noticesView || !mount) return null;
        var bar = noticesView.querySelector('.ad-notice-toolbar');
        if (!bar) {
            bar = document.createElement('div');
            bar.className = 'ad-notice-toolbar';
            noticesView.insertBefore(bar, mount);
        }
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-secondary ad-notice-read-all';
        btn.id = 'adNoticeReadAll';
        btn.textContent = '全部已读';
        btn.hidden = true;
        bar.appendChild(btn);
        return btn;
    }

    function bindNoticeReadAll(unreadCount) {
        var btn = ensureNoticeReadAllBtn();
        if (!btn) return;
        var hasUnread = unreadCount > 0;
        btn.hidden = !hasUnread;
        btn.disabled = !hasUnread;
        btn.onclick = function (e) {
            if (e) {
                e.preventDefault();
                e.stopPropagation();
            }
            if (!hasUnread) return;
            var res = FLAdService.markAllNoticesRead
                ? FLAdService.markAllNoticesRead(UID())
                : { ok: false };
            if (res && res.ok === false) {
                toast((res && res.message) || '全部已读失败');
                return;
            }
            var marked = (res && res.data && res.data.marked) || unreadCount;
            toast(marked ? ('已将 ' + marked + ' 条通知标为已读') : '没有未读通知');
            try { syncNoticeNav(FLAdStore.accountSummary(UID())); } catch (e2) { /* ignore */ }
            initNotices();
        };
    }

    function initNotices() {
        var mount = qs('#adNoticeList');
        if (!mount) return;
        var list = (FLAdStore.getNotices ? FLAdStore.getNotices(UID()) : []).slice();
        list.sort(function (a, b) {
            return String(b && b.at || '').localeCompare(String(a && a.at || ''));
        });
        var unreadCount = list.filter(function (n) { return n && !n.read; }).length;
        try { syncNoticeNav(FLAdStore.accountSummary(UID())); } catch (e) { /* ignore */ }
        bindNoticeReadAll(unreadCount);
        if (!list.length) {
            mount.innerHTML = '<div class="ad-center-empty">暂无通知</div>';
            return;
        }
        mount.innerHTML = list.map(function (n) {
            var target = noticeTargetAd(n);
            var dead = target.state === 'missing' || target.state === 'deleted';
            var sub = esc(n.body) + ' · ' + esc((n.at || '').slice(0, 16).replace('T', ' '));
            if (dead) sub += target.state === 'deleted' ? ' · 广告已从列表删除' : ' · 关联广告不可用';
            return '<div class="ad-row' + (dead ? ' is-muted' : '') + (n.read ? '' : ' is-unread') + '" data-nt="' + esc(n.id) + '" data-ad-target="' + esc(target.adId) + '" data-ad-state="' + esc(target.state) + '" style="cursor:pointer">' +
                '<div class="meta"><div class="t">' + esc(n.title) + (n.read ? '' : ' <span class="ad-notice-unread">未读</span>') + '</div>' +
                '<div class="s">' + sub + '</div></div></div>';
        }).join('');
        mount.querySelectorAll('[data-nt]').forEach(function (row) {
            row.onclick = function () {
                var ntId = row.getAttribute('data-nt');
                FLAdService.markNoticeRead(ntId);
                try { syncNoticeNav(FLAdStore.accountSummary(UID())); } catch (e2) { /* ignore */ }
                var n = list.filter(function (x) { return x.id === ntId; })[0];
                var target = noticeTargetAd(n);
                /* 有关联广告 → 进广告详情（非订单详情）；订单仅作兜底解析 adId */
                if (target.state === 'ok') {
                    adGo('detail', { id: target.adId });
                    return;
                }
                if (target.state === 'deleted') {
                    toast('该广告已从你的列表删除，后台订单与记录仍留档');
                } else if (target.state === 'missing') {
                    toast('关联广告不存在或已不可用');
                } else {
                    toast('该通知无可跳转的广告详情');
                }
                initNotices();
            };
        });
    }

    /** 落地展示：5 个新文案 + 主播 / 网页（§11.3） */
    /** 详情「投放信息」：站内落地显示推广的创作者 / 商品（外链显示落地地址），2026-12-24 */
    function landingTargetRow(ad) {
        var L = global.FLAdLanding;
        if (!L || !ad || ad.landingType === 'external') return '';
        if (ad.landingType === 'product') {
            var p = L.findProduct ? L.findProduct(ad.landingProductId) : null;
            var pc = L.creatorOfAd(ad);
            var txt = (p ? '《' + p.title + '》' : (ad.landingProductId || '—')) + (pc ? ' · ' + pc.name : '');
            return '<div><dt>推广商品</dt><dd>' + esc(txt) + '</dd></div>';
        }
        var c = L.creatorOfAd(ad);
        return c ? '<div><dt>推广创作者</dt><dd>' + esc(c.name + ' · @' + c.handle) + '</dd></div>' : '';
    }

    function landingSummary(ad) {
        var L = global.FLAdLanding;
        if (!L) return ad.landingType || '—';
        var label = L.landingLabel(ad);
        if (ad.landingType === 'product') {
            var p = L.findProduct ? L.findProduct(ad.landingProductId) : null;
            var pc = L.creatorOfAd(ad);
            return label + (p ? '《' + p.title + '》' : (ad.landingProductId ? ' ' + ad.landingProductId : '')) + (pc ? ' · ' + pc.name : '');
        }
        if (L.isInAppLanding(ad)) {
            var c = L.creatorOfAd(ad);
            return label + (c ? ' · ' + c.name : '');
        }
        if (ad.landingType === 'external' && ad.landingUrl) return label + ' · ' + ad.landingUrl;
        return label;
    }

    /**
     * 详情内「投放数据」（照线上 detail-stats：有效曝光人数、目标有效曝光人数、已结算消耗），
     * 下面按落地加 v1.6 的列（§13.3、§13.4）。
     */
    function detailStatsHtml(ad) {
        if (!ad) return '';
        var s = ad.stats || {};
        var used = Math.max(Number(s.effectiveImpressions) || 0, (FLAdService.effectiveImpressionCount && FLAdService.effectiveImpressionCount(ad.id)) || 0);
        var quota = ad.effectiveImpressions || 0;
        var ord = ad.orderId ? (FLAdStore.load().orders || []).filter(function (o) { return o.id === ad.orderId; })[0] : null;
        if (!ord) ord = (FLAdStore.load().orders || []).filter(function (o) { return o.adId === ad.id; })[0];
        if (!quota && ord) quota = ord.effectiveImpressions || 0;
        var q = null;
        try { if (ord) q = FLAdService.computeRefundQuote(ord, ad); } catch (eq) { q = null; }
        var settled = q && q.ok ? q.settledAmount : null;
        var L = global.FLAdLanding;
        var lv = L ? L.landingValue(ad) : (ad.landingType || 'external');
        var clicks = Number(s.clicks) || 0;
        var rows = [
            ['有效曝光人数', used],
            ['目标有效曝光人数', quota || '—'],
            ['已结算消耗', settled == null ? '待结算' : settled.toFixed(2) + ' USDT']
        ];
        var extra = [['点击', clicks], ['点击率', used ? Math.min(100, clicks / used * 100).toFixed(2) + '%' : '—']];
        if (lv === 'product') {
            var amt = Number(s.purchaseAmount) || 0;
            extra = extra.concat([['半屏打开', s.landings || clicks], ['购买', s.purchases || 0], ['成交金额', amt.toFixed(2) + ' USDT'],
                ['回报率', settled ? (amt / settled * 100).toFixed(0) + '%' : '—']]);
        } else if (lv === 'creator_card') {
            extra = extra.concat([['卡片打开', clicks], ['关注', s.follows || 0], ['订阅', s.subscribes || 0], ['进入主页', s.cardHomes || 0]]);
        } else if (lv === 'live') {
            extra = extra.concat([['进房', s.landings || 0], ['关注', s.follows || 0], ['订阅', s.subscribes || 0]]);
        } else if (lv === 'external') {
            extra = extra.concat([['外链打开', clicks]]);
        } else {
            extra = extra.concat([['落地到达', s.landings || 0], ['关注', s.follows || 0], ['订阅', s.subscribes || 0]]);
        }
        function kv(list) {
            return list.map(function (r) { return '<div><span>' + esc(r[0]) + '</span><strong>' + esc(String(r[1])) + '</strong></div>'; }).join('');
        }
        var foot = lv === 'external' ? '站外效果请在你自己的统计里按 utm_campaign 查看。'
            : lv === 'product' ? '回报率 = 成交金额 ÷ 已结算消耗；成交金额按归因到这条广告的订单计，平台抽成不在这里展示。' : '';
        return '<div class="ad-detail-section-hd">投放数据</div>' +
            (ord ? '<p class="ad-detail-order-meta">订单号 ' + esc(ord.id) + '</p>' : '') +
            '<div class="ad-detail-kv">' + kv(rows) + '</div>' +
            '<div class="ad-detail-section-hd ad-detail-sub-hd">按落地<span class="ad-proto-tag">v1.6 新增</span></div>' +
            '<div class="ad-detail-kv">' + kv(extra) + '</div>' +
            '<p class="ad-muted ad-detail-stats-note">有效曝光：同一观众在本广告位露出 50% 以上、持续 1 秒以上才算，全周期只计 1 次。' + foot + '数据为原型模拟。</p>';
    }

    /** 照线上 H5 AdReporting：统计与退款（订单统计、试算提前退款、退款记录） */
    function h5ReportingHtml(ad) {
        if (!ad) return '';
        var ord = (FLAdStore.load().orders || []).filter(function (o) { return o.adId === ad.id; })[0];
        var s = ad.stats || {};
        var used = Math.max(Number(s.effectiveImpressions) || 0, (FLAdService.effectiveImpressionCount && FLAdService.effectiveImpressionCount(ad.id)) || 0);
        var quota = ad.effectiveImpressions || (ord && ord.effectiveImpressions) || 0;
        var q = null;
        try { if (ord) q = FLAdService.computeRefundQuote(ord, ad); } catch (eq) { q = null; }
        var tickets = FLAdStore.load().refunds || [];
        var mine = tickets.filter(function (t) { return ord && t.orderId === ord.id; });
        var rfMap = { pending: '待审核', approved: '已通过', rejected: '已驳回', processing: '处理中', done: '已退款' };
        var landing = detailStatsHtml(ad);
        var landingPart = landing.slice(landing.indexOf('<div class="ad-detail-section-hd ad-detail-sub-hd">'));
        return '<div class="ad-detail-section-hd">统计与退款</div>' +
            (ord ? '<div class="ad-h5-report-order"><strong>' + esc(ad.title || ad.name) + '</strong><small>' + esc(ord.id) + '</small></div>' : '') +
            '<div class="ad-detail-kv">' +
            '<div><span>有效曝光人数</span><strong>' + used + ' / ' + (quota || '—') + '</strong></div>' +
            '<div><span>订单已结算</span><strong>' + (q && q.ok ? q.settledAmount.toFixed(2) : '—') + ' USDT</strong></div>' +
            '</div>' +
            '<button type="button" class="btn btn-secondary btn-sm" data-h5-quote style="margin-top:10px"><i class="fa-solid fa-calculator"></i> 试算提前退款</button>' +
            '<div data-h5-quote-box hidden></div>' +
            landingPart +
            '<div class="ad-detail-section-hd ad-detail-sub-hd">退款记录</div>' +
            (mine.length
                ? mine.map(function (t) { return '<p class="ad-detail-order-meta">' + esc(t.orderId) + ' · <b>' + t.amount + ' USDT</b> · ' + esc(rfMap[t.status] || t.status) + (t.reviewNote ? ' · 原因 · ' + esc(t.reviewNote) : '') + '</p>'; }).join('')
                : '<p class="ad-detail-order-meta">暂无退款记录</p>');
    }

    function bindH5Reporting(box, id) {
        var btn = box.querySelector('[data-h5-quote]');
        var qb = box.querySelector('[data-h5-quote-box]');
        if (!btn || !qb) return;
        btn.onclick = function () {
            var ad = FLAdStore.getAd(id);
            var ord = (FLAdStore.load().orders || []).filter(function (o) { return o.adId === id; })[0];
            if (!ord) { toast('无关联订单'); return; }
            if (ad.deliveryStatus === 'delivering' || ad.deliveryStatus === 'active') {
                qb.hidden = false;
                qb.innerHTML = '<div class="ad-detail-alert is-danger" style="margin-top:10px"><i class="fa-solid fa-circle-exclamation"></i><div><strong>退款试算失败</strong><p>投放中的广告请先暂停投放，再申请退款。</p></div></div>';
                return;
            }
            var q = FLAdService.syncOrderRefundable(ord.id);
            if (!q.ok) { qb.hidden = false; qb.innerHTML = '<div class="ad-detail-alert is-danger" style="margin-top:10px"><i class="fa-solid fa-circle-exclamation"></i><div><strong>退款试算失败</strong><p>' + esc(q.message) + '</p></div></div>'; return; }
            btn.innerHTML = '<i class="fa-solid fa-calculator"></i> 重新试算退款';
            qb.hidden = false;
            qb.innerHTML = '<div class="ad-h5-refund-form">' +
                '<p>预计退款 ' + q.maxRefundNow.toFixed(2) + ' USDT · 预计扣除 ' + q.settledAmount.toFixed(2) + ' USDT</p>' +
                '<p>已用 / 剩余天数 ' + q.consumedDays + ' / ' + q.remainingDays + ' · 手续费 ' + Math.round((q.feeRate || 0) * 100) + '%</p>' +
                '<label>退款原因<textarea data-h5-reason rows="3" minlength="4" maxlength="200" placeholder="请输入退款原因（至少 4 个字）"></textarea></label>' +
                '<button type="button" class="btn btn-primary" data-h5-submit disabled>确认申请退款</button></div>';
            var ta = qb.querySelector('[data-h5-reason]');
            var sb = qb.querySelector('[data-h5-submit]');
            ta.oninput = function () { sb.disabled = String(ta.value || '').trim().length < 4; };
            sb.onclick = function () {
                var r = FLAdService.requestRefund(ord.id, String(ta.value || '').trim());
                toast(r.ok ? '退款申请已提交，等待审核' : r.message);
                if (r.ok) initDetail({ id: id });
            };
        };
    }

    function initStats(params) {
        params = params || {};
        var id = params.id || new URLSearchParams(location.search).get('id');
        var ad = id && FLAdStore.getAd(id);
        if (!ad) return;
        var note = qs('#adStatsNote');
        var used = (ad.stats && ad.stats.effectiveImpressions) ||
            (FLAdService.effectiveImpressionCount && FLAdService.effectiveImpressionCount(ad.id)) || 0;
        var quota = ad.effectiveImpressions || 0;
        if (note) {
            note.textContent = '有效曝光 ' + used + ' / ' + (quota || '—') +
                '（同一观众在本广告位露出 50% 以上、持续 1 秒以上才算，全周期只计 1 次）。数据为原型模拟。';
        }
        var s = ad.stats || {};
        /* v1.6 §13.3：点击率 = 点击 ÷ 有效曝光；消耗 = 按有效曝光已结算的金额 */
        var effUsed = Math.max(used, Number(s.effectiveImpressions) || 0);
        var denom = effUsed || s.impressions || 0;
        var ctr = denom ? (Math.min(100, s.clicks / denom * 100)).toFixed(2) + '%' : '0%';
        var quote = null;
        try {
            var ord = ad.orderId && (FLAdStore.load().orders || []).filter(function (o) { return o.id === ad.orderId; })[0];
            if (ord) quote = FLAdService.computeRefundQuote(ord, ad);
        } catch (eq) { quote = null; }
        var settled = quote && quote.ok ? quote.settledAmount : (ad.source === 'platform' ? 0 : (ad.priceUsdt || s.spend || 0));
        var vals = { stDImp: quota ? (String(effUsed) + ' / ' + String(quota)) : (s.impressions || 0), stDClk: s.clicks || 0, stDCtr: ctr,
            stDSpend: ad.source === 'platform' ? '平台自营' : (Number(settled).toFixed(2) + ' USDT') };
        Object.keys(vals).forEach(function (elId) {
            var el = qs('#' + elId);
            if (el) el.textContent = String(vals[elId]);
        });
        var impEl = qs('#stDImp');
        var impLbl = impEl && impEl.parentNode && impEl.parentNode.querySelector('.l, .ad-stat-label');
        if (impLbl) impLbl.textContent = quota ? '有效曝光（已用 / 套餐）' : '曝光';
        /* §13.4：按落地显示相关的列，不合并成一个「转化」数 */
        var L = global.FLAdLanding;
        var lv = L ? L.landingValue(ad) : (ad.landingType || 'external');
        var cards;
        if (lv === 'product') {
            var amt = Number(s.purchaseAmount) || 0;
            cards = [['半屏打开', s.clicks || 0], ['购买', s.purchases || 0], ['成交金额', amt.toFixed(2) + ' USDT'],
                ['回报率', settled > 0 ? (amt / settled * 100).toFixed(0) + '%' : '—']];
        } else if (lv === 'creator_card') {
            cards = [['卡片打开', s.clicks || 0], ['关注', s.follows || 0], ['订阅', s.subscribes || 0], ['进入主页', s.cardHomes || 0]];
        } else if (lv === 'live') {
            cards = [['进房', s.landings || 0], ['关注', s.follows || 0], ['订阅', s.subscribes || 0]];
        } else if (lv === 'external') {
            cards = [['外链打开', s.clicks || 0]];
        } else {
            cards = [['落地到达', s.landings || 0], ['关注', s.follows || 0], ['订阅', s.subscribes || 0]];
        }
        var tplVal = qs('#stDClk');
        var tpl = tplVal && tplVal.parentNode;
        if (tpl && tpl.parentNode) {
            Array.prototype.forEach.call(document.querySelectorAll('[data-ad-stat-inapp]'), function (el) { el.parentNode.removeChild(el); });
            cards.forEach(function (c) {
                var node = tpl.cloneNode(true);
                node.setAttribute('data-ad-stat-inapp', '1');
                var v = node.querySelector('#stDClk');
                v.removeAttribute('id');
                v.textContent = String(c[1]);
                var lb = node.querySelector('.l, .ad-stat-label');
                if (lb) lb.textContent = c[0];
                tpl.parentNode.appendChild(node);
            });
        }
        var extNote = qs('#adStatsExtNote');
        if (extNote) {
            extNote.hidden = lv !== 'external' && lv !== 'product';
            extNote.textContent = lv === 'product'
                ? '回报率 = 成交金额 ÷ 已结算广告费。成交金额按归因到这条广告的订单计，平台抽成不在这里展示。'
                : '站外效果请在你自己的统计里按 utm_campaign 查看';
        }
    }

    function bootView(view, params) {
        params = params || {};
        try { syncNoticeNav(FLAdStore.accountSummary(UID())); } catch (e) { /* ignore */ }
        if (view === 'center') { renderCenter(); bindFilters(); }
        else if (view === 'apply') initApply();
        else if (view === 'wallet') initWallet();
        else if (view === 'create') mountCreateWizard();
        else if (view === 'detail') initDetail(params);
        else if (view === 'stats') initStats(params);
        else if (view === 'notices') initNotices();
    }

    function boot() {
        if (global.FLAdSettings && FLAdSettings.isSettingsAdPage()) return;
        var mode = document.body.getAttribute('data-ad-page');
        bootView(mode === 'center' ? 'center' : mode, {});
        if (mode === 'center') bindFilters();
    }

    function bindGlobalClicks() {
        if (document.documentElement.getAttribute('data-fl-ad-clicks') === '1') return;
        document.documentElement.setAttribute('data-fl-ad-clicks', '1');
        document.addEventListener('click', function (e) {
            var t = e.target && e.target.closest ? e.target.closest('#adBtnCreate, #adBtnResetAdvertiser, [data-ad-go], [data-ad-filter], #adPromoApplyBtn') : null;
            if (!t) return;
            if (t.id === 'adBtnResetAdvertiser') {
                e.preventDefault();
                resetAdvertiserForDemo();
                return;
            }
            if (t.id === 'adBtnCreate') {
                e.preventDefault();
                tryCreate();
                return;
            }
            if (t.id === 'adPromoApplyBtn' || t.getAttribute('data-ad-go')) {
                e.preventDefault();
                adGo(t.getAttribute('data-ad-go') || 'apply');
                return;
            }
            if (t.hasAttribute('data-ad-filter')) {
                document.querySelectorAll('[data-ad-filter]').forEach(function (b) { b.classList.remove('on'); });
                t.classList.add('on');
                renderList('adListMount', t.getAttribute('data-ad-filter') || '');
            }
        });
    }

    if (!document.documentElement.getAttribute('data-fl-ad-store-listen')) {
        document.documentElement.setAttribute('data-fl-ad-store-listen', '1');
        window.addEventListener('fl-ad-store-changed', function () {
            var centerView = document.querySelector('.ad-set-view[data-ad-view="center"].on');
            var listPanel = document.getElementById('adCenterListPanel');
            var listMount = document.getElementById('adListMount');
            /* 仅广告中心可见时刷新列表，避免创编支付中途被 heal/purge 清掉 */
            if (!centerView || !listMount || !listPanel || listPanel.hidden) return;
            var onFilter = document.querySelector('[data-ad-filter].on');
            try {
                renderList('adListMount', onFilter ? (onFilter.getAttribute('data-ad-filter') || '') : '');
                var sum = FLAdStore.accountSummary(UID());
                if (isApprovedAdvertiser(sum.advertiserStatus)) {
                    var pendingEl = document.getElementById('adPending');
                    if (pendingEl) pendingEl.textContent = String(sum.pendingAudit || 0);
                }
            } catch (e) { /* ignore */ }
        });
        /* 切换登录账号后重绑广告中心，避免串到上一账号数据 */
        window.addEventListener('goodfans-auth-change', function () {
            try {
                if (FLUserRegistry && FLUserRegistry.ensureTest01Account) FLUserRegistry.ensureTest01Account();
                if (FLAdStore && FLAdStore.load) FLAdStore.load();
                if (document.getElementById('settingsAdPanel') ||
                    document.body.getAttribute('data-ad-shell') === 'settings' ||
                    document.querySelector('.ad-set-view.on')) {
                    renderCenter();
                }
            } catch (eAuth) { /* ignore */ }
        });
    }

    global.FLAdUser = {
        toast: toast,
        renderCenter: renderCenter,
        bootView: bootView,
        adGo: adGo,
        tryCreate: tryCreate,
        currentUid: UID,
        resetAdvertiser: resetAdvertiserForDemo
    };
    bindGlobalClicks();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})(window);
