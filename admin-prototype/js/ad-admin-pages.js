/**
 * 广告管理后台 · 各页渲染与交互（原型）
 */
(function () {
    if (!window.FLAdStore) return;
    var page = document.body.getAttribute('data-admin-page') || '';
    var pagers = {};

    function esc(s) {
        return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    }

    /** 上架/内容审核展示（与退款审核分离） */
    function contentAuditTag(ad) {
        var key = FLAdStore.contentAuditKey ? FLAdStore.contentAuditKey(ad) : (ad && ad.auditStatus);
        if (!key || key === 'none' || key === 'draft' || key === 'revoked') {
            return '<span class="ad-tag-audit mute">—</span>';
        }
        var map = { pending_review: 'warn', rejected: 'bad', approved: 'ok' };
        var cls = map[key] || 'mute';
        var label = (FLAdStore.AUDIT_STATUS && FLAdStore.AUDIT_STATUS[key]) || key;
        return '<span class="ad-tag-audit ' + cls + '">' + esc(label) + '</span>';
    }

    function latestRefundForAd(adId) {
        var list = (FLAdStore.getRefunds() || []).filter(function (r) { return r && r.adId === adId; });
        if (!list.length) return null;
        list.sort(function (a, b) {
            return String(b.createdAt || b.at || '').localeCompare(String(a.createdAt || a.at || ''));
        });
        return list[0];
    }

    /** 退款审核（独立于上架审核） */
    function refundAuditTag(ad) {
        var rf = latestRefundForAd(ad && ad.id);
        if (!rf) return '<span class="ad-tag-audit mute">—</span>';
        var map = FLAdStore.REFUND_AUDIT_STATUS || {};
        var label = map[rf.status] || REFUND_STATUS[rf.status] || rf.status || '—';
        var cls = rf.status === 'approved' || rf.status === 'done' ? 'ok'
            : rf.status === 'rejected' ? 'bad'
                : rf.status === 'pending' || rf.status === 'processing' ? 'warn' : 'mute';
        return '<span class="ad-tag-audit ' + cls + '" title="退款单 ' + esc(rf.id) + '">' + esc(label) + '</span>';
    }

    function auditTag(s) {
        /* 兼容旧调用：按裸状态码渲染上架审核 */
        return contentAuditTag({ auditStatus: s, deliveryStatus: 'pending_start' });
    }

    function delTag(s) {
        var label = FLAdStore.DELIVERY_STATUS[s] || s;
        var delivering = s === 'delivering' || s === 'active';
        var cls = delivering ? '' : s === 'paused' || s === 'removed' ? 'warn' : 'mute';
        return '<span class="ad-tag-del ' + cls + '">' + esc(label) + '</span>';
    }

    function payTag(s) {
        var label = FLAdStore.PAY_STATUS[s] || s || '—';
        var cls = s === 'paid' ? 'ok' : s === 'unpaid' ? 'warn' : 'mute';
        return '<span class="ad-tag-audit ' + (cls === 'ok' ? 'ok' : cls === 'warn' ? '' : 'mute') + '">' + esc(label) + '</span>';
    }

    var FINANCE_TYPE = {
        recharge: '充值',
        freeze: '冻结',
        unfreeze: '解冻',
        spend: '消耗',
        refund: '退款',
        pay: '支付',
        adjust: '调账'
    };
    var FINANCE_STATUS = {
        success: '成功',
        pending: '处理中',
        processing: '处理中',
        failed: '失败',
        cancelled: '已取消'
    };

    function financeTypeLabel(t) {
        return FINANCE_TYPE[t] || t || '—';
    }

    function financeStatusLabel(s) {
        return FINANCE_STATUS[s] || s || '—';
    }

    function financeStatusTag(s) {
        var cls = s === 'success' ? 'ant-tag-green' : (s === 'failed' ? 'ant-tag-red' : (s === 'pending' ? 'ant-tag-orange' : ''));
        return '<span class="ant-tag ' + cls + '">' + esc(financeStatusLabel(s)) + '</span>';
    }

    function fmtRange(startAt, endAt) {
        function f(iso) {
            if (!iso) return '—';
            return String(iso).slice(0, 16).replace('T', ' ');
        }
        if (!startAt && !endAt) return '—';
        return f(startAt) + ' ~ ' + f(endAt);
    }

    function resolveAdOrder(ad) {
        if (!ad) return null;
        var list = (FLAdStore.getOrders() || []).filter(function (o) { return o.adId === ad.id; });
        if (!list.length) return null;
        if (ad.orderId) {
            var byId = list.filter(function (o) { return o.id === ad.orderId; })[0];
            if (byId) return byId;
        }
        var paid = list.filter(function (o) {
            return o.payStatus === 'paid' || o.payStatus === 'partial_refunded';
        })[0];
        if (paid) return paid;
        var open = list.filter(function (o) {
            return o.payStatus === 'unpaid' || o.payStatus === 'failed' || o.payStatus === 'processing';
        })[0];
        return open || list[0];
    }

    function packageLabel(ad, order) {
        var name = (ad && ad.packageName) || (order && order.packageName) || '';
        var price = ad && ad.priceUsdt != null ? ad.priceUsdt
            : (order && order.priceSnapshot != null ? order.priceSnapshot : null);
        if (!name && price == null) return '—';
        if (name && price != null) return name + ' · ' + price + ' USDT';
        return name || (price + ' USDT');
    }

    function materialSrc(ad) {
        if (window.FLAdService && FLAdService.materialUrlByRole && ad && ad.slotCode === 'home_banner') {
            var web = FLAdService.materialUrlByRole(ad, 'web_banner');
            if (web) return web;
        }
        var mats = (ad && ad.materials) || [];
        var i;
        for (i = 0; i < mats.length; i++) {
            if (!mats[i] || !mats[i].url) continue;
            if (mats[i].role === 'h5_chip' || mats[i].role === 'h5_popup') continue;
            return mats[i].url;
        }
        return (ad && ad.materialUrl) || '';
    }

    function bannerMaterialsHtml(ad) {
        var roles = [
            { role: 'web_banner', label: 'Web 横幅', spec: '2400×300' },
            { role: 'h5_chip', label: 'H5 图章', spec: '168×84' },
            { role: 'h5_popup', label: 'H5 弹框', spec: '840×1120' }
        ];
        return '<div style="display:flex;gap:8px;flex-wrap:wrap">' + roles.map(function (spec) {
            var mat = null;
            ((ad && ad.materials) || []).forEach(function (m, idx) {
                var role = m && m.role;
                if (!role && idx === 0) role = 'web_banner';
                if (role === spec.role) mat = m;
            });
            var url = mat && mat.url ? mat.url : '';
            var size = mat && mat.width ? (mat.width + '×' + mat.height) : '未上传';
            return '<div style="width:140px"><div style="font-size:12px;margin-bottom:4px">' + esc(spec.label) + ' · ' + esc(spec.spec) + '</div>' +
                (url
                    ? '<img class="ad-zoomable" src="' + esc(url) + '" alt="' + esc(spec.label) + '" style="width:140px;height:78px;object-fit:contain;background:#f5f5f5;border-radius:6px">'
                    : '<div style="width:140px;height:78px;background:#fafafa;border:1px dashed #ddd;border-radius:6px"></div>') +
                '<div style="font-size:11px;color:rgba(0,0,0,.45);margin-top:4px">' + esc(size) + '</div></div>';
        }).join('') + '</div>';
    }

    /* 2026-12-24：后台「打开外部网页」改叫「打开网页」——平台活动页可能是站内页，也可能是站外页 */
    var ADMIN_LIVE_NOTE = '已选「直播间内推广」：不可投放主播主页类落地（进入主播主页、主播主页 · 自动弹出订阅），也不支持进入直播间、数字商品。';
    /* 后台运营创编按线上叫「主播主页」（方案 §5.1），用户端叫「创作者」 */
    var ADMIN_OPT_LABEL = { external: '打开网页', creator: '进入主播主页', creator_subscribe: '主播主页 · 自动弹出订阅' };
    function adminOptLabel(o) {
        return o ? (ADMIN_OPT_LABEL[o.value] || o.label) : '';
    }

    /** 落地 5 个新文案（docs/ad-source-landing-spec.md §11.3） */
    function landingLabel(ad) {
        if (ad && (ad.landingType || 'external') === 'external') return '打开网页';
        if (window.FLAdLanding) {
            var v = FLAdLanding.landingValue ? FLAdLanding.landingValue(ad) : '';
            return ADMIN_OPT_LABEL[v] || FLAdLanding.landingLabel(ad);
        }
        if (ad.landingType === 'creator' || ad.landingType === 'live') return '主播主页';
        if (ad.landingType === 'external') return '打开网页';
        return ad.landingType || '—';
    }

    /** 落地地址：外链显示原始链接；主播类显示主播与 UID */
    function landingTarget(ad) {
        var L = window.FLAdLanding;
        if (L && L.isInAppLanding(ad)) {
            var c = L.creatorOfAd(ad);
            if (c) return c.name + '（主播用户 UID ' + c.id + '）';
        }
        return ad.landingUrl || ad.landingCreatorId || '—';
    }

    /** 详情：外链的「点击实际打开（示例）」；站内落地按位置的小表（§6.5、§13.3） */
    function landingDetailExtraHtml(ad) {
        var L = window.FLAdLanding;
        if (!L) return '';
        var html = '';
        var poses = L.placementsOfSlot(ad.slotCode);
        var st = L.statsOf(ad);
        var rows = poses.map(function (pos) {
            var r = st.byPos[pos] || {};
            var inApp = L.isInAppLanding(ad);
            return '<tr><td>' + esc(L.PLACEMENTS[pos] || pos) + ' <span style="color:rgba(0,0,0,.45)">' + esc(pos) + '</span></td>' +
                '<td>' + esc(String(r.clicks || 0)) + '</td>' +
                '<td>' + (inApp ? esc(String(r.landings || 0)) : '—') + '</td>' +
                '<td>' + (inApp ? esc(String(r.follows || 0)) : '—') + '</td>' +
                '<td>' + (inApp ? esc(String(r.subscribes || 0)) : '—') + '</td>' +
                '<td>' + (ad.landingType === 'product' ? esc(String(r.purchases || 0)) : '—') + '</td></tr>';
        }).join('');
        /* 批次合计（§11.4）：后台多选批量创建的同批广告 */
        var batchHtml = '';
        if (ad.batchId) {
            var mates = FLAdStore.getAds().filter(function (x) { return x.batchId === ad.batchId; });
            var sum = mates.reduce(function (acc, x) {
                var s2 = L.statsOf(x);
                acc.clicks += Number((x.stats && x.stats.clicks) || 0); acc.landings += s2.landings; acc.follows += s2.follows; acc.subscribes += s2.subscribes; acc.purchases += s2.purchases;
                return acc;
            }, { clicks: 0, landings: 0, follows: 0, subscribes: 0, purchases: 0 });
            batchHtml = '<div style="margin-top:6px;color:rgba(0,0,0,.65)">批次 <code>' + esc(ad.batchId) + '</code> 共 ' + mates.length + ' 条合计：点击 ' + sum.clicks +
                ' · 落地到达 ' + sum.landings + ' · 关注 ' + sum.follows + ' · 订阅 ' + sum.subscribes + ' · 购买 ' + sum.purchases + '</div>';
        }
        html += '<div style="grid-column:1/-1"><dt>按位置</dt><dd>' +
            '<table class="ad-pos-table"><thead><tr><th>位置</th><th>点击</th><th>落地到达</th><th>关注</th><th>订阅</th><th>购买</th></tr></thead><tbody>' + rows + '</tbody></table>' + batchHtml +
            (L.isInAppLanding(ad) ? '' : '<div style="color:rgba(0,0,0,.45);margin-top:4px">外链广告不统计站外转化，广告主按 utm_campaign 在自己的统计里查看。</div>') +
            '</dd></div>';
        return html;
    }

    var REFUND_STATUS = {
        pending: '待审核',
        approved: '已通过',
        rejected: '已驳回',
        processing: '退款处理中',
        done: '已退款'
    };

    function refundTag(s) {
        var label = REFUND_STATUS[s] || s || '—';
        var cls = s === 'approved' || s === 'done' ? 'ok' : s === 'rejected' ? 'bad' : s === 'pending' ? 'warn' : 'mute';
        return '<span class="ad-tag-audit ' + cls + '">' + esc(label) + '</span>';
    }

    function pagerMountId(tbodyId) {
        var map = {
            adTableBody: 'adTablePager',
            adReviewBody: 'adReviewPager',
            adSlotsBody: 'adSlotsPager',
            adPkgBody: 'adPkgPager',
            adAdvBody: 'adAdvPager',
            adFinBody: 'adFinPager',
            adOrdBody: 'adOrdPager',
            adRfBody: 'adRfPager',
            adRcBody: 'adRcPager',
            adStatsBody: 'adStatsPager',
            adRiskBody: 'adRiskPager'
        };
        return map[tbodyId] || tbodyId.replace('Body', 'Pager');
    }

    function getPager(tbodyId, refresh) {
        if (!window.AdminPager) return null;
        if (pagers[tbodyId]) return pagers[tbodyId];
        var mount = document.getElementById(pagerMountId(tbodyId));
        if (!mount) return null;
        pagers[tbodyId] = AdminPager.create({
            mount: mount,
            pageSize: 10,
            onChange: function () { refresh(); }
        });
        return pagers[tbodyId];
    }

    function emptyRow(cols, msg) {
        return '<tr><td colspan="' + cols + '" style="text-align:center;padding:32px;color:rgba(0,0,0,.45)">' + (msg || '暂无数据') + '</td></tr>';
    }

    /** v1.6 §5.4：直播间位按来源叫「我的直播间推广」「直播间内推广」 */
    function slotName(code, ad) {
        if (code === 'live_room' && ad) return ad.source === 'platform' ? '直播间内推广' : '我的直播间推广';
        var sl = FLAdStore.getSlots().filter(function (x) { return x.code === code; })[0];
        return sl ? sl.name : code;
    }

    function confirmDanger(msg, fn) {
        if (window.AdminModal && AdminModal.confirm) {
            AdminModal.confirm(msg, fn);
            return;
        }
        if (window.confirm(msg)) fn();
    }

    function toast(msg, type) {
        if (window.AdminModal && AdminModal.toast) AdminModal.toast(msg, type);
        else alert(msg);
    }

    /** 照线上后台 $modal.confirm（Element MessageBox）：标题「系统提示」、警告图标、「取消」「确定」 */
    function confirmSystem(msg, fn) {
        if (!window.AdminModal || !AdminModal.open) { if (window.confirm(msg)) fn(); return; }
        AdminModal.open({
            title: '系统提示',
            width: 420,
            body: '<div class="ad-sys-confirm"><i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i><p>' + esc(msg) + '</p></div>',
            footer: [
                { text: '取消', onClick: function () { AdminModal.close(); } },
                { text: '确定', primary: true, onClick: function () { AdminModal.close(); fn(); } }
            ]
        });
    }

    /** 照线上 parseTime：北京时间 YYYY-MM-DD HH:mm:ss */
    function bjTime(v) {
        if (!v) return '—';
        var d = new Date(v);
        if (isNaN(d.getTime())) return String(v).slice(0, 19).replace('T', ' ');
        return d.toLocaleString('sv-SE', { timeZone: 'Asia/Shanghai', hour12: false }).slice(0, 19);
    }
    /* 线上 el-tag：审核 未提交 info / 待审核 warning / 已通过 success / 已驳回 danger；
     * 投放 未排期 info / 待开始 warning / 投放中 success / 已暂停 warning / 已结束 info / 已下架 danger */
    function auditTagOnline(a) {
        var m = { pending_review: ['待审核', 'warn'], approved: ['已通过', 'ok'], rejected: ['已驳回', 'bad'] }[a.auditStatus] || ['未提交', 'mute'];
        return '<span class="ad-tag-audit ' + m[1] + '">' + m[0] + '</span>';
    }
    function deliveryTagOnline(a) {
        var m = { pending_start: ['待开始', 'warn'], delivering: ['投放中', 'ok'], active: ['投放中', 'ok'], paused: ['已暂停', 'warn'], ended: ['已结束', 'mute'], removed: ['已下架', 'bad'] }[a.deliveryStatus] || ['未排期', 'mute'];
        return '<span class="ad-tag-audit ' + m[1] + '">' + m[0] + '</span>';
    }

    function renderOverview() {
        var o = FLAdStore.adminOverview();
        ['statTotal', 'statPending', 'statActive', 'statImp', 'statClk', 'statSpend'].forEach(function (id, i) {
            var el = document.getElementById(id);
            if (!el) return;
            var vals = [o.total, o.pendingAudit, o.active, o.todayImpressions, o.todayClicks, o.todaySpend];
            el.textContent = typeof vals[i] === 'number' && i >= 3 ? vals[i].toLocaleString() : vals[i];
        });
        var labels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
        var bars = document.getElementById('adTrendBars');
        if (bars) {
            var h = [40, 55, 48, 72, 65, 80, 90];
            bars.innerHTML = h.map(function (v, i) {
                return '<div class="bar-col"><span class="bar" style="height:' + v + '%" title="曝光 ' + v + 'k"></span><em>' + labels[i] + '</em></div>';
            }).join('');
        }
        var pie = document.getElementById('adSourcePie');
        if (pie) {
            var total = o.userShare + o.platformShare || 1;
            var userPct = Math.round(o.userShare / total * 100);
            var donut = document.getElementById('adSourceDonut');
            if (donut) donut.style.setProperty('--user-pct', userPct + '%');
            var uEl = document.getElementById('adSourceUserCount');
            var pEl = document.getElementById('adSourcePlatformCount');
            if (uEl) uEl.textContent = o.userShare;
            if (pEl) pEl.textContent = o.platformShare;
        }
        var pendingEl = document.getElementById('statPendingLink');
        if (pendingEl) pendingEl.textContent = o.pendingAudit;
    }

    function readFilters() {
        return {
            q: (document.getElementById('adFilterQ') || {}).value || '',
            source: (document.getElementById('adFilterSource') || {}).value || '',
            auditStatus: (document.getElementById('adFilterAudit') || {}).value || '',
            deliveryStatus: (document.getElementById('adFilterDelivery') || {}).value || '',
            slotCode: (document.getElementById('adFilterSlot') || {}).value || ''
        };
    }

    var expandedBatches = {};
    function manageRowHtml(a, no, cls) {
        /* 列与操作照线上后台广告列表：广告 ID、广告标题、广告位、来源、审核、投放、计划开始时间；操作 详情 / 编辑 / 提审 / 暂停 / 恢复。
         * 编辑、提审照线上 editable、canSubmitCampaign（2026-12-30） */
        var live = a.deliveryStatus === 'delivering' || a.deliveryStatus === 'active';
        return '<tr class="' + (cls || '').trim() + '">' +
            '<td><code>' + esc(a.id) + '</code></td>' +
            '<td>' + esc(a.title || a.name || '—') + '</td>' +
            '<td>' + esc(slotName(a.slotCode, a)) + '</td>' +
            '<td>' + (a.source === 'platform' ? '平台' : '用户') + '</td>' +
            '<td>' + auditTagOnline(a) + '</td>' +
            '<td>' + deliveryTagOnline(a) + '</td>' +
            '<td>' + esc(bjTime(a.startAt)) + '</td>' +
            '<td class="ad-cell-ops"><button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-ad-detail="' + esc(a.id) + '">详情</button>' +
            /* 审核只在「广告审核」页做，列表不放「审核」（照线上 canReview = reviewOnly && 权限） */
            (FLAdAdmin.canEditPlatformAd(a) ? ' <button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-ad-edit="' + esc(a.id) + '">编辑</button>' : '') +
            (FLAdAdmin.canSubmitPlatformAd(a) ? ' <button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-ad-submit="' + esc(a.id) + '">提审</button>' : '') +
            (live ? ' <button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-ad-pause="' + esc(a.id) + '">暂停</button>' : '') +
            (a.deliveryStatus === 'paused' ? ' <button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-ad-resume="' + esc(a.id) + '">恢复</button>' : '') +
            '</td></tr>';
    }

    function renderAdTable(tbodyId, opts) {
        opts = opts || {};
        var tbody = document.getElementById(tbodyId);
        if (!tbody) return;
        if (window.FLAdService && FLAdService.expireStalePendingReviewAds) {
            FLAdService.expireStalePendingReviewAds();
        }
        var list = FLAdStore.getAds(readFilters());
        if (opts.pendingOnly) {
            list = list.filter(function (a) {
                return a.auditStatus === 'pending_review' &&
                    a.deliveryStatus !== 'removed' &&
                    a.deliveryStatus !== 'ended';
            });
        }
        var pager = getPager(tbodyId, function () { renderAdTable(tbodyId, opts); });
        if (pager) pager.setTotal(list.length);
        if (!list.length) {
            tbody.innerHTML = emptyRow(opts.manage ? 8 : 13, opts.pendingOnly ? '暂无待上架审核广告' : '暂无广告');
            return;
        }
        /* 广告列表按批次折叠（v1.6 §11.4）：同一 batchId 的广告收成一行，展开看每一条 */
        if (opts.manage) {
            var units = [];
            var byBatch = {};
            list.forEach(function (a) {
                if (!a.batchId) { units.push({ ad: a }); return; }
                if (!byBatch[a.batchId]) { byBatch[a.batchId] = { batchId: a.batchId, ads: [] }; units.push(byBatch[a.batchId]); }
                byBatch[a.batchId].ads.push(a);
            });
            Object.keys(byBatch).forEach(function (k) { byBatch[k].ads.sort(function (x, y) { return SLOT_ORDER.indexOf(x.slotCode) - SLOT_ORDER.indexOf(y.slotCode); }); });
            if (pager) pager.setTotal(units.length);
            var pageUnits = pager ? pager.getSlice(units) : units;
            var ustart = pager ? (pager.getPage() - 1) * pager.getPageSize() : 0;
            var rows = [];
            pageUnits.forEach(function (u, ui) {
                var no = units.length - ustart - ui;
                if (u.ad) { rows.push(manageRowHtml(u.ad, String(no), '')); return; }
                var open = !!expandedBatches[u.batchId];
                var anyLive = u.ads.some(function (a) { return a.deliveryStatus === 'delivering' || a.deliveryStatus === 'active'; });
                var anyPaused = u.ads.some(function (a) { return a.deliveryStatus === 'paused'; });
                /* 能不能改共用字段、能不能提审按整个批次判断，不受列表筛选影响 */
                var whole = batchAds(u.batchId);
                var canSubmitB = whole.some(function (a) { return FLAdAdmin.canSubmitPlatformAd(a); });
                var baseName = String(u.ads[0].name || '').replace(/ · (首页 Banner|短视频信息流|信息流|直播间内推广|直播间活动广告)$/, '');
                rows.push('<tr class="ad-batch-row">' +
                    '<td><code>' + esc(u.batchId) + '</code></td>' +
                    '<td><button type="button" class="ad-batch-toggle" data-batch-toggle="' + esc(u.batchId) + '" aria-expanded="' + open + '">' +
                    '<i class="fa-solid fa-chevron-' + (open ? 'down' : 'right') + '"></i></button> <b>' + esc(baseName) + '</b>' +
                    '<div class="ad-batch-sub">批次 <code>' + esc(u.batchId) + '</code> · ' + u.ads.length + ' 条</div></td>' +
                    '<td>' + u.ads.map(function (a) { return esc(slotName(a.slotCode, a)); }).join('、') + '</td>' +
                    '<td>平台</td><td>—</td><td>' + (anyLive ? '<span class="ad-tag-audit ok">投放中</span>' : '<span class="ad-tag-audit mute">' + (anyPaused ? '已暂停' : '—') + '</span>') + '</td>' +
                    '<td>' + esc(bjTime(u.ads[0].startAt)) + '</td>' +
                    '<td class="ad-cell-ops"><button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-batch-toggle="' + esc(u.batchId) + '">' + (open ? '收起' : '展开') + '</button>' +
                    (batchEditable(whole) ? ' <button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-batch-edit="' + esc(u.batchId) + '">修改共用字段</button>' : '') +
                    (anyLive ? ' <button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-batch-pause="' + esc(u.batchId) + '">整批暂停</button>' : '') +
                    (anyPaused ? ' <button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-batch-resume="' + esc(u.batchId) + '">整批恢复</button>' : '') +
                    (canSubmitB ? ' <button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-batch-submit="' + esc(u.batchId) + '">整批提审</button>' : '') +
                    '</td></tr>');
                if (open) u.ads.forEach(function (a, ai) { rows.push(manageRowHtml(a, no + '-' + (ai + 1), ' ad-batch-child')); });
            });
            tbody.innerHTML = rows.join('');
            return;
        }
        /* 广告审核页按批次折叠（2026-12-24）：后台多选广告位生成的同一批次收成一行，可展开逐条审核，或「整批审核」 */
        if (opts.showReview) {
            var runits = [];
            var rByBatch = {};
            list.forEach(function (a) {
                if (!a.batchId) { runits.push({ ad: a }); return; }
                if (!rByBatch[a.batchId]) { rByBatch[a.batchId] = { batchId: a.batchId, ads: [] }; runits.push(rByBatch[a.batchId]); }
                rByBatch[a.batchId].ads.push(a);
            });
            Object.keys(rByBatch).forEach(function (k) { rByBatch[k].ads.sort(function (x, y) { return SLOT_ORDER.indexOf(x.slotCode) - SLOT_ORDER.indexOf(y.slotCode); }); });
            if (pager) pager.setTotal(runits.length);
            var rPage = pager ? pager.getSlice(runits) : runits;
            var rStart = pager ? (pager.getPage() - 1) * pager.getPageSize() : 0;
            var rRows = [];
            rPage.forEach(function (u, ui) {
                var no = rStart + ui + 1;
                if (u.ad) { rRows.push(reviewRowHtml(u.ad, String(no), '', opts)); return; }
                var open = !!expandedBatches[u.batchId];
                var first = u.ads[0];
                var pendingN = u.ads.filter(canContentReviewAd).length;
                var counts = {};
                u.ads.forEach(function (a) { var k = auditTextOf(a); counts[k] = (counts[k] || 0) + 1; });
                var auditSum = Object.keys(counts).map(function (k) { return k + ' ' + counts[k]; }).join(' · ');
                var baseName = String(first.title || first.name || '').replace(/ · (首页 Banner|短视频信息流|信息流|直播间内推广|直播间活动广告)$/, '');
                var thumbs = u.ads.map(function (a) {
                    var src = materialSrc(a);
                    return src ? '<img class="ad-batch-thumb" src="' + esc(src) + '" alt="' + esc(slotName(a.slotCode, a)) + '" title="' + esc(slotName(a.slotCode, a)) + '">' : '';
                }).join('');
                rRows.push('<tr class="ad-batch-row">' +
                    '<td class="col-sticky-left-1">' + no + '</td>' +
                    '<td class="col-sticky-left-2"><code>' + esc(u.batchId) + '</code></td>' +
                    '<td><button type="button" class="ad-batch-toggle" data-batch-toggle="' + esc(u.batchId) + '" aria-expanded="' + open + '" aria-label="' + (open ? '收起' : '展开') + '批次">' +
                    '<i class="fa-solid fa-chevron-' + (open ? 'down' : 'right') + '"></i></button> <b>' + esc(baseName) + '</b> <span class="ant-tag ad-batch-tag">批次 · ' + u.ads.length + ' 条</span>' +
                    '<div class="ad-batch-thumbs">' + thumbs + '</div></td>' +
                    '<td>' + esc(first.advertiserUid) + '</td>' +
                    '<td>' + esc(FLAdStore.SOURCE[first.source] || first.source) + '</td>' +
                    '<td>' + esc(first.type || '—') + '</td>' +
                    '<td>' + u.ads.map(function (a) { return esc(slotName(a.slotCode, a)); }).join('<br>') + '</td>' +
                    '<td>—</td><td>—</td>' +
                    '<td><span class="ad-tag-audit ' + (pendingN ? 'warn' : 'mute') + '">' + esc(auditSum) + '</span></td>' +
                    '<td>—</td>' +
                    '<td style="font-size:12px;color:rgba(0,0,0,.45)">' + esc(String(first.createdAt || '').slice(0, 16).replace('T', ' ')) + '</td>' +
                    '<td class="ad-cell-ops col-sticky-right"><button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-batch-toggle="' + esc(u.batchId) + '">' + (open ? '收起' : '展开') + '</button>' +
                    (pendingN ? ' <button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-batch-review="' + esc(u.batchId) + '">整批审核（' + pendingN + '）</button>' : '') +
                    '</td></tr>');
                if (open) u.ads.forEach(function (a, ai) { rRows.push(reviewRowHtml(a, no + '-' + (ai + 1), ' ad-batch-child', opts)); });
            });
            tbody.innerHTML = rRows.join('');
            return;
        }
        var pageList = pager ? pager.getSlice(list) : list;
        var start = pager ? (pager.getPage() - 1) * pager.getPageSize() : 0;
        tbody.innerHTML = pageList.map(function (a, idx) {
            if (opts.manage) {
                var plan = a.startAt ? String(a.startAt).slice(0, 19).replace('T', ' ') : '—';
                var auditLabel = a.auditStatus === 'approved' ? '已通过'
                    : a.auditStatus === 'rejected' ? '已驳回'
                    : a.auditStatus === 'pending_review' ? '待审核' : '—';
                var auditCls = a.auditStatus === 'approved' ? 'ok' : a.auditStatus === 'rejected' ? 'bad' : a.auditStatus === 'pending_review' ? 'warn' : 'mute';
                var live = a.deliveryStatus === 'delivering' || a.deliveryStatus === 'active';
                var delLabel = live ? '投放中' : a.deliveryStatus === 'removed' ? '已下架' : (FLAdStore.DELIVERY_STATUS[a.deliveryStatus] || '—');
                var delCls = live ? 'ok' : a.deliveryStatus === 'removed' ? 'bad' : 'mute';
                return '<tr>' +
                    '<td>' + (list.length - start - idx) + '</td>' +
                    '<td>' + esc(a.title || a.name || '—') + '</td>' +
                    '<td>' + esc(slotName(a.slotCode)) + '</td>' +
                    '<td>' + (a.source === 'platform' ? '平台' : '用户') + '</td>' +
                    '<td><span class="ad-tag-audit ' + auditCls + '">' + auditLabel + '</span></td>' +
                    '<td><span class="ad-tag-audit ' + delCls + '">' + esc(delLabel) + '</span></td>' +
                    '<td>' + esc(plan) + '</td>' +
                    '<td class="ad-cell-ops"><button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-ad-detail="' + esc(a.id) + '">详情</button>' +
                    (live ? ' <button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-ad-pause="' + esc(a.id) + '">暂停</button>' : '') +
                    '</td></tr>';
            }
            return reviewRowHtml(a, String(start + idx + 1), '', opts);
        }).join('');
    }

    var SLOT_ORDER = ['home_banner', 'feed_video', 'live_room'];
    function canContentReviewAd(a) {
        return a.auditStatus === 'pending_review' && a.deliveryStatus !== 'removed' && a.deliveryStatus !== 'ended';
    }
    function auditTextOf(a) {
        return { pending_review: '待审核', approved: '已通过', rejected: '已驳回' }[a.auditStatus] || '未提交';
    }
    function reviewRowHtml(a, noLabel, extraCls, opts) {
        var src = FLAdStore.SOURCE[a.source] || a.source;
            var order = resolveAdOrder(a);
            var thumb = a.slotCode === 'home_banner'
                ? bannerMaterialsHtml(a)
                : ('<img class="ad-thumb-cell" src="' + esc(materialSrc(a) || 'https://images.unsplash.com/photo-1611162617474-5b21e939e986?w=120&h=68&fit=crop') + '" alt="">');
            var titleLine = a.title ? '<div style="font-size:12px;color:rgba(0,0,0,.45);margin-top:2px">' + esc(a.title) + '</div>' : '';
            var canContentReview = a.auditStatus === 'pending_review' &&
                a.deliveryStatus !== 'removed' && a.deliveryStatus !== 'ended';
            return '<tr class="' + extraCls + '">' +
                '<td class="col-sticky-left-1">' + esc(noLabel) + '</td>' +
                '<td class="col-sticky-left-2"><code>' + esc(a.id) + '</code></td>' +
                '<td><span class="ad-cell-name">' + (a.slotCode === 'home_banner' ? thumb : thumb) + '<span>' + esc(a.name) +
                (a.userDeleted ? ' <span class="ant-tag" title="用户侧已删列表；后台留档">用户已删除</span>' : '') +
                titleLine +
                '</span></span></td>' +
                '<td>' + esc(a.advertiserUid) + '</td>' +
                '<td>' + esc(src) + '</td>' +
                '<td>' + esc(a.type || '—') + '</td>' +
                '<td>' + esc(slotName(a.slotCode, a)) + '</td>' +
                '<td style="font-size:12px;max-width:160px">' + esc(packageLabel(a, order)) + '</td>' +
                '<td>' + payTag(a.payStatus) + '</td>' +
                '<td>' + contentAuditTag(a) + '</td>' +
                '<td>' + delTag(a.deliveryStatus) + '</td>' +
                '<td style="font-size:12px;color:rgba(0,0,0,.45)">' + esc(String(a.createdAt || '').slice(0, 16).replace('T', ' ')) + '</td>' +
                '<td class="ad-cell-ops col-sticky-right"><button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-ad-detail="' + esc(a.id) + '">详情</button>' +
                (opts.showReview && canContentReview
                    ? ' <button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-ad-review="' + esc(a.id) + '">上架审核</button>'
                    : '') +
                /* 审核页照线上「内容审核」：只有「详情」「审核」，暂停、恢复、下架不在审核页（2026-12-24） */
                (!opts.showReview && (a.deliveryStatus === 'delivering' || a.deliveryStatus === 'active')
                    ? ' <button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-ad-pause="' + esc(a.id) + '">暂停</button>'
                    : '') +
                (!opts.showReview && a.deliveryStatus === 'paused' && a.auditStatus === 'approved'
                    ? ' <button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-ad-resume="' + esc(a.id) + '">恢复</button>'
                    : '') +
                /* 下架只给审核通过的广告（投放中 / 已暂停 / 待开始）；未提交、待审核（含修改后重审）、审核失败的没有「下架」，
                   重审中的也不能「恢复」，审核通过后才能恢复（2026-12-24） */
                (!opts.showReview && a.auditStatus === 'approved' &&
                    (a.deliveryStatus === 'delivering' || a.deliveryStatus === 'active' || a.deliveryStatus === 'paused' || a.deliveryStatus === 'pending_start')
                    ? ' <button type="button" class="ant-btn ant-btn-link ant-btn-sm" style="color:#cf1322" data-ad-remove="' + esc(a.id) + '">下架</button>'
                    : '') +
                '</td></tr>';
    }

    /* 照线上 AdsCampaignMedia：品牌标识在前，每张素材下写「用途 · 宽 × 高」；图片可点击放大（2026-12-24） */
    var ROLE16 = { web_banner: 'Web 横幅', h5_chip: 'H5 图章', h5_popup: 'H5 弹框', live_web: 'Web 横幅', live_entry: 'H5 入口图', live_detail: 'H5 详情图' };
    function matCardsHtml(a) {
        var mats16 = (a.materials || []).filter(function (m) { return m && m.url; });
        return (a.brandLogoUrl ? '<figure class="ad-mat16"><img class="ad-zoomable" src="' + esc(a.brandLogoUrl) + '" alt="品牌标识"><figcaption>品牌标识</figcaption></figure>' : '') +
            mats16.map(function (m) {
                var lab = (ROLE16[m.role] || '通用') + (m.width ? ' · ' + m.width + ' × ' + m.height : '');
                var media = (m.kind === 'video' || m.type === 'video')
                    ? '<video src="' + esc(m.url) + '" muted playsinline controls preload="metadata"></video>'
                    : '<img class="ad-zoomable" src="' + esc(m.url) + '" alt="' + esc(lab) + '">';
                return '<figure class="ad-mat16">' + media + '<figcaption>' + esc(lab) + '</figcaption></figure>';
            }).join('');
    }

    /* 素材放大查看（2026-12-24）：点 .ad-zoomable 图片打开大图，同一弹窗内可左右切换；Esc、点遮罩或 × 关闭 */
    function openZoom(img) {
        var scope = img.closest('.fl-modal') || document;
        var list = Array.prototype.slice.call(scope.querySelectorAll('img.ad-zoomable'));
        var idx = Math.max(0, list.indexOf(img));
        var box = document.createElement('div');
        box.className = 'ad-zoom';
        box.setAttribute('role', 'dialog');
        box.setAttribute('aria-modal', 'true');
        box.setAttribute('aria-label', '素材大图');
        box.innerHTML = '<button type="button" class="ad-zoom-x" aria-label="关闭">×</button>' +
            '<button type="button" class="ad-zoom-nav is-prev" aria-label="上一张">‹</button>' +
            '<figure class="ad-zoom-fig"><img alt=""><figcaption></figcaption></figure>' +
            '<button type="button" class="ad-zoom-nav is-next" aria-label="下一张">›</button>';
        document.body.appendChild(box);
        var big = box.querySelector('img');
        var cap = box.querySelector('figcaption');
        function show(i) {
            idx = (i + list.length) % list.length;
            var cur = list[idx];
            big.src = cur.currentSrc || cur.src;
            big.alt = cur.alt || '';
            var name = cur.alt || '素材';
            cap.textContent = name + (list.length > 1 ? '（' + (idx + 1) + ' / ' + list.length + '）' : '');
            big.onload = function () {
                if (name.indexOf('×') < 0 && big.naturalWidth) cap.textContent = name + ' · ' + big.naturalWidth + ' × ' + big.naturalHeight + (list.length > 1 ? '（' + (idx + 1) + ' / ' + list.length + '）' : '');
            };
        }
        box.querySelectorAll('.ad-zoom-nav').forEach(function (b) { b.hidden = list.length < 2; });
        function close() { document.removeEventListener('keydown', onKey, true); box.remove(); }
        function onKey(e) {
            if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); }
            else if (e.key === 'ArrowLeft') show(idx - 1);
            else if (e.key === 'ArrowRight') show(idx + 1);
        }
        document.addEventListener('keydown', onKey, true);
        box.addEventListener('click', function (e) {
            if (e.target.closest('.ad-zoom-x') || e.target === box) close();
            else if (e.target.closest('.is-prev')) show(idx - 1);
            else if (e.target.closest('.is-next')) show(idx + 1);
        });
        show(idx);
        box.querySelector('.ad-zoom-x').focus();
    }
    if (!window.__flAdZoomBound) {
        window.__flAdZoomBound = true;
        document.addEventListener('click', function (e) {
            var img = e.target.closest && e.target.closest('img.ad-zoomable');
            if (img) { e.preventDefault(); openZoom(img); }
        });
    }

    function showAdDetailModal(id) {
        var a = FLAdStore.getAd(id);
        if (!a || !window.AdminModal) return;
        var order = resolveAdOrder(a);
        var cover = materialSrc(a);
        var auditOpinion = '—';
        if (a.auditStatus === 'rejected' && a.rejectReason) auditOpinion = a.rejectReason;
        else if (a.auditLog && a.auditLog.length) {
            var last = a.auditLog[a.auditLog.length - 1];
            auditOpinion = (last.action || '') + (last.note ? ' · ' + last.note : '');
        }
        var matHtml = a.slotCode === 'home_banner'
            ? bannerMaterialsHtml(a)
            : (cover
                ? (a.materials && a.materials[0] && a.materials[0].kind === 'video'
                    ? '<video class="ad-preview-img" src="' + esc(cover) + '" controls muted playsinline style="max-height:220px"></video>'
                    : '<img class="ad-preview-img" src="' + esc(cover) + '" alt="">')
                : '<span style="color:rgba(0,0,0,.45)">暂无素材</span>');
        /* 字段照线上后台「广告详情」（2026-12-23 核对 admin-test）：广告 ID、标题、品牌、广告位、来源、创建者 ID、审核、投放、
         * 提审、审核完成、计划开始、计划结束、实际启投、关联套餐订单、点击后跳转、广告素材；v1.6 另加「按位置」 */
        function t16(v) { return v ? String(v).slice(0, 19).replace('T', ' ') : '—'; }
        var log = a.auditLog || [];
        var submitAt = a.submittedAt || (log[0] && log[0].at) || a.createdAt;
        var auditAt = a.auditedAt || (a.auditStatus === 'approved' || a.auditStatus === 'rejected' ? (log.length ? log[log.length - 1].at : '') : '');
        var live16 = a.deliveryStatus === 'delivering' || a.deliveryStatus === 'active' || a.deliveryStatus === 'paused' || a.deliveryStatus === 'ended';
        var matCards = matCardsHtml(a);
        if (!matCards) matCards = matHtml;
        /* 照线上 el-descriptions（border、2 列、small）：一行两组「标签 | 值」，长字段占满一行 */
        function cell(label, val, full) {
            return { label: label, val: val, full: !!full };
        }
        var cells = [
            cell('广告 ID', esc(a.id)), cell('标题', esc(a.title || a.name || '—')),
            cell('品牌', esc(a.brandName || '—')), cell('广告位', esc(slotName(a.slotCode, a))),
            cell('来源', a.source === 'platform' ? '平台' : '用户'), cell('创建者 ID', esc(a.advertiserUid || '—')),
            cell('审核', esc(({ pending_review: '待审核', approved: '已通过', rejected: '已驳回' })[a.auditStatus] || '未提交')),
            cell('投放', esc(({ pending_start: '待开始', delivering: '投放中', active: '投放中', paused: '已暂停', ended: '已结束', removed: '已下架' })[a.deliveryStatus] || '未排期')),
            cell('提审', esc(bjTime(submitAt))), cell('审核完成', esc(auditAt ? bjTime(auditAt) : '—')),
            cell('计划开始', esc(bjTime(a.startAt))), cell('计划结束', esc(bjTime(a.endAt))),
            cell('实际启投', esc(live16 ? bjTime(a.actualStartAt || a.startAt) : '—')),
            cell('关联套餐订单', ((order && order.id) || a.orderId) ? '<a class="ad-desc-link" href="ads-orders.html?orderNo=' + encodeURIComponent((order && order.id) || a.orderId) + '">' + esc((order && order.id) || a.orderId) + '</a>' : '—'),
            cell('点击后跳转', '<span style="word-break:break-all">' + esc(landingLabel(a)) + (a.landingType === 'external' ? ' · ' + esc(a.landingUrl || '—') : ' · ' + esc(landingTarget(a))) + '</span>', true)
        ];
        /* §6.5：外链按投放位置列出点击时实际打开的链接（系统自动附加来源参数，存储的落地地址不变） */
        if (a.landingType === 'external' && a.landingUrl && window.FLAdLanding) {
            var LL = window.FLAdLanding;
            cells.push(cell('点击实际打开', LL.placementsOfSlot(a.slotCode).map(function (pos) {
                return '<div class="ad-desc-srclink"><span>' + esc(LL.PLACEMENTS[pos] || pos) + '</span><code>' + esc(LL.utmPreview(a.landingUrl, a.id, pos)) + '</code></div>';
            }).join('') + '<div class="ad-desc-srclink-note">系统点击时自动附加来源参数，存储的落地地址不变</div>', true));
        }
        if (a.copy) cells.push(cell('文案', esc(a.copy), true));
        if (a.contentTags && a.contentTags.length) cells.push(cell('内容标签', esc([].concat(a.contentTags).join('、')), true));
        if (a.auditStatus === 'rejected' && a.rejectReason) cells.push(cell('驳回原因', esc(a.rejectReason), true));
        if (a.deliveryStatus === 'removed' && a.removedReason) cells.push(cell('下架原因', esc(a.removedReason), true));
        var rowsHtml = '';
        var pend = null;
        cells.forEach(function (c) {
            if (c.full) {
                if (pend) { rowsHtml += '<tr><th>' + pend.label + '</th><td colspan="3">' + pend.val + '</td></tr>'; pend = null; }
                rowsHtml += '<tr><th>' + c.label + '</th><td colspan="3">' + c.val + '</td></tr>';
            } else if (pend) {
                rowsHtml += '<tr><th>' + pend.label + '</th><td>' + pend.val + '</td><th>' + c.label + '</th><td>' + c.val + '</td></tr>';
                pend = null;
            } else pend = c;
        });
        if (pend) rowsHtml += '<tr><th>' + pend.label + '</th><td colspan="3">' + pend.val + '</td></tr>';
        var html = '<table class="ad-desc-table"><tbody>' + rowsHtml + '</tbody></table>' +
            '<h3 class="ad-desc-heading">广告素材<span class="ad-zoom-tip is-inline">点击图片可放大</span></h3><div class="ad-mat16-row">' + matCards + '</div>' +
            landingDetailExtraHtml(a);
        AdminModal.open({
            title: '广告详情', body: html, width: 800,
            footer: [{ text: '关闭', onClick: function () { AdminModal.close(); } }]
        });
    }

    function showReviewModal(id) {
        var a = FLAdStore.getAd(id);
        if (!a || !window.AdminModal) return;
        var order = resolveAdOrder(a);
        var cover = materialSrc(a) || 'https://picsum.photos/seed/ad-review/800/450';
        var html = '<p style="font-size:13px;color:rgba(0,0,0,.65)">广告主 UID：<b>' + esc(a.advertiserUid) + '</b> · 来源：' + esc(FLAdStore.SOURCE[a.source] || a.source) +
            ' · 支付：' + esc(FLAdStore.PAY_STATUS[a.payStatus] || a.payStatus || '—') + '</p>' +
            '<p style="font-size:12px;color:rgba(0,0,0,.55);margin:0 0 8px">套餐：' + esc(packageLabel(a, order)) +
            '<br>排期：' + esc(fmtRange(a.startAt, a.endAt)) +
            '<br>广告位：' + esc(slotName(a.slotCode)) + '</p>' +
            (a.slotCode === 'home_banner'
                ? bannerMaterialsHtml(a)
                : ((a.materials || []).some(function (m) { return m && m.url; })
                    ? '<div class="ad-mat16-row">' + matCardsHtml(a) + '</div>'
                    : '<img class="ad-preview-img ad-zoomable" style="width:100%;height:auto;max-height:200px" src="' + esc(cover) + '" alt="素材">')) +
            '<p class="ad-zoom-tip">点击素材可放大查看</p>' +
            '<p style="margin:12px 0 0"><b>' + esc(a.title || a.name) + '</b><br>' + esc(a.copy || '') + '</p>' +
            '<p style="font-size:12px;color:rgba(0,0,0,.45)">落地：' + esc(landingLabel(a)) + ' · ' + esc(landingTarget(a)) +
            (a.landingType === 'external' ? '<br>系统将自动追加来源参数（utm_source、utm_medium、utm_campaign、utm_content）' : '') +
            (window.FLAdLanding && FLAdLanding.isInAppLanding(a) ? '<br><b style="color:#d46b08">审核要点：</b>核对素材和文案是否冒充所推主播、是否误导观众（如假装主播本人发布、虚构优惠）' : '') + '</p>' +
            '<textarea id="adRejectReason" class="ant-input" rows="3" placeholder="拒绝原因（拒绝时必填）" style="width:100%;margin-top:12px"></textarea>';
        AdminModal.open({
            title: '广告审核 · ' + a.name,
            body: html,
            width: a.slotCode === 'home_banner' ? 720 : 560,
            footer: '<button type="button" class="ant-btn" data-modal-close>取消</button>' +
                '<button type="button" class="ant-btn ant-btn-danger" id="adBtnReject">拒绝</button>' +
                '<button type="button" class="ant-btn ant-btn-primary" id="adBtnApprove">通过</button>'
        });
        setTimeout(function () {
            var approve = document.getElementById('adBtnApprove');
            var reject = document.getElementById('adBtnReject');
            if (approve) approve.onclick = function () {
                var r = window.FLAdService ? FLAdService.adminReviewAd(id, true, '', '审核员') : { ok: !!FLAdAdmin.approve(id, '审核员') };
                if (!r.ok) { toast(r.message || '无权限'); return; }
                toast('已通过');
                AdminModal.close();
                renderAdTable('adTableBody', { showReview: page === 'ads-review' });
                renderAdTable('adReviewBody', { showReview: true });
            };
            if (reject) reject.onclick = function () {
                var reason = (document.getElementById('adRejectReason') || {}).value || '';
                if (!reason.trim()) { toast('请填写拒绝原因'); return; }
                var r = window.FLAdService ? FLAdService.adminReviewAd(id, false, reason.trim(), '审核员') : { ok: !!FLAdAdmin.reject(id, reason.trim(), '审核员') };
                if (!r.ok) { toast(r.message || '无权限'); return; }
                toast('已驳回');
                AdminModal.close();
                renderAdTable('adTableBody', { showReview: page === 'ads-review' });
                renderAdTable('adReviewBody', { showReview: true });
            };
        }, 0);
    }

    /**
     * 整批审核（2026-12-24 原型示意）：同一批次共用的标题、品牌、落地只看一次；按广告位逐条看素材，
     * 勾选要处理的几条后「通过所选」或「驳回所选」（驳回原因必填、同一原因）。没勾的留在待审核，可展开后单条审核。
     */
    function showBatchReviewModal(bid, onDone) {
        var members = FLAdStore.getAds().filter(function (a) { return a.batchId === bid; })
            .sort(function (x, y) { return SLOT_ORDER.indexOf(x.slotCode) - SLOT_ORDER.indexOf(y.slotCode); });
        if (!members.length || !window.AdminModal) return;
        var first = members[0];
        function roleText(a, m) {
            if (!m.role) return a.slotCode === 'feed_video' ? (m.kind === 'video' ? '信息流视频' : '信息流图片') : '素材';
            var r = window.FLAdService && FLAdService.materialRuleFor(a.slotCode, m.role);
            return (r && r.label) || m.role;
        }
        var shared = '<table class="ad-desc-table ad-batch-shared"><tbody>' +
            '<tr><th>批次</th><td><code>' + esc(bid) + '</code> · ' + members.length + ' 条（' + members.map(function (a) { return esc(slotName(a.slotCode, a)); }).join('、') + '）</td></tr>' +
            '<tr><th>来源 / 创建者</th><td>' + esc(FLAdStore.SOURCE[first.source] || first.source) + ' · ' + esc(first.advertiserUid) + '</td></tr>' +
            '<tr><th>广告标题</th><td>' + esc(first.title || first.name) + '</td></tr>' +
            '<tr><th>品牌</th><td>' + esc(first.brandName || '—') + '</td></tr>' +
            '<tr><th>点击后跳转</th><td>' + esc(landingLabel(first)) + ' · ' + esc(landingTarget(first)) +
            (first.landingType === 'external' ? '<div class="ad-batch-note">系统点击时自动追加来源参数，按广告位分别统计</div>' : '') + '</td></tr>' +
            '<tr><th>计划开始</th><td>' + esc(bjTime(first.startAt)) + '</td></tr>' +
            '</tbody></table>';
        var cards = members.map(function (a) {
            var can = canContentReviewAd(a);
            var mats = (a.materials || []).filter(Boolean);
            if (!mats.length && a.materialUrl) mats = [{ url: a.materialUrl, kind: 'image' }];
            return '<li class="ad-batch-card' + (can ? '' : ' is-done') + '">' +
                '<label class="ad-batch-pick"><input type="checkbox" data-bpick="' + esc(a.id) + '"' + (can ? ' checked' : ' disabled') + '> ' +
                '<b>' + esc(slotName(a.slotCode, a)) + '</b> <code>' + esc(a.id) + '</code></label>' +
                '<span class="ad-tag-audit ' + (a.auditStatus === 'approved' ? 'ok' : a.auditStatus === 'rejected' ? 'bad' : 'warn') + '">' + esc(auditTextOf(a)) + '</span>' +
                (a.slotCode === 'feed_video' && a.copy ? '<p class="ad-batch-copy">展示文案：' + esc(a.copy) + '</p>' : '') +
                (a.rejectReason ? '<p class="ad-batch-copy" style="color:#cf1322">驳回原因：' + esc(a.rejectReason) + '</p>' : '') +
                '<div class="ad-batch-mats">' + mats.map(function (m) {
                    return '<figure>' + (m.kind === 'video' || m.type === 'video' ? '<video src="' + esc(m.url) + '" muted playsinline controls></video>' : '<img class="ad-zoomable" src="' + esc(m.url) + '" alt="' + esc(slotName(a.slotCode, a) + ' · ' + roleText(a, m) + (m.width ? ' · ' + m.width + ' × ' + m.height : '')) + '">') +
                        '<figcaption>' + esc(roleText(a, m)) + (m.width ? ' · ' + m.width + ' × ' + m.height : '') + '</figcaption></figure>';
                }).join('') + '</div></li>';
        }).join('');
        AdminModal.open({
            title: '整批审核 · ' + (first.title || first.name),
            width: 820,
            body: shared + '<h4 class="ad-desc-heading">各广告位素材（勾选要处理的广告）</h4><ul class="ad-batch-cards">' + cards + '</ul>' +
                '<textarea id="adBatchReason" class="ant-input" rows="2" placeholder="驳回原因（驳回时必填，所选广告共用）" style="width:100%;margin-top:10px"></textarea>',
            footer: '<button type="button" class="ant-btn" data-modal-close>取消</button>' +
                '<button type="button" class="ant-btn ant-btn-danger" id="adBatchReject">驳回所选</button>' +
                '<button type="button" class="ant-btn ant-btn-primary" id="adBatchApprove">通过所选</button>'
        });
        setTimeout(function () {
            function picked() {
                return Array.prototype.slice.call(document.querySelectorAll('[data-bpick]:checked')).map(function (i) { return i.getAttribute('data-bpick'); });
            }
            function syncBtns() {
                var n = picked().length;
                var ap = document.getElementById('adBatchApprove');
                var rj = document.getElementById('adBatchReject');
                if (ap) { ap.textContent = '通过所选（' + n + '）'; ap.disabled = !n; }
                if (rj) { rj.textContent = '驳回所选（' + n + '）'; rj.disabled = !n; }
            }
            document.querySelectorAll('[data-bpick]').forEach(function (i) { i.onchange = syncBtns; });
            syncBtns();
            function run(pass) {
                var ids = picked();
                if (!ids.length) { toast('请至少勾选一条广告'); return; }
                var reason = String((document.getElementById('adBatchReason') || {}).value || '').trim();
                if (!pass && !reason) { toast('请填写驳回原因'); return; }
                var okN = 0;
                var fails = [];
                ids.forEach(function (id) {
                    var r = window.FLAdService ? FLAdService.adminReviewAd(id, pass, pass ? '' : reason, '审核员') : { ok: !!(pass ? FLAdAdmin.approve(id, '审核员') : FLAdAdmin.reject(id, reason, '审核员')) };
                    if (r && r.ok) okN++; else fails.push(id + (r && r.message ? '：' + r.message : ''));
                });
                AdminModal.close();
                toast((pass ? '已通过 ' : '已驳回 ') + okN + ' 条' + (fails.length ? '，失败 ' + fails.length + ' 条（' + fails.join('；') + '）' : ''));
                if (onDone) onDone();
            }
            document.getElementById('adBatchApprove').onclick = function () { run(true); };
            document.getElementById('adBatchReject').onclick = function () { run(false); };
        }, 0);
    }

    function bindTableActions(tbodyId, opts) {
        var root = document.getElementById(tbodyId);
        if (!root) return;
        var table = root.closest('table') || root;
        table.addEventListener('click', function (e) {
            var br = e.target.closest('[data-batch-review]');
            if (br) { showBatchReviewModal(br.getAttribute('data-batch-review'), function () { renderAdTable(tbodyId, opts); }); return; }
            var be = e.target.closest('[data-batch-edit]');
            if (be) { openPlatformAdModalV16({ batchId: be.getAttribute('data-batch-edit') }); return; }
            var bs = e.target.closest('[data-batch-submit]');
            if (bs) { submitBatch(bs.getAttribute('data-batch-submit')); return; }
            var ed = e.target.closest('[data-ad-edit]');
            if (ed) { openPlatformAdModalV16({ ad: FLAdStore.getAd(ed.getAttribute('data-ad-edit')) }); return; }
            var sb = e.target.closest('[data-ad-submit]');
            if (sb) { submitOnePlatform(sb.getAttribute('data-ad-submit')); return; }
            var bt = e.target.closest('[data-batch-toggle],[data-batch-pause],[data-batch-resume]');
            if (bt) {
                var bid = bt.getAttribute('data-batch-toggle') || bt.getAttribute('data-batch-pause') || bt.getAttribute('data-batch-resume');
                if (bt.hasAttribute('data-batch-toggle')) { expandedBatches[bid] = !expandedBatches[bid]; renderAdTable(tbodyId, opts); return; }
                var members = FLAdStore.getAds().filter(function (a) { return a.batchId === bid; });
                /* 整批暂停 / 恢复：和单条一样先弹「系统提示」（2026-12-24 定），只处理当前可操作的那几条 */
                var pausingB = bt.hasAttribute('data-batch-pause');
                var targets = members.filter(function (a) {
                    return pausingB ? (a.deliveryStatus === 'delivering' || a.deliveryStatus === 'active') : a.deliveryStatus === 'paused';
                });
                if (!targets.length) { toast('该批次没有可' + (pausingB ? '暂停' : '恢复') + '的广告'); return; }
                confirmSystem('确认对批次「' + bid + '」的 ' + targets.length + ' 条广告执行' + (pausingB ? '暂停' : '恢复') + '？' +
                    (targets.length < members.length ? '（本批共 ' + members.length + ' 条，其余 ' + (members.length - targets.length) + ' 条当前不可' + (pausingB ? '暂停' : '恢复') + '，不处理）' : ''), function () {
                    var okN = 0;
                    var fails = [];
                    targets.forEach(function (a) {
                        var r = pausingB
                            ? (window.FLAdService && FLAdService.adminPauseAd ? FLAdService.adminPauseAd(a.id, '运营整批暂停') : { ok: !!FLAdAdmin.pause(a.id) })
                            : (window.FLAdService && FLAdService.adminResumeAd ? FLAdService.adminResumeAd(a.id) : { ok: !!FLAdAdmin.resume(a.id) });
                        if (r && r.ok) okN++; else fails.push(a.id + (r && r.message ? '：' + r.message : ''));
                    });
                    toast(fails.length
                        ? (pausingB ? '整批暂停' : '整批恢复') + '：成功 ' + okN + ' 条，失败 ' + fails.length + ' 条（' + fails.join('；') + '）'
                        : (pausingB ? '暂停操作已处理' : '广告投放已恢复') + '（共 ' + okN + ' 条）');
                    renderAdTable(tbodyId, opts);
                });
                return;
            }
            var t = e.target.closest('[data-ad-detail],[data-ad-review],[data-ad-pause],[data-ad-resume],[data-ad-remove]');
            if (!t) return;
            var id = t.getAttribute('data-ad-detail') || t.getAttribute('data-ad-review') || t.getAttribute('data-ad-pause') || t.getAttribute('data-ad-resume') || t.getAttribute('data-ad-remove');
            if (t.hasAttribute('data-ad-detail')) showAdDetailModal(id);
            else if (t.hasAttribute('data-ad-review')) showReviewModal(id);
            /* 照线上 toggleDelivery → confirmAction：「确认对「标题」执行暂停 / 恢复？」，成功提示「暂停操作已处理」「广告投放已恢复」 */
            else if (t.hasAttribute('data-ad-pause') || t.hasAttribute('data-ad-resume')) {
                var pausing = t.hasAttribute('data-ad-pause');
                var ad0 = FLAdStore.getAd(id) || {};
                confirmSystem('确认对「' + (ad0.title || ad0.name || id) + '」执行' + (pausing ? '暂停' : '恢复') + '？', function () {
                    var r = pausing
                        ? (window.FLAdService && FLAdService.adminPauseAd ? FLAdService.adminPauseAd(id, '运营暂停') : { ok: !!FLAdAdmin.pause(id) })
                        : (window.FLAdService && FLAdService.adminResumeAd ? FLAdService.adminResumeAd(id) : { ok: !!FLAdAdmin.resume(id) });
                    toast(r.ok ? (pausing ? '暂停操作已处理' : '广告投放已恢复') : (r.message || '广告状态已变化，请刷新列表'));
                    renderAdTable(tbodyId, opts);
                });
            }
            else if (t.hasAttribute('data-ad-remove')) openAdminRemoveModal(id, function () {
                renderAdTable(tbodyId, opts);
            });
        });
    }

    function openAdminRemoveModal(adId, onDone) {
        if (!window.AdminModal) {
            confirmDanger('确认下架？', function () {
                var rm = window.FLAdService && FLAdService.adminRemoveAd
                    ? FLAdService.adminRemoveAd(adId, '运营下架', 'forfeit')
                    : { ok: !!FLAdAdmin.remove(adId, '运营下架') };
                toast(rm.ok ? '已下架' : (rm.message || '失败'));
                if (onDone) onDone();
            });
            return;
        }
        var ad = FLAdStore.getAd(adId);
        AdminModal.open({
            title: '平台下架 · ' + ((ad && ad.name) || adId),
            width: 520,
            body:
                '<div class="ad-remove-form">' +
                '<p class="ad-ops-hint" style="margin:0 0 12px">下架后<strong>立即停投且不可恢复</strong>；用户端不能重新上架，只能新建广告。</p>' +
                '<div class="ant-form-item" style="margin-bottom:12px">' +
                '<label class="ad-ops-label" for="adminRemoveReason">下架原因 <span style="color:#ff4d4f">*</span></label>' +
                '<textarea class="ant-input" id="adminRemoveReason" rows="3" maxlength="200" placeholder="例如：素材违规 / 落地页风险 / 投诉成立（至少 4 个字）" style="width:100%;resize:vertical"></textarea>' +
                '</div>' +
                '<div class="ant-form-item" style="margin-bottom:0">' +
                '<label class="ad-ops-label" for="adminRemoveFee">费用处理</label>' +
                '<select class="ant-input" id="adminRemoveFee" style="width:100%">' +
                '<option value="forfeit">不退款（默认）· 剩余冻结结转为已消费</option>' +
                '<option value="refund_remaining">退未用部分 · 按有效曝光结算后生成退款单，待财务审核</option>' +
                '</select>' +
                '<div class="ad-ops-hint" style="margin-top:6px">违规下架一般选「不退款」；非用户过错（如广告位下线）可选「退未用部分」。</div>' +
                '</div></div>',
            footer:
                '<button type="button" class="ant-btn" data-modal-close>取消</button>' +
                '<button type="button" class="ant-btn ant-btn-danger" id="adminRemoveConfirm">确认下架</button>',
            onMount: function () {
                var btn = document.getElementById('adminRemoveConfirm');
                if (!btn) return;
                btn.onclick = function () {
                    var reason = ((document.getElementById('adminRemoveReason') || {}).value || '').trim();
                    var fee = ((document.getElementById('adminRemoveFee') || {}).value || 'forfeit');
                    if (!reason || reason.length < 4) {
                        toast('请填写下架原因（至少 4 个字）');
                        return;
                    }
                    var rm = window.FLAdService && FLAdService.adminRemoveAd
                        ? FLAdService.adminRemoveAd(adId, reason, fee)
                        : { ok: !!FLAdAdmin.remove(adId, reason) };
                    if (!rm || !rm.ok) {
                        toast((rm && rm.message) || '下架失败');
                        return;
                    }
                    AdminModal.close();
                    var msg = '已下架';
                    if (fee === 'refund_remaining' && rm.refundTicket) {
                        msg += ' · 退款单 ' + rm.refundTicket.id;
                    } else if (fee === 'forfeit') {
                        msg += ' · 费用不退';
                    }
                    toast(msg);
                    if (onDone) onDone();
                };
            }
        });
    }

    var SLOT_UX = {
        feed_video: {
            place: '首页 / 订阅内容流中间',
            placeHint: '用户刷内容时按间隔插入广告，形态像普通内容卡片；按兴趣匹配与公平曝光排序。',
            h5Title: 'H5 · 竖屏信息流',
            webTitle: 'WEB · 竖滑信息流'
        },
        home_banner: {
            place: '首页 Banner（Web 横幅 / H5 图章 + 弹框）',
            placeHint: '同一条首页 Banner：Web 继续展示横幅；H5 首页为右上角图章，推荐页进入时弹框后缩回。不新建广告位。',
            h5Title: 'H5 · 图章 + 弹框',
            webTitle: 'WEB · 推荐区上方 Banner'
        },
        live_room: {
            place: '直播间内推广位',
            placeHint: '主播开播时出现在直播间：主播自己的「我的直播间推广」只在自己的直播间，平台「直播间内推广」在所有开播的直播间；条数、排序、15 秒轮播沿用线上（v1.6 §5.4）。',
            h5Title: 'H5 · 直播间浮层',
            webTitle: 'WEB · 直播间侧栏 / 底条'
        }
    };

    var SLOT_RULE_DEFAULTS = {
        feed_video: { insertEvery: 5, maxPerSession: 3, dailyCap: 3, fallbackMode: 'skip' },
        home_banner: {
            rotateSec: 5, maxPerSession: 5, dailyCap: 8, fallbackMode: 'hide', closable: true,
            popupEnabled: true, popupStaySec: 5, popupMaskCloses: true, popupPerAdDaily: 3,
            popupMinIntervalHours: 1, popupDailyTotal: '', popupSkipSearch: true,
            popupNewUserDays: 0, popupManualCloseLimit: 0, chipSlideMs: 300
        },
        live_room: { intervalMin: 15, maxPerSession: 4, dailyCap: 4, fallbackMode: 'none' }
    };

    var SLOT_FALLBACK_OPTS = [
        { value: 'skip', label: '跳过，不留空位' },
        { value: 'hide', label: '隐藏广告位区域' },
        { value: 'none', label: '不展示推广' }
    ];

    function slotUx(code) {
        return SLOT_UX[code] || {
            place: '页面内广告位',
            placeHint: '按产品配置出现在对应页面。',
            h5Title: 'H5 预览',
            webTitle: 'WEB 预览'
        };
    }

    function numOr(v, fallback) {
        var n = Number(v);
        return isFinite(n) && n >= 0 ? n : fallback;
    }

    function resolveSlotRules(slot) {
        var code = slot && slot.code;
        var d = SLOT_RULE_DEFAULTS[code] || SLOT_RULE_DEFAULTS.feed_video;
        var caps = (window.FLAdStore && FLAdStore.getFreqCaps && FLAdStore.getFreqCaps()) || {};
        return {
            insertEvery: numOr(slot.insertEvery, d.insertEvery != null ? d.insertEvery : 5),
            maxPerSession: numOr(slot.maxPerSession, d.maxPerSession != null ? d.maxPerSession : 3),
            rotateSec: numOr(slot.rotateSec, d.rotateSec != null ? d.rotateSec : 5),
            intervalMin: numOr(slot.intervalMin, d.intervalMin != null ? d.intervalMin : 15),
            dailyCap: numOr(slot.dailyCap != null ? slot.dailyCap : caps[code], d.dailyCap != null ? d.dailyCap : 3),
            fallbackMode: slot.fallbackMode || d.fallbackMode || 'skip',
            closable: slot.closable != null ? !!slot.closable : (d.closable !== false),
            popupEnabled: slot.popupEnabled != null ? !!slot.popupEnabled : d.popupEnabled !== false,
            popupStaySec: numOr(slot.popupStaySec, d.popupStaySec != null ? d.popupStaySec : 5),
            popupMaskCloses: slot.popupMaskCloses != null ? !!slot.popupMaskCloses : d.popupMaskCloses !== false,
            popupPerAdDaily: numOr(slot.popupPerAdDaily, d.popupPerAdDaily != null ? d.popupPerAdDaily : 3),
            popupMinIntervalHours: numOr(slot.popupMinIntervalHours, d.popupMinIntervalHours != null ? d.popupMinIntervalHours : 1),
            popupDailyTotal: slot.popupDailyTotal == null || slot.popupDailyTotal === '' ? '' : numOr(slot.popupDailyTotal, ''),
            popupSkipSearch: slot.popupSkipSearch != null ? !!slot.popupSkipSearch : d.popupSkipSearch !== false,
            popupNewUserDays: numOr(slot.popupNewUserDays, d.popupNewUserDays != null ? d.popupNewUserDays : 0),
            popupManualCloseLimit: numOr(slot.popupManualCloseLimit, d.popupManualCloseLimit != null ? d.popupManualCloseLimit : 0),
            chipSlideMs: numOr(slot.chipSlideMs, d.chipSlideMs != null ? d.chipSlideMs : 300)
        };
    }

    function fallbackLabel(mode) {
        for (var i = 0; i < SLOT_FALLBACK_OPTS.length; i++) {
            if (SLOT_FALLBACK_OPTS[i].value === mode) return SLOT_FALLBACK_OPTS[i].label;
        }
        return '跳过，不留空位';
    }

    function formatSlotRulesSummary(slot) {
        var r = resolveSlotRules(slot);
        if (slot.code === 'home_banner') {
            return '轮播 ' + r.rotateSec + ' 秒 · 同屏最多 ' + r.maxPerSession + ' 条' +
                (r.closable ? ' · 可关闭' : '') +
                ' · 每日 ' + r.dailyCap + ' 次 · 弹框 ' + r.popupStaySec + ' 秒 · 单条每天 ' + r.popupPerAdDaily +
                ' 次 · 间隔 ' + r.popupMinIntervalHours + ' 小时 · ' + fallbackLabel(r.fallbackMode);
        }
        if (slot.code === 'live_room') {
            return '每 ' + r.intervalMin + ' 分钟可展 1 次 · 单场最多 ' + r.maxPerSession +
                ' 次 · 每日 ' + r.dailyCap + ' 次 · ' + fallbackLabel(r.fallbackMode);
        }
        return '至少隔 ' + r.insertEvery + ' 条 · 单次最多 ' + r.maxPerSession +
            ' 条 · 每日 ' + r.dailyCap + ' 次 · ' + fallbackLabel(r.fallbackMode);
    }

    function applySlotRulesRuntime(code, rules) {
        if (window.FLAdService && FLAdService.DELIVERY_RULES && FLAdService.DELIVERY_RULES[code]) {
            var dr = FLAdService.DELIVERY_RULES[code];
            if (code === 'feed_video') {
                dr.minContentBetween = rules.insertEvery;
                dr.maxPerSession = rules.maxPerSession;
            } else if (code === 'home_banner') {
                dr.maxPerSession = rules.maxPerSession;
                dr.rotateMs = Math.max(1, rules.rotateSec) * 1000;
            } else if (code === 'live_room') {
                dr.maxPerSession = 1;
            }
        }
        if (window.FLAdService && FLAdService.saveFreqCaps) {
            var caps = FLAdStore.getFreqCaps();
            caps[code] = rules.dailyCap;
            FLAdService.saveFreqCaps(caps);
        } else if (window.FLAdStore) {
            var data = FLAdStore.load();
            data.freqCaps = data.freqCaps || {};
            data.freqCaps[code] = rules.dailyCap;
            FLAdStore.save(data);
        }
    }

    function slotRulesFormHtml(slot) {
        var r = resolveSlotRules(slot);
        var code = slot.code;
        var fallbackOpts = SLOT_FALLBACK_OPTS.map(function (o) {
            return '<option value="' + o.value + '"' + (o.value === r.fallbackMode ? ' selected' : '') + '>' +
                esc(o.label) + '</option>';
        }).join('');
        var rows = '';
        if (code === 'feed_video') {
            rows +=
                '<div class="ad-slot-rule-item">' +
                '<label for="slotRuleInsertEvery">插入间隔</label>' +
                '<div class="ad-slot-rule-ctrl"><input class="ant-input" type="number" id="slotRuleInsertEvery" min="1" max="50" step="1" value="' + r.insertEvery + '"><span class="ad-slot-rule-unit">条内容插 1 条广告</span></div>' +
                '<div class="ad-slot-rule-help">数值越大，广告越稀疏</div></div>' +
                '<div class="ad-slot-rule-item">' +
                '<label for="slotRuleMaxSession">单次浏览上限</label>' +
                '<div class="ad-slot-rule-ctrl"><input class="ant-input" type="number" id="slotRuleMaxSession" min="1" max="20" step="1" value="' + r.maxPerSession + '"><span class="ad-slot-rule-unit">条 / 次浏览</span></div></div>';
        } else if (code === 'home_banner') {
            rows +=
                '<div class="ad-slot-rule-item">' +
                '<label for="slotRuleRotateSec">轮播间隔</label>' +
                '<div class="ad-slot-rule-ctrl"><input class="ant-input" type="number" id="slotRuleRotateSec" min="1" max="60" step="1" value="' + r.rotateSec + '"><span class="ad-slot-rule-unit">秒</span></div></div>' +
                '<div class="ad-slot-rule-item">' +
                '<label for="slotRuleMaxSession">同屏最多</label>' +
                '<div class="ad-slot-rule-ctrl"><input class="ant-input" type="number" id="slotRuleMaxSession" min="1" max="10" step="1" value="' + r.maxPerSession + '"><span class="ad-slot-rule-unit">条</span></div></div>' +
                '<div class="ad-slot-rule-item">' +
                '<label for="slotRuleClosable">允许关闭</label>' +
                '<div class="ad-slot-rule-ctrl"><select class="ant-input" id="slotRuleClosable">' +
                '<option value="1"' + (r.closable ? ' selected' : '') + '>是</option>' +
                '<option value="0"' + (!r.closable ? ' selected' : '') + '>否</option>' +
                '</select></div></div>' +
                '<div class="ad-slot-rule-item" style="grid-column:1/-1"><strong>H5 弹框 / 图章</strong></div>' +
                '<div class="ad-slot-rule-item"><label for="slotRulePopupOn">弹框总开关</label>' +
                '<div class="ad-slot-rule-ctrl"><select class="ant-input" id="slotRulePopupOn">' +
                '<option value="1"' + (r.popupEnabled ? ' selected' : '') + '>开</option>' +
                '<option value="0"' + (!r.popupEnabled ? ' selected' : '') + '>关（只显示图章）</option></select></div></div>' +
                '<div class="ad-slot-rule-item"><label for="slotRulePopupStay">弹框停留</label>' +
                '<div class="ad-slot-rule-ctrl"><input class="ant-input" type="number" id="slotRulePopupStay" min="1" max="15" step="1" value="' + r.popupStaySec + '"><span class="ad-slot-rule-unit">秒</span></div></div>' +
                '<div class="ad-slot-rule-item"><label for="slotRulePopupMask">点遮罩关闭</label>' +
                '<div class="ad-slot-rule-ctrl"><select class="ant-input" id="slotRulePopupMask">' +
                '<option value="1"' + (r.popupMaskCloses ? ' selected' : '') + '>是</option>' +
                '<option value="0"' + (!r.popupMaskCloses ? ' selected' : '') + '>否</option></select></div></div>' +
                '<div class="ad-slot-rule-item"><label for="slotRulePopupPerAd">单条每天最多弹</label>' +
                '<div class="ad-slot-rule-ctrl"><input class="ant-input" type="number" id="slotRulePopupPerAd" min="1" max="20" step="1" value="' + r.popupPerAdDaily + '"><span class="ad-slot-rule-unit">次 / 广告</span></div></div>' +
                '<div class="ad-slot-rule-item"><label for="slotRulePopupGap">两次弹框最小间隔</label>' +
                '<div class="ad-slot-rule-ctrl"><input class="ant-input" type="number" id="slotRulePopupGap" min="0" max="24" step="1" value="' + r.popupMinIntervalHours + '"><span class="ad-slot-rule-unit">小时</span></div></div>' +
                '<div class="ad-slot-rule-item"><label for="slotRulePopupTotal">弹框总数（每天）</label>' +
                '<div class="ad-slot-rule-ctrl"><input class="ant-input" type="number" id="slotRulePopupTotal" min="1" max="99" step="1" placeholder="不限" value="' + (r.popupDailyTotal === '' ? '' : r.popupDailyTotal) + '"><span class="ad-slot-rule-unit">留空 = 不限</span></div></div>' +
                '<div class="ad-slot-rule-item"><label for="slotRulePopupSearch">搜索来源不弹</label>' +
                '<div class="ad-slot-rule-ctrl"><select class="ant-input" id="slotRulePopupSearch">' +
                '<option value="1"' + (r.popupSkipSearch ? ' selected' : '') + '>是</option>' +
                '<option value="0"' + (!r.popupSkipSearch ? ' selected' : '') + '>否</option></select></div></div>' +
                '<div class="ad-slot-rule-item"><label for="slotRuleNewUser">新用户保护天数</label>' +
                '<div class="ad-slot-rule-ctrl"><input class="ant-input" type="number" id="slotRuleNewUser" min="0" max="7" step="1" value="' + r.popupNewUserDays + '"><span class="ad-slot-rule-unit">0 = 关，首期不生效</span></div></div>' +
                '<div class="ad-slot-rule-item"><label for="slotRuleManualCool">手动关闭冷却</label>' +
                '<div class="ad-slot-rule-ctrl"><input class="ant-input" type="number" id="slotRuleManualCool" min="0" max="9" step="1" value="' + r.popupManualCloseLimit + '"><span class="ad-slot-rule-unit">0 = 关，首期不生效</span></div></div>' +
                '<div class="ad-slot-rule-item"><label for="slotRuleSlideMs">图章切换时长</label>' +
                '<div class="ad-slot-rule-ctrl"><input class="ant-input" type="number" id="slotRuleSlideMs" min="100" max="1000" step="50" value="' + r.chipSlideMs + '"><span class="ad-slot-rule-unit">毫秒 · 左右滑动</span></div></div>';
        } else {
            rows +=
                '<div class="ad-slot-rule-item">' +
                '<label for="slotRuleIntervalMin">展示间隔</label>' +
                '<div class="ad-slot-rule-ctrl"><input class="ant-input" type="number" id="slotRuleIntervalMin" min="1" max="120" step="1" value="' + r.intervalMin + '"><span class="ad-slot-rule-unit">分钟可展示 1 次</span></div></div>' +
                '<div class="ad-slot-rule-item">' +
                '<label for="slotRuleMaxSession">单场次上限</label>' +
                '<div class="ad-slot-rule-ctrl"><input class="ant-input" type="number" id="slotRuleMaxSession" min="1" max="20" step="1" value="' + r.maxPerSession + '"><span class="ad-slot-rule-unit">次 / 场</span></div></div>';
        }
        rows +=
            '<div class="ad-slot-rule-item">' +
            '<label for="slotRuleDailyCap">每日频次上限</label>' +
            '<div class="ad-slot-rule-ctrl"><input class="ant-input" type="number" id="slotRuleDailyCap" min="1" max="50" step="1" value="' + r.dailyCap + '"><span class="ad-slot-rule-unit">次 / 用户 / 广告</span></div>' +
            '<div class="ad-slot-rule-help">同一用户对同一广告一天内最多曝光次数</div></div>' +
            '<div class="ad-slot-rule-item">' +
            '<label for="slotRuleFallback">没有广告时</label>' +
            '<div class="ad-slot-rule-ctrl"><select class="ant-input" id="slotRuleFallback">' + fallbackOpts + '</select></div></div>';
        return '<div class="ad-slot-rules-form">' +
            '<p class="ad-slot-rules-hint">' + esc(slotUx(code).placeHint) + '</p>' +
            '<div class="ad-slot-rules-grid">' + rows + '</div></div>';
    }

    function readSlotRulesForm(code) {
        var d = SLOT_RULE_DEFAULTS[code] || SLOT_RULE_DEFAULTS.feed_video;
        var maxEl = document.getElementById('slotRuleMaxSession');
        var dailyEl = document.getElementById('slotRuleDailyCap');
        var fbEl = document.getElementById('slotRuleFallback');
        var rules = {
            insertEvery: d.insertEvery,
            maxPerSession: numOr(maxEl && maxEl.value, d.maxPerSession),
            rotateSec: d.rotateSec,
            intervalMin: d.intervalMin,
            dailyCap: numOr(dailyEl && dailyEl.value, d.dailyCap),
            fallbackMode: (fbEl && fbEl.value) || d.fallbackMode,
            closable: d.closable !== false
        };
        if (code === 'feed_video') {
            var ins = document.getElementById('slotRuleInsertEvery');
            rules.insertEvery = numOr(ins && ins.value, d.insertEvery);
        } else if (code === 'home_banner') {
            var rot = document.getElementById('slotRuleRotateSec');
            var clo = document.getElementById('slotRuleClosable');
            rules.rotateSec = numOr(rot && rot.value, d.rotateSec);
            rules.closable = !(clo && clo.value === '0');
            var popOn = document.getElementById('slotRulePopupOn');
            var popStay = document.getElementById('slotRulePopupStay');
            var popMask = document.getElementById('slotRulePopupMask');
            var popPer = document.getElementById('slotRulePopupPerAd');
            var popGap = document.getElementById('slotRulePopupGap');
            var popTotal = document.getElementById('slotRulePopupTotal');
            var popSearch = document.getElementById('slotRulePopupSearch');
            var popNew = document.getElementById('slotRuleNewUser');
            var popCool = document.getElementById('slotRuleManualCool');
            var slide = document.getElementById('slotRuleSlideMs');
            rules.popupEnabled = !(popOn && popOn.value === '0');
            rules.popupStaySec = numOr(popStay && popStay.value, d.popupStaySec || 5);
            rules.popupMaskCloses = !(popMask && popMask.value === '0');
            rules.popupPerAdDaily = numOr(popPer && popPer.value, d.popupPerAdDaily || 3);
            rules.popupMinIntervalHours = numOr(popGap && popGap.value, d.popupMinIntervalHours != null ? d.popupMinIntervalHours : 1);
            rules.popupDailyTotal = popTotal && String(popTotal.value).trim() !== '' ? numOr(popTotal.value, '') : '';
            rules.popupSkipSearch = !(popSearch && popSearch.value === '0');
            rules.popupNewUserDays = numOr(popNew && popNew.value, 0);
            rules.popupManualCloseLimit = numOr(popCool && popCool.value, 0);
            rules.chipSlideMs = numOr(slide && slide.value, d.chipSlideMs || 300);
        } else if (code === 'live_room') {
            var im = document.getElementById('slotRuleIntervalMin');
            rules.intervalMin = numOr(im && im.value, d.intervalMin);
        }
        return rules;
    }

    function persistSlotRules(code, rules) {
        var data = FLAdStore.load();
        data.slots.forEach(function (s) {
            if (s.code !== code) return;
            s.insertEvery = rules.insertEvery;
            s.maxPerSession = rules.maxPerSession;
            s.rotateSec = rules.rotateSec;
            s.intervalMin = rules.intervalMin;
            s.dailyCap = rules.dailyCap;
            s.fallbackMode = rules.fallbackMode;
            s.closable = rules.closable;
            if (code === 'home_banner') {
                s.popupEnabled = rules.popupEnabled;
                s.popupStaySec = rules.popupStaySec;
                s.popupMaskCloses = rules.popupMaskCloses;
                s.popupPerAdDaily = rules.popupPerAdDaily;
                s.popupMinIntervalHours = rules.popupMinIntervalHours;
                s.popupDailyTotal = rules.popupDailyTotal;
                s.popupSkipSearch = rules.popupSkipSearch;
                s.popupNewUserDays = rules.popupNewUserDays;
                s.popupManualCloseLimit = rules.popupManualCloseLimit;
                s.chipSlideMs = rules.chipSlideMs;
            }
            if (code === 'feed_video') {
                s.interval = '至少隔 ' + rules.insertEvery + ' 条内容插 1 条；单次浏览最多 ' + rules.maxPerSession + ' 条';
                s.cap = '同用户同广告每日最多 ' + rules.dailyCap + ' 次';
            } else if (code === 'home_banner') {
                s.interval = '多条轮播 ' + rules.rotateSec + 's；同屏最多 ' + rules.maxPerSession + ' 条' + (rules.closable ? '；可关闭' : '');
                s.cap = '同用户同广告每日最多 ' + rules.dailyCap + ' 次';
            } else {
                s.interval = '每 ' + rules.intervalMin + ' 分钟可展示 1 次';
                s.cap = '单场次最多 ' + rules.maxPerSession + ' 次 · 每日最多 ' + rules.dailyCap + ' 次';
            }
            s.fallback = fallbackLabel(rules.fallbackMode);
        });
        FLAdStore.save(data);
        applySlotRulesRuntime(code, rules);
        FLAdStore.pushOpLog({ action: '更新广告位展示规则', target: code });
    }

    function slotPreviewMock(code) {
        var ux = slotUx(code);
        var h5Inner = '';
        var webInner = '';
        if (code === 'home_banner') {
            h5Inner =
                '<div class="ad-slot-mock-phone-bar" style="position:relative">' +
                '<span style="position:absolute;right:4px;top:2px;width:36px;height:14px;border-radius:3px;background:#7c3aed;color:#fff;font-size:8px;line-height:14px;text-align:center">图章</span></div>' +
                '<div class="ad-slot-mock-ad" style="width:42px;height:56px;margin:6px auto;border-radius:6px">弹框</div>' +
                '<div class="ad-slot-mock-block"></div><div class="ad-slot-mock-block short"></div>';
            webInner =
                '<div class="ad-slot-mock-web-side"></div>' +
                '<div class="ad-slot-mock-web-main">' +
                '<div class="ad-slot-mock-ad ad-slot-mock-ad--banner">广告 · 首页 Banner</div>' +
                '<div class="ad-slot-mock-block"></div><div class="ad-slot-mock-block"></div>' +
                '</div>';
        } else if (code === 'live_room') {
            h5Inner =
                '<div class="ad-slot-mock-live">' +
                '<div class="ad-slot-mock-live-stage">直播画面</div>' +
                '<div class="ad-slot-mock-ad ad-slot-mock-ad--chip">广告小卡</div>' +
                '</div>';
            webInner =
                '<div class="ad-slot-mock-web-live">' +
                '<div class="ad-slot-mock-live-stage">直播画面</div>' +
                '<div class="ad-slot-mock-web-live-side">' +
                '<div class="ad-slot-mock-block short"></div>' +
                '<div class="ad-slot-mock-ad ad-slot-mock-ad--chip">推广小卡</div>' +
                '<div class="ad-slot-mock-ad ad-slot-mock-ad--bar">底栏推广</div>' +
                '</div></div>';
        } else {
            h5Inner =
                '<div class="ad-slot-mock-phone-bar"></div>' +
                '<div class="ad-slot-mock-block"></div>' +
                '<div class="ad-slot-mock-ad ad-slot-mock-ad--feed">广告 · 信息流</div>' +
                '<div class="ad-slot-mock-block"></div><div class="ad-slot-mock-block short"></div>';
            webInner =
                '<div class="ad-slot-mock-web-side"></div>' +
                '<div class="ad-slot-mock-web-main">' +
                '<div class="ad-slot-mock-block"></div>' +
                '<div class="ad-slot-mock-ad ad-slot-mock-ad--feed">广告 · 信息流卡片</div>' +
                '<div class="ad-slot-mock-block"></div>' +
                '</div>';
        }
        return '<div class="ad-slot-preview-modal">' +
            '<p class="ad-slot-preview-lead">' + esc(ux.placeHint) + '</p>' +
            '<div class="ad-slot-preview-grid">' +
            '<div class="ad-slot-preview-pane">' +
            '<div class="ad-slot-preview-pane-title"><i class="fa-solid fa-mobile-screen"></i> ' + esc(ux.h5Title) + '</div>' +
            '<div class="ad-slot-mock ad-slot-mock--h5">' + h5Inner + '</div></div>' +
            '<div class="ad-slot-preview-pane">' +
            '<div class="ad-slot-preview-pane-title"><i class="fa-solid fa-display"></i> ' + esc(ux.webTitle) + '</div>' +
            '<div class="ad-slot-mock ad-slot-mock--web">' + webInner + '</div></div>' +
            '</div></div>';
    }

    function openSlotPreview(code) {
        var slot = FLAdStore.getSlots().filter(function (x) { return x.code === code; })[0];
        if (!slot || !window.AdminModal) return;
        AdminModal.open({
            title: '效果预览 · ' + slot.name,
            body: slotPreviewMock(code),
            width: 860,
            footer: '<button type="button" class="ant-btn ant-btn-primary" data-modal-close>关闭</button>'
        });
    }

    function renderSlots() {
        var tbody = document.getElementById('adSlotsBody');
        if (!tbody) return;
        var list = FLAdStore.getSlots();
        var pager = getPager('adSlotsBody', renderSlots);
        if (pager) pager.setTotal(list.length);
        var pageList = pager ? pager.getSlice(list) : list;
        var start = pager ? (pager.getPage() - 1) * pager.getPageSize() : 0;
        tbody.innerHTML = pageList.map(function (s, i) {
            var ux = slotUx(s.code);
            var rules = esc(formatSlotRulesSummary(s));
            var placeCell =
                '<div class="ad-slot-place">' +
                '<div class="ad-slot-place-title">' + esc(ux.place) + '</div>' +
                '<button type="button" class="ant-btn ant-btn-link ant-btn-sm ad-slot-preview-btn" data-slot-preview="' + esc(s.code) + '"><i class="fa-regular fa-eye"></i> 效果预览</button>' +
                '</div>';
            return '<tr>' +
                '<td>' + (start + i + 1) + '</td>' +
                '<td><span class="ad-slot-name">' + esc(s.name) + '</span></td>' +
                '<td><code>' + esc(s.code) + '</code></td>' +
                '<td>' + placeCell + '</td>' +
                '<td>' + esc(s.types.join('、')) + '</td>' +
                '<td>' + esc(s.spec) + '</td>' +
                '<td>' + rules + '</td>' +
                '<td>' + (s.enabled ? '<span class="ant-tag ant-tag-green">启用</span>' : '<span class="ant-tag">停用</span>') + '</td>' +
                '<td class="ad-cell-ops">' +
                '<button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-slot-rules="' + esc(s.code) + '">展示规则</button> ' +
                '<button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-slot-toggle="' + esc(s.code) + '">' + (s.enabled ? '停用' : '启用') + '</button>' +
                '</td></tr>';
        }).join('');
        var table = tbody.closest('table');
        if (table && !table.dataset.slotBound) {
            table.dataset.slotBound = '1';
            table.addEventListener('click', function (e) {
                var previewBtn = e.target.closest('[data-slot-preview]');
                if (previewBtn) {
                    openSlotPreview(previewBtn.getAttribute('data-slot-preview'));
                    return;
                }
                var rulesBtn = e.target.closest('[data-slot-rules]');
                if (rulesBtn) {
                    var codeR = rulesBtn.getAttribute('data-slot-rules');
                    var slot = FLAdStore.getSlots().filter(function (x) { return x.code === codeR; })[0];
                    if (!slot || !window.AdminModal) return;
                    AdminModal.open({
                        title: '展示规则 · ' + slot.name,
                        body: slotRulesFormHtml(slot),
                        width: 520,
                        footer: '<button type="button" class="ant-btn" data-modal-close>取消</button>' +
                            '<button type="button" class="ant-btn ant-btn-primary" id="slotRulesSave">保存</button>',
                        onMount: function () {
                            document.getElementById('slotRulesSave').onclick = function () {
                                var rules = readSlotRulesForm(codeR);
                                if (rules.insertEvery < 1 || rules.maxPerSession < 1 || rules.dailyCap < 1) {
                                    toast('请填写有效的正整数参数');
                                    return;
                                }
                                persistSlotRules(codeR, rules);
                                AdminModal.close();
                                renderSlots();
                                toast('展示规则已保存');
                            };
                        }
                    });
                    return;
                }
                var btn = e.target.closest('[data-slot-toggle]');
                if (!btn) return;
                var code = btn.getAttribute('data-slot-toggle');
                var data = FLAdStore.load();
                data.slots.forEach(function (s) { if (s.code === code) s.enabled = !s.enabled; });
                FLAdStore.save(data);
                renderSlots();
                toast('广告位状态已更新（原型）');
            });
        }
    }

    function advStatusTag(st) {
        var map = { approved: 'green', pending: 'orange', rejected: 'red', restricted: 'gold', disabled: 'default' };
        var tag = map[st] || 'default';
        return '<span class="ant-tag ant-tag-' + tag + '">' + esc(FLAdStore.ADVERTISER_STATUS[st] || st) + '</span>';
    }

    function renderAdvertisers() {
        var tbody = document.getElementById('adAdvBody');
        if (!tbody) return;
        var list = FLAdStore.getAdvertisers();
        var qEl = document.getElementById('advFilterQ');
        var stEl = document.getElementById('advFilterStatus');
        var q = qEl && qEl.value ? qEl.value.trim().toLowerCase() : '';
        var st = stEl && stEl.value ? stEl.value : '';
        if (q) {
            list = list.filter(function (a) {
                return (a.uid && a.uid.toLowerCase().indexOf(q) >= 0) ||
                    (a.companyName && a.companyName.toLowerCase().indexOf(q) >= 0);
            });
        }
        if (st) list = list.filter(function (a) { return a.accountStatus === st; });
        if (!list.length) list = [{ uid: FLAdStore.DEMO_UID, accountStatus: 'approved', companyName: '演示主体', totalRecharge: 5000, totalSpend: 3399.5, violations: 0 }];
        var pager = getPager('adAdvBody', renderAdvertisers);
        if (pager) pager.setTotal(list.length);
        var pageList = pager ? pager.getSlice(list) : list;
        var start = pager ? (pager.getPage() - 1) * pager.getPageSize() : 0;
        tbody.innerHTML = pageList.map(function (a, i) {
            var ads = FLAdStore.getAds({ uid: a.uid });
            var st = a.accountStatus || '';
            var ops = '<button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-adv-detail="' + esc(a.uid) + '">详情</button>';
            /* 待审在本页直接通过/驳回；限制发布仅对已通过；已限制可解除 */
            if (st === 'approved') {
                ops += ' <button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-adv-restrict="' + esc(a.uid) + '">限制发布</button>';
            } else if (st === 'restricted') {
                ops += ' <button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-adv-unrestrict="' + esc(a.uid) + '">解除限制</button>';
            } else if (st === 'pending') {
                ops += ' <button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-adv-qual-ok="' + esc(a.uid) + '">通过</button>' +
                    ' <button type="button" class="ant-btn ant-btn-link ant-btn-sm" style="color:#cf1322" data-adv-qual-no="' + esc(a.uid) + '">驳回</button>';
            } else if (st === 'rejected') {
                ops += ' <span style="color:rgba(0,0,0,.35);font-size:12px">已驳回</span>';
            } else if (st === 'disabled') {
                ops += ' <span style="color:rgba(0,0,0,.35);font-size:12px">已禁用</span>';
            }
            return '<tr><td>' + (start + i + 1) + '</td><td><code>' + esc(a.uid) + '</code></td><td>' + esc(a.companyName || '—') + '</td><td>' + advStatusTag(a.accountStatus) + '</td><td>' + ads.length + '</td><td>' + (a.totalRecharge != null ? a.totalRecharge : '5,000') + ' USDT</td><td>' + (a.totalSpend != null ? a.totalSpend : '—') + ' USDT</td><td>' + (a.violationCount || a.violations || 0) + '</td><td class="ad-cell-ops">' + ops + '</td></tr>';
        }).join('');
        if (tbody && !tbody.dataset.advBound) {
            tbody.dataset.advBound = '1';
            tbody.addEventListener('click', function (e) {
                var det = e.target.closest('[data-adv-detail]');
                var rst = e.target.closest('[data-adv-restrict]');
                var unrst = e.target.closest('[data-adv-unrestrict]');
                var qualOk = e.target.closest('[data-adv-qual-ok]');
                var qualNo = e.target.closest('[data-adv-qual-no]');
                if (qualOk) {
                    var okUid = qualOk.getAttribute('data-adv-qual-ok');
                    if (!window.FLAdService) return;
                    var okRes = FLAdService.adminReviewAdvertiser(okUid, true);
                    if (!okRes || !okRes.ok) {
                        toast((okRes && okRes.message) || '操作失败');
                        return;
                    }
                    toast('资质已通过');
                    renderAdvertisers();
                    return;
                }
                if (qualNo) {
                    var rejectUid = qualNo.getAttribute('data-adv-qual-no');
                    if (!window.FLAdService || !window.AdminModal) return;
                    AdminModal.open({
                        title: '驳回资质申请',
                        body: '<textarea id="qualRejectReason" class="ant-input" rows="3" placeholder="驳回原因（必填）" style="width:100%"></textarea>',
                        footer: '<button type="button" class="ant-btn" data-modal-close>取消</button><button type="button" class="ant-btn ant-btn-danger" id="qualRejectBtn">确认驳回</button>',
                        width: 440
                    });
                    setTimeout(function () {
                        var btn = document.getElementById('qualRejectBtn');
                        if (btn) btn.onclick = function () {
                            var r = (document.getElementById('qualRejectReason') || {}).value || '';
                            if (!r.trim()) { toast('请填写驳回原因'); return; }
                            var noRes = FLAdService.adminReviewAdvertiser(rejectUid, false, r.trim());
                            if (!noRes || !noRes.ok) {
                                toast((noRes && noRes.message) || '操作失败');
                                return;
                            }
                            AdminModal.close();
                            toast('已驳回');
                            renderAdvertisers();
                        };
                    }, 0);
                    return;
                }
                if (det) {
                    var uid = det.getAttribute('data-adv-detail');
                    var a = FLAdStore.getAdvertisers().filter(function (x) { return x.uid === uid; })[0];
                    if (!a || !window.AdminModal) return;
                    var extra = '';
                    if (a.accountStatus === 'rejected' && a.rejectReason) {
                        extra = '<br>驳回原因：' + esc(a.rejectReason);
                    }
                    if (a.accountStatus === 'restricted' && a.restrictReason) {
                        extra = '<br>限制原因：' + esc(a.restrictReason);
                    }
                    AdminModal.open({
                        title: '广告主 · ' + uid,
                        body: '<p style="font-size:13px;line-height:1.7">主体：<b>' + esc(a.companyName || '—') + '</b><br>联系：' + esc(a.contact || '—') +
                            '<br>状态：' + advStatusTag(a.accountStatus) + '<br>申请时间：' + esc((a.applyAt || '').slice(0, 19).replace('T', ' ')) + extra + '</p>'
                    });
                }
                if (rst) {
                    var uid2 = rst.getAttribute('data-adv-restrict');
                    confirmDanger('限制该 UID 发布广告？用户将无法创建付费广告。', function () {
                        if (window.FLAdService) FLAdService.adminSetAdvertiserStatus(uid2, 'restricted', '运营限制发布');
                        else {
                            var data = FLAdStore.load();
                            data.advertisers.forEach(function (x) { if (x.uid === uid2) x.accountStatus = 'restricted'; });
                            FLAdStore.save(data);
                        }
                        toast('已限制发布');
                        renderAdvertisers();
                    });
                }
                if (unrst) {
                    var uid3 = unrst.getAttribute('data-adv-unrestrict');
                    confirmDanger('解除限制并恢复为「已通过」？', function () {
                        if (window.FLAdService) FLAdService.adminSetAdvertiserStatus(uid3, 'approved', '运营解除限制');
                        else {
                            var data2 = FLAdStore.load();
                            data2.advertisers.forEach(function (x) {
                                if (x.uid === uid3) {
                                    x.accountStatus = 'approved';
                                    x.restrictReason = '';
                                }
                            });
                            FLAdStore.save(data2);
                        }
                        toast('已解除限制');
                        renderAdvertisers();
                    });
                }
            });
        }
    }

    function renderPackages() {
        var tbody = document.getElementById('adPkgBody');
        if (!tbody) return;
        var list = FLAdStore.getPackages();
        var pager = getPager('adPkgBody', renderPackages);
        if (pager) pager.setTotal(list.length);
        var pageList = pager ? pager.getSlice(list) : list;
        tbody.innerHTML = pageList.map(function (p) {
            var slot = slotName(p.slotCode);
            return '<tr><td><code>' + esc(p.id) + '</code></td><td>' + esc(slot) + '</td><td><input class="ant-input" style="min-width:160px" data-pkg-name="' + esc(p.id) + '" value="' + esc(p.name) + '"></td><td><input class="ant-input" style="width:72px" data-pkg-days="' + esc(p.id) + '" value="' + p.durationDays + '"> 天</td><td><input class="ant-input" style="width:96px" data-pkg-imps="' + esc(p.id) + '" value="' + (p.effectiveImpressions != null ? p.effectiveImpressions : '') + '"> 次</td><td><input class="ant-input" style="width:96px" data-price="' + esc(p.id) + '" value="' + p.priceUsdt + '"></td><td><span class="ad-switch ' + (p.enabled ? 'on' : '') + '" data-switch data-pkg="' + esc(p.id) + '" aria-checked="' + (p.enabled ? 'true' : 'false') + '" role="switch"></span></td><td class="ad-cell-ops"><button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-save="' + esc(p.id) + '">保存</button></td></tr>';
        }).join('');
        if (window.AdAdminLayout) AdAdminLayout.bindSwitch(tbody.closest('.ant-card') || document);
        tbody.onclick = function (e) {
            var sw = e.target.closest('[data-switch][data-pkg]');
            if (sw) {
                var id = sw.getAttribute('data-pkg');
                var data = FLAdStore.load();
                data.packages.forEach(function (p) { if (p.id === id) p.enabled = sw.classList.contains('on'); });
                FLAdStore.save(data);
                toast('套餐可售状态已更新（原型）');
                return;
            }
            var b = e.target.closest('[data-save]');
            if (!b) return;
            if (window.FLAdService) {
                var perm = FLAdService.requireAdminPerm('package');
                if (!perm.ok) { toast(perm.message); return; }
            }
            confirmDanger('确认保存套餐名称、周期、有效曝光与价格？已购订单保留 priceSnapshot 不受影响。', function () {
                var id = b.getAttribute('data-save');
                var inp = document.querySelector('[data-price="' + id + '"]');
                var nameInp = document.querySelector('[data-pkg-name="' + id + '"]');
                var daysInp = document.querySelector('[data-pkg-days="' + id + '"]');
                var impsInp = document.querySelector('[data-pkg-imps="' + id + '"]');
                var data = FLAdStore.load();
                data.packages.forEach(function (p) {
                    if (p.id === id) {
                        p.priceUsdt = Number(inp.value);
                        if (nameInp) p.name = nameInp.value.trim() || p.name;
                        if (daysInp) p.durationDays = Math.max(1, Number(daysInp.value) || p.durationDays);
                        if (impsInp) p.effectiveImpressions = Math.max(1, Number(impsInp.value) || p.effectiveImpressions || 1);
                        p.version = (p.version || 1) + 1;
                    }
                });
                FLAdStore.save(data);
                FLAdStore.pushOpLog({ action: '修改套餐', target: id });
                toast('已保存（原型）');
            });
        };
    }

    function bindPackageAdd() {
        var btn = document.getElementById('adPkgAddBtn');
        if (!btn || btn.dataset.bound) return;
        btn.dataset.bound = '1';
        btn.onclick = function () {
            if (!window.AdminModal) return;
            var slots = FLAdStore.getSlots();
            var opts = slots.map(function (s) {
                return '<option value="' + esc(s.code) + '">' + esc(s.name) + '</option>';
            }).join('');
            AdminModal.open({
                title: '新增套餐',
                body: '<div style="font-size:13px">' +
                    '<p><label>名称</label><input class="ant-input" id="pkgNewName" style="width:100%" placeholder="如 信息流·7天·有效曝光次数100次"></p>' +
                    '<p><label>广告位</label><select class="ant-input" id="pkgNewSlot" style="width:100%">' + opts + '</select></p>' +
                    '<p><label>投放天数</label><input class="ant-input" id="pkgNewDays" type="number" min="1" value="7" style="width:100%"></p>' +
                    '<p><label>有效曝光次数</label><input class="ant-input" id="pkgNewImps" type="number" min="1" value="100" style="width:100%"></p>' +
                    '<p class="ad-muted" style="font-size:12px;margin:-4px 0 8px">同一用户多次推送计 1 次；达配额或到期后停投。</p>' +
                    '<p><label>价格 USDT</label><input class="ant-input" id="pkgNewPrice" type="number" min="1" value="10" style="width:100%"></p>' +
                    '</div>',
                footer: '<button type="button" class="ant-btn ant-btn-primary" id="pkgNewSave">上架</button>',
                onMount: function () {
                    document.getElementById('pkgNewSave').onclick = function () {
                        var data = FLAdStore.load();
                        data.packages = data.packages || [];
                        var id = 'PKG-' + Date.now();
                        data.packages.push({
                            id: id,
                            slotCode: document.getElementById('pkgNewSlot').value,
                            name: document.getElementById('pkgNewName').value.trim() || '新套餐',
                            durationDays: Number(document.getElementById('pkgNewDays').value) || 7,
                            effectiveImpressions: Number(document.getElementById('pkgNewImps').value) || 100,
                            priceUsdt: Number(document.getElementById('pkgNewPrice').value) || 10,
                            enabled: true,
                            version: 1
                        });
                        FLAdStore.save(data);
                        FLAdStore.pushOpLog({ action: '新增套餐', target: id });
                        AdminModal.close();
                        renderPackages();
                        toast('套餐已新增（默认可售）');
                    };
                }
            });
        };
    }

    function renderFinance() {
        var tbody = document.getElementById('adFinBody');
        if (!tbody) return;
        var acc = FLAdStore.load().account;
        var frozen = acc.frozen || 0;
        var avail = acc.balance || 0;
        var bal = document.getElementById('adFinBalance');
        if (bal) bal.textContent = (avail + frozen) + ' USDT';
        var fr = document.getElementById('adFinFrozen');
        if (fr) fr.textContent = frozen + ' USDT';
        var av = document.getElementById('adFinAvail');
        if (av) av.textContent = avail + ' USDT';
        var fin = FLAdStore.load().finance || [];
        var pager = getPager('adFinBody', renderFinance);
        if (pager) pager.setTotal(fin.length);
        if (!fin.length) {
            tbody.innerHTML = emptyRow(7, '暂无流水');
            return;
        }
        var pageList = pager ? pager.getSlice(fin) : fin;
        var start = pager ? (pager.getPage() - 1) * pager.getPageSize() : 0;
        tbody.innerHTML = pageList.map(function (f, i) {
            return '<tr><td>' + (start + i + 1) + '</td><td><code>' + esc(f.orderNo || f.id) + '</code></td><td>' + esc(f.uid) + '</td><td>' + esc(financeTypeLabel(f.type)) + '</td><td><b>' + f.amount + '</b> USDT</td><td>' + financeStatusTag(f.status) + '</td><td>' + esc(f.at.slice(0, 16).replace('T', ' ')) + '</td></tr>';
        }).join('');
    }

    function renderStats() {
        var ads = FLAdStore.getAds();
        var imp = 0; var clk = 0; var spend = 0; var conv = 0;
        ads.forEach(function (a) {
            var st = a.stats || {};
            imp += Number(st.impressions) || 0;
            clk += Number(st.clicks) || 0;
            spend += Number(st.spend) || 0;
            conv += Number(st.conversions) || 0;
        });
        ['stImp', 'stClk', 'stCtr', 'stSpend', 'stConv'].forEach(function (id, i) {
            var el = document.getElementById(id);
            if (!el) return;
            var vals = [
                imp.toLocaleString(),
                clk.toLocaleString(),
                (imp ? (clk / imp * 100).toFixed(2) + '%' : '0%'),
                Number(spend).toLocaleString(undefined, { maximumFractionDigits: 2 }),
                conv.toLocaleString()
            ];
            el.textContent = vals[i];
        });
        var tbody = document.getElementById('adStatsBody');
        if (tbody) {
            var pager = getPager('adStatsBody', renderStats);
            if (pager) pager.setTotal(ads.length);
            if (!ads.length) {
                tbody.innerHTML = emptyRow(10, '暂无统计数据');
            } else {
                var pageList = pager ? pager.getSlice(ads) : ads;
                var start = pager ? (pager.getPage() - 1) * pager.getPageSize() : 0;
                tbody.innerHTML = pageList.map(function (a, i) {
                    var st = a.stats || {};
                    var aImp = Number(st.impressions) || 0;
                    var aClk = Number(st.clicks) || 0;
                    var ctr = aImp ? (aClk / aImp * 100).toFixed(2) + '%' : '—';
                    return '<tr>' +
                        '<td>' + (start + i + 1) + '</td>' +
                        '<td><code>' + esc(a.id) + '</code></td>' +
                        '<td>' + esc(a.name) + '</td>' +
                        '<td>' + esc(FLAdStore.SOURCE[a.source] || a.source) + '</td>' +
                        '<td>' + aImp.toLocaleString() + '</td>' +
                        '<td>' + aClk.toLocaleString() + '</td>' +
                        '<td>' + ctr + '</td>' +
                        '<td>' + (Number(st.spend) || 0) + '</td>' +
                        '<td>' + (Number(st.conversions) || 0) + '</td>' +
                        '<td class="ad-cell-ops"><button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-ad-detail="' + esc(a.id) + '">详情</button></td>' +
                        '</tr>';
                }).join('');
            }
            if (!tbody.dataset.statsBound) {
                tbody.dataset.statsBound = '1';
                tbody.addEventListener('click', function (e) {
                    var btn = e.target.closest('[data-ad-detail]');
                    if (!btn) return;
                    showAdDetailModal(btn.getAttribute('data-ad-detail'));
                });
            }
        }
        var exp = document.getElementById('adStatsExport');
        if (exp) exp.onclick = function () { toast('已生成导出任务 AD-EXPORT-DEMO（原型）'); };
    }

    var RISK_TYPE_LABEL = {
        report: '用户举报',
        abnormal_click: '异常点击',
        abnormal_traffic: '异常流量',
        domain_block: '域名拦截',
        freq_cap: '频次超限',
        material: '素材风险',
        manual: '人工标记'
    };
    var RISK_STATUS_LABEL = {
        open: '待处理',
        reviewed: '已处理',
        closed: '已关闭',
        ignored: '已忽略'
    };

    function riskTypeLabel(t) { return RISK_TYPE_LABEL[t] || t || '—'; }
    function riskStatusLabel(s) { return RISK_STATUS_LABEL[s] || s || '—'; }

    function splitRiskReason(r) {
        var full = String(r.reason || '').trim();
        var detail = String(r.detail || '').trim();
        var label = String(r.reasonLabel || '').trim();
        if (r.type === 'report') {
            if (!label) {
                if (detail && full.indexOf('；' + detail) >= 0) {
                    label = full.replace('；' + detail, '').trim();
                } else if (detail && full.indexOf(';' + detail) >= 0) {
                    label = full.replace(';' + detail, '').trim();
                } else if (detail && full === detail) {
                    label = '';
                } else {
                    label = full;
                }
            }
            if (!label && full && !detail) label = full;
            return { label: label || '—', detail: detail || '—' };
        }
        return { label: full || detail || '—', detail: '—' };
    }

    function riskAdCell(r) {
        var id = r.adId || '—';
        var name = r.adName ? ('<div style="font-size:12px;color:rgba(0,0,0,.45);margin-top:2px">' + esc(r.adName) + '</div>') : '';
        return '<code>' + esc(id) + '</code>' + name;
    }

    function renderRisk() {
        var tbody = document.getElementById('adRiskBody');
        if (!tbody) return;
        var risks = FLAdStore.load().risk || [];
        var pager = getPager('adRiskBody', renderRisk);
        if (pager) pager.setTotal(risks.length);
        if (!risks.length) {
            tbody.innerHTML = emptyRow(9, '暂无风控事件');
        } else {
            var pageList = pager ? pager.getSlice(risks) : risks;
            var start = pager ? (pager.getPage() - 1) * pager.getPageSize() : 0;
            tbody.innerHTML = pageList.map(function (r, i) {
                var parts = splitRiskReason(r);
                var reporter = r.type === 'report' ? (r.uid || '—') : '—';
                return '<tr>' +
                    '<td>' + (start + i + 1) + '</td>' +
                    '<td><span class="ant-tag ant-tag-red">' + esc(riskTypeLabel(r.type)) + '</span></td>' +
                    '<td>' + riskAdCell(r) + '</td>' +
                    '<td>' + esc(parts.label) + '</td>' +
                    '<td style="max-width:240px;white-space:normal;word-break:break-word">' + esc(parts.detail) + '</td>' +
                    '<td>' + esc(reporter) + '</td>' +
                    '<td>' + esc(riskStatusLabel(r.status)) + '</td>' +
                    '<td>' + esc(String(r.at || '').slice(0, 16).replace('T', ' ')) + '</td>' +
                    '<td class="ad-cell-ops"><button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-risk-pause="' + esc(r.adId) + '">暂停广告</button></td>' +
                    '</tr>';
            }).join('');
        }
        var table = tbody.closest('table');
        if (table && !table.dataset.riskBound) {
            table.dataset.riskBound = '1';
            table.addEventListener('click', function (e) {
                var b = e.target.closest('[data-risk-pause]');
                if (!b) return;
                var id = b.getAttribute('data-risk-pause');
                if (id) {
                    var r = window.FLAdService && FLAdService.adminPauseAd ? FLAdService.adminPauseAd(id, '风控') : { ok: !!FLAdAdmin.pause(id, '风控') };
                    toast(r.ok ? '已暂停' : r.message);
                    renderRisk();
                }
            });
        }
    }

    /** 订单列表：支付结果文案（不含投放） */
    function orderPayLabel(o) {
        var s = o && o.payStatus;
        if (s === 'paid' || s === 'partial_refunded' || s === 'refunded' || s === 'refund_processing') {
            return { text: '支付成功', cls: 'ok' };
        }
        if (s === 'unpaid') return { text: '待支付', cls: 'warn' };
        if (s === 'processing') return { text: '支付处理中', cls: 'warn' };
        if (s === 'failed') return { text: '支付失败', cls: 'bad' };
        if (s === 'none') return { text: '无需支付', cls: 'mute' };
        return { text: FLAdStore.PAY_STATUS[s] || s || '—', cls: 'mute' };
    }

    /** 订单列表：退款结果文案 */
    function orderRefundLabel(o) {
        var s = o && o.payStatus;
        var amt = Number(o && o.refundedAmount) || 0;
        if (s === 'refunded' || (s === 'partial_refunded' && amt > 0)) {
            return { text: s === 'partial_refunded' ? ('退款成功 · ' + amt) : '退款成功', cls: 'ok' };
        }
        if (s === 'refund_processing') return { text: '退款处理中', cls: 'warn' };
        if (s === 'refund_failed') return { text: '退款失败', cls: 'bad' };
        if (amt > 0) return { text: '已退 ' + amt, cls: 'ok' };
        return { text: '—', cls: 'mute' };
    }

    function orderStatusTag(info) {
        return '<span class="ad-tag-audit ' + (info.cls || 'mute') + '">' + esc(info.text) + '</span>';
    }

    function renderOrders() {
        var tbody = document.getElementById('adOrdBody');
        if (!tbody) return;
        var q = ((document.getElementById('ordFilterQ') || {}).value || '').toLowerCase();
        var pay = (document.getElementById('ordFilterPay') || {}).value || '';
        var list = FLAdStore.getOrders();
        if (q) list = list.filter(function (o) {
            return (o.id + o.adId + (o.uid || '')).toLowerCase().indexOf(q) >= 0;
        });
        if (pay === 'paid') {
            list = list.filter(function (o) {
                return o.payStatus === 'paid' || o.payStatus === 'partial_refunded' ||
                    o.payStatus === 'refunded' || o.payStatus === 'refund_processing';
            });
        } else if (pay === 'refunded') {
            list = list.filter(function (o) {
                return o.payStatus === 'refunded' || o.payStatus === 'partial_refunded' ||
                    (Number(o.refundedAmount) || 0) > 0;
            });
        } else if (pay) {
            list = list.filter(function (o) { return o.payStatus === pay; });
        }
        var pager = getPager('adOrdBody', renderOrders);
        if (pager) pager.setTotal(list.length);
        if (!list.length) { tbody.innerHTML = emptyRow(8, '暂无订单'); return; }
        var pageList = pager ? pager.getSlice(list) : list;
        tbody.innerHTML = pageList.map(function (o) {
            return '<tr><td><code>' + esc(o.id) + '</code></td><td><code>' + esc(o.adId) + '</code></td><td>' + esc(o.uid) + '</td><td>' + esc(o.packageName || '') + '</td><td>' + (o.priceSnapshot != null ? o.priceSnapshot : '—') + '</td><td>' + orderStatusTag(orderPayLabel(o)) + '</td><td>' + orderStatusTag(orderRefundLabel(o)) + '</td><td class="ad-cell-ops"><button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-ord-detail="' + esc(o.id) + '">详情</button></td></tr>';
        }).join('');
        if (!tbody.dataset.bound) {
            tbody.dataset.bound = '1';
            tbody.addEventListener('click', function (e) {
                var b = e.target.closest('[data-ord-detail]');
                if (!b) return;
                var o = FLAdStore.getOrders().filter(function (x) { return x.id === b.getAttribute('data-ord-detail'); })[0];
                if (!o || !AdminModal) return;
                var payInfo = orderPayLabel(o);
                var rfInfo = orderRefundLabel(o);
                AdminModal.open({
                    title: '订单 ' + o.id,
                    body: '<p style="font-size:13px;line-height:1.7">广告：' + esc(o.adId) + '<br>UID：' + esc(o.uid) +
                        '<br>套餐：' + esc(o.packageName) + ' · ' + o.priceSnapshot + ' USDT' +
                        '<br>支付：' + esc(payInfo.text) +
                        '<br>退款：' + esc(rfInfo.text) +
                        '<br>实付 / 已退：' + (o.paidAmount || 0) + ' / ' + (o.refundedAmount || 0) +
                        '<br>支付时间：' + esc((o.paidAt || '—').slice(0, 19).replace('T', ' ')) + '</p>'
                });
            });
        }
    }

    function renderRefunds() {
        var tbody = document.getElementById('adRfBody');
        if (!tbody) return;
        var list = FLAdStore.getRefunds();
        var pager = getPager('adRfBody', renderRefunds);
        if (pager) pager.setTotal(list.length);
        if (!list.length) { tbody.innerHTML = emptyRow(8, '暂无退款申请'); return; }
        var pageList = pager ? pager.getSlice(list) : list;
        tbody.innerHTML = pageList.map(function (t) {
            var ops = t.status === 'pending'
                ? '<button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-rf-ok="' + esc(t.id) + '">通过</button> <button type="button" class="ant-btn ant-btn-link ant-btn-sm" style="color:#cf1322" data-rf-no="' + esc(t.id) + '">驳回</button>'
                : '<span style="color:rgba(0,0,0,.25)">—</span>';
            var reasonCell = '<div style="max-width:220px;white-space:normal;line-height:1.4" title="' + esc(t.reason || '') + '">' +
                esc(t.reason || '—') +
                (t.formulaText ? '<div style="margin-top:4px;font-size:12px;color:rgba(0,0,0,.45)">' + esc(t.formulaText) + '</div>' : '') +
                '</div>';
            return '<tr>' +
                '<td><code>' + esc(t.id) + '</code><div><button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-rf-detail="' + esc(t.id) + '">详情</button></div></td>' +
                '<td>' + esc(t.orderId) + '</td><td>' + esc(t.uid) + '</td><td>' + t.amount + '</td><td>' + refundTag(t.status) + '</td>' +
                '<td>' + reasonCell + '</td>' +
                '<td>' + esc((t.createdAt || '').slice(0, 16).replace('T', ' ')) + '</td>' +
                '<td class="ad-cell-ops">' + ops + '</td></tr>';
        }).join('');
        if (!tbody.dataset.bound) {
            tbody.dataset.bound = '1';
            tbody.addEventListener('click', function (e) {
                var detail = e.target.closest('[data-rf-detail]');
                var okb = e.target.closest('[data-rf-ok]');
                var nob = e.target.closest('[data-rf-no]');
                if (detail && window.AdminModal) {
                    var tid = detail.getAttribute('data-rf-detail');
                    var row = (FLAdStore.getRefunds() || []).filter(function (x) { return x.id === tid; })[0];
                    if (!row) return;
                    var stMap = { pending: '待审核', approved: '已通过', rejected: '已驳回', processing: '退款处理中', done: '已退款' };
                    AdminModal.open({
                        title: '退款申请详情',
                        width: 560,
                        body: '<dl class="ad-detail-grid">' +
                            '<div><dt>退款单</dt><dd>' + esc(row.id) + '</dd></div>' +
                            '<div><dt>订单</dt><dd>' + esc(row.orderId) + '</dd></div>' +
                            '<div><dt>UID</dt><dd>' + esc(row.uid) + '</dd></div>' +
                            '<div><dt>金额</dt><dd>' + row.amount + ' USDT</dd></div>' +
                            '<div><dt>状态</dt><dd>' + esc(stMap[row.status] || row.status) + '</dd></div>' +
                            '<div style="grid-column:1/-1"><dt>申请理由</dt><dd style="white-space:pre-wrap">' + esc(row.reason || '—') + '</dd></div>' +
                            '<div style="grid-column:1/-1"><dt>退款公式</dt><dd>' + esc(row.formulaText || '—') + '</dd></div>' +
                            (row.reviewNote ? '<div style="grid-column:1/-1"><dt>财务意见</dt><dd>' + esc(row.reviewNote) + '</dd></div>' : '') +
                            '<div><dt>申请时间</dt><dd>' + esc((row.createdAt || '').slice(0, 19).replace('T', ' ')) + '</dd></div>' +
                            '</dl>'
                    });
                    return;
                }
                if (okb) {
                    var r = FLAdService.adminDecideRefund(okb.getAttribute('data-rf-ok'), true, '');
                    toast(r.ok ? '已通过，退款处理中' : r.message);
                    setTimeout(renderRefunds, 800);
                }
                if (nob) {
                    var reason = window.prompt('驳回原因', '不符合退款规则') || '';
                    if (!String(reason).trim()) { toast('请填写驳回原因'); return; }
                    var r2 = FLAdService.adminDecideRefund(nob.getAttribute('data-rf-no'), false, reason);
                    toast(r2.ok ? '已驳回' : r2.message);
                    renderRefunds();
                }
            });
        }
    }

    function renderRbac() {
        var box = document.getElementById('adRbacBody');
        if (!box) return;
        var rbac = FLAdStore.getRbac();
        var roles = Object.keys(rbac);
        box.innerHTML = roles.map(function (role) {
            var row = rbac[role];
            var menus = row.menus === '*' ? '*' : (row.menus || []).join(',');
            var ops = (row.ops || []).join(',');
            return '<tr><td><code>' + esc(role) + '</code></td><td><input class="ant-input" data-rbac-menus="' + esc(role) + '" value="' + esc(menus) + '"></td><td><input class="ant-input" data-rbac-ops="' + esc(role) + '" value="' + esc(ops) + '"></td></tr>';
        }).join('');
        var save = document.getElementById('rbacSave');
        if (save && !save.dataset.bound) {
            save.dataset.bound = '1';
            save.onclick = function () {
                var next = JSON.parse(JSON.stringify(FLAdStore.getRbac()));
                Object.keys(next).forEach(function (role) {
                    var m = document.querySelector('[data-rbac-menus="' + role + '"]');
                    var o = document.querySelector('[data-rbac-ops="' + role + '"]');
                    if (m) next[role].menus = m.value.trim() === '*' ? '*' : m.value.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
                    if (o) next[role].ops = o.value.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
                });
                var r = FLAdService.saveRbac(next);
                toast(r.ok ? '权限已保存，刷新后菜单生效' : r.message);
            };
        }
    }

    function bindRiskFreq() {
        var caps = FLAdStore.getFreqCaps();
        var live = document.getElementById('riskLiveCap');
        var feed = document.getElementById('riskFeedCap');
        var banner = document.getElementById('riskBannerCap');
        if (live) live.value = caps.live_room || 4;
        if (feed) feed.value = caps.feed_video || 3;
        if (banner) banner.value = caps.home_banner || 8;
        var save = document.getElementById('riskFreqSave');
        if (save && !save.dataset.bound) {
            save.dataset.bound = '1';
            save.onclick = function () {
                FLAdService.saveFreqCaps({
                    feed_video: Number(feed && feed.value) || 3,
                    home_banner: Number(banner && banner.value) || 8,
                    live_room: Number(live && live.value) || 4
                });
                toast('频次策略已保存');
            };
        }
    }

    function bindOpsCreate() {
        var form = document.getElementById('adOpsForm');
        if (!form) return;

        var roleSel = document.getElementById('adAdminRole');
        if (roleSel) {
            roleSel.value = localStorage.getItem('fl_ad_admin_role') || 'operator';
            roleSel.onchange = function () {
                localStorage.setItem('fl_ad_admin_role', roleSel.value);
            };
        }

        var materials = [];
        var slotEl = document.getElementById('opsSlot');
        /* v1.6 §11.4：投放位置多选；素材按广告位分页签上传，各自保存 */
        var slotMultiEl = document.getElementById('opsSlotMulti');
        var slotMats = {};
        var SLOT_LABEL = { home_banner: '首页 Banner', feed_video: '信息流', live_room: '直播间内推广' };
        function checkedSlots() {
            if (!slotMultiEl) return [(slotEl && slotEl.value) || 'home_banner'];
            return Array.prototype.slice.call(slotMultiEl.querySelectorAll('input:checked')).map(function (i) { return i.value; });
        }
        var productField = document.getElementById('opsLandingProductField');
        var productIdEl = document.getElementById('opsProductId');
        var productPreviewEl = document.getElementById('opsProductPreview');
        var copyField = document.getElementById('opsCopyField');
        var landingTypeEl = document.getElementById('opsLandingType');
        var creatorField = document.getElementById('opsLandingCreatorField');
        var urlField = document.getElementById('opsLandingUrlField');
        var pkgEl = document.getElementById('opsPackage');
        var startEl = document.getElementById('opsStart');
        var endEl = document.getElementById('opsEnd');
        var pkgMeta = document.getElementById('opsPackageMeta');
        var logoUrlEl = document.getElementById('opsBrandLogoUrl');
        var logoPreview = document.getElementById('opsLogoPreview');
        var logoClear = document.getElementById('opsLogoClear');
        var matPreview = document.getElementById('opsMaterialPreview');
        var matPlaceholder = document.getElementById('opsMaterialPlaceholder');
        var matAdd = document.getElementById('opsMaterialAdd');
        var matInput = document.getElementById('opsMaterialInput');
        var matHelp = document.getElementById('opsMaterialHelp');
        var matFormats = document.getElementById('opsMaterialFormats');
        var titleField = document.getElementById('opsTitleField');
        var titleEl = document.getElementById('opsTitle');
        var titleReq = document.getElementById('opsTitleReq');
        var titleHint = document.getElementById('opsTitleHint');
        var logoField = document.getElementById('opsLogoField');
        var logoReq = document.getElementById('opsLogoReq');
        var logoHint = document.getElementById('opsLogoHint');

        function materialMax() {
            var slot = (slotEl && slotEl.value) || 'home_banner';
            if (window.FLAdService && FLAdService.MATERIAL_RULES && FLAdService.MATERIAL_RULES[slot]) {
                return FLAdService.MATERIAL_RULES[slot].maxImages || 1;
            }
            return slot === 'feed_video' ? 6 : 1;
        }

        function materialRule(slot) {
            return window.FLAdService && FLAdService.MATERIAL_RULES && FLAdService.MATERIAL_RULES[slot]
                ? FLAdService.MATERIAL_RULES[slot]
                : null;
        }

        function syncSlotUi() {
            var slot = (slotEl && slotEl.value) || 'home_banner';
            var rule = materialRule(slot);
            var max = materialMax();
            var isFeed = slot === 'feed_video';
            if (copyField) copyField.hidden = !isFeed;
            if (titleField) titleField.hidden = !isFeed;
            if (titleReq) titleReq.hidden = !isFeed;
            if (titleHint) titleHint.hidden = isFeed;
            if (logoField) logoField.hidden = !isFeed;
            if (logoReq) logoReq.hidden = !isFeed;
            if (logoHint) logoHint.textContent = isFeed ? '未上传时不可提交' : '该广告位不需要 LOGO';
            if (!isFeed && checkedSlots().indexOf('feed_video') < 0) {
                if (titleEl) titleEl.value = '';
                if (logoUrlEl) logoUrlEl.value = '';
                if (typeof renderLogo === 'function') renderLogo();
            }
            if (matHelp) {
                if (slot === 'home_banner') {
                    matHelp.textContent = '首页 Banner 须同时上传三套图：Web 横幅 2400×300（≤500KB）、H5 图章 168×84（≤50KB）、H5 弹框 840×1120（≤300KB）。尺寸不符会提示当前尺寸。不新建广告位。';
                } else if (slot === 'live_room') {
                    matHelp.textContent = '照线上：直播间要三张图——Web 横幅 9:1（推荐 1440×160）、H5 入口图 4:5（推荐 640×800）、H5 详情图 1:2（推荐 750×1500），每张 ≤12MB，不可视频；不展示标题。';
                } else {
                    matHelp.textContent = '观众实际看到的画面。图片可一次选多张；视频只能上传 1 个，且不可与图片混用。';
                }
            }
            if (matFormats) {
                if (slot === 'home_banner') {
                    matFormats.textContent = '三套都要传 · Web 2400×300 · 图章 168×84 · 弹框 840×1120';
                } else if (slot === 'live_room') {
                    matFormats.textContent = 'Web 横幅 9:1 · H5 入口图 4:5 · H5 详情图 1:2';
                } else {
                    matFormats.textContent = '图片可多选（最多 ' + max + ' 张）· 视频仅 1 个';
                }
            }
            if (matInput) {
                matInput.accept = (window.FLAdService && FLAdService.materialAccept)
                    ? FLAdService.materialAccept(slot)
                    : (rule && rule.allowVideo
                        ? 'image/jpeg,image/png,image/webp,video/mp4,video/webm'
                        : 'image/jpeg,image/png,image/webp');
                matInput.multiple = slot === 'home_banner' ? false : max > 1;
            }
            var opsZone = document.getElementById('opsMaterialZone');
            var opsRoles = document.getElementById('opsBannerMaterial');
            if (opsZone) opsZone.hidden = slot === 'home_banner';
            if (opsRoles) opsRoles.hidden = slot !== 'home_banner';
            if (slot === 'home_banner' && typeof applyOpsMaterialEnd === 'function') applyOpsMaterialEnd();
            if (matAdd) matAdd.hidden = slot === 'home_banner' || matAdd.hidden;
            var matDemo = document.getElementById('opsMatDemo');
            if (matDemo) matDemo.hidden = slot === 'home_banner';
            populatePackages();
        }

        var creatorUidEl = document.getElementById('opsCreatorUid');
        var creatorCheckEl = document.getElementById('opsCreatorCheck');
        var utmPreviewEl = document.getElementById('opsUtmPreview');
        var landingUrlEl = document.getElementById('opsLandingUrl');

        /** 按广告位过滤落地选项（§5.2）：直播间内推广只能打开网页 */
        function syncLandingOptions() {
            if (!landingTypeEl || !window.FLAdLanding) return;
            var prev = landingTypeEl.value || 'creator';
            var opts = FLAdLanding.optionsForSlots(checkedSlots(), { platform: true });
            landingTypeEl.innerHTML = opts.map(function (o) {
                return '<option value="' + esc(o.value) + '">' + esc(adminOptLabel(o)) + '</option>';
            }).join('');
            var opsHint = document.getElementById('opsLandingHint');
            if (opsHint) opsHint.textContent = checkedSlots().indexOf('live_room') >= 0 ? ADMIN_LIVE_NOTE : '决定观众点击广告后到哪里。只列所选各广告位都允许的落地。';
            landingTypeEl.value = opts.some(function (o) { return o.value === prev; }) ? prev
                : (opts.some(function (o) { return o.value === 'creator'; }) ? 'creator' : opts[0].value);
            if (window.AdminFormControls && AdminFormControls.refreshSelect) AdminFormControls.refreshSelect(landingTypeEl);
        }

        function isCreatorValue(t) {
            return t === 'creator' || t === 'creator_follow' || t === 'creator_subscribe' || t === 'live';
        }

        function syncCreatorCheck() {
            if (!creatorCheckEl) return;
            var v = creatorUidEl ? String(creatorUidEl.value || '').trim() : '';
            if (!v || !window.FLAdLanding) { creatorCheckEl.hidden = true; return; }
            var t = (landingTypeEl && landingTypeEl.value) || 'creator';
            var r = FLAdLanding.validateCreatorUid(v, t);
            creatorCheckEl.hidden = false;
            creatorCheckEl.classList.toggle('is-error', !r.ok);
            if (!r.ok) { creatorCheckEl.textContent = r.message; return; }
            var msg = '主播：' + r.creator.name + ' · ' + r.creator.role + (r.creator.isLive ? ' · 直播中（示意）' : '');
            creatorCheckEl.textContent = msg;
        }

        function syncUtmPreview() {
            if (!utmPreviewEl || !window.FLAdLanding) return;
            var slot = (slotEl && slotEl.value) || '';
            var raw = landingUrlEl ? String(landingUrlEl.value || '').trim() : '';
            var pos = slot === 'home_banner' ? '<投放位置>' : FLAdLanding.placementsOfSlot(slot)[0];
            utmPreviewEl.innerHTML = '观众点击后实际打开：<code style="word-break:break-all">' +
                esc(FLAdLanding.utmPreview(raw || 'https://example.com/', '<创建后生成>', pos)) + '</code><br>' +
                '系统会自动附加来源参数，方便广告主在自己的统计里看到来自 GOODFANS 的流量，无需手动添加。';
        }

        /** 商品 ID 预览（§5.6）：封面、标题、创作者、价格、状态 */
        function syncProductPreview() {
            if (!productPreviewEl) return;
            var id = productIdEl ? String(productIdEl.value || '').trim() : '';
            if (!id || !window.FLAdLanding) { productPreviewEl.hidden = true; return; }
            var p = FLAdLanding.findProduct(id);
            productPreviewEl.hidden = false;
            if (!p) { productPreviewEl.className = 'ad-ops-product-preview is-error'; productPreviewEl.textContent = '找不到该商品，请核对商品 ID'; return; }
            var c = FLAdLanding.creatorOfProduct(p);
            var ok = FLAdLanding.productBuyable(p);
            var st = { listed: '已上架', sold_out: '已售罄', delisted: '已下架', pending_review: '待审核', rejected: '已驳回' }[p.status] || p.status;
            productPreviewEl.className = 'ad-ops-product-preview' + (ok ? '' : ' is-error');
            productPreviewEl.innerHTML = '<span class="cv" style="background-image:url(\'' + esc(p.coverUrl) + '\')"></span>' +
                '<span class="tx"><b>' + esc(p.title) + '</b><em>' + esc(FLAdLanding.productTypeLabel(p)) + ' · ' + esc(c ? c.name : (p.creatorName || '')) +
                ' · ' + esc(p.priceUsdt) + ' USDT · ' + esc(st) + '</em>' + (ok ? '' : '<em class="bad">商品当前不可购买，不能投放</em>') + '</span>';
        }

        function syncLandingUi() {
            var t = (landingTypeEl && landingTypeEl.value) || 'creator';
            if (creatorField) creatorField.hidden = !isCreatorValue(t);
            if (urlField) urlField.hidden = t !== 'external';
            if (productField) productField.hidden = t !== 'product';
            syncProductPreview();
            syncCreatorCheck();
            syncUtmPreview();
        }

        function populatePackages() {
            if (!pkgEl || !window.FLAdStore) return;
            var slot = checkedSlots()[0] || (slotEl && slotEl.value) || '';
            var pkgs = FLAdStore.getPackages().filter(function (p) {
                return p.enabled && (!slot || p.slotCode === slot);
            });
            pkgEl.innerHTML = pkgs.map(function (p) {
                return '<option value="' + esc(p.id) + '">' + esc(p.name) + ' · ' + p.priceUsdt + ' USDT</option>';
            }).join('') || '<option value="">暂无可用套餐</option>';
            syncSchedule();
        }

        function selectedPkg() {
            if (!pkgEl || !window.FLAdStore) return null;
            var id = pkgEl.value;
            var list = FLAdStore.getPackages();
            for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
            return null;
        }

        function toLocalInput(d) {
            var pad = function (n) { return n < 10 ? '0' + n : String(n); };
            return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
                'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
        }

        function syncSchedule() {
            var p = selectedPkg();
            if (pkgMeta) {
                pkgMeta.textContent = p
                    ? ('固定套餐 · 投放 ' + p.durationDays + ' 天 · 平台自营不扣费，仍按套餐天数控制周期')
                    : '平台自营不扣费，仍按套餐天数控制投放周期。';
            }
            if (!startEl || !endEl || !p) return;
            if (!startEl.value) {
                var now = new Date();
                now.setMinutes(now.getMinutes() - (now.getMinutes() % 5), 0, 0);
                startEl.value = toLocalInput(now);
            }
            var start = new Date(startEl.value);
            if (isNaN(start.getTime())) return;
            var end = new Date(start.getTime() + p.durationDays * 24 * 60 * 60 * 1000);
            endEl.value = toLocalInput(end);
        }

        function renderLogo() {
            var url = logoUrlEl && logoUrlEl.value;
            if (!logoPreview) return;
            if (url) {
                logoPreview.innerHTML = '<img src="' + esc(url) + '" alt="LOGO">';
                if (logoClear) logoClear.hidden = false;
            } else {
                logoPreview.innerHTML = '<i class="fa-regular fa-image"></i>';
                if (logoClear) logoClear.hidden = true;
            }
        }

        function renderMaterials() {
            if (!matPreview || !matPlaceholder) return;
            if (!materials.length) {
                matPreview.hidden = true;
                matPlaceholder.hidden = false;
                if (matAdd) matAdd.hidden = true;
                return;
            }
            matPlaceholder.hidden = true;
            matPreview.hidden = false;
            matPreview.innerHTML = materials.map(function (m, idx) {
                var media = m.kind === 'video'
                    ? '<video src="' + esc(m.url) + '" muted></video>'
                    : '<img src="' + esc(m.url) + '" alt="">';
                return '<div class="thumb" data-idx="' + idx + '">' + media +
                    '<button type="button" data-rm="' + idx + '" aria-label="移除">×</button></div>';
            }).join('');
            if (matAdd) {
                var hasVideo = materials.some(function (m) { return m.kind === 'video'; });
                matAdd.hidden = hasVideo || materials.length >= materialMax();
            }
        }

        function readFile(file, slotCode, role) {
            return new Promise(function (resolve, reject) {
                var reader = new FileReader();
                reader.onload = function () {
                    var dataUrl = String(reader.result || '');
                    var kind = file.type.indexOf('video/') === 0 ? 'video' : 'image';
                    var finish = function (w, h) {
                        if (slotCode && window.FLAdService && FLAdService.validateMaterial) {
                            var v = FLAdService.validateMaterial(slotCode, {
                                mimeType: file.type,
                                sizeBytes: file.size,
                                width: w,
                                height: h,
                                role: role || ''
                            }, role);
                            if (v && v.ok === false) {
                                reject(new Error(v.message || '素材不符合规范'));
                                return;
                            }
                        }
                        resolve({
                            url: dataUrl,
                            kind: kind,
                            mimeType: file.type,
                            sizeBytes: file.size,
                            name: file.name,
                            width: w || 0,
                            height: h || 0,
                            validated: true
                        });
                    };
                    if (kind === 'video') {
                        var video = document.createElement('video');
                        video.preload = 'metadata';
                        video.onloadedmetadata = function () {
                            URL.revokeObjectURL(video.src);
                            finish(video.videoWidth, video.videoHeight);
                        };
                        video.onerror = function () { reject(new Error('无法读取视频')); };
                        video.src = URL.createObjectURL(file);
                        return;
                    }
                    var img = new Image();
                    img.onload = function () { finish(img.width, img.height); };
                    img.onerror = function () { reject(new Error('无法读取图片')); };
                    img.src = dataUrl;
                };
                reader.onerror = function () { reject(new Error('读取失败')); };
                reader.readAsDataURL(file);
            });
        }

        var logoPick = document.getElementById('opsLogoPick');
        var logoInput = document.getElementById('opsLogoInput');
        if (logoPick && logoInput) {
            logoPick.onclick = function () { logoInput.click(); };
            logoInput.onchange = function () {
                var file = logoInput.files && logoInput.files[0];
                if (!file) return;
                readFile(file).then(function (item) {
                    if (logoUrlEl) logoUrlEl.value = item.url;
                    renderLogo();
                }).catch(function (err) { toast((err && err.message) || 'LOGO 上传失败'); });
                logoInput.value = '';
            };
        }
        if (logoClear) {
            logoClear.onclick = function () {
                if (logoUrlEl) logoUrlEl.value = '';
                renderLogo();
            };
        }

        var OPS_ROLES = [
            { role: 'web_banner', title: 'Web 横幅', spec: '2400×300 · ≤500KB' },
            { role: 'h5_chip', title: 'H5 图章', spec: '168×84 · ≤50KB' },
            { role: 'h5_popup', title: 'H5 弹框', spec: '840×1120 · ≤300KB' }
        ];
        function opsMaterialEnd() {
            var sel = document.getElementById('opsMaterialEnd');
            return sel && sel.value === 'web_banner' ? 'web_banner' : 'h5';
        }
        function applyOpsMaterialEnd() {
            var end = opsMaterialEnd();
            OPS_ROLES.forEach(function (spec) {
                var card = document.querySelector('#opsBannerMaterial [data-ops-role="' + spec.role + '"]');
                if (!card) return;
                var show = end === 'h5' ? spec.role !== 'web_banner' : spec.role === 'web_banner';
                card.hidden = !show;
            });
            var help = document.getElementById('opsMaterialEndHelp');
            if (help) {
                help.textContent = end === 'h5'
                    ? '已选 H5。请按尺寸提供：图章 168×84（≤50KB）、弹框 840×1120（≤300KB）。提交前 Web 横幅也要有。'
                    : '已选 Web 横幅。请提供精确 2400×300（≤500KB）。H5 图章和弹框请改选 H5。';
            }
        }
        function ensureOpsRoles() {
            var box = document.getElementById('opsBannerMaterial');
            if (!box || box.getAttribute('data-bound') === '1') {
                applyOpsMaterialEnd();
                return;
            }
            box.setAttribute('data-bound', '1');
            var endSel = document.getElementById('opsMaterialEnd');
            if (endSel) endSel.addEventListener('change', function () { applyOpsMaterialEnd(); });
            box.addEventListener('click', function (e) {
                var pick = e.target.closest('[data-ops-pick]');
                var clear = e.target.closest('[data-ops-clear]');
                if (pick) {
                    var input = box.querySelector('[data-ops-file="' + pick.getAttribute('data-ops-pick') + '"]');
                    if (input) input.click();
                } else if (clear) {
                    var role = clear.getAttribute('data-ops-clear');
                    materials = materials.filter(function (m) { return m.role !== role; });
                    paintOpsRoles();
                } else if (e.target.id === 'opsBannerDemo') {
                    fillOpsDemo();
                }
            });
            OPS_ROLES.forEach(function (spec) {
                var input = box.querySelector('[data-ops-file="' + spec.role + '"]');
                input.addEventListener('change', function () {
                    var file = input.files && input.files[0];
                    input.value = '';
                    if (!file) return;
                    readFile(file, 'home_banner', spec.role).then(function (item) {
                        item.role = spec.role;
                        materials = materials.filter(function (m) { return m.role !== spec.role; });
                        materials.push(item);
                        paintOpsRoles();
                        toast(spec.title + '已上传');
                    }).catch(function (err) { toast((err && err.message) || '素材校验失败'); });
                });
            });
        }
        function paintOpsRoles() {
            var box = document.getElementById('opsBannerMaterial');
            if (!box) return;
            applyOpsMaterialEnd();
            OPS_ROLES.forEach(function (spec) {
                var card = box.querySelector('[data-ops-role="' + spec.role + '"]');
                if (!card) return;
                var mat = null;
                materials.forEach(function (m) { if (m.role === spec.role) mat = m; });
                var img = card.querySelector('[data-ops-preview]');
                var status = card.querySelector('[data-ops-status]');
                if (mat && mat.url) {
                    img.src = mat.url;
                    img.style.display = 'block';
                    status.textContent = '已上传 ' + mat.width + '×' + mat.height;
                } else {
                    img.style.display = 'none';
                    status.textContent = '未上传';
                }
            });
        }
        function fillOpsDemo() {
            function sample(role) {
                var spec = FLAdService.materialRuleFor('home_banner', role);
                var canvas = document.createElement('canvas');
                canvas.width = spec.sampleSize[0];
                canvas.height = spec.sampleSize[1];
                var ctx = canvas.getContext('2d');
                ctx.fillStyle = role === 'h5_chip' ? '#0ea5e9' : (role === 'h5_popup' ? '#db2777' : '#6d28d9');
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.fillStyle = '#fff';
                ctx.font = '28px sans-serif';
                ctx.fillText(spec.label, 20, canvas.height / 2);
                return new Promise(function (resolve, reject) {
                    canvas.toBlob(function (blob) {
                        var reader = new FileReader();
                        reader.onload = function () {
                            var item = {
                                url: reader.result, mimeType: 'image/jpeg', sizeBytes: blob.size,
                                width: spec.sampleSize[0], height: spec.sampleSize[1],
                                kind: 'image', role: role, validated: true
                            };
                            var v = FLAdService.validateMaterial('home_banner', item, role);
                            if (!v.ok) reject(new Error(v.message));
                            else resolve(item);
                        };
                        reader.readAsDataURL(blob);
                    }, 'image/jpeg', 0.72);
                });
            }
            var roles = opsMaterialEnd() === 'h5' ? ['h5_chip', 'h5_popup'] : ['web_banner'];
            Promise.all(roles.map(sample)).then(function (items) {
                materials = materials.filter(function (m) { return roles.indexOf(m.role) < 0; }).concat(items);
                paintOpsRoles();
                toast(roles.length > 1 ? '已按 H5 尺寸填入图章和弹框' : '已按 Web 横幅尺寸填入示例');
            }).catch(function (err) { toast((err && err.message) || '示例生成失败'); });
        }
        ensureOpsRoles();

        /* 信息流、直播间的示例素材（原型演示）：按当前页签的广告位规则生成 */
        var matDemoBtn = document.getElementById('opsMatDemo');
        if (matDemoBtn) matDemoBtn.onclick = function () {
            var slot = (slotEl && slotEl.value) || 'feed_video';
            var roles = slot === 'live_room' ? ['live_web', 'live_entry', 'live_detail'] : [''];
            Promise.all(roles.map(function (role) {
                var spec = FLAdService.materialRuleFor(slot, role || undefined) || {};
                var size = spec.sampleSize || [720, 1280];
                var cv = document.createElement('canvas');
                cv.width = size[0]; cv.height = size[1];
                var g = cv.getContext('2d');
                g.fillStyle = slot === 'live_room' ? '#7c3aed' : '#0f766e';
                g.fillRect(0, 0, cv.width, cv.height);
                g.fillStyle = '#fff';
                g.font = Math.round(Math.min(cv.width, cv.height) / 6) + 'px sans-serif';
                g.fillText(spec.label || '示例', 16, cv.height / 2);
                var url = cv.toDataURL('image/jpeg', 0.7);
                return { url: url, mimeType: 'image/jpeg', sizeBytes: Math.round(url.length * 0.75), width: size[0], height: size[1], kind: 'image', type: 'image', role: role || undefined, validated: true };
            })).then(function (items) {
                materials = items;
                renderMaterials();
                renderSlotTabs();
                toast(slot === 'live_room' ? '已填入直播间三张示例图' : '已填入信息流示例图');
            });
        };

        function openMaterialPicker() {
            if (matInput) matInput.click();
        }
        var zone = document.getElementById('opsMaterialZone');
        if (zone) {
            zone.onclick = function (e) {
                if (e.target && e.target.getAttribute && e.target.getAttribute('data-rm') != null) return;
                openMaterialPicker();
            };
        }
        if (matAdd) matAdd.onclick = function (e) { e.stopPropagation(); openMaterialPicker(); };
        if (matPreview) {
            matPreview.onclick = function (e) {
                var btn = e.target.closest('[data-rm]');
                if (!btn) return;
                e.stopPropagation();
                materials.splice(Number(btn.getAttribute('data-rm')), 1);
                renderMaterials();
            };
        }
        if (matInput) {
            matInput.onchange = function () {
                var files = Array.prototype.slice.call(matInput.files || []);
                matInput.value = '';
                if (!files.length) return;
                var slot = (slotEl && slotEl.value) || 'home_banner';
                Promise.all(files.map(function (f) {
                    if (window.FLAdService && FLAdService.validateMaterial) {
                        var pre = FLAdService.validateMaterial(slot, { mimeType: f.type, sizeBytes: f.size });
                        if (pre && pre.ok === false) return Promise.reject(new Error(pre.message || '素材不符合规范'));
                    }
                    return readFile(f, slot);
                })).then(function (items) {
                    var hasVideoNew = items.some(function (m) { return m.kind === 'video'; });
                    var hasVideoOld = materials.some(function (m) { return m.kind === 'video'; });
                    var hasImgOld = materials.some(function (m) { return m.kind === 'image'; });
                    if (hasVideoOld && !hasVideoNew) throw new Error('已有视频素材，请先移除后再添加图片');
                    if (hasImgOld && hasVideoNew) {
                        toast('已有图片素材，上传视频将替换全部图片');
                        materials = [];
                    }
                    if (hasVideoNew) {
                        materials = items.slice(0, 1);
                    } else {
                        materials = materials.concat(items).slice(0, materialMax());
                    }
                    renderMaterials();
                }).catch(function (err) {
                    toast((err && err.message) || '素材上传失败');
                });
            };
        }

        var tabsEl = null;
        function renderSlotTabs() {
            var card = document.getElementById('opsCopyField');
            if (!card) return;
            if (!tabsEl) {
                tabsEl = document.createElement('div');
                tabsEl.className = 'ad-ops-slot-tabs';
                tabsEl.id = 'opsSlotTabs';
                card.parentNode.insertBefore(tabsEl, card);
                tabsEl.addEventListener('click', function (e) {
                    var b = e.target.closest('[data-slot-tab]');
                    if (b) switchSlot(b.getAttribute('data-slot-tab'));
                });
            }
            var list = checkedSlots();
            tabsEl.innerHTML = list.length > 1
                ? '<span class="lbl">分广告位上传素材：</span>' + list.map(function (s) {
                    var n = (slotMats[s] || (s === slotEl.value ? materials : [])).length;
                    return '<button type="button" class="ad-ops-slot-tab' + (s === slotEl.value ? ' is-on' : '') + '" data-slot-tab="' + s + '">' +
                        esc(SLOT_LABEL[s]) + (n ? ' · ' + n : '') + '</button>';
                }).join('')
                : '';
        }
        function switchSlot(next) {
            if (!slotEl || !next) return;
            slotMats[slotEl.value] = materials;
            slotEl.value = next;
            materials = slotMats[next] || [];
            renderMaterials();
            if (typeof paintOpsRoles === 'function') paintOpsRoles();
            syncSlotUi();
            renderSlotTabs();
        }
        if (slotMultiEl) slotMultiEl.addEventListener('change', function (e) {
            var list = checkedSlots();
            if (!list.length) { e.target.checked = true; toast('至少选择一个投放位置'); return; }
            if (list.indexOf(slotEl.value) < 0) switchSlot(list[0]);
            syncLandingOptions();
            syncLandingUi();
            populatePackages();
            renderSlotTabs();
        });
        if (productIdEl) productIdEl.addEventListener('input', syncProductPreview);
        if (landingTypeEl) landingTypeEl.onchange = syncLandingUi;
        if (creatorUidEl) creatorUidEl.addEventListener('input', syncCreatorCheck);
        if (landingUrlEl) landingUrlEl.addEventListener('input', syncUtmPreview);
        syncLandingOptions();
        if (pkgEl) pkgEl.onchange = syncSchedule;
        if (startEl) startEl.onchange = syncSchedule;

        syncSlotUi();
        syncLandingUi();
        renderLogo();
        renderMaterials();
        renderSlotTabs();

        /** 平台广告多选：保存时每个广告位一条，挂同一批次（§11.4） */
        function submitOps(mode) {
            slotMats[slotEl.value] = materials;
            var slots = checkedSlots();
            if (slots.length < 2) return submitOne(mode, slots[0] || slotEl.value, '', '');
            var batchId = 'BATCH' + Date.now();
            var back = slotEl.value;
            /* 先逐个广告位校验，全部通过才保存，避免只存了一部分 */
            for (var k = 0; k < slots.length; k++) {
                if (slotEl.value !== slots[k]) switchSlot(slots[k]);
                if (!submitOne(mode, slots[k], batchId, '', true, true)) return;
            }
            for (var i = 0; i < slots.length; i++) {
                if (slotEl.value !== slots[i]) switchSlot(slots[i]);
                submitOne(mode, slots[i], batchId, ' · ' + SLOT_LABEL[slots[i]], true);
            }
            if (slotEl.value !== back) switchSlot(back);
            var created = FLAdStore.getAds().filter(function (a) { return a.batchId === batchId; }).map(function (a) { return a.id; });
            toast((mode === 'draft' ? '草稿已保存' : mode === 'publish' ? '已授权发布（原型）' : '已提交审核') + ' · 批次 ' + batchId + ' 共 ' + created.length + ' 条');
            if (mode !== 'draft' && AdminModal && AdminModal.confirm) {
                AdminModal.confirm('已按广告位拆成 ' + created.length + ' 条广告（' + created.join('、') + '），挂在同一批次下。是否前往广告列表查看？', function () { location.href = 'ads-list.html'; });
            }
        }

        function submitOne(mode, slotCode, batchId, nameSuffix, quiet, dry) {
            if (mode === 'publish' && window.FLAdService) {
                var perm = FLAdService.requireAdminPerm('publish_skip_audit');
                if (!perm.ok) { toast(perm.message); return; }
            }
            var fd = new FormData(form);
            if (!fd.get('name')) { toast('请填写广告名称'); return; }
            var isFeed = slotCode === 'feed_video';
            var tagOf = batchId ? '「' + SLOT_LABEL[slotCode] + '」' : '';
            if (isFeed && !fd.get('title')) { toast('请填写对外标题'); return; }
            var brandLogoUrl = isFeed ? ((logoUrlEl && logoUrlEl.value) || '') : '';
            if (isFeed && !brandLogoUrl && mode !== 'draft') { toast('请上传品牌头像 / LOGO'); return; }
            if (slotCode === 'home_banner' && mode !== 'draft') {
                var need = [
                    { role: 'web_banner', title: 'Web 横幅' },
                    { role: 'h5_chip', title: 'H5 图章' },
                    { role: 'h5_popup', title: 'H5 弹框' }
                ];
                var miss = need.filter(function (spec) {
                    return !materials.some(function (m) { return m.role === spec.role && m.url; });
                });
                if (miss.length) { toast(tagOf + '请上传' + miss[0].title); return; }
            } else if (slotCode === 'live_room' && mode !== 'draft') {
                /* 照线上：直播间三张图；手动上传的按宽高比认角色 */
                materials.forEach(function (m) {
                    if (m.role || !m.width || !m.height) return;
                    var r = m.width / m.height;
                    m.role = Math.abs(r - 9) < 0.05 ? 'live_web' : (Math.abs(r - 0.8) < 0.02 ? 'live_entry' : (Math.abs(r - 0.5) < 0.02 ? 'live_detail' : ''));
                });
                var needLive = [{ role: 'live_web', title: 'Web 横幅（9:1）' }, { role: 'live_entry', title: 'H5 入口图（4:5）' }, { role: 'live_detail', title: 'H5 详情图（1:2）' }];
                var missL = needLive.filter(function (s) { return !materials.some(function (m) { return m.role === s.role && m.url; }); });
                if (missL.length) { toast(tagOf + '请上传' + missL[0].title); return; }
            } else if (!materials.length && mode !== 'draft') { toast(tagOf + '请上传广告展示内容'); return; }

            /* 下拉值 → landingType + landingAction；主播按 UID 校验（§5.3、§11.2） */
            var landingValue = fd.get('landingType') || 'creator';
            var lf = window.FLAdLanding ? FLAdLanding.fieldsFromValue(landingValue) : { landingType: landingValue, landingAction: 'none' };
            var landingType = lf.landingType;
            var landingAction = lf.landingAction;
            var landingUrl = '';
            var creator = '';
            var landingCreatorId = '';
            if (slotCode === 'live_room' && landingValue !== 'external') { toast('直播间内推广只能打开网页，不可投放主播主页类落地'); return; }
            var landingProductId = '';
            if (landingValue === 'product') {
                var pid = String(fd.get('productId') || '').trim();
                if (!pid && mode !== 'draft') { toast('请填写商品 ID'); return; }
                if (pid && window.FLAdLanding) {
                    var prod = FLAdLanding.findProduct(pid);
                    if (!prod) { toast('找不到该商品，请核对商品 ID'); return; }
                    if (!FLAdLanding.productBuyable(prod)) { toast('该商品当前不可购买，不能投放'); return; }
                    landingProductId = prod.id;
                    var pc = FLAdLanding.creatorOfProduct(prod);
                    landingCreatorId = pc ? pc.id : '';
                    creator = pc ? pc.name : (prod.creatorName || '');
                }
            } else if (isCreatorValue(landingValue)) {
                var uidRaw = String(fd.get('creatorUid') || '').trim();
                if (!uidRaw && mode !== 'draft') { toast('请填写主播用户 UID'); return; }
                if (uidRaw && window.FLAdLanding) {
                    var cv = FLAdLanding.validateCreatorUid(uidRaw, landingValue);
                    if (!cv.ok) { toast(cv.message); syncCreatorCheck(); return; }
                    landingCreatorId = cv.creator.id;
                    creator = cv.creator.name;
                }
            } else {
                landingUrl = String(fd.get('landingUrl') || '').trim();
                if (window.FLAdService && landingUrl) {
                    var v = FLAdService.validateLink(landingUrl);
                    if (!v.ok) { toast(v.message); return; }
                }
                if (landingUrl && window.FLAdLanding && landingUrl.length > FLAdLanding.URL_RAW_MAX) { toast('网页地址过长，请缩短'); return; }
                if (!landingUrl && mode !== 'draft') { toast('请填写网页地址'); return; }
            }
            if (!fd.get('packageId') && mode !== 'draft') { toast('请选择套餐'); return; }
            if (!fd.get('startAt') && mode !== 'draft') { toast('请选择投放开始时间'); return; }

            syncSchedule();
            /* 多选时其他广告位按同样天数的套餐（平台不扣费，只用天数控制周期） */
            var pkgId = fd.get('packageId') || '';
            var basePkg = selectedPkg();
            if (basePkg && basePkg.slotCode !== slotCode) {
                var same = FLAdStore.getPackages().filter(function (p) { return p.enabled && p.slotCode === slotCode; });
                var hit = same.filter(function (p) { return p.durationDays === basePkg.durationDays; })[0] || same[0];
                pkgId = hit ? hit.id : '';
            }
            var auditStatus = mode === 'draft' ? 'none' : mode === 'publish' ? 'approved' : 'pending_review';
            var deliveryStatus = mode === 'publish' ? 'delivering' : 'pending_start';
            var firstMat = materials[0];
            if (dry) return true;
            var ad = FLAdAdmin.savePlatformAd({
                name: fd.get('name') + (nameSuffix || ''),
                batchId: batchId || '',
                type: fd.get('type'),
                slotCode: slotCode,
                slotCodes: [slotCode],
                title: isFeed ? fd.get('title') : '',
                copy: isFeed ? fd.get('copy') : '',
                brandLogoUrl: brandLogoUrl,
                materials: materials.slice(),
                materialUrl: firstMat ? firstMat.url : '',
                materialMeta: firstMat ? { validated: true, kind: firstMat.kind, count: materials.length } : { validated: false },
                landingType: landingType,
                landingAction: landingAction,
                landingCreatorId: landingCreatorId,
                landingProductId: landingProductId,
                landingUrl: landingUrl,
                creator: creator,
                packageId: pkgId,
                startAt: fd.get('startAt'),
                endAt: fd.get('endAt'),
                priority: 99,
                budgetTotal: 0,
                payStatus: 'none',
                source: 'platform',
                auditStatus: auditStatus,
                deliveryStatus: deliveryStatus
            });
            if (quiet) return ad;
            var msg = mode === 'draft' ? '草稿已保存' : mode === 'publish' ? '已授权发布（原型）' : '已提交审核';
            toast(msg + ' · ' + ad.id);
            if (mode !== 'draft' && AdminModal && AdminModal.confirm) {
                AdminModal.confirm('是否前往广告列表查看？', function () { location.href = 'ads-list.html'; });
            }
            return ad;
        }

        form.addEventListener('submit', function (e) { e.preventDefault(); });
        var map = { opsBtnDraft: 'draft', opsBtnSubmit: 'submit', opsBtnPublish: 'publish' };
        Object.keys(map).forEach(function (id) {
            var btn = document.getElementById(id);
            if (btn) btn.onclick = function () { submitOps(map[id]); };
        });
    }

    /* ---------- 平台广告：规格、计划时间、编辑（§11.4） ---------- */
    var PLAT_SLOT = { home_banner: '首页 Banner', feed_video: '短视频信息流', live_room: '直播间内推广' };
    var CLIENTS = ['通用', 'Web', 'H5'];
    var BANNER_SPECS = [
        { role: 'web_banner', clientType: 1, label: 'Web 横幅', maxMb: 4, ratio: [8, 1], sizes: '1600 × 200、2400 × 300' },
        { role: 'h5_chip', clientType: 2, label: 'H5 图章', maxMb: 2, ratio: [2, 1], sizes: '168 × 84、336 × 168' },
        { role: 'h5_popup', clientType: 2, label: 'H5 弹框', maxMb: 6, ratio: [3, 4], sizes: '600 × 800、840 × 1120' }
    ];
    var LIVE_SPECS = [
        { role: 'live_web', clientType: 1, label: 'Web 横幅', use: '入口图', ratio: [9, 1], sizes: '900 × 100、1440 × 160' },
        { role: 'live_entry', clientType: 2, label: 'H5 入口图', use: '入口图', ratio: [4, 5], sizes: '320 × 400、640 × 800' },
        { role: 'live_detail', clientType: 2, label: 'H5 详情图', use: '详情图', ratio: [1, 2], sizes: '500 × 1000、750 × 1500' }
    ];
    var FEED_SPEC = { ratio: [9, 16], sizes: '720 × 1280、1080 × 1920' };
    var IMG_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
    var VIDEO_TYPES = ['video/mp4', 'video/webm'];
    var MAX_IMAGE_BYTES = 12 * 1048576;
    function specOf(slot, role) {
        var list = slot === 'home_banner' ? BANNER_SPECS : (slot === 'live_room' ? LIVE_SPECS : []);
        return list.filter(function (x) { return x.role === role; })[0] || null;
    }
    function fakeKey(mime) {
        var ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/webm': 'webm' }[mime] || 'jpg';
        return 'ads/material/2026/12/' + Math.random().toString(16).slice(2, 10) + Math.random().toString(16).slice(2, 10) + '.' + ext;
    }
    /* 照线上 validMaterials：强校验（提交时）看三套是否齐全；弱校验（上传时）只看信息流的数量与类型 */
    function validMats(slot, list, strict, say) {
        say = say || toast;
        if (slot === 'home_banner') {
            if (!strict) return true;
            var okB = list.length === 3 && BANNER_SPECS.every(function (b) { return list.some(function (m) { return m.role === b.role && m.clientType === b.clientType && m.kind !== 'video'; }); });
            if (!okB) say('首页 Banner 须上传 Web 横幅、H5 图章和 H5 弹框');
            return okB;
        }
        if (slot === 'live_room') {
            if (list.some(function (m) { return m.kind === 'video'; })) { say('直播间内推广仅支持图片'); return false; }
            if (!strict) return true;
            var okL = list.length === 3 && LIVE_SPECS.every(function (l) { return list.some(function (m) { return m.role === l.role; }); });
            if (!okL) say('直播间内推广必须同时上传 Web 横幅、H5 入口图和 H5 详情图');
            return okL;
        }
        var imgs = list.filter(function (m) { return m.kind !== 'video'; });
        var vids = list.length - imgs.length;
        if (strict && !list.length) { say('请上传「短视频信息流」的素材'); return false; }
        if (imgs.length > 6 || vids > 1 || (imgs.length && vids) || list.some(function (m) { return m.kind !== 'video' && m.sizeBytes > MAX_IMAGE_BYTES; })) {
            say('素材的类型、大小或数量不符合当前广告位规则');
            return false;
        }
        return true;
    }

    /* 计划时间按北京时间填写，显示和手输都是 YYYY-MM-DD HH:mm:ss（照线上 el-date-picker，精确到秒），存储带 +08:00 */
    function planToInput(v) { var t = v ? bjTime(v) : ''; return /^\d{4}-/.test(t) ? t : ''; }
    function planToIso(v) {
        var x = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})(:\d{2})?$/.exec(String(v || '').trim());
        var iso = x ? x[1] + 'T' + x[2] + (x[3] || ':00') + '+08:00' : '';
        /* 2 月 31 日这类不存在的日期按无效处理 */
        return iso && !isNaN(Date.parse(iso)) && bjTime(iso) === iso.slice(0, 19).replace('T', ' ') ? iso : '';
    }
    function planText(v) { return v ? planToIso(v).slice(0, 19).replace('T', ' ') : '—'; }
    /* 时间框：文本框固定格式显示，日历用浏览器自带的选择器 */
    function planFieldHtml(id, ph) {
        return '<span class="plat16-dt"><input class="ant-input" id="' + id + '" placeholder="' + ph + '" autocomplete="off" maxlength="19">' +
            '<input type="datetime-local" step="1" class="plat16-dt-native" data-dt-for="' + id + '" tabindex="-1" aria-hidden="true">' +
            '<button type="button" class="plat16-dt-btn" data-dt-open="' + id + '" aria-label="' + ph + '"><i class="fa-regular fa-calendar" aria-hidden="true"></i></button></span>';
    }
    function bindPlanFields(root) {
        root.querySelectorAll('.plat16-dt').forEach(function (w) {
            var text = w.querySelector('.ant-input');
            var nat = w.querySelector('.plat16-dt-native');
            function open() {
                nat.value = planToIso(text.value).slice(0, 19);
                try { nat.showPicker(); } catch (e) { text.focus(); }
            }
            w.querySelector('.plat16-dt-btn').onclick = open;
            text.onclick = function () { if (!text.value) open(); };
            text.onblur = function () { if (planToIso(text.value)) text.value = planText(text.value); };
            nat.oninput = function () { text.value = nat.value ? planText(nat.value) : ''; };
        });
    }
    /* 照线上 planError */
    function planError(start, end) {
        if (!start || !end) return '请选择计划开始和结束时间';
        var a = Date.parse(planToIso(start));
        var b = Date.parse(planToIso(end));
        if (!isFinite(a) || !isFinite(b)) return '请选择有效的投放时间';
        if (b <= a) return '计划结束时间须晚于开始时间';
        if (b <= Date.now()) return '计划结束时间须晚于当前时间';
        return '';
    }
    function platTitle(ad) {
        if (!ad.title && String(ad.name || '').indexOf('未命名平台广告') === 0) return '';
        return ad.title || String(ad.name || '').replace(/ · (首页 Banner|短视频信息流|信息流|直播间内推广|直播间活动广告)$/, '');
    }
    function platTags(v) {
        var out = [];
        String(v || '').split(/[,，]/).forEach(function (t) { t = t.trim(); if (t && out.indexOf(t) < 0) out.push(t); });
        return out;
    }
    /* 老演示素材缺端、素材 Key 时补上，编辑时不丢 */
    function platMats(ad) {
        return (ad.materials || []).filter(function (x) { return x && x.url; }).map(function (x) {
            var sp = specOf(ad.slotCode, x.role);
            var file = String(x.url).slice(0, 5) === 'data:' ? '' : String(x.url).split('?')[0].split('/').pop();
            return Object.assign({}, x, {
                kind: x.kind || x.type || 'image',
                clientType: x.clientType != null ? x.clientType : (sp ? sp.clientType : 0),
                objectKey: x.objectKey || (file ? 'ads/material/' + file : fakeKey(x.mimeType))
            });
        });
    }
    /* 广告 → 表单值。编辑、批次共用、提审都用它，比对「改了哪些」也用它 */
    function platForm(ad) {
        var jump = window.FLAdLanding ? FLAdLanding.landingValue(ad) : (ad.landingType || 'external');
        return {
            title: platTitle(ad), brandName: ad.brandName || '', tags: [].concat(ad.contentTags || []).join(', '), copy: ad.copy || '',
            jump: jump, landing: (jump === 'external' ? ad.landingUrl : jump === 'product' ? ad.landingProductId : ad.landingCreatorId) || '',
            logo: ad.brandLogoUrl || '', start: planToInput(ad.startAt), end: planToInput(ad.endAt)
        };
    }
    function matSig(list) { return JSON.stringify(list.map(function (x) { return [x.url, x.role || '', Number(x.clientType) || 0]; })); }
    var PLAT_FIELD = { title: '广告标题', brandName: '品牌名称', tags: '广告内容标签', copy: '展示文案', landing: '点击后跳转', logo: '品牌标识', mats: '广告素材', start: '计划开始时间', end: '计划结束时间' };
    /** 必填与落地校验；draft 时只校验填了的。通过返回 { fields, creator, product }，不通过已提示并返回 null */
    function platCheck(v, sl, draft, say) {
        say = say || toast;
        var L = window.FLAdLanding;
        if (!draft && !v.title) { say('请填写广告标题'); return null; }
        if (!draft && !v.brandName) { say('请填写品牌名称'); return null; }
        var tags = platTags(v.tags);
        if (tags.length > 50 || tags.some(function (t) { return t.length > 64; })) { say('最多填写 50 个标签，每个最多 64 字'); return null; }
        /* 计划时间照线上：保存草稿、提交审核、授权直接发布、编辑保存都校验 */
        var pe = planError(v.start, v.end);
        if (pe) { say(pe); return null; }
        /* 展示文案必填（2026-12-23 定）：选了短视频信息流才出现，提交审核 / 免审发布时不能为空 */
        if (!draft && v.copy != null && sl.indexOf('feed_video') >= 0 && !v.copy) { say('请填写展示文案'); return null; }
        var out = { fields: L ? L.fieldsFromValue(v.jump) : { landingType: v.jump, landingAction: 'none' }, creator: null, product: null };
        if (sl.indexOf('live_room') >= 0 && v.jump !== 'external') { say('直播间内推广只能打开网页，不可投放主播主页类落地'); return null; }
        if (v.jump === 'external') {
            if (!draft && !v.landing) { say('请填写落地页地址'); return null; }
            /* 照线上：必须是完整的 http(s) 地址 */
            if (v.landing && !/^https?:\/\/[^\s]+$/i.test(v.landing)) { say('请填写有效的 HTTP 或 HTTPS 地址'); return null; }
            if (v.landing && window.FLAdService) { var lv = FLAdService.validateLink(v.landing); if (!lv.ok) { say(lv.message); return null; } }
        } else if (v.jump === 'product') {
            if (!draft && !v.landing) { say('请填写商品 ID'); return null; }
            if (v.landing) {
                out.product = L.findProduct(v.landing);
                if (!out.product) { say('找不到该商品，请核对商品 ID'); return null; }
                if (!L.productBuyable(out.product)) { say('商品当前不可购买，不能投放'); return null; }
                out.creator = L.creatorOfProduct(out.product);
            }
        } else {
            if (!draft && !v.landing) { say('请填写主播用户 UID'); return null; }
            if (v.landing) { var pc = L.validateCreatorUid(v.landing, v.jump); if (!pc.ok) { say(pc.message); return null; } out.creator = pc.creator; }
        }
        if (!draft && !v.logo) { say('请上传品牌标识'); return null; }
        return out;
    }
    function landingPatch(v, ck) {
        return {
            landingType: ck.fields.landingType, landingAction: ck.fields.landingAction,
            landingCreatorId: ck.creator ? ck.creator.id : '', creator: ck.creator ? ck.creator.name : '',
            landingProductId: ck.product ? ck.product.id : '', landingUrl: v.jump === 'external' ? v.landing : ''
        };
    }
    function batchAds(bid) {
        return FLAdStore.getAds().filter(function (a) { return a.batchId === bid; })
            .sort(function (x, y) { return SLOT_ORDER.indexOf(x.slotCode) - SLOT_ORDER.indexOf(y.slotCode); });
    }
    /* 照线上 batchEditable：批次里每一条都可编辑，才能改共用字段 */
    function batchEditable(list) { return list.length > 0 && list.every(function (a) { return FLAdAdmin.canEditPlatformAd(a); }); }
    /* 提审前按提交审核的规则校验必填、落地、计划时间和素材 */
    function platReady(ad, say) {
        return !!platCheck(platForm(ad), [ad.slotCode], false, say) && validMats(ad.slotCode, platMats(ad), true, say);
    }
    function submitOnePlatform(id) {
        var ad = FLAdStore.getAd(id);
        if (!FLAdAdmin.canSubmitPlatformAd(ad)) { toast('广告状态已变化，请刷新列表'); relist(); return; }
        if (!platReady(ad)) return;
        confirmSystem('确认对「' + (platTitle(ad) || id) + '」执行提交审核？', function () {
            toast(FLAdAdmin.submitPlatformAd(id) ? '广告已提交审核' : '广告状态已变化，请刷新列表');
            relist();
        });
    }
    /* 照线上 submitBatch：提交符合条件的，跳过其余；缺必填的算失败并列出原因 */
    function submitBatch(bid) {
        confirmSystem('确认对批次「' + bid + '」执行整批提审？将提交本批次所有符合条件的广告，跳过待审核等不可提审的广告。已暂停广告不会自动恢复投放。', function () {
            var okN = 0;
            var skip = 0;
            var fails = [];
            batchAds(bid).forEach(function (a) {
                if (!FLAdAdmin.canSubmitPlatformAd(a)) { skip++; return; }
                var why = '';
                var ready = platReady(a, function (msg) { why = msg; });
                if (ready && FLAdAdmin.submitPlatformAd(a.id)) okN++;
                else fails.push('广告 ' + a.id + '：' + (why || '状态已变化'));
            });
            toast(['整批提审成功 ' + okN + ' 条，跳过 ' + skip + ' 条，失败 ' + fails.length + ' 条'].concat(fails).join('。'), fails.length || !okN ? 'warning' : 'success');
            relist();
        });
    }
    function relist() { renderAdTable('adTableBody', { showReview: false, manage: true }); }

    /* 叠在弹窗上的确认框：取消后回到原弹窗，填写的内容不丢 */
    function confirmOver(msg, fn) {
        var box = document.createElement('div');
        box.className = 'ad-confirm-over';
        box.innerHTML = '<div class="ad-confirm-card" role="alertdialog" aria-modal="true" aria-label="系统提示"><h4>系统提示</h4>' +
            '<div class="ad-sys-confirm"><i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i><p>' + esc(msg) + '</p></div>' +
            '<div class="ad-confirm-foot"><button type="button" class="ant-btn ant-btn-sm" data-no>取消</button> <button type="button" class="ant-btn ant-btn-sm ant-btn-primary" data-yes>确定</button></div></div>';
        document.body.appendChild(box);
        function done(ok) { document.removeEventListener('keydown', onKey, true); box.remove(); if (ok) fn(); }
        function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); done(false); } }
        document.addEventListener('keydown', onKey, true);
        box.querySelector('[data-no]').onclick = function () { done(false); };
        box.querySelector('[data-yes]').onclick = function () { done(true); };
        box.querySelector('[data-yes]').focus();
    }

    /**
     * 新建平台广告（照线上后台：广告列表页「新建平台广告」弹窗，2026-12-23 核对 admin-test）。
     * 字段：广告位（可多选）、广告标题、品牌名称、广告内容标签、展示文案（选了信息流才有）、点击后跳转、
     * 落地页地址 / 主播用户 UID / 商品 ID、品牌标识、广告素材（按广告位分页签上传）；没有套餐、排期。
     * v1.6：点击后跳转按所选广告位取交集（§5.1）；保存时按广告位拆成多条，同一 batchId（§11.4）。
     * 2026-12-30：照线上补「计划开始时间」「计划结束时间」；同一个表单也用于
     *   - 单条「编辑」：openPlatformAdModalV16({ ad })，广告位不可改；
     *   - 批次「修改共用字段」：openPlatformAdModalV16({ batchId })，没有广告位、展示文案、广告素材。
     */
    function openPlatformAdModalV16(opts) {
        opts = opts && (opts.ad || opts.batchId) ? opts : {};
        var common = !!opts.batchId;
        var targets = common ? batchAds(opts.batchId) : (opts.ad ? [opts.ad] : []);
        var editing = targets.length > 0;
        if ((common || opts.ad) && !(common ? batchEditable(targets) : FLAdAdmin.canEditPlatformAd(opts.ad))) {
            toast('广告状态已变化，请刷新列表');
            relist();
            return;
        }
        var SLOT_LABEL = PLAT_SLOT;
        var init = editing ? platForm(targets[0]) : null;
        /* 广告素材照线上 AdsCampaignEditor（admin-test 2026-12-24 核对）：广告位单选按钮组切换 → 规格说明 →「用途 / 适用端」下拉 +「上传素材」
         * → 素材表（端、用途、类型、素材 Key、上移 / 下移 / 移除）→ 预览（首页 Banner 效果图 + 品牌标识与素材缩略图「用途 · 宽 × 高」） */
        var mats = { home_banner: [], feed_video: [], live_room: [] };
        var pick = { home_banner: 'web_banner', live_room: 'live_web', feed_video: '0' };
        var popupOpen = true;
        var logo = init && init.logo ? { url: init.logo } : null;
        var tab = editing ? targets[0].slotCode : 'home_banner';
        if (editing && !common) mats[tab] = platMats(targets[0]);
        var matSig0 = editing && !common ? matSig(mats[tab]) : '';
        var lab = function (t, req) { return '<div style="margin-bottom:6px">' + (req ? '<span style="color:#ff4d4f">*</span> ' : '') + t + '</div>'; };
        var body =
            '<div class="plat16">' +
            (common
                ? ''
                : editing
                    ? '<div>' + lab('广告位', true) + '<select class="ant-input" id="plat16SlotRo" style="width:100%" disabled data-admin-control="skip"><option>' + esc(slotName(targets[0].slotCode, targets[0])) + '</option></select></div>'
                    : '<div>' + lab('广告位', true) +
            '<div id="plat16Slots" class="ad-ops-slot-multi">' +
            Object.keys(SLOT_LABEL).map(function (k) { return '<label><input type="checkbox" value="' + k + '"' + (k === 'home_banner' ? ' checked' : '') + '> ' + SLOT_LABEL[k] + '</label>'; }).join('') +
            '</div><div style="color:rgba(0,0,0,.45);font-size:12px;margin-top:4px">可多选；保存时每个广告位各生成一条广告，同一批次</div></div>') +
            '<div>' + lab('广告标题', true) + '<input class="ant-input" id="plat16Title" maxlength="120" style="width:100%"><div id="plat16TitleCount" style="text-align:right;color:rgba(0,0,0,.45);font-size:12px">0/120</div>' + '</div>' +
            '<div>' + lab('品牌名称', true) + '<input class="ant-input" id="plat16Brand" maxlength="120" style="width:100%">' + '</div>' +
            '<div' + (common ? ' class="plat16-full"' : '') + '>' + lab('广告内容标签') + '<input class="ant-input" id="plat16Tags" placeholder="多个标签用逗号分隔" style="width:100%">' + '</div>' +
            '<div>' + lab('<label for="plat16Start">计划开始时间（北京时间）</label>', true) + planFieldHtml('plat16Start', '选择开始日期和时间') + '</div>' +
            '<div>' + lab('<label for="plat16End">计划结束时间（北京时间）</label>', true) + planFieldHtml('plat16End', '选择结束日期和时间') + '</div>' +
            '<p class="plat16-help plat16-full">所选广告位共用此排期。审核通过后按计划投放，若开始时间已过，将尽快投放，结束时间不变。</p>' +
            '<div id="plat16CopyRow" style="grid-column:1/-1" hidden>' + lab('展示文案', true) + '<textarea class="ant-input" id="plat16Copy" maxlength="1000" rows="2" style="width:100%"></textarea><div id="plat16CopyCount" style="text-align:right;color:rgba(0,0,0,.45);font-size:12px">0/1000</div></div>' +
            '<div>' + lab('点击后跳转', true) + '<select class="ant-input" id="plat16Jump" style="width:100%" data-admin-control="skip"></select><div id="plat16JumpHint" style="color:rgba(0,0,0,.45);font-size:12px;margin-top:4px"></div></div>' +
            '<div>' + lab('<span id="plat16LandingLabel">落地页地址</span>', true) + '<input class="ant-input" id="plat16Landing" placeholder="https://" style="width:100%">' +
            '<div id="plat16LandingHint" style="color:rgba(0,0,0,.45);font-size:12px;margin-top:4px;word-break:break-all"></div><div id="plat16Product" class="ad-ops-product-preview" hidden></div>' + '</div>' +
            '<div style="grid-column:1/-1">' + lab('品牌标识', true) + '<p class="plat16-help">固定宽高比 1:1，推荐 200 × 200、400 × 400 px。</p>' +
            '<img id="plat16LogoPrev" class="plat16-logo-prev" alt="品牌标识预览" hidden><button type="button" class="ant-btn ant-btn-sm" id="plat16LogoBtn"><i class="fa-solid fa-upload" aria-hidden="true"></i> <span id="plat16LogoText">上传品牌标识</span></button>' +
            '<input type="file" id="plat16LogoFile" accept="image/jpeg,image/png,image/webp" hidden>' + '</div>' +
            '<div style="grid-column:1/-1"' + (common ? ' hidden' : '') + '>' + lab('广告素材', true) +
            '<div id="plat16Tabs" class="plat16-radio" role="radiogroup" aria-label="素材所属广告位"></div>' +
            '<p class="plat16-help" id="plat16MatHint"></p><p class="plat16-help" id="plat16Ratio"></p>' +
            '<div class="plat16-asset-actions"><select class="ant-input" id="plat16AssetSel" data-admin-control="skip"></select>' +
            '<button type="button" class="ant-btn ant-btn-sm" id="plat16UpBtn"><i class="fa-solid fa-upload" aria-hidden="true"></i> 上传素材</button>' +
            '<button type="button" class="ant-btn ant-btn-sm ant-btn-dashed" id="plat16Demo" title="原型：按当前广告位规格生成示例图">填入示例素材（原型）</button></div>' +
            '<div id="plat16MTable"></div><div id="plat16Media" class="plat16-media"></div>' +
            '<input type="file" id="plat16MatFile" hidden></div>' +
            '</div>';
        AdminModal.open({
            title: common ? '修改批次共用字段' : (editing ? '编辑平台广告' : '新建平台广告'), width: 780, body: body,
            footer: '<button type="button" class="ant-btn" data-modal-close>取消</button>' +
                '<button type="button" class="ant-btn' + (editing ? ' ant-btn-primary' : '') + '" id="plat16Draft">保存草稿</button>' +
                (editing ? '' :
                '<button type="button" class="ant-btn ant-btn-primary" id="plat16Submit">提交审核</button>' +
                '<button type="button" class="ant-btn ant-btn-primary" id="plat16Publish">授权直接发布</button>')
        });
        setTimeout(function () {
            var $ = function (id) { return document.getElementById(id); };
            var L = window.FLAdLanding;
            function slots() {
                if (editing) return targets.map(function (a) { return a.slotCode; });
                return Array.prototype.slice.call(document.querySelectorAll('#plat16Slots input:checked')).map(function (i) { return i.value; });
            }
            function curSpec() { return tab === 'feed_video' ? null : specOf(tab, pick[tab]); }
            function ratioOf(slot) { return slot === 'feed_video' ? FEED_SPEC : specOf(slot, pick[slot]); }
            function assetLabel(slot, m) {
                if (slot === 'home_banner') { var b0 = specOf(slot, m.role); return b0 ? b0.label : '旧版横幅'; }
                return CLIENTS[m.clientType] || '通用';
            }
            function useLabel(slot, m) {
                if (slot === 'home_banner') { var b1 = specOf(slot, m.role); return b1 ? b1.label : '旧版横幅'; }
                var l1 = specOf(slot, m.role); return l1 ? l1.use : '旧版素材';
            }
            function paint() {
                var sl = slots();
                if (sl.indexOf(tab) < 0) tab = sl[0] || '';
                $('plat16CopyRow').hidden = common || sl.indexOf('feed_video') < 0;
                $('plat16Tabs').innerHTML = editing ? '' : sl.map(function (s0) {
                    return '<button type="button" role="radio" aria-checked="' + (s0 === tab) + '" class="plat16-radio-btn' + (s0 === tab ? ' is-on' : '') + '" data-tab="' + s0 + '">' + SLOT_LABEL[s0] + '</button>';
                }).join('');
                $('plat16MatHint').textContent = tab === 'home_banner' ? '请分别上传 Web 横幅、H5 图章和 H5 弹框。' : (tab === 'live_room' ? '请分别上传 Web 横幅、H5 入口图和 H5 详情图。' : '');
                $('plat16MatHint').hidden = !$('plat16MatHint').textContent;
                var rs = tab ? ratioOf(tab) : null;
                $('plat16Ratio').textContent = rs ? '固定宽高比 ' + rs.ratio.join(':') + '，推荐 ' + rs.sizes + ' px。' : '';
                $('plat16Ratio').hidden = !rs;
                var sel = $('plat16AssetSel');
                sel.disabled = !tab;
                sel.setAttribute('aria-label', tab === 'home_banner' ? '首页 Banner 素材用途' : (tab === 'live_room' ? '直播推广素材用途' : '上传素材适用端'));
                sel.innerHTML = tab === 'home_banner'
                    ? BANNER_SPECS.map(function (x) { return '<option value="' + x.role + '">' + x.label + ' · ' + x.ratio.join(':') + ' · ≤' + x.maxMb + ' MB</option>'; }).join('')
                    : tab === 'live_room'
                        ? LIVE_SPECS.map(function (x) { return '<option value="' + x.role + '">' + x.label + '</option>'; }).join('')
                        : CLIENTS.map(function (c, i) { return '<option value="' + i + '">' + c + '</option>'; }).join('');
                if (tab) sel.value = pick[tab];
                $('plat16UpBtn').disabled = !tab;
                $('plat16MatFile').setAttribute('accept', (tab === 'feed_video' ? IMG_TYPES.concat(VIDEO_TYPES) : IMG_TYPES).join(','));
                var list = tab ? mats[tab] : [];
                var hasUse = tab === 'home_banner' || tab === 'live_room';
                $('plat16MTable').innerHTML = list.length ? '<table class="plat16-mtable"><thead><tr><th style="width:64px">端</th>' + (hasUse ? '<th style="width:96px">用途</th>' : '') +
                    '<th style="width:60px">类型</th><th>素材 Key</th><th style="width:150px">操作</th></tr></thead><tbody>' +
                    list.map(function (m, i) {
                        return '<tr><td>' + esc(CLIENTS[m.clientType] || '通用') + '</td>' + (hasUse ? '<td>' + esc(useLabel(tab, m)) + '</td>' : '') +
                            '<td>' + (m.kind === 'video' ? '视频' : '图片') + '</td><td class="key" title="' + esc(m.objectKey) + '">' + esc(m.objectKey) + '</td>' +
                            '<td><button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-mv="' + i + '" data-d="-1"' + (i === 0 ? ' disabled' : '') + '>上移</button>' +
                            '<button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-mv="' + i + '" data-d="1"' + (i === list.length - 1 ? ' disabled' : '') + '>下移</button>' +
                            '<button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-rm="' + i + '">移除</button></td></tr>';
                    }).join('') + '</tbody></table>' : '';
                var media = '';
                if (tab === 'home_banner') {
                    var by = {};
                    list.forEach(function (m) { if (m.role) by[m.role] = m.url; else if (!by.web_banner && m.clientType < 2) by.web_banner = m.url; });
                    media += '<div class="plat16-effects"><figure><figcaption>Web 首页横幅</figcaption><div class="plat16-web-banner">' +
                        (by.web_banner ? '<img src="' + esc(by.web_banner) + '" alt="Web 首页横幅">' : '<span>待上传 Web 横幅</span>') + '</div></figure>' +
                        '<figure><figcaption>H5 首页</figcaption><div class="plat16-phone"><div class="plat16-phone-tabs"><span>推荐</span><span>关注</span><span>直播</span>' +
                        '<button type="button" class="plat16-chip" data-popup aria-label="切换 H5 广告弹框" aria-expanded="' + popupOpen + '">' +
                        (by.h5_chip ? '<img src="' + esc(by.h5_chip) + '" alt="H5 图章">' : '<span>图章</span>') + '</button></div>' +
                        (popupOpen ? '<div class="plat16-popup-layer"><div class="plat16-popup">' + (by.h5_popup ? '<img src="' + esc(by.h5_popup) + '" alt="H5 弹框">' : '<span>待上传 H5 弹框</span>') +
                            '<small>广告</small><button type="button" data-popup-close aria-label="关闭 H5 广告弹框">×</button></div></div>' : '') +
                        '</div></figure></div>';
                }
                if (logo || list.length) {
                    media += '<div class="plat16-grid">' +
                        (logo ? '<figure><img src="' + esc(logo.url) + '" alt="品牌标识"><figcaption>品牌标识</figcaption></figure>' : '') +
                        list.map(function (m) {
                            return '<figure>' + (m.kind === 'video' ? '<video src="' + esc(m.url) + '" controls preload="metadata"></video>' : '<img src="' + esc(m.url) + '" alt="">') +
                                '<figcaption>' + esc(assetLabel(tab, m)) + (m.width ? ' · ' + m.width + ' × ' + m.height : '') + '</figcaption></figure>';
                        }).join('') + '</div>';
                }
                $('plat16Media').innerHTML = media;
                $('plat16LogoText').textContent = logo ? '替换品牌标识' : '上传品牌标识';
                $('plat16LogoPrev').hidden = !(common && logo);
                if (common && logo) $('plat16LogoPrev').src = logo.url;
            }
            function syncJump() {
                var jump = $('plat16Jump');
                var prev = jump.value || 'external';
                var opts = L ? L.optionsForSlots(slots(), { platform: true }) : [{ value: 'external', label: '打开网页' }];
                jump.innerHTML = opts.map(function (o) { return '<option value="' + esc(o.value) + '">' + esc(adminOptLabel(o)) + '</option>'; }).join('');
                jump.value = opts.some(function (o) { return o.value === prev; }) ? prev : 'external';
                var o = opts.filter(function (x) { return x.value === jump.value; })[0];
                /* 2026-12-24：选了直播间内推广时，「点击后跳转」下说明不可投放主播主页类落地；其他情况不加说明 */
                var hasLive = slots().indexOf('live_room') >= 0;
                $('plat16JumpHint').textContent = hasLive ? ADMIN_LIVE_NOTE : '';
                $('plat16JumpHint').hidden = !hasLive;
                syncLanding();
            }
            function syncLanding() {
                var v = $('plat16Jump').value || 'external';
                var input = $('plat16Landing');
                var hint = $('plat16LandingHint');
                var prod = $('plat16Product');
                var val = String(input.value || '').trim();
                $('plat16LandingLabel').textContent = v === 'external' ? '落地页地址' : (v === 'product' ? '商品 ID' : '主播用户 UID');
                input.placeholder = v === 'external' ? 'https://' : (v === 'product' ? '请输入商品 ID，如 da_t01_img_01' : '请输入主播用户 UID，如 C880101');
                prod.hidden = true;
                hint.style.color = 'rgba(0,0,0,.45)';
                if (v === 'external') {
                    hint.textContent = !val ? '系统点击时自动追加 utm_source=goodfans、utm_medium=ad、utm_campaign=广告 ID、utm_content=投放位置'
                        : (L ? '观众点击后实际打开（示例）：' + L.utmPreview(val, 'AD_ID', 'web_banner') : '');
                } else if (v === 'product') {
                    hint.textContent = val ? '' : '观众点击后在当前页弹出商品，可直接购买';
                    if (val && L) {
                        var p = L.findProduct(val);
                        prod.hidden = false;
                        if (!p) { prod.className = 'ad-ops-product-preview is-error'; prod.textContent = '找不到该商品，请核对商品 ID'; }
                        else {
                            var c = L.creatorOfProduct(p);
                            var ok = L.productBuyable(p);
                            var st = { listed: '已上架', sold_out: '已售罄', delisted: '已下架', pending_review: '待审核', rejected: '已驳回' }[p.status] || p.status;
                            prod.className = 'ad-ops-product-preview' + (ok ? '' : ' is-error');
                            prod.innerHTML = '<span class="cv" style="background-image:url(\'' + esc(p.coverUrl) + '\')"></span><span class="tx"><b>' + esc(p.title) + '</b><em>' +
                                esc(L.productTypeLabel(p)) + ' · ' + esc(c ? c.name : (p.creatorName || '')) + ' · ' + esc(p.priceUsdt) + ' USDT · ' + esc(st) + '</em>' +
                                (ok ? '' : '<em class="bad">商品当前不可购买，不能投放</em>') + '</span>';
                        }
                    }
                } else if (val && L) {
                    var r = L.validateCreatorUid(val, v);
                    hint.textContent = r.ok ? ('主播：' + r.creator.name + ' · ' + r.creator.role + (v === 'live' && !r.creator.isLive ? '（当前未开播，开播后才投放）' : '')) : r.message;
                    hint.style.color = r.ok ? 'rgba(0,0,0,.45)' : '#ff4d4f';
                } else {
                    hint.textContent = v === 'live' ? '直播间加热：只在主播开播时投放，未开播时不展示、不计曝光' : '可填任意主播；保存时校验该 UID 是主播';
                }
            }
            /* 读文件：图片读宽高，视频读元数据（线上 15 秒超时、读不到尺寸时提示） */
            function readMedia(file) {
                return new Promise(function (resolve, reject) {
                    var isVideo = /^video\//.test(file.type);
                    var reader = new FileReader();
                    reader.onerror = function () { reject(new Error('无法读取素材，请检查文件格式')); };
                    reader.onload = function () {
                        var url = String(reader.result || '');
                        var el = document.createElement(isVideo ? 'video' : 'img');
                        var timer = setTimeout(function () { reject(new Error('读取素材信息超时')); }, 15000);
                        var done = function () {
                            clearTimeout(timer);
                            var w = isVideo ? el.videoWidth : el.naturalWidth;
                            var h = isVideo ? el.videoHeight : el.naturalHeight;
                            if (!w || !h) { reject(new Error('无法读取素材尺寸')); return; }
                            resolve({ url: url, width: w, height: h, kind: isVideo ? 'video' : 'image', type: isVideo ? 'video' : 'image', mimeType: file.type, sizeBytes: file.size });
                        };
                        el.onerror = function () { clearTimeout(timer); reject(new Error('无法读取素材，请检查文件格式')); };
                        if (isVideo) { el.preload = 'metadata'; el.onloadedmetadata = done; } else el.onload = done;
                        el.src = url;
                    };
                    reader.readAsDataURL(file);
                });
            }
            function sample(slot, role) {
                var sp = slot === 'feed_video' ? null : specOf(slot, role);
                var size = { web_banner: [1600, 200], h5_chip: [336, 168], h5_popup: [600, 800], live_web: [1440, 160], live_entry: [640, 800], live_detail: [750, 1500] }[role] || [720, 1280];
                var cv = document.createElement('canvas');
                cv.width = size[0]; cv.height = size[1];
                var ctx = cv.getContext('2d');
                ctx.fillStyle = { web_banner: '#6d28d9', h5_chip: '#0ea5e9', h5_popup: '#db2777', live_web: '#7c3aed', live_entry: '#2563eb', live_detail: '#9333ea' }[role] || '#0f766e';
                ctx.fillRect(0, 0, size[0], size[1]);
                ctx.fillStyle = '#fff';
                ctx.font = Math.max(14, Math.round(Math.min(size[0], size[1]) / 6)) + 'px sans-serif';
                ctx.fillText((sp ? sp.label : '信息流') + ' ' + size[0] + '×' + size[1], 12, size[1] / 2);
                return {
                    url: cv.toDataURL('image/jpeg', 0.8), mimeType: 'image/jpeg', sizeBytes: 40000, width: size[0], height: size[1], kind: 'image', type: 'image',
                    role: role || '', clientType: sp ? sp.clientType : 0, objectKey: fakeKey('image/jpeg'), validated: true
                };
            }
            document.querySelector('.plat16').addEventListener('click', function (e) {
                var t = e.target.closest('[data-tab]');
                if (t) { tab = t.getAttribute('data-tab'); paint(); return; }
                var mv = e.target.closest('[data-mv]');
                if (mv) {
                    var i = Number(mv.getAttribute('data-mv'));
                    var j = i + Number(mv.getAttribute('data-d'));
                    var row = mats[tab].splice(i, 1)[0];
                    mats[tab].splice(j, 0, row);
                    paint();
                    return;
                }
                var rm = e.target.closest('[data-rm]');
                if (rm) { mats[tab].splice(Number(rm.getAttribute('data-rm')), 1); paint(); return; }
                if (e.target.closest('[data-popup]')) { popupOpen = !popupOpen; paint(); return; }
                if (e.target.closest('[data-popup-close]')) { popupOpen = false; paint(); }
            });
            $('plat16AssetSel').onchange = function () { if (tab) { pick[tab] = this.value; paint(); } };
            $('plat16UpBtn').onclick = function () { if (tab) $('plat16MatFile').click(); };
            $('plat16MatFile').onchange = function () {
                var f = this.files && this.files[0];
                this.value = '';
                if (!f || !tab) return;
                var slot = tab;
                var isVideo = /^video\//.test(f.type);
                var accept = slot === 'feed_video' ? IMG_TYPES.concat(VIDEO_TYPES) : IMG_TYPES;
                if (accept.indexOf(f.type) < 0 || !f.size) { toast('文件格式不符合当前广告位的要求'); return; }
                if (!isVideo && f.size > MAX_IMAGE_BYTES) { toast('图片最大可上传 12 MB'); return; }
                var sp = slot === 'feed_video' ? null : specOf(slot, pick[slot]);
                var clientType = sp ? sp.clientType : Number(pick.feed_video) || 0;
                var role = sp ? sp.role : '';
                if (slot === 'live_room' && mats[slot].some(function (m) { return !m.role || m.role === role; })) { toast('请先移除旧版素材或同用途的图片'); return; }
                if (slot === 'home_banner' && f.size > sp.maxMb * 1048576) { toast(sp.label + '最大为 ' + sp.maxMb + ' MB'); return; }
                if (slot === 'feed_video' && !validMats(slot, mats[slot].concat({ kind: isVideo ? 'video' : 'image', sizeBytes: f.size }), false)) return;
                var ratio = (ratioOf(slot) || {}).ratio;
                readMedia(f).then(function (m) {
                    if (ratio && m.width * ratio[1] !== m.height * ratio[0]) {
                        toast('素材宽高比须为 ' + ratio.join(':') + '，当前尺寸 ' + m.width + ' × ' + m.height + ' px');
                        return;
                    }
                    var item = Object.assign(m, { role: role, clientType: clientType, objectKey: fakeKey(f.type), validated: true });
                    if (slot === 'home_banner') {
                        var idx = -1;
                        mats[slot].forEach(function (x, k) { if (idx < 0 && (x.role === role || (!x.role && role === 'web_banner'))) idx = k; });
                        if (idx >= 0) { mats[slot].splice(idx, 1, item); paint(); return; }
                    }
                    mats[slot].push(item);
                    paint();
                }).catch(function (err) { toast((err && err.message) || '素材上传失败，请重试'); });
            };
            $('plat16Demo').onclick = function () {
                if (!tab) { toast('请先选择广告位'); return; }
                mats[tab] = (tab === 'home_banner' ? BANNER_SPECS : (tab === 'live_room' ? LIVE_SPECS : [{ role: '' }])).map(function (x) { return sample(tab, x.role); });
                paint();
                toast('已填入「' + SLOT_LABEL[tab] + '」示例素材');
            };
            $('plat16LogoBtn').onclick = function () { $('plat16LogoFile').click(); };
            $('plat16LogoFile').onchange = function () {
                var f = this.files && this.files[0];
                this.value = '';
                if (!f) return;
                if (IMG_TYPES.indexOf(f.type) < 0) { toast('文件格式不符合当前广告位的要求'); return; }
                readMedia(f).then(function (m) {
                    if (m.width !== m.height) { toast('素材宽高比须为 1:1，当前尺寸 ' + m.width + ' × ' + m.height + ' px'); return; }
                    if (m.width < 200) { toast('品牌标识的短边须至少 200 像素'); return; }
                    logo = m;
                    paint();
                }).catch(function (err) { toast((err && err.message) || '素材上传失败，请重试'); });
            };
            $('plat16Title').oninput = function () { $('plat16TitleCount').textContent = this.value.length + '/120'; };
            $('plat16Copy').oninput = function () { $('plat16CopyCount').textContent = this.value.length + '/1000'; };
            $('plat16Jump').onchange = function () { $('plat16Landing').value = ''; syncJump(); };
            $('plat16Landing').oninput = syncLanding;
            if (!editing) $('plat16Slots').onchange = function () { paint(); syncJump(); };

            function read() {
                return {
                    title: $('plat16Title').value.trim(), brandName: $('plat16Brand').value.trim(), tags: $('plat16Tags').value.trim(),
                    copy: common ? null : $('plat16Copy').value.trim(), jump: $('plat16Jump').value || 'external', landing: $('plat16Landing').value.trim(),
                    logo: logo ? logo.url : '', start: $('plat16Start').value.trim(), end: $('plat16End').value.trim()
                };
            }
            /* 编辑、批次共用字段：保存到这一条 / 批次里的每一条；不改审核状态。改了哪些字段只用于审核记录 */
            function saveEdit() {
                var fresh = targets.map(function (a) { return FLAdStore.getAd(a.id); });
                if (!fresh.every(function (a) { return a && FLAdAdmin.canEditPlatformAd(a); })) {
                    toast('广告状态已变化，请刷新列表'); AdminModal.close(); relist(); return;
                }
                var v = read();
                var sl = slots();
                /* 都是没提审过的草稿：和「保存草稿」一样，没填完也能存，提审时再校验 */
                var draft = fresh.every(function (a) { return !a.auditStatus || a.auditStatus === 'none' || a.auditStatus === 'draft'; });
                var ck = platCheck(v, sl, draft);
                if (!ck) return;
                var newMats = common ? null : mats[sl[0]];
                var matsChanged = !common && matSig(newMats) !== matSig0;
                if (matsChanged && !validMats(sl[0], newMats, !draft)) return;
                fresh.forEach(function (a) {
                    var f = platForm(a);
                    var labels = [];
                    var patch = {};
                    if (v.title !== f.title) { labels.push(PLAT_FIELD.title); patch.title = v.title; patch.name = (v.title || '未命名平台广告') + (a.batchId ? ' · ' + SLOT_LABEL[a.slotCode] : ''); }
                    if (v.brandName !== f.brandName) { labels.push(PLAT_FIELD.brandName); patch.brandName = v.brandName; }
                    if (platTags(v.tags).join() !== platTags(f.tags).join()) { labels.push(PLAT_FIELD.tags); patch.contentTags = platTags(v.tags); }
                    if (!common && a.slotCode === 'feed_video' && v.copy !== f.copy) { labels.push(PLAT_FIELD.copy); patch.copy = v.copy; }
                    if (v.jump !== f.jump || v.landing !== f.landing) { labels.push(PLAT_FIELD.landing); Object.assign(patch, landingPatch(v, ck)); }
                    if (v.logo !== f.logo) { labels.push(PLAT_FIELD.logo); patch.brandLogoUrl = v.logo; }
                    if (matsChanged) { labels.push(PLAT_FIELD.mats); patch.materials = newMats.map(function (x) { return Object.assign({}, x); }); patch.materialUrl = (newMats[0] && newMats[0].url) || ''; }
                    if (planToIso(v.start) !== planToIso(f.start)) { labels.push(PLAT_FIELD.start); patch.startAt = planToIso(v.start); }
                    if (planToIso(v.end) !== planToIso(f.end)) { labels.push(PLAT_FIELD.end); patch.endAt = planToIso(v.end); }
                    if (labels.length) FLAdAdmin.updatePlatformAd(a.id, patch, labels, common);
                });
                AdminModal.close();
                toast(common ? '批次共用字段已同步' : '广告内容已保存', 'success');
                relist();
            }

            function submit(mode) {
                if (editing) { saveEdit(); return; }
                if (mode === 'publish' && window.FLAdService) {
                    var perm = FLAdService.requireAdminPerm('publish_skip_audit');
                    if (!perm.ok) { toast(perm.message || '需要超管'); return; }
                }
                var sl = slots();
                if (!sl.length) { toast('请选择广告位'); return; }
                var draft = mode === 'draft';
                var v = read();
                var ck = platCheck(v, sl, draft);
                if (!ck) return;
                if (!draft) {
                    for (var i = 0; i < sl.length; i++) {
                        if (!validMats(sl[i], mats[sl[i]], true)) { tab = sl[i]; paint(); return; }
                    }
                }
                /* 照线上：免审发布前确认投放时间 */
                if (mode === 'publish') {
                    confirmOver('确认免审发布 ' + sl.length + ' 条广告？投放时间为北京时间 ' + planText(v.start) + ' 至 ' + planText(v.end) + '。', function () { create(mode, sl, v, ck); });
                    return;
                }
                create(mode, sl, v, ck);
            }
            function create(mode, sl, v, ck) {
                var draft = mode === 'draft';
                var batchId = sl.length > 1 ? 'BATCH' + Date.now() : '';
                var made = [];
                sl.forEach(function (slot) {
                    var list = mats[slot].map(function (m) { return Object.assign({}, m); });
                    var pkg = (FLAdStore.getPackages() || []).filter(function (p) { return p.enabled && p.slotCode === slot; })[0] || null;
                    var startAt = planToIso(v.start);
                    var ad = FLAdAdmin.savePlatformAd(Object.assign({
                        name: (v.title || '未命名平台广告') + (sl.length > 1 ? ' · ' + SLOT_LABEL[slot] : ''),
                        title: v.title, brandName: v.brandName,
                        contentTags: platTags(v.tags),
                        copy: slot === 'feed_video' ? v.copy : '',
                        brandLogoUrl: v.logo, slotCode: slot, type: '品牌曝光',
                        materials: list,
                        materialUrl: (list[0] && list[0].url) || '',
                        packageId: pkg ? pkg.id : '', packageName: pkg ? pkg.name : '',
                        startAt: startAt, endAt: planToIso(v.end),
                        auditStatus: draft ? 'none' : (mode === 'publish' ? 'approved' : 'pending_review'),
                        /* 免审发布：到了开始时间才投放，没到先「待开始」 */
                        deliveryStatus: mode === 'publish' && Date.parse(startAt) <= Date.now() ? 'delivering' : 'pending_start',
                        payStatus: 'none', priority: 99, batchId: batchId
                    }, landingPatch(v, ck)));
                    if (ad) made.push(ad);
                });
                toast((draft ? '草稿已保存' : (mode === 'publish' ? '已授权发布' : '已提交审核')) + (made.length > 1 ? '：共 ' + made.length + ' 条，同一批次' : ''));
                AdminModal.close();
                relist();
            }
            bindPlanFields(document.querySelector('.plat16'));
            $('plat16Draft').onclick = function () { submit('draft'); };
            if (!editing) {
                $('plat16Submit').onclick = function () { submit('submit'); };
                $('plat16Publish').onclick = function () { submit('publish'); };
            }
            if (init) {
                $('plat16Title').value = init.title; $('plat16Title').oninput();
                $('plat16Brand').value = init.brandName;
                $('plat16Tags').value = init.tags;
                $('plat16Copy').value = init.copy; $('plat16Copy').oninput();
                $('plat16Start').value = init.start;
                $('plat16End').value = init.end;
            }
            paint();
            syncJump();
            if (init) {
                /* 落地选项要等下拉生成后再回填；已不支持的老落地停在第一项，需重新选择 */
                $('plat16Jump').value = init.jump;
                if ($('plat16Jump').value === init.jump) $('plat16Landing').value = init.landing;
                else $('plat16Jump').selectedIndex = 0;
                syncLanding();
            }
        }, 0);
    }

    function openPlatformAdModal() {
        var mats = {};
        var logo = '';
        var body =
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px 20px;font-size:13px">' +
            '<div><div style="margin-bottom:6px"><span style="color:#ff4d4f">*</span> 广告位</div>' +
            '<select class="ant-input" id="platSlot" style="width:100%"><option value="home_banner">首页 Banner</option><option value="feed_video">短视频信息流</option><option value="live_room">直播间推广</option></select></div>' +
            '<div><div style="margin-bottom:6px"><span style="color:#ff4d4f">*</span> 广告标题</div>' +
            '<input class="ant-input" id="platTitle" maxlength="120" style="width:100%"><div id="platTitleCount" style="text-align:right;color:rgba(0,0,0,.45);font-size:12px">0/120</div></div>' +
            '<div><div style="margin-bottom:6px">品牌名称</div><input class="ant-input" id="platBrand" style="width:100%"></div>' +
            '<div><div style="margin-bottom:6px">广告内容标签</div><input class="ant-input" id="platTags" placeholder="多个标签用逗号分隔" style="width:100%"></div>' +
            '<div><div style="margin-bottom:6px"><span style="color:#ff4d4f">*</span> 点击后跳转</div>' +
            '<select class="ant-input" id="platJump" style="width:100%"><option value="external">打开网页</option><option value="creator">进入主播主页</option></select></div>' +
            '<div><div style="margin-bottom:6px"><span style="color:#ff4d4f">*</span> <span id="platLandingLabel">落地页地址</span></div>' +
            '<input class="ant-input" id="platLanding" placeholder="https://" style="width:100%">' +
            '<div id="platLandingHint" style="color:rgba(0,0,0,.45);font-size:12px;margin-top:4px;word-break:break-all"></div></div>' +
            '<div style="grid-column:1/-1"><div style="margin-bottom:6px"><span style="color:#ff4d4f">*</span> 品牌标识</div>' +
            '<button type="button" class="ant-btn ant-btn-sm" id="platLogoBtn">上传品牌标识</button>' +
            '<span id="platLogoState" style="margin-left:8px;color:rgba(0,0,0,.45)">未上传</span>' +
            '<input type="file" id="platLogoFile" accept="image/jpeg,image/png,image/webp" hidden></div>' +
            '<div style="grid-column:1/-1"><div style="margin-bottom:6px"><span style="color:#ff4d4f">*</span> 广告素材</div>' +
            '<div id="platMatHint" style="color:rgba(0,0,0,.45);margin-bottom:8px"></div>' +
            '<div id="platEndRow" style="display:flex;gap:8px;align-items:center;margin-bottom:8px">' +
            '<select class="ant-input" id="platMatEnd" style="width:120px"><option value="h5">H5</option><option value="web">Web</option></select></div>' +
            '<div id="platH5Box">' +
            '<div style="display:flex;gap:16px;flex-wrap:wrap">' +
            '<div><div style="margin-bottom:4px">H5 图章 · 168×84 · ≤50KB</div><button type="button" class="ant-btn ant-btn-sm" id="platChipBtn">上传素材</button> <span id="platChipState">未上传</span></div>' +
            '<div><div style="margin-bottom:4px">H5 弹框 · 840×1120 · ≤300KB</div><button type="button" class="ant-btn ant-btn-sm" id="platPopBtn">上传素材</button> <span id="platPopState">未上传</span></div>' +
            '</div></div>' +
            '<div id="platWebBox" hidden><div style="margin-bottom:4px">Web 横幅 · 2400×300 · ≤500KB</div>' +
            '<button type="button" class="ant-btn ant-btn-sm" id="platWebBtn">上传素材</button> <span id="platWebState">未上传</span></div>' +
            '<input type="file" id="platChipFile" accept="image/jpeg,image/png,image/webp" hidden>' +
            '<input type="file" id="platPopFile" accept="image/jpeg,image/png,image/webp" hidden>' +
            '<input type="file" id="platWebFile" accept="image/jpeg,image/png,image/webp" hidden>' +
            '<div style="margin-top:8px"><button type="button" class="ant-btn ant-btn-sm" id="platDemoBtn">填入当前尺寸示例</button></div>' +
            '</div></div>';
        AdminModal.open({
            title: '新建平台广告',
            width: 760,
            body: body,
            footer: '<button type="button" class="ant-btn" data-modal-close>取消</button>' +
                '<button type="button" class="ant-btn" id="platDraft">保存草稿</button>' +
                '<button type="button" class="ant-btn ant-btn-primary" id="platSubmit">提交审核</button>' +
                '<button type="button" class="ant-btn ant-btn-primary" id="platPublish">授权直接发布</button>'
        });
        setTimeout(function () {
            function readImg(file, slot, role) {
                return new Promise(function (resolve, reject) {
                    var reader = new FileReader();
                    reader.onload = function () {
                        var img = new Image();
                        img.onload = function () {
                            var meta = { mimeType: file.type, sizeBytes: file.size, width: img.width, height: img.height, role: role || '' };
                            var v = window.FLAdService ? FLAdService.validateMaterial(slot, meta, role) : { ok: true };
                            if (v && v.ok === false) { reject(new Error(v.message || '素材不符合尺寸')); return; }
                            resolve({
                                url: reader.result, mimeType: file.type, sizeBytes: file.size,
                                width: img.width, height: img.height, kind: 'image', role: role || '', validated: true
                            });
                        };
                        img.onerror = function () { reject(new Error('无法读取图片')); };
                        img.src = String(reader.result || '');
                    };
                    reader.onerror = function () { reject(new Error('读取失败')); };
                    reader.readAsDataURL(file);
                });
            }
            function paint() {
                var slot = (document.getElementById('platSlot') || {}).value || 'home_banner';
                var end = (document.getElementById('platMatEnd') || {}).value || 'h5';
                var banner = slot === 'home_banner';
                var endRow = document.getElementById('platEndRow');
                var h5 = document.getElementById('platH5Box');
                var web = document.getElementById('platWebBox');
                var hint = document.getElementById('platMatHint');
                if (endRow) endRow.hidden = !banner;
                if (h5) h5.hidden = !banner || end !== 'h5';
                if (web) web.hidden = banner ? end !== 'web' : false;
                if (hint) {
                    hint.textContent = banner
                        ? (end === 'h5'
                            ? '首页 Banner 选择 H5 后，按尺寸分别上传图章 168×84（≤50KB）和弹框 840×1120（≤300KB）。提交前还需 Web 横幅 2400×300。'
                            : '首页 Banner 选择 Web 后，上传一张 2400×300（≤500KB）横幅。H5 图章和弹框请改选 H5。')
                        : '按该广告位的素材规范上传一张图片。';
                }
                function state(id, item) {
                    var el = document.getElementById(id);
                    if (el) el.textContent = item ? ('已上传 ' + item.width + '×' + item.height) : '未上传';
                }
                state('platChipState', mats.h5_chip);
                state('platPopState', mats.h5_popup);
                state('platWebState', mats.web_banner);
                var logoState = document.getElementById('platLogoState');
                if (logoState) logoState.textContent = logo ? '已上传' : '未上传';
            }
            function bindFile(btnId, inputId, role) {
                var btn = document.getElementById(btnId);
                var input = document.getElementById(inputId);
                if (!btn || !input) return;
                btn.onclick = function () { input.click(); };
                input.onchange = function () {
                    var file = input.files && input.files[0];
                    input.value = '';
                    if (!file) return;
                    var slot = (document.getElementById('platSlot') || {}).value || 'home_banner';
                    readImg(file, slot, role).then(function (item) {
                        mats[role] = item;
                        paint();
                    }).catch(function (err) { toast((err && err.message) || '素材不符合尺寸'); });
                };
            }
            var title = document.getElementById('platTitle');
            if (title) title.oninput = function () {
                var n = document.getElementById('platTitleCount');
                if (n) n.textContent = String(title.value || '').length + '/120';
            };
            var slotEl = document.getElementById('platSlot');
            var endEl = document.getElementById('platMatEnd');
            /* 点击后跳转：5 个选项按广告位过滤；主播类填「主播用户 UID」并校验（§5.3、§11） */
            var jumpEl = document.getElementById('platJump');
            var landingEl = document.getElementById('platLanding');
            function syncPlatJump() {
                if (!jumpEl || !window.FLAdLanding) return;
                var prev = jumpEl.value || 'external';
                var opts = FLAdLanding.optionsForSlot((slotEl && slotEl.value) || '');
                jumpEl.innerHTML = opts.map(function (o) { return '<option value="' + esc(o.value) + '">' + esc(o.label) + '</option>'; }).join('');
                jumpEl.value = opts.some(function (o) { return o.value === prev; }) ? prev : 'external';
                if (window.AdminFormControls && AdminFormControls.refreshSelect) AdminFormControls.refreshSelect(jumpEl);
                syncPlatLanding();
            }
            function syncPlatLanding() {
                var lab = document.getElementById('platLandingLabel');
                var hint = document.getElementById('platLandingHint');
                var isExt = !jumpEl || jumpEl.value === 'external';
                if (lab) lab.textContent = isExt ? '落地页地址' : '主播用户 UID';
                if (landingEl) landingEl.placeholder = isExt ? 'https://' : '请输入主播用户 UID，如 C880101';
                if (!hint || !window.FLAdLanding) return;
                var v = landingEl ? String(landingEl.value || '').trim() : '';
                if (isExt) {
                    var slot = (slotEl && slotEl.value) || '';
                    var pos = slot === 'home_banner' ? '<投放位置>' : FLAdLanding.placementsOfSlot(slot)[0];
                    hint.textContent = '观众点击后实际打开：' + FLAdLanding.utmPreview(v || 'https://example.com/', '<创建后生成>', pos);
                } else if (v) {
                    var r = FLAdLanding.validateCreatorUid(v, jumpEl ? jumpEl.value : '');
                    hint.textContent = r.ok ? ('主播：' + r.creator.name + ' · ' + r.creator.role) : r.message;
                    hint.style.color = r.ok ? 'rgba(0,0,0,.45)' : '#ff4d4f';
                } else {
                    hint.textContent = '可填任意主播；保存时校验该 UID 是主播';
                    hint.style.color = 'rgba(0,0,0,.45)';
                }
            }
            if (jumpEl) jumpEl.onchange = function () { if (landingEl) landingEl.value = ''; syncPlatLanding(); };
            if (landingEl) landingEl.oninput = syncPlatLanding;
            if (slotEl) slotEl.onchange = function () { mats = {}; paint(); syncPlatJump(); };
            syncPlatJump();
            if (endEl) endEl.onchange = paint;
            bindFile('platChipBtn', 'platChipFile', 'h5_chip');
            bindFile('platPopBtn', 'platPopFile', 'h5_popup');
            bindFile('platWebBtn', 'platWebFile', 'web_banner');
            var logoBtn = document.getElementById('platLogoBtn');
            var logoFile = document.getElementById('platLogoFile');
            if (logoBtn && logoFile) {
                logoBtn.onclick = function () { logoFile.click(); };
                logoFile.onchange = function () {
                    var file = logoFile.files && logoFile.files[0];
                    logoFile.value = '';
                    if (!file) return;
                    readImg(file, 'feed_video', '').then(function (item) {
                        logo = item.url;
                        paint();
                    }).catch(function () {
                        var reader = new FileReader();
                        reader.onload = function () { logo = String(reader.result || ''); paint(); };
                        reader.readAsDataURL(file);
                    });
                };
            }
            var demo = document.getElementById('platDemoBtn');
            if (demo) demo.onclick = function () {
                var slot = (document.getElementById('platSlot') || {}).value || 'home_banner';
                var end = (document.getElementById('platMatEnd') || {}).value || 'h5';
                var roles = slot === 'home_banner' ? (end === 'h5' ? ['h5_chip', 'h5_popup'] : ['web_banner']) : ['web_banner'];
                Promise.all(roles.map(function (role) {
                    var spec = FLAdService.materialRuleFor(slot === 'home_banner' ? 'home_banner' : slot, slot === 'home_banner' ? role : '');
                    var w = (spec.sampleSize || [720, 1280])[0];
                    var h = (spec.sampleSize || [720, 1280])[1];
                    var canvas = document.createElement('canvas');
                    canvas.width = w;
                    canvas.height = h;
                    var ctx = canvas.getContext('2d');
                    ctx.fillStyle = role === 'h5_chip' ? '#0ea5e9' : (role === 'h5_popup' ? '#db2777' : '#6d28d9');
                    ctx.fillRect(0, 0, w, h);
                    ctx.fillStyle = '#fff';
                    ctx.font = '28px sans-serif';
                    ctx.fillText((spec.label || role) + ' ' + w + '×' + h, 16, h / 2);
                    return new Promise(function (resolve) {
                        canvas.toBlob(function (blob) {
                            var reader = new FileReader();
                            reader.onload = function () {
                                resolve({
                                    url: reader.result, mimeType: 'image/jpeg', sizeBytes: blob.size,
                                    width: w, height: h, kind: 'image', role: role, validated: true
                                });
                            };
                            reader.readAsDataURL(blob);
                        }, 'image/jpeg', 0.8);
                    });
                })).then(function (items) {
                    items.forEach(function (item) { mats[item.role] = item; });
                    paint();
                    toast('已按当前尺寸填入示例');
                });
            };
            function submit(mode) {
                if (mode === 'publish' && window.FLAdService) {
                    var perm = FLAdService.requireAdminPerm('publish_skip_audit');
                    if (!perm.ok) { toast(perm.message || '需要超管'); return; }
                }
                var titleVal = ((document.getElementById('platTitle') || {}).value || '').trim();
                if (!titleVal && mode !== 'draft') { toast('请填写广告标题'); return; }
                var slot = (document.getElementById('platSlot') || {}).value || 'home_banner';
                var jump = (document.getElementById('platJump') || {}).value || 'external';
                var landing = ((document.getElementById('platLanding') || {}).value || '').trim();
                var jumpFields = window.FLAdLanding ? FLAdLanding.fieldsFromValue(jump) : { landingType: jump, landingAction: 'none' };
                var platCreator = null;
                if (slot === 'live_room' && jump !== 'external') { toast('直播间内推广只能打开网页，不可投放主播主页类落地'); return; }
                if (jump === 'external') {
                    if (!landing && mode !== 'draft') { toast('请填写落地页地址'); return; }
                    if (landing && window.FLAdService) {
                        var lv = FLAdService.validateLink(landing);
                        if (!lv.ok) { toast(lv.message); return; }
                    }
                    if (landing && window.FLAdLanding && landing.length > FLAdLanding.URL_RAW_MAX) { toast('网页地址过长，请缩短'); return; }
                } else {
                    if (!landing && mode !== 'draft') { toast('请填写主播用户 UID'); return; }
                    if (landing && window.FLAdLanding) {
                        var pc = FLAdLanding.validateCreatorUid(landing, jump);
                        if (!pc.ok) { toast(pc.message); return; }
                        platCreator = pc.creator;
                    }
                }
                if (!logo && mode !== 'draft') { toast('请上传品牌标识'); return; }
                if (slot === 'home_banner' && mode !== 'draft') {
                    if (!mats.h5_chip) { toast('请按 168×84 上传 H5 图章'); return; }
                    if (!mats.h5_popup) { toast('请按 840×1120 上传 H5 弹框'); return; }
                    if (!mats.web_banner) { toast('请按 2400×300 上传 Web 横幅'); return; }
                }
                var list = [];
                ['web_banner', 'h5_chip', 'h5_popup'].forEach(function (role) { if (mats[role]) list.push(mats[role]); });
                var pkgs = (window.FLAdStore ? FLAdStore.getPackages() : []).filter(function (p) {
                    return p.enabled && p.slotCode === slot;
                });
                var pkg = pkgs[0] || null;
                var start = new Date();
                var end = new Date(start.getTime() + ((pkg && pkg.durationDays) || 7) * 86400000);
                var ad = FLAdAdmin.savePlatformAd({
                    name: titleVal || '未命名平台广告',
                    title: titleVal,
                    brandName: ((document.getElementById('platBrand') || {}).value || '').trim(),
                    contentTags: String((document.getElementById('platTags') || {}).value || '').split(/[,，]/).map(function (s) { return s.trim(); }).filter(Boolean),
                    brandLogoUrl: logo,
                    slotCode: slot,
                    type: '品牌曝光',
                    landingType: jumpFields.landingType,
                    landingAction: jumpFields.landingAction,
                    landingCreatorId: platCreator ? platCreator.id : '',
                    creator: platCreator ? platCreator.name : '',
                    landingUrl: jump === 'external' ? landing : '',
                    materials: list,
                    materialUrl: (mats.web_banner && mats.web_banner.url) || (list[0] && list[0].url) || '',
                    packageId: pkg ? pkg.id : '',
                    packageName: pkg ? pkg.name : '',
                    startAt: start.toISOString(),
                    endAt: end.toISOString(),
                    auditStatus: mode === 'draft' ? 'none' : (mode === 'publish' ? 'approved' : 'pending_review'),
                    deliveryStatus: mode === 'publish' ? 'delivering' : 'pending_start',
                    payStatus: 'none',
                    priority: 99
                });
                toast(mode === 'draft' ? '草稿已保存' : (mode === 'publish' ? '已授权发布' : '已提交审核'));
                AdminModal.close();
                if (ad) renderAdTable('adTableBody', { showReview: false });
            }
            var draftBtn = document.getElementById('platDraft');
            var submitBtn = document.getElementById('platSubmit');
            var publishBtn = document.getElementById('platPublish');
            if (draftBtn) draftBtn.onclick = function () { submit('draft'); };
            if (submitBtn) submitBtn.onclick = function () { submit('review'); };
            if (publishBtn) publishBtn.onclick = function () { submit('publish'); };
            paint();
        }, 0);
    }

    window.FLOpenPlatformAd = openPlatformAdModalV16;

    function init() {
        if (page === 'ads-overview') renderOverview();
        if (page === 'ads-list') {
            var neu = document.getElementById('adBtnNewPlatform');
            if (neu && neu.getAttribute('data-plat-bound') !== '1') {
                neu.setAttribute('data-plat-bound', '1');
                neu.addEventListener('click', function (e) {
                    e.preventDefault();
                    /* 照线上：列表页弹窗新建；多选广告位、按位拆成多条同一批次（§11.4） */
                    openPlatformAdModalV16();
                });
            }
            renderAdTable('adTableBody', { showReview: false, manage: true });
            bindTableActions('adTableBody', { showReview: false, manage: true });
        }
        if (page === 'ads-review') {
            renderAdTable('adReviewBody', { showReview: true });
            bindTableActions('adReviewBody', { showReview: true });
        }
        if (page === 'ads-slots') renderSlots();
        if (page === 'ads-advertisers') {
            renderAdvertisers();
            var advSearch = document.getElementById('advBtnSearch');
            if (advSearch && !advSearch.dataset.bound) {
                advSearch.dataset.bound = '1';
                advSearch.onclick = function () {
                    if (pagers.adAdvBody) pagers.adAdvBody.resetPage();
                    renderAdvertisers();
                };
            }
        }
        if (page === 'ads-packages') { renderPackages(); bindPackageAdd(); }
        if (page === 'ads-orders') {
            renderOrders();
            var of = document.getElementById('ordBtnFilter');
            if (of && !of.dataset.bound) { of.dataset.bound = '1'; of.onclick = renderOrders; }
        }
        if (page === 'ads-refunds') renderRefunds();
        if (page === 'ads-stats') renderStats();
        if (page === 'ads-risk') {
            renderRisk();
            bindRiskFreq();
            if (window.AdAdminLayout) AdAdminLayout.bindSwitch(document, '.ad-switch[data-switch]');
        }
        if (page === 'ads-ops-create') bindOpsCreate();

        if (window.AdAdminLayout) AdAdminLayout.bindRoleSelect('adAdminRole');

        var btnFilter = document.getElementById('adBtnFilter');
        var btnReset = document.getElementById('adBtnReset');
        function refreshAdListTable() {
            var tbodyId = page === 'ads-review' ? 'adReviewBody' : 'adTableBody';
            if (pagers[tbodyId]) pagers[tbodyId].resetPage();
            renderAdTable(tbodyId, { showReview: page === 'ads-review', manage: page === 'ads-list' });
        }
        if (btnFilter) btnFilter.onclick = refreshAdListTable;
        if (btnReset) btnReset.onclick = function () {
            ['adFilterQ', 'adFilterSource', 'adFilterAudit', 'adFilterDelivery', 'adFilterSlot'].forEach(function (id) {
                var el = document.getElementById(id);
                if (el) el.value = '';
            });
            refreshAdListTable();
        };
    }

    function boot() {
        if (!window.AdminPager && document.querySelector('[data-admin-page^="ads-"] [id$="Pager"]')) {
            setTimeout(boot, 16);
            return;
        }
        init();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();
