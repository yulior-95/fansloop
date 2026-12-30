/**
 * 运营后台 · 广告写操作（原型）
 */
(function (global) {
    if (!global.FLAdStore) return;

    function mutate(id, fn) {
        var ad = global.FLAdStore.getAd(id);
        if (!ad) return null;
        fn(ad);
        global.FLAdStore.upsertAd(ad);
        return ad;
    }

    function auditKey(ad) { return !ad.auditStatus || ad.auditStatus === 'draft' ? 'none' : ad.auditStatus; }

    global.FLAdAdmin = {
        approve: function (id, by, note) {
            return mutate(id, function (ad) {
                ad.auditStatus = 'approved';
                ad.rejectReason = '';
                var start = ad.startAt ? new Date(ad.startAt).getTime() : 0;
                ad.deliveryStatus = start > Date.now() ? 'pending_start' : 'delivering';
                ad.auditLog.push({ at: new Date().toISOString(), by: by || '审核员', action: '审核通过', note: note || '' });
            });
        },
        reject: function (id, reason, by) {
            if (!reason) return null;
            return mutate(id, function (ad) {
                ad.auditStatus = 'rejected';
                ad.rejectReason = reason;
                ad.deliveryStatus = 'pending_start';
                ad.auditLog.push({ at: new Date().toISOString(), by: by || '审核员', action: '审核拒绝', note: reason });
            });
        },
        pause: function (id, reason) {
            return mutate(id, function (ad) {
                if (ad.deliveryStatus === 'delivering' || ad.deliveryStatus === 'active') ad.deliveryStatus = 'paused';
                global.FLAdStore.pushOpLog({ action: '暂停广告', target: id, reason: reason || '' });
            });
        },
        resume: function (id) {
            return mutate(id, function (ad) {
                if (ad.deliveryStatus === 'paused') ad.deliveryStatus = 'delivering';
                global.FLAdStore.pushOpLog({ action: '恢复投放', target: id });
            });
        },
        remove: function (id, reason) {
            /* 与 FLAdService.adminRemoveAd 对齐：标记平台下架，避免用户端误走「自行申请退款」文案 */
            if (global.FLAdService && FLAdService.adminRemoveAd) {
                var r = FLAdService.adminRemoveAd(id, reason || '运营下架', 'forfeit');
                return !!(r && r.ok);
            }
            return mutate(id, function (ad) {
                ad.deliveryStatus = 'removed';
                ad.removedReason = String(reason || '运营下架').trim() || '运营下架';
                ad.removedAt = new Date().toISOString();
                ad.removedBy = 'platform';
                ad.removedFeeAction = 'forfeit';
                global.FLAdStore.pushOpLog({ action: '运营强制下架', target: id, reason: ad.removedReason + ' · 费用=forfeit' });
            });
        },
        savePlatformAd: function (payload) {
            var data = global.FLAdStore.load();
            var ad = payload.id ? global.FLAdStore.getAd(payload.id) : null;
            if (!ad) {
                ad = {
                    id: global.FLAdStore.nextAdId(),
                    source: 'platform',
                    advertiserUid: 'PLATFORM',
                    stats: { impressions: 0, clicks: 0, spend: 0, conversions: 0 },
                    auditLog: [],
                    createdAt: new Date().toISOString(),
                    payStatus: 'none',
                    auditStatus: payload.auditStatus || 'draft',
                    deliveryStatus: 'pending_start'
                };
            }
            Object.keys(payload).forEach(function (k) { if (payload[k] !== undefined) ad[k] = payload[k]; });
            ad.source = 'platform';
            ad.advertiserUid = 'PLATFORM';
            if (ad.slotCode === 'live_room') {
                /* 线上直播间详情弹层按标题切换多条广告（HomeAdBanner live-detail-titles），标题保留 */
                /* 线上三个广告位都要品牌标识，直播间广告也保留（否则「编辑」时要重传，2026-12-30） */
                ad.copy = '';
            } else if (ad.slotCode === 'home_banner') {
                ad.copy = '';
            }
            global.FLAdStore.upsertAd(ad);
            global.FLAdStore.pushOpLog({ action: '保存运营广告', target: ad.id });
            return ad;
        },
        /** 照线上 editable：平台广告，未提交 / 已驳回且还没投放，或已暂停（§11.4） */
        canEditPlatformAd: function (ad) {
            if (!ad || ad.source !== 'platform') return false;
            if (ad.deliveryStatus === 'paused') return true;
            return ad.deliveryStatus === 'pending_start' && (auditKey(ad) === 'none' || ad.auditStatus === 'rejected');
        },
        /** 照线上 canSubmitCampaign：还没投放且未提交 / 已驳回，或已暂停且不在审核中（已通过的也可以再提审） */
        canSubmitPlatformAd: function (ad) {
            return this.canEditPlatformAd(ad) && ad.auditStatus !== 'pending_review';
        },
        /**
         * 单条「编辑」、批次「修改共用字段」的保存（§11.4，2026-12-30）。
         * 只写内容和计划时间，不改审核状态、投放状态；线上保存后审核状态是否变化由后端决定，原型按不变演示。
         */
        updatePlatformAd: function (id, patch, labels, batch) {
            var action = batch ? '修改批次共用字段' : '编辑广告';
            var note = (labels || []).join('、');
            return mutate(id, function (ad) {
                Object.keys(patch).forEach(function (k) { if (patch[k] !== undefined) ad[k] = patch[k]; });
                ad.auditLog = ad.auditLog || [];
                ad.auditLog.push({ at: new Date().toISOString(), by: '运营', action: action, note: note });
                global.FLAdStore.pushOpLog({ action: action, target: id, reason: note });
            });
        },
        submitPlatformAd: function (id) {
            var now = global.FLAdStore.getAd(id);
            if (!this.canSubmitPlatformAd(now)) return null;
            return mutate(id, function (ad) {
                ad.auditStatus = 'pending_review';
                ad.submittedAt = new Date().toISOString();
                ad.auditedAt = '';
                ad.auditLog = ad.auditLog || [];
                ad.auditLog.push({ at: ad.submittedAt, by: '运营', action: '提交审核', note: '' });
                global.FLAdStore.pushOpLog({ action: '提交审核', target: id });
            });
        }
    };
})(typeof window !== 'undefined' ? window : this);
