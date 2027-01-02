/**
 * C 端智能客服 · 查看可提现 / 转人工（Web 弹窗 + H5 Sheet 共用）
 */
(function (global) {
    var HANDOFF_HINT_KEY = 'fl_cs_handoff_hint_v1';

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function fmtUsdt(n) {
        var num = Number(n);
        if (!isFinite(num)) num = 0;
        return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function getWithdrawable() {
        try {
            if (global.GoodfansAuth && global.GoodfansAuth.ensureDemoLogin) {
                global.GoodfansAuth.ensureDemoLogin();
            }
            if (global.FLUserAssets && global.FLUserAssets.getAssets) {
                global.FLUserAssets.getAssets();
            }
            if (global.FLUserAssets && typeof global.FLUserAssets.getLiveUsdt === 'function') {
                return Number(global.FLUserAssets.getLiveUsdt()) || 0;
            }
        } catch (e) { /* ignore */ }
        return 5820.4;
    }

    function getUserMeta() {
        var uid = 'guest';
        var name = '访客';
        try {
            if (global.GoodfansAuth && global.GoodfansAuth.getUser) {
                var u = global.GoodfansAuth.getUser();
                if (u) {
                    uid = u.userId || u.publicUid || uid;
                    name = u.name || u.nickname || name;
                }
            }
        } catch (e) { /* ignore */ }
        if (!uid || uid === 'guest') return { uid: 'guest', name: '访客' };
        return { uid: String(uid), name: String(name) };
    }

    function nowLabel() {
        var d = new Date();
        var p = function (n) { return n < 10 ? '0' + n : String(n); };
        return p(d.getHours()) + ':' + p(d.getMinutes());
    }

    function withdrawHref(isH5) {
        return isH5 ? 'withdraw.html' : 'withdraw-usdt.html';
    }

    function ordersApi() {
        return global.FLCsOrders || null;
    }

    function orderStatusClass(status) {
        if (status === '失败') return 'is-fail';
        if (status === '处理中' || status === '入账中') return 'is-proc';
        return 'is-ok';
    }

    function renderOrderPickList(orders, intent) {
        if (!orders || !orders.length) {
            return '<div class="cs-ord-empty">近三个月没有可推送的订单。</div>';
        }
        return (
            '<div class="cs-ord-list">' +
            orders
                .map(function (o) {
                    return (
                        '<button type="button" class="cs-ord-pick" data-cs-order="' +
                        esc(o.id) +
                        '" data-cs-intent="' +
                        esc(intent) +
                        '">' +
                        '<span class="cs-ord-top">' +
                        '<span class="cs-ord-id">' +
                        esc(o.id) +
                        '</span>' +
                        '<span class="cs-ord-st ' +
                        orderStatusClass(o.status) +
                        '">' +
                        esc(o.status) +
                        '</span></span>' +
                        '<span class="cs-ord-mid">' +
                        esc(o.title || '') +
                        ' · ' +
                        esc(o.amount) +
                        ' ' +
                        esc(o.currency || 'USDT') +
                        '</span>' +
                        '<span class="cs-ord-sub">' +
                        esc(o.timeLabel || '') +
                        (o.network ? ' · ' + esc(o.network) : '') +
                        (o.counterparty ? ' · ' + esc(o.counterparty) : '') +
                        '</span></button>'
                    );
                })
                .join('') +
            '</div>'
        );
    }

    function findChips(root, keys) {
        var nodes = root.querySelectorAll('.qb, .fq, .q, [data-cs-chip]');
        var out = [];
        var i;
        var j;
        var t;
        for (i = 0; i < nodes.length; i++) {
            t = (nodes[i].textContent || '').replace(/\s+/g, '');
            for (j = 0; j < keys.length; j++) {
                if (t.indexOf(keys[j]) >= 0) {
                    out.push(nodes[i]);
                    break;
                }
            }
        }
        return out;
    }

    function setChipDisabled(el, on) {
        if (!el) return;
        el.classList.toggle('is-disabled', !!on);
        el.setAttribute('aria-disabled', on ? 'true' : 'false');
    }

    function setChipsDisabled(list, on, title) {
        (list || []).forEach(function (el) {
            setChipDisabled(el, on);
            if (title != null) el.title = title;
        });
    }

    function typingHtml() {
        return '<span class="d"></span><span class="d"></span><span class="d"></span>';
    }

    function ensureTypingEl(chat) {
        if (!chat) return null;
        var el = chat.querySelector('.typing');
        if (el) return el;
        el = document.createElement('div');
        el.className = 'typing';
        el.hidden = true;
        el.innerHTML = typingHtml();
        chat.appendChild(el);
        return el;
    }

    function setTypingVisible(chat, on) {
        var el = ensureTypingEl(chat);
        if (!el) return;
        el.hidden = !on;
        if (on) {
            chat.appendChild(el);
            chat.scrollTop = chat.scrollHeight;
        }
    }

    function insertBeforeTyping(chat, row) {
        var typing = chat.querySelector('.typing');
        if (typing) chat.insertBefore(row, typing);
        else chat.appendChild(row);
        chat.scrollTop = chat.scrollHeight;
    }

    function appendWeb(chat, html, mine) {
        var row = document.createElement('div');
        row.className = 'msg-row ' + (mine ? 'me' : 'cs');
        row.innerHTML =
            '<div class="bubble">' +
            html +
            '</div><div class="time">' +
            nowLabel() +
            (mine ? '' : ' · Eve') +
            '</div>';
        insertBeforeTyping(chat, row);
    }

    function appendH5(chat, html, mine) {
        var row = document.createElement('div');
        row.className = 'msg ' + (mine ? 'me' : 'them');
        row.innerHTML =
            (mine ? '<div class="av">我</div>' : '<div class="av"></div>') +
            '<div class="bubble">' +
            html +
            '</div>';
        insertBeforeTyping(chat, row);
    }

    function bind(opts) {
        opts = opts || {};
        var root = opts.root || document.querySelector('[data-cs-root]') || document;
        if (!root || root.getAttribute('data-cs-bound') === '1') return;
        root.setAttribute('data-cs-bound', '1');

        var isH5 = opts.mode === 'h5' || !!root.querySelector('.faq-strip');
        var chat = opts.chat || root.querySelector('.chat-window') || root.querySelector('.msgs');
        var chipWithdraws = findChips(root, ['查看可提现']);
        var chipHumans = findChips(root, ['转人工', '人工客服']);
        var chipWdFails = findChips(root, ['提现失败']);
        var chipAppeals = findChips(root, ['提交申诉', '立即发起申诉']);
        var chipWithdraw = chipWithdraws[0] || null;
        var chipHuman = chipHumans[0] || null;
        var wdHref = opts.withdrawHref || withdrawHref(isH5);
        var push = isH5
            ? function (html, mine) { appendH5(chat, html, mine); }
            : function (html, mine) { appendWeb(chat, html, mine); };

        var lastHandoffStatus = '';
        var lastMsgAt = Date.now();
        ensureTypingEl(chat);
        setTypingVisible(chat, false);

        function rememberHint(status) {
            lastHandoffStatus = status;
            try {
                localStorage.setItem(HANDOFF_HINT_KEY, JSON.stringify({ status: status, at: Date.now() }));
            } catch (e) { /* ignore */ }
        }

        function currentHandoff() {
            var Store = global.FLAdminCsStore;
            if (!Store || !Store.findOpenByUid) return null;
            return Store.findOpenByUid(getUserMeta().uid);
        }

        function syncHumanChip() {
            setChipsDisabled(chipHumans, false, '');
            return currentHandoff();
        }

        function showWithdraw() {
            if (chipWithdraw) {
                push((chipWithdraw.textContent || '查看可提现').replace(/\s+/g, ' ').trim(), true);
            }
            var bal = getWithdrawable();
            var html =
                '这是你<strong>当前可提现余额</strong>（已结算、可发起提现的金额）。结算中 / 冻结中的收入不计入。' +
                '<div class="cs-bal-card">' +
                '<div class="cs-bal-lbl">可提现余额</div>' +
                '<div class="cs-bal-val">' +
                esc(fmtUsdt(bal)) +
                '<span> USDT</span></div>' +
                '<div class="cs-bal-note">单笔最低 10 USDT · 提现前需完成 KYC</div>' +
                '<a class="cs-bal-cta" href="' +
                esc(wdHref) +
                '">去提现 <i class="fa-solid fa-arrow-up-right-from-square"></i></a>' +
                '</div>';
            push(html, false);
        }

        function attachPickedOrder(order, intent) {
            var Store = global.FLAdminCsStore;
            var meta = getUserMeta();
            if (!Store || !Store.attachConsult) return;
            Store.attachConsult({
                uid: meta.uid,
                userName: meta.name,
                channel: isH5 ? 'H5 智能客服' : 'Web 智能客服',
                channelTag: isH5 ? 'H5' : 'Web',
                intent: intent,
                order: order
            });
        }

        function confirmPickedOrder(order, intent) {
            var isAppeal = intent === 'appeal';
            var extraFail = order.failReason
                ? '<div class="cs-ord-card-row"><span>失败原因</span><b>' +
                  esc(order.failReason) +
                  '</b></div>'
                : '';
            push(
                '已帮你把<strong>' +
                    esc(order.kindLabel || '') +
                    '</strong>订单推送给客服，无需再跳转钱包或账变记录。' +
                    '<div class="cs-ord-card">' +
                    '<div class="cs-ord-card-hd">' +
                    esc(order.title || '') +
                    ' · ' +
                    esc(order.id) +
                    '</div>' +
                    '<div class="cs-ord-card-row"><span>金额</span><b>' +
                    esc(order.amount) +
                    ' ' +
                    esc(order.currency || 'USDT') +
                    '</b></div>' +
                    '<div class="cs-ord-card-row"><span>状态</span><b>' +
                    esc(order.status) +
                    '</b></div>' +
                    '<div class="cs-ord-card-row"><span>时间</span><b>' +
                    esc(order.timeLabel || '') +
                    '</b></div>' +
                    (order.network
                        ? '<div class="cs-ord-card-row"><span>网络</span><b>' +
                          esc(order.network) +
                          '</b></div>'
                        : '') +
                    (order.address
                        ? '<div class="cs-ord-card-row"><span>地址</span><b class="cs-mono">' +
                          esc(order.address) +
                          '</b></div>'
                        : '') +
                    (order.counterparty
                        ? '<div class="cs-ord-card-row"><span>对方</span><b>' +
                          esc(order.counterparty) +
                          '</b></div>'
                        : '') +
                    extraFail +
                    '</div>' +
                    (isAppeal
                        ? '客服会按这笔<strong>充值 / 提现 / 打赏</strong>订单评估申诉。请在窗口里补充争议说明或截图；需要坐席处理请点「转人工客服」。'
                        : '客服可在后台直接查看该提现单的金额、网络、收款地址和失败原因。需要坐席跟进请点「转人工客服」。'),
                false
            );
            attachPickedOrder(order, intent);
        }

        function showWdFail() {
            push('提现失败处理', true);
            var api = ordersApi();
            var list = api && api.listWithdraw ? api.listWithdraw() : [];
            if (!list.length) {
                push(
                    '近 <strong>3 个月</strong>没有提现订单。若失败发生更早，请把订单号发在本窗口，或点「转人工客服」。',
                    false
                );
                return;
            }
            push(
                '不用离开客服窗口。<strong>点选近 3 个月的一笔提现订单</strong>，我会直接推给客服评估，不会跳到钱包页。失败单已排在前面。' +
                    renderOrderPickList(list, 'withdraw_fail'),
                false
            );
        }

        function showAppealTypes() {
            push('提交申诉', true);
            push(
                '交易申诉只支持三类订单：<strong>充值、提现、打赏</strong>。请先选类型，再点对应订单推送给客服，不会跳到账变记录。' +
                    '<div class="cs-type-row">' +
                    '<button type="button" class="cs-type-pick" data-cs-type="recharge">充值</button>' +
                    '<button type="button" class="cs-type-pick" data-cs-type="withdraw">提现</button>' +
                    '<button type="button" class="cs-type-pick" data-cs-type="tip">打赏</button>' +
                    '</div>',
                false
            );
        }

        function showAppealOrders(kind) {
            var api = ordersApi();
            var label = api && api.kindLabel ? api.kindLabel(kind) : kind;
            var list = api && api.listByKind ? api.listByKind(kind) : [];
            if (!list.length) {
                push(
                    '近 <strong>3 个月</strong>没有「' +
                        esc(label) +
                        '」订单可申诉。可换一个类型，或把订单号发在本窗口。',
                    false
                );
                return;
            }
            push(
                '这是近 3 个月的<strong>' +
                    esc(label) +
                    '</strong>订单，点选一笔即可推送给客服。' +
                    renderOrderPickList(list, 'appeal'),
                false
            );
        }

        function showHuman() {
            var Store = global.FLAdminCsStore;
            var s = currentHandoff();
            if (s && s.status === 'queue') {
                push('转人工客服', true);
                var left = Store && Store.queueLeftMin ? Store.queueLeftMin(s) : 0;
                var nmin = Store && Store.getConfig ? Store.getConfig().queueTimeoutMin : 15;
                push(
                    '你已经在排队里，<strong>不用再点一次</strong>。<br>当前还是智能客服接待，<strong>没有坐席接入</strong>。' +
                    (left
                        ? '若约 <strong>' + left + ' 分钟</strong>内无人接入，申请会自动关闭（规则：排队 ' + nmin + ' 分钟超时）。'
                        : '即将因无人接入超时关闭。'),
                    false
                );
                syncHumanChip();
                return;
            }
            if (s && s.status === 'active') {
                push('转人工客服', true);
                push('人工客服已经在接待，请直接在本窗口说明问题，不用再次申请。', false);
                syncHumanChip();
                return;
            }

            push('转人工客服', true);
            var meta = getUserMeta();
            var res = Store && Store.requestHuman
                ? Store.requestHuman({
                    uid: meta.uid,
                    userName: meta.name,
                    channel: isH5 ? 'H5 智能客服' : 'Web 智能客服',
                    topic: '转人工协助',
                    userText: '申请转人工协助',
                    tags: ['转人工', isH5 ? 'H5' : 'Web']
                })
                : { ok: false, reason: 'nostore' };

            if (res && res.ok) {
                rememberHint('queue');
                var nmin = Store.getConfig ? Store.getConfig().queueTimeoutMin : 15;
                push(
                    '已帮你提交<strong>人工协助申请</strong>。<br>' +
                    '现在仍是智能客服，<strong>排队中，还没有坐席接入</strong>。关闭窗口也会继续排队。' +
                    '若 <strong>' + nmin + ' 分钟</strong>内无人接入，申请会自动关闭，届时可以重新点转人工。',
                    false
                );
            } else if (res && res.reason === 'queue') {
                push('你已经在排队里，不用重复提交。坐席接入前仍由智能客服接待。', false);
            } else if (res && res.reason === 'active') {
                push('人工客服已经在接待，请直接在本窗口说明问题。', false);
            } else {
                push(
                    '已记录你的协助申请（原型）。当前<strong>不是实时人工接入</strong>，请保持窗口或稍后在「售后与帮助」查看进度。',
                    false
                );
            }
            syncHumanChip();
        }

        function timeoutCopy() {
            var nmin = 15;
            if (global.FLAdminCsStore && global.FLAdminCsStore.getConfig) {
                nmin = global.FLAdminCsStore.getConfig().queueTimeoutMin;
            }
            return (
                '排队已超过 <strong>' +
                nmin +
                ' 分钟</strong>仍无人接入，申请已自动关闭。如仍需人工协助，请再次点击「转人工客服」。'
            );
        }

        function syncAgentMessages(s) {
            if (!s || !s.messages) return;
            var i;
            var m;
            for (i = 0; i < s.messages.length; i++) {
                m = s.messages[i];
                if (!m || (m.at || 0) <= lastMsgAt) continue;
                lastMsgAt = m.at || lastMsgAt;
                if (m.from === 'agent' && m.text) {
                    setTypingVisible(chat, false);
                    push(esc(m.text).replace(/\n/g, '<br>'), false);
                }
            }
        }

        function pollHandoff() {
            var Store = global.FLAdminCsStore;
            var s = currentHandoff();
            syncHumanChip();
            if (!s) {
                setTypingVisible(chat, false);
                if (lastHandoffStatus === 'queue') {
                    rememberHint('timeout');
                    push(timeoutCopy(), false);
                    return;
                }
                if (lastHandoffStatus === 'active') rememberHint('');
                return;
            }
            if (s.status === 'active' && lastHandoffStatus !== 'active') {
                rememberHint('active');
                lastMsgAt = Date.now();
                push('人工客服已接入，请继续描述你的问题。坐席回复会出现在本窗口。', false);
            }
            if (s.status === 'queue') {
                rememberHint('queue');
                setTypingVisible(chat, false);
                return;
            }
            syncAgentMessages(s);
            setTypingVisible(chat, !!(Store && Store.isAgentTyping && Store.isAgentTyping(s)));
        }

        chipWithdraws.forEach(function (el) {
            el.setAttribute('role', 'button');
            el.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                showWithdraw();
            });
        });
        chipHumans.forEach(function (el) {
            el.setAttribute('role', 'button');
            el.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                showHuman();
            });
        });
        chipWdFails.forEach(function (el) {
            el.setAttribute('role', 'button');
            el.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                showWdFail();
            });
        });
        chipAppeals.forEach(function (el) {
            el.removeAttribute('onclick');
            el.setAttribute('role', 'button');
            el.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                showAppealTypes();
            });
        });
        if (chat) {
            chat.addEventListener('click', function (e) {
                var typeBtn = e.target.closest && e.target.closest('.cs-type-pick');
                var ordBtn = e.target.closest && e.target.closest('.cs-ord-pick');
                if (typeBtn) {
                    e.preventDefault();
                    e.stopPropagation();
                    var kind = typeBtn.getAttribute('data-cs-type') || '';
                    push((typeBtn.textContent || kind).replace(/\s+/g, ' ').trim(), true);
                    showAppealOrders(kind);
                    return;
                }
                if (ordBtn) {
                    e.preventDefault();
                    e.stopPropagation();
                    var oid = ordBtn.getAttribute('data-cs-order');
                    var intent = ordBtn.getAttribute('data-cs-intent') || 'consult';
                    var api = ordersApi();
                    var order = api && api.get ? api.get(oid) : null;
                    if (!order) return;
                    push('推送订单 ' + order.id, true);
                    confirmPickedOrder(order, intent);
                }
            });
        }

        try {
            var raw = localStorage.getItem(HANDOFF_HINT_KEY);
            if (raw) {
                var parsed = JSON.parse(raw);
                lastHandoffStatus = parsed && parsed.status ? parsed.status : '';
            }
        } catch (e) { /* ignore */ }
        syncHumanChip();
        pollHandoff();
        setInterval(pollHandoff, 800);
        global.addEventListener('storage', function (e) {
            if (e && e.key && e.key !== 'fl_admin_cs_sessions_v1') return;
            pollHandoff();
        });
    }

    global.FLCsClient = { bind: bind, getWithdrawable: getWithdrawable };

    function autoBind() {
        var web = document.querySelector('.contact-modal, .tx-modal-contact');
        var h5 = document.getElementById('txSupportOverlay');
        if (web) bind({ root: web, mode: 'web' });
        if (h5) bind({ root: h5, mode: 'h5' });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', autoBind);
    } else {
        autoBind();
    }
})(typeof window !== 'undefined' ? window : this);
