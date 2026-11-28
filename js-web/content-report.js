/**
 * 内容举报 · 通用弹窗（图文 / 视频 / 直播）
 *
 * 用法：
 *   FL_ContentReport.open({
 *     type: 'video' | 'image' | 'live' | 'content',
 *     contentId: 'p1',
 *     onDone: function () { ... }  // 关闭后隐藏并切下一条
 *   });
 *
 * 已举报 id 存 localStorage，供各 Feed / 发现页过滤。
 */
(function (global) {
    var STORAGE_KEY = 'fl_content_reported_v1';

    var REASONS = [
        { id: 'dislike', label: '我不喜欢' },
        { id: 'rights', label: '侵犯权益' },
        { id: 'plagiarism', label: '搬运、抄袭作品' },
        { id: 'porn', label: '色情低俗' },
        { id: 'crime', label: '违法犯罪' },
        { id: 'politics', label: '政治敏感' },
        { id: 'spam', label: '违规营销' },
        { id: 'misinfo', label: '不实信息' },
        { id: 'cyberbully', label: '网络暴力' },
        { id: 'safety', label: '危害人身安全' },
        { id: 'minor', label: '未成年相关' },
        { id: 'ai', label: 'AI生成内容问题' },
        { id: 'wrong_category', label: '分类或分级错误' },
        { id: 'ai_unlabeled', label: '未标注 AI' },
        { id: 'other', label: '以上没有我想举报的类型', full: true }
    ];

    /** 广告举报快捷选项（H5 / WEB 信息流、Banner 共用） */
    var AD_REASONS = [
        { id: 'false_claim', label: '虚假宣传' },
        { id: 'fraud', label: '诈骗诱导' },
        { id: 'porn', label: '色情低俗' },
        { id: 'spam', label: '骚扰广告 / 频繁出现' },
        { id: 'rights', label: '侵犯权益 / 抄袭' },
        { id: 'minor', label: '涉及未成年' },
        { id: 'other', label: '其他问题', full: true }
    ];

    var REPORT_SHEET_TITLE = '举报';
    var TITLE_MAP = {
        video: REPORT_SHEET_TITLE,
        image: REPORT_SHEET_TITLE,
        live: REPORT_SHEET_TITLE,
        content: REPORT_SHEET_TITLE,
        ad: '举报广告'
    };

    var state = {
        type: 'content',
        contentId: null,
        contentTitle: '',
        onDone: null,
        toastFn: null,
        reasons: REASONS
    };

    var overlay = null;
    var toastEl = null;
    var toastTimer = null;

    function readReported() {
        try {
            var raw = localStorage.getItem(STORAGE_KEY);
            var list = raw ? JSON.parse(raw) : [];
            return Array.isArray(list) ? list : [];
        } catch (e) {
            return [];
        }
    }

    function writeReported(list) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
        } catch (e) { /* ignore */ }
    }

    function isReported(id) {
        if (!id) return false;
        return readReported().indexOf(String(id)) >= 0;
    }

    function markReported(id) {
        if (!id) return;
        var key = String(id);
        var list = readReported();
        if (list.indexOf(key) < 0) {
            list.push(key);
            writeReported(list);
        }
    }

    function filterReported(list, idKey) {
        idKey = idKey || 'id';
        var banned = readReported();
        if (!banned.length) return list || [];
        return (list || []).filter(function (item) {
            var id = typeof item === 'string' ? item : item[idKey];
            return banned.indexOf(String(id)) < 0;
        });
    }

    function showToast(msg) {
        if (typeof state.toastFn === 'function') {
            state.toastFn(msg);
            return;
        }
        if (typeof global.toast === 'function') {
            global.toast(msg);
            return;
        }
        if (typeof global.crShowToast === 'function') {
            global.crShowToast(msg);
            return;
        }
        ensureToast();
        toastEl.textContent = msg;
        toastEl.classList.add('is-show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () {
            toastEl.classList.remove('is-show');
        }, 2200);
    }

    function isH5PhoneShell() {
        var body = document.body;
        if (!body) return false;
        var rect = body.getBoundingClientRect();
        if (!rect.width || rect.width > 420) return false;
        if (rect.height > 920) return false;
        return true;
    }

    function syncH5ShellClass() {
        var h5 = isH5PhoneShell();
        if (overlay) overlay.classList.toggle('fl-report-overlay--h5', h5);
        if (toastEl) toastEl.classList.toggle('fl-report-toast--h5', h5);
    }

    function ensureToast() {
        if (toastEl) return;
        toastEl = document.createElement('div');
        toastEl.className = 'fl-report-toast';
        toastEl.setAttribute('role', 'status');
        document.body.appendChild(toastEl);
        syncH5ShellClass();
    }

    function reasonHtml(radioName, reasons) {
        radioName = radioName || 'flReportReason';
        reasons = reasons || REASONS;
        return reasons.map(function (r) {
            return (
                '<label class="fl-report-reason' + (r.full ? ' is-full' : '') + '">' +
                '<input type="radio" name="' + radioName + '" value="' + r.id + '">' +
                '<span>' + r.label + '</span></label>'
            );
        }).join('');
    }

    var LOG_KEY = 'fl_content_report_logs_v1';

    function reasonLabelOf(id, reasons) {
        reasons = reasons || state.reasons || REASONS;
        for (var i = 0; i < reasons.length; i++) {
            if (reasons[i].id === id) return reasons[i].label;
        }
        for (var j = 0; j < REASONS.length; j++) {
            if (REASONS[j].id === id) return REASONS[j].label;
        }
        for (var k = 0; k < AD_REASONS.length; k++) {
            if (AD_REASONS[k].id === id) return AD_REASONS[k].label;
        }
        return id || '—';
    }

    function readLogs() {
        try {
            var raw = localStorage.getItem(LOG_KEY);
            var list = raw ? JSON.parse(raw) : [];
            return Array.isArray(list) ? list : [];
        } catch (e) {
            return [];
        }
    }

    function writeLogs(list) {
        try {
            localStorage.setItem(LOG_KEY, JSON.stringify((list || []).slice(0, 200)));
        } catch (e) { /* ignore */ }
    }

    function currentReporter() {
        try {
            if (global.FL_AUTH && typeof global.FL_AUTH.getUser === 'function') {
                var u = global.FL_AUTH.getUser();
                if (u && (u.name || u.handle || u.email)) return u.name || u.handle || u.email;
            }
        } catch (e) { /* ignore */ }
        return '当前用户';
    }

    function ensureDom() {
        if (overlay) return overlay;
        overlay = document.createElement('div');
        overlay.className = 'fl-report-overlay';
        overlay.id = 'flReportOverlay';
        overlay.setAttribute('aria-hidden', 'true');
        overlay.innerHTML =
            '<div class="fl-report-modal" role="dialog" aria-modal="true" aria-labelledby="flReportTitle">' +
            '<div class="fl-report-hd">' +
            '<h3 id="flReportTitle">举报</h3>' +
            '<button type="button" class="fl-report-close" data-fl-report-close aria-label="关闭">' +
            '<i class="fa-solid fa-xmark"></i></button></div>' +
            '<div class="fl-report-bd">' +
            '<span class="fl-report-label">举报原因<span class="req">*</span></span>' +
            '<div class="fl-report-reasons" id="flReportReasons">' + reasonHtml() + '</div>' +
            '<span class="fl-report-label">举报描述</span>' +
            '<textarea class="fl-report-desc" id="flReportDesc" maxlength="500" ' +
            'placeholder="请详细描述举报原因，便于平台判断违规情况"></textarea>' +
            '</div>' +
            '<div class="fl-report-ft">' +
            '<button type="button" class="fl-report-submit" id="flReportSubmit" disabled>提交</button>' +
            '</div></div>';
        document.body.appendChild(overlay);
        syncH5ShellClass();

        overlay.addEventListener('click', function (e) {
            if (e.target === overlay) close();
        });
        overlay.querySelector('[data-fl-report-close]').addEventListener('click', close);
        overlay.querySelector('#flReportReasons').addEventListener('change', syncSubmit);
        overlay.querySelector('#flReportSubmit').addEventListener('click', submit);
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && overlay.classList.contains('is-open')) close();
        });
        return overlay;
    }

    function syncSubmit() {
        var btn = overlay && overlay.querySelector('#flReportSubmit');
        if (!btn) return;
        var checked = overlay.querySelector('input[name="flReportReason"]:checked');
        btn.disabled = !checked;
    }

    function resetForm() {
        if (!overlay) return;
        overlay.querySelectorAll('input[name="flReportReason"]').forEach(function (el) {
            el.checked = false;
        });
        var desc = overlay.querySelector('#flReportDesc');
        if (desc) desc.value = '';
        syncSubmit();
    }

    function open(opts) {
        opts = opts || {};
        ensureDom();
        state.type = opts.type || 'content';
        state.contentId = opts.contentId != null ? String(opts.contentId) : null;
        state.contentTitle = opts.contentTitle || opts.title || '';
        state.onDone = typeof opts.onDone === 'function' ? opts.onDone : null;
        state.toastFn = typeof opts.toast === 'function' ? opts.toast : null;
        state.reasons = opts.reasons || (state.type === 'ad' ? AD_REASONS : REASONS);

        var title = opts.title || TITLE_MAP[state.type] || REPORT_SHEET_TITLE;
        overlay.querySelector('#flReportTitle').textContent = title;
        var reasonBox = overlay.querySelector('#flReportReasons');
        if (reasonBox) reasonBox.innerHTML = reasonHtml('flReportReason', state.reasons);
        var desc = overlay.querySelector('#flReportDesc');
        if (desc) {
            desc.placeholder = state.type === 'ad'
                ? '可补充说明，便于平台核实（选填）'
                : '请详细描述举报原因，便于平台判断违规情况';
        }
        resetForm();
        syncH5ShellClass();
        overlay.classList.add('is-open');
        overlay.setAttribute('aria-hidden', 'false');
        document.body.classList.add('fl-report-open');
    }

    function close() {
        if (!overlay) return;
        overlay.classList.remove('is-open');
        overlay.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('fl-report-open');
    }

    function buildPayload(reasonId, desc, meta) {
        meta = meta || {};
        var contentId = meta.contentId != null ? String(meta.contentId) : state.contentId;
        var contentTitle = meta.contentTitle != null ? meta.contentTitle : state.contentTitle;
        var type = meta.type || state.type;
        return {
            id: 'rpt-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
            contentId: contentId,
            contentTitle: contentTitle || contentId || '未命名内容',
            type: type,
            reason: reasonId,
            reasonLabel: reasonLabelOf(reasonId),
            desc: desc,
            at: Date.now(),
            status: 'pending',
            reporter: currentReporter(),
            handledAt: null,
            handledNote: ''
        };
    }

    function persistPayload(payload) {
        var logs = readLogs();
        logs.unshift(payload);
        writeLogs(logs);
        if (payload.contentId) markReported(payload.contentId);
    }

    function submitReport(opts) {
        opts = opts || {};
        if (!opts.reason) {
            var toastMissing = typeof opts.toast === 'function' ? opts.toast : showToast;
            toastMissing('请选择举报原因');
            return null;
        }
        if (typeof opts.toast === 'function') state.toastFn = opts.toast;
        var desc = (opts.desc || '').trim();
        var payload = buildPayload(opts.reason, desc, {
            type: opts.type || 'content',
            contentId: opts.contentId,
            contentTitle: opts.contentTitle || opts.title || ''
        });
        persistPayload(payload);
        var done = typeof opts.onDone === 'function' ? opts.onDone : null;
        showToast('提交成功');
        setTimeout(function () {
            if (done) done(payload);
        }, 280);
        return payload;
    }

    function submit() {
        var checked = overlay && overlay.querySelector('input[name="flReportReason"]:checked');
        if (!checked) {
            showToast('请选择举报原因');
            return;
        }
        var reasonId = checked.value;
        var desc = (overlay.querySelector('#flReportDesc').value || '').trim();
        var done = state.onDone;

        /* 广告举报：写入广告风控 risk，供后台 ads-risk 展示 */
        if (state.type === 'ad') {
            if (!window.FLAdService || !FLAdService.reportAd) {
                showToast('广告举报服务未就绪');
                return;
            }
            var adRes = FLAdService.reportAd(state.contentId, {
                reasonId: reasonId,
                reason: reasonLabelOf(reasonId, state.reasons),
                desc: desc,
                source: 'user'
            });
            if (!adRes.ok) {
                showToast(adRes.message || '提交失败');
                return;
            }
            showToast('举报已提交');
            close();
            setTimeout(function () {
                if (typeof done === 'function') done(adRes.data || adRes);
            }, 280);
            return;
        }

        submitReport({
            reason: reasonId,
            desc: desc,
            type: state.type,
            contentId: state.contentId,
            contentTitle: state.contentTitle,
            toast: state.toastFn,
            onDone: done
        });
        close();
    }

    /** 从内容类型推断举报标题类型 */
    function resolveType(postType, fallback) {
        if (postType === 'live') return 'live';
        if (postType === 'image' || postType === 'images' || postType === 'photo') return 'image';
        if (postType === 'video') return 'video';
        return fallback || 'content';
    }

    global.FL_ContentReport = {
        open: open,
        close: close,
        submitReport: submitReport,
        reasonHtml: reasonHtml,
        isReported: isReported,
        markReported: markReported,
        filterReported: filterReported,
        getReportedIds: readReported,
        getLogs: readLogs,
        saveLogs: writeLogs,
        reasonLabelOf: reasonLabelOf,
        resolveType: resolveType,
        REASONS: REASONS,
        AD_REASONS: AD_REASONS,
        LOG_KEY: LOG_KEY,
        TITLE_MAP: TITLE_MAP,
        REPORT_SHEET_TITLE: REPORT_SHEET_TITLE
    };
})(window);
