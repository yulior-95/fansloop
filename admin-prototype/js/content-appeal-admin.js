/**
 * 后台 · 内容申诉处理（docs/content-appeal-requirements.md 第九节）。
 * 数据：FL_ContentAppeal（fl_content_removal_appeals_v1），与用户端同一份 store，
 * 状态 forced_off / off_appeal / off_denied / restored。
 *
 * - FL_CA_ADMIN.reasonModal：必填说明弹窗（分级复审驳回、下架申诉驳回、强制下架原因、分类申诉维持调整共用）
 * - 内容审核 content-review.html：照线上在「人工审核 / 全部」后补「强制下架」「下架申诉」两个标签（作品）
 * - 数字商品管理 mall-digital-products.html：#caMallAppeals 卡片「下架申诉」
 */
(function (global) {
    var M = global.AdminModal;
    var S = global.FL_ContentAppeal;

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
        });
    }
    function fmt(iso) {
        var d = iso ? new Date(iso) : null;
        if (!d || isNaN(d.getTime())) return '—';
        var p = function (n) { return n < 10 ? '0' + n : String(n); };
        return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
    }
    function toast(msg, type) { if (M && M.toast) M.toast(msg, type); }

    /** 必填说明弹窗：opts { title, label, placeholder, hint, okText, danger, max, onOk(text) } */
    function reasonModal(opts) {
        if (!M) return;
        var max = opts.max || 300;
        M.open({
            title: opts.title,
            width: 480,
            body: '<div class="ca-adm-form">' +
                (opts.intro ? '<div class="ca-adm-intro">' + opts.intro + '</div>' : '') +
                '<label class="ca-adm-lb" for="caAdmReason"><span style="color:#ff4d4f">*</span> ' + esc(opts.label) + '</label>' +
                '<textarea class="ant-input" id="caAdmReason" rows="4" maxlength="' + max + '" placeholder="' + esc(opts.placeholder || '') + '" style="width:100%;resize:vertical"></textarea>' +
                '<div class="ca-adm-count"><span id="caAdmCount">0</span>/' + max + '</div>' +
                (opts.hint ? '<div class="ca-adm-hint">' + esc(opts.hint) + '</div>' : '') +
                '<div class="ca-adm-err" id="caAdmErr" hidden>请填写' + esc(opts.label) + '</div></div>',
            footer: [
                { text: '取消', onClick: function () { M.close(); } },
                {
                    text: opts.okText || '确定', primary: !opts.danger, danger: !!opts.danger,
                    onClick: function () {
                        var ta = document.getElementById('caAdmReason');
                        var v = ta ? ta.value.trim() : '';
                        if (!v) {
                            document.getElementById('caAdmErr').hidden = false;
                            if (ta) ta.focus();
                            return;
                        }
                        M.close();
                        opts.onOk(v);
                    }
                }
            ],
            onMount: function (body) {
                var ta = body.querySelector('#caAdmReason');
                var cnt = body.querySelector('#caAdmCount');
                if (!ta) return;
                ta.addEventListener('input', function () {
                    cnt.textContent = String(ta.value.length);
                    if (ta.value.trim()) body.querySelector('#caAdmErr').hidden = true;
                });
                ta.focus();
            }
        });
    }

    function injectStyle() {
        if (document.getElementById('caAdmStyle')) return;
        var st = document.createElement('style');
        st.id = 'caAdmStyle';
        st.textContent = [
            '.ca-adm-form{font-size:13px}',
            '.ca-adm-intro{margin-bottom:12px;padding:8px 12px;border-radius:4px;background:#fafafa;border:1px solid #f0f0f0;line-height:1.6;color:rgba(0,0,0,.65)}',
            '.ca-adm-lb{display:block;margin-bottom:6px;color:rgba(0,0,0,.85)}',
            '.ca-adm-count{text-align:right;font-size:12px;color:rgba(0,0,0,.45);margin-top:4px}',
            '.ca-adm-hint{font-size:12px;color:rgba(0,0,0,.45);margin-top:4px}',
            '.ca-adm-err{font-size:12px;color:#ff4d4f;margin-top:4px}',
            '.ca-adm-pane[hidden]{display:none}',
            '.ca-adm-on>:not(.ca-adm-pane){display:none!important}',
            '.ca-adm-cell{min-width:160px;max-width:260px;white-space:normal;word-break:break-word;line-height:1.5}',
            '.ca-adm-scroll{overflow-x:auto}',
            '.ca-adm-table{width:100%;min-width:1360px}',
            '.ca-adm-table td,.ca-adm-table th{vertical-align:middle;white-space:nowrap}',
            '.ca-adm-table td:last-child{white-space:nowrap}',
            '.ca-adm-obj>div{min-width:120px}',
            '.ca-adm-obj{display:flex;gap:10px;align-items:center}',
            '.ca-adm-obj img{width:44px;height:44px;border-radius:4px;object-fit:cover;flex-shrink:0;background:#f5f5f5}',
            '.ca-adm-sub{font-size:12px;color:rgba(0,0,0,.45)}',
            '.ca-adm-dl{display:grid;grid-template-columns:88px 1fr;gap:8px 12px;margin:0;font-size:13px;line-height:1.6}',
            '.ca-adm-dl dt{color:rgba(0,0,0,.45)}.ca-adm-dl dd{margin:0;color:rgba(0,0,0,.85);word-break:break-word}',
            '.ca-adm-tl{list-style:none;margin:16px 0 0;padding:0 0 0 4px;border-top:1px solid #f0f0f0;padding-top:12px}',
            '.ca-adm-tl li{position:relative;padding:0 0 12px 20px;font-size:13px;color:rgba(0,0,0,.85)}',
            '.ca-adm-tl li::before{content:"";position:absolute;left:2px;top:6px;width:8px;height:8px;border-radius:50%;border:2px solid #1677ff;background:#fff}',
            '.ca-adm-tl li.is-red::before{border-color:#ff4d4f}.ca-adm-tl li.is-green::before{border-color:#52c41a}.ca-adm-tl li.is-gray::before{border-color:#bfbfbf}',
            '.ca-adm-tl li span{display:block;font-size:12px;color:rgba(0,0,0,.45)}',
            '.ca-adm-empty{padding:32px 0;text-align:center;color:rgba(0,0,0,.45)}',
            '.ca-adm-card-hint{margin:0 0 12px;font-size:13px;color:rgba(0,0,0,.55)}'
        ].join('');
        document.head.appendChild(st);
    }

    var STAGE_TAG = {
        forced_off: '<span class="ant-tag ant-tag-red">强制下架</span>',
        off_appeal: '<span class="ant-tag ant-tag-orange">申诉中</span>',
        off_denied: '<span class="ant-tag">申诉驳回</span>',
        restored: '<span class="ant-tag ant-tag-green">已恢复</span>'
    };
    var RESULT_TAG = {
        pending: '<span class="ant-tag ant-tag-orange">待处理</span>',
        denied: '<span class="ant-tag">已驳回</span>',
        approved: '<span class="ant-tag ant-tag-green">已通过</span>'
    };
    function stageTag(it) { return STAGE_TAG[S.status(it).key] || ''; }
    function appealState(it) { return it.stage === 'off_appeal' ? 'pending' : (it.appeal.result || 'pending'); }
    /** 一个对象的申诉（没有申诉时为空数组），每条 { it, rec, no, at, state, text } */
    function requestsOf(it) {
        return it.appeal ? [{ it: it, rec: it.appeal, no: it.appeal.no, at: it.appeal.at, state: appealState(it), text: it.appeal.text }] : [];
    }
    function sortRequests(list) {
        return list.sort(function (a, b) {
            var pa = a.state === 'pending' ? 0 : 1, pb = b.state === 'pending' ? 0 : 1;
            return (pa - pb) || (Date.parse(b.at) - Date.parse(a.at));
        });
    }

    /** 原型里的创作者：与用户端「我的主页」同一个演示账号 */
    var CREATOR = { uid: '100245', name: 'Luna', email: 'luna@goodfans.demo', role: 'Creator', kyc: '已认证', registeredAt: '2026-03-08 10:20:00' };
    var OPERATOR = '运营·小林';

    function lastUpdate(it) {
        return [it.removedAt, it.appeal && it.appeal.at, it.appeal && it.appeal.handledAt]
            .filter(Boolean).sort(function (a, b) { return Date.parse(b) - Date.parse(a); })[0];
    }
    /** 审核进度标签：与列表「审核进度」列相同 */
    function progressHtml(it) {
        if (it.stage === 'off_appeal') return '<span class="ant-tag ant-tag-orange">下架申诉中</span>';
        if (it.stage === 'restored') return '<span class="ant-tag ant-tag-green">已通过</span>';
        return '<span class="ant-tag ant-tag-red">强制下架</span>' +
            (it.stage === 'off_denied' ? '<div class="ca-adm-sub">申诉已驳回</div>' : '');
    }
    /** 列表里申诉说明下的「凭证图片 N 张」，图片在「详情」里看 */
    function evCount(it) {
        var n = it && it.appeal && it.appeal.images ? it.appeal.images.length : 0;
        return n ? '<div class="ca-adm-sub"><i class="fa-regular fa-image"></i> 凭证图片 ' + n + ' 张</div>' : '';
    }
    function fmtSec(iso) {
        var d = iso ? new Date(iso) : null;
        if (!d || isNaN(d.getTime())) return '—';
        return fmt(iso) + ':' + ('0' + d.getSeconds()).slice(-2);
    }
    /**
     * 作品的「详情」照线上内容审核的「内容详情」弹窗（content-review-page.js FL_CR_DETAIL）：
     * 左栏用户提交内容（标题、下架原因、申诉说明、正文、类型、可见范围、素材）+ 机审结果，
     * 右栏提交用户信息、审核单号 / 当前进度 / 提交时间 / 审核更新 / 最后审核人、审核进度（新的在上）。
     */
    function crDetailRow(it) {
        var video = it.type === '视频';
        var tl = [{ at: it.publishedAt, who: '系统机审', action: '机审通过并自动上架' },
            { at: it.removedAt, who: OPERATOR, action: '平台强制下架', note: it.reason }];
        if (it.appeal) {
            tl.push({ at: it.appeal.at, who: CREATOR.name, action: '创作者提交下架申诉', note: it.appeal.text });
            if (it.appeal.result) tl.push({ at: it.appeal.handledAt, who: OPERATOR,
                action: it.appeal.result === 'approved' ? '通过下架申诉并恢复上架' : '驳回下架申诉', note: it.appeal.note || '' });
        }
        if (it.stage === 'restored' && !(it.appeal && it.appeal.result === 'approved')) tl.push({ at: it.restoredAt, who: OPERATOR, action: '恢复上架' });
        tl = tl.filter(function (t) { return t.at; }).sort(function (a, b) { return Date.parse(b.at) - Date.parse(a.at); })
            .map(function (t) { return { who: t.who, action: t.action, at: fmtSec(t.at), note: t.note }; });
        return {
            id: it.id, title: it.title, type: it.type, noReclass: true,
            removalReason: it.reason, appealText: it.appeal ? it.appeal.text : '', appealImages: it.appeal ? it.appeal.images || [] : [],
            submission: video ? { text: it.content || '—', visibility: '公开', videoCover: it.cover }
                : { text: it.content || '—', visibility: '公开', images: [it.cover] },
            machine: { result: 'pass', at: fmtSec(it.publishedAt) },
            user: { uid: CREATOR.uid, nickname: CREATOR.name, email: CREATOR.email, role: CREATOR.role, kyc: CREATOR.kyc, registeredAt: CREATOR.registeredAt },
            statusHtml: progressHtml(it),
            submittedAt: fmtSec(it.publishedAt), auditUpdatedAt: fmtSec(lastUpdate(it)), lastAuditor: OPERATOR,
            timeline: tl
        };
    }

    function timeline(it) {
        var rows = [{ at: it.removedAt, html: '<li class="is-red">平台强制下架<span>' + esc(fmt(it.removedAt)) + ' · ' + esc(it.reason) + '</span></li>' }];
        var approvedBy = false;
        requestsOf(it).forEach(function (q) {
            rows.push({ at: q.at, html: '<li>创作者提交申诉<span>' + esc(fmt(q.at)) + ' · ' + esc(q.text) + '</span></li>' });
            if (q.rec.result) {
                if (q.rec.result === 'approved') approvedBy = true;
                rows.push({ at: q.rec.handledAt, html: '<li class="' + (q.rec.result === 'approved' ? 'is-green' : 'is-gray') + '">' +
                    (q.rec.result === 'approved' ? '申诉通过，恢复上架' : '驳回申诉') +
                    '<span>' + esc(fmt(q.rec.handledAt)) + ' · ' + esc(q.rec.note || '') + '</span></li>' });
            }
        });
        if (it.stage === 'restored' && !approvedBy) {
            rows.push({ at: it.restoredAt, html: '<li class="is-green">运营恢复上架<span>' + esc(fmt(it.restoredAt)) + '</span></li>' });
        }
        rows.sort(function (a, b) { return Date.parse(a.at) - Date.parse(b.at); });
        return rows.map(function (r) { return r.html; }).join('');
    }

    function openDetail(id) {
        var it = S.get(id);
        if (!it || !M) return;
        var isProduct = it.kind === 'product';
        if (!isProduct && global.FL_CR_DETAIL) { global.FL_CR_DETAIL.open(crDetailRow(it)); return; }
        M.open({
            title: (isProduct ? '商品详情 · ' : '内容详情 · ') + it.id,
            width: 560,
            body: '<div class="ca-adm-obj" style="margin-bottom:14px"><img src="' + esc(it.cover) + '" alt=""><div><div style="font-weight:600">' + esc(it.title) + '</div>' +
                '<div class="ca-adm-sub">' + esc(it.type) + ' · ' + esc(CREATOR.name) + '（UID ' + CREATOR.uid + '）</div></div></div>' +
                '<dl class="ca-adm-dl"><dt>当前状态</dt><dd>' + stageTag(it) + '</dd>' +
                '<dt>下架原因</dt><dd>' + esc(it.reason) + '</dd>' +
                '<dt>下架时间</dt><dd>' + esc(fmt(it.removedAt)) + '</dd>' +
                (it.appeal ? '<dt>申诉单号</dt><dd>' + esc(it.appeal.no) + '</dd><dt>申诉说明</dt><dd>' + esc(it.appeal.text) + '</dd>' +
                    (it.appeal.images && it.appeal.images.length ? '<dt>凭证图片</dt><dd>' + S.evidenceHtml(it.appeal.images) + '</dd>' : '') : '') +
                (it.appeal && it.appeal.result ? '<dt>处理说明</dt><dd>' + esc(it.appeal.note || '') + '</dd>' : '') +
                '</dl><ol class="ca-adm-tl">' + timeline(it) + '</ol>'
        });
    }

    function approve(id) {
        var it = S.get(id);
        if (!it || !M) return;
        M.confirm('通过申诉并恢复上架「' + it.title + '」？创作者会收到「申诉通过」通知。', function () {
            S.approve(id);
            toast('已通过，' + (it.kind === 'product' ? '商品' : '作品') + '已恢复上架', 'success');
        });
    }
    function deny(id) {
        var it = S.get(id);
        if (!it) return;
        reasonModal({
            title: '驳回申诉',
            intro: '<b>' + esc(it.title) + '</b><br>下架原因：' + esc(it.reason) + '<br>申诉说明：' + esc(it.appeal ? it.appeal.text : ''),
            label: '驳回说明',
            placeholder: '说明为什么维持下架、创作者可以怎么改，创作者端原样显示',
            hint: '每次下架只能申诉一次，驳回后创作者不能再申诉。',
            okText: '驳回申诉', danger: true,
            onOk: function (v) { S.deny(id, v); toast('已驳回申诉', 'info'); }
        });
    }
    function restore(id) {
        var it = S.get(id);
        if (!it || !M) return;
        M.confirm('恢复上架「' + it.title + '」？' + (it.stage === 'off_appeal' ? '该作品有待处理的申诉，将按「申诉通过」处理。'
            : '创作者会收到「已恢复上架」通知。'), function () {
            S.restore(id);
            toast('已恢复上架', 'success');
        });
    }

    function onAction(e) {
        var b = e.target.closest('[data-ca-adm]');
        if (!b) return;
        var id = b.getAttribute('data-id');
        var act = b.getAttribute('data-ca-adm');
        if (act === 'detail') openDetail(id);
        if (act === 'approve') approve(id);
        if (act === 'deny') deny(id);
        if (act === 'restore') restore(id);
    }

    function linkBtn(act, id, text, danger) {
        return '<button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-ca-adm="' + act + '" data-id="' + esc(id) + '"' +
            (danger ? ' style="color:#ff4d4f"' : '') + '>' + text + '</button>';
    }

    /* ---------- 内容审核：强制下架 / 下架申诉 ---------- */
    function mountContentReview() {
        var tabs = document.querySelector('.cr-card-tabs');
        var card = tabs && tabs.closest('.ant-card');
        var body = card && card.querySelector('.ant-card-body');
        var mainWrap = body && body.querySelector('.cr-table-wrap');
        if (!body || !mainWrap) return;

        tabs.insertAdjacentHTML('beforeend',
            '<button type="button" role="tab" data-ca-tab="forced">强制下架</button>' +
            '<button type="button" role="tab" data-ca-tab="appeal">下架申诉<span class="cr-tab-badge" id="caAppealBadge">0</span></button>');
        var pane = document.createElement('div');
        pane.className = 'ca-adm-pane';
        pane.id = 'caAdmPane';
        pane.hidden = true;
        body.appendChild(pane);
        var current = '';

        function works() { return S.load().items.filter(function (it) { return it.kind === 'work' && !it.deleted; }); }
        var EMPTY = { forced: '暂无强制下架的作品', appeal: '暂无符合条件的审核记录' };

        /* 栏位照线上（序号 / 标题 / 内容 / 类型 / 审核进度 / 提交时间 / 提交用户 UID / 提交用户昵称 / 审核更新时间 / 最后审核人 / 操作）；
           「下架申诉」多保留下架原因、申诉说明两列（需求 9.2 第 1 条）；按申诉先后排，申诉时间即「审核更新时间」。
           两个标签与线上一样是「状态」筛选的快捷入口：强制下架 = 已强制下架 + 申诉被驳回，下架申诉 = 下架申诉中。 */
        var COMMON_HEAD = '<th style="width:150px">提交时间</th><th style="width:96px">提交用户UID</th><th style="width:110px">提交用户昵称</th><th style="width:150px">审核更新时间</th><th style="width:100px">最后审核人</th>';
        function titleCell(it) {
            return '<div class="ca-adm-cell" style="font-weight:600">' + esc(it.title) + '</div><div class="ca-adm-sub">' + esc(it.id) + '</div>';
        }
        function commonCells(it) {
            return '<td>' + esc(fmt(it.publishedAt)) + '</td><td>' + CREATOR.uid + '</td><td>' + esc(CREATOR.name) + '</td>' +
                '<td>' + esc(fmt(lastUpdate(it))) + '</td><td>' + OPERATOR + '</td>';
        }
        function contentCell(it) { return '<td><div class="ca-adm-cell">' + esc(it.content || '—') + '</div></td>'; }

        function render() {
            var forced = works().filter(function (it) { return it.stage === 'forced_off' || it.stage === 'off_denied'; })
                .sort(function (a, b) { return Date.parse(b.removedAt) - Date.parse(a.removedAt); });
            var appeals = works().filter(function (it) { return it.stage === 'off_appeal'; })
                .sort(function (a, b) { return Date.parse(a.appeal.at) - Date.parse(b.appeal.at); });
            var badge = document.getElementById('caAppealBadge');
            badge.textContent = String(appeals.length);
            badge.style.display = appeals.length ? '' : 'none';
            if (!current) return;
            var head, rows, n;
            if (current === 'forced') {
                n = forced.length;
                head = '<th style="width:52px">序号</th><th style="width:180px">标题</th><th style="width:220px">内容</th><th style="width:70px">类型</th><th style="width:110px">审核进度</th>' + COMMON_HEAD + '<th style="width:150px">操作</th>';
                rows = forced.map(function (it, i) {
                    var tag = '<span class="ant-tag ant-tag-red">强制下架</span>' + (it.stage === 'off_denied' ? '<div class="ca-adm-sub">申诉已驳回</div>' : '');
                    return '<tr><td>' + (i + 1) + '</td><td>' + titleCell(it) + '</td>' + contentCell(it) + '<td>' + esc(it.type) + '</td><td>' + tag + '</td>' +
                        commonCells(it) + '<td>' + linkBtn('detail', it.id, '详情') + linkBtn('restore', it.id, '恢复上架') + '</td></tr>';
                }).join('');
            } else if (current === 'appeal') {
                n = appeals.length;
                head = '<th style="width:52px">序号</th><th style="width:180px">标题</th><th style="width:200px">内容</th><th style="width:70px">类型</th><th style="width:110px">审核进度</th>' +
                    '<th style="width:200px">下架原因</th><th style="width:220px">申诉说明</th>' + COMMON_HEAD + '<th style="width:170px">操作</th>';
                rows = appeals.map(function (it, i) {
                    var ops = linkBtn('detail', it.id, '详情') + linkBtn('approve', it.id, '通过并恢复') + linkBtn('deny', it.id, '驳回申诉', true);
                    return '<tr><td>' + (i + 1) + '</td><td>' + titleCell(it) + '</td>' + contentCell(it) + '<td>' + esc(it.type) + '</td>' +
                        '<td><span class="ant-tag ant-tag-orange">下架申诉中</span></td>' +
                        '<td><div class="ca-adm-cell">' + esc(it.reason) + '</div></td><td><div class="ca-adm-cell">' + esc(it.appeal.text) + '</div>' + evCount(it) + '</td>' + commonCells(it) + '<td>' + ops + '</td></tr>';
                }).join('');
            }
            pane.innerHTML = '<div class="ca-adm-scroll"><table class="ant-table ant-table-bordered ant-table-small ca-adm-table">' +
                '<thead class="ant-table-thead"><tr>' + head + '</tr></thead><tbody class="ant-table-tbody">' + rows + '</tbody></table></div>' +
                (n ? '' : '<div class="ca-adm-empty">' + EMPTY[current] + '</div>');
        }

        /* 切到这两个标签时，原表格、空状态和分页（admin 分页条异步插入）都收起；切回原标签时由 content-review-page.js 重新渲染 */
        /* 状态筛选与线上一致：多「强制下架」「下架申诉中」两项，选中后查询即切到对应标签；点标签时筛选同步 */
        var statusSel = document.getElementById('crFilterStatus');
        var STATUS_OF = { forced: 'forced_off', appeal: 'off_appeal' };
        if (statusSel && !statusSel.querySelector('option[value="forced_off"]')) {
            statusSel.insertAdjacentHTML('beforeend', '<option value="forced_off">强制下架</option><option value="off_appeal">下架申诉中</option>');
        }
        function tabOfStatus(v) { return v === 'forced_off' ? 'forced' : v === 'off_appeal' ? 'appeal' : ''; }
        document.addEventListener('click', function (e) {
            if (e.target.closest('#btnCrFilter')) {
                var t = statusSel && tabOfStatus(statusSel.value);
                /* 原表格按状态过滤时不认这两项：先清空再让它读，切到标签时再写回 */
                if (t) { statusSel.value = ''; setTimeout(function () { show(t); }, 0); }
                else if (current) setTimeout(function () { var all = tabs.querySelector('[data-cr-tab="all"]'); if (all) all.click(); }, 0);
            } else if (e.target.closest('#btnCrReset') && current) {
                setTimeout(function () { var all = tabs.querySelector('[data-cr-tab="all"]'); if (all) all.click(); }, 0);
            }
        }, true);

        function show(tab) {
            current = tab;
            if (statusSel) statusSel.value = STATUS_OF[tab];
            tabs.querySelectorAll('[data-cr-tab],[data-ca-tab]').forEach(function (b) {
                b.classList.toggle('active', b.getAttribute('data-ca-tab') === tab);
            });
            body.classList.add('ca-adm-on');
            pane.hidden = false;
            render();
        }
        function hide() {
            if (!current) return;
            current = '';
            if (statusSel && tabOfStatus(statusSel.value)) statusSel.value = '';
            pane.hidden = true;
            body.classList.remove('ca-adm-on');
            tabs.querySelectorAll('[data-ca-tab]').forEach(function (b) { b.classList.remove('active'); });
        }

        tabs.addEventListener('click', function (e) {
            var mine = e.target.closest('[data-ca-tab]');
            if (mine) { show(mine.getAttribute('data-ca-tab')); return; }
            if (e.target.closest('[data-cr-tab]')) hide();
        });
        pane.addEventListener('click', onAction);
        global.addEventListener('fl-content-appeal-change', render);
        render();
        var q = new URLSearchParams(location.search).get('tab');
        if (q === 'forced' || q === 'appeal') show(q);
    }

    /* ---------- 数字商品管理：下架申诉卡片 ---------- */
    function mountMall() {
        var host = document.getElementById('caMallAppeals');
        if (!host) return;
        function render() {
            var list = [];
            S.load().items.forEach(function (it) { if (it.kind === 'product') list = list.concat(requestsOf(it)); });
            sortRequests(list);
            var pending = list.filter(function (q) { return q.state === 'pending'; }).length;
            var badge = document.getElementById('caMallBadge');
            if (badge) badge.textContent = String(pending);
            var body = host.querySelector('tbody');
            body.innerHTML = list.map(function (q) {
                var it = q.it;
                var ops = linkBtn('detail', it.id, '详情') + (q.state !== 'pending' ? ''
                    : linkBtn('approve', it.id, '通过并恢复') + linkBtn('deny', it.id, '驳回申诉', true));
                return '<tr><td style="white-space:nowrap">' + esc(q.no) + '</td>' +
                    '<td><div class="ca-adm-obj"><img src="' + esc(it.cover) + '" alt=""><div><div>' + esc(it.title) + '</div><div class="ca-adm-sub">' + esc(it.id) + '</div></div></div></td>' +
                    '<td style="white-space:nowrap">' + esc(CREATOR.name) + '</td><td><div class="ca-adm-cell">' + esc(it.reason) + '</div></td>' +
                    '<td><div class="ca-adm-cell">' + esc(q.text) + '</div>' + evCount(it) + '</td><td style="white-space:nowrap">' + esc(fmt(q.at)) + '</td>' +
                    '<td>' + RESULT_TAG[q.state] + '</td><td>' + ops + '</td></tr>';
            }).join('');
            host.querySelector('.ca-adm-empty').hidden = list.length > 0;
            if (body._adminPagerRefresh) body._adminPagerRefresh();
        }
        host.addEventListener('click', onAction);
        global.addEventListener('fl-content-appeal-change', render);
        render();
    }

    global.FL_CA_ADMIN = { reasonModal: reasonModal, openDetail: openDetail, fmt: fmt, esc: esc, CREATOR: CREATOR };
    injectStyle();
    if (!S) return;
    var boot = function () { mountContentReview(); mountMall(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})(typeof window !== 'undefined' ? window : this);
