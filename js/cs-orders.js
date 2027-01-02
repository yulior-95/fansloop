/**
 * C 端客服 · 近三个月可咨询订单（原型演示）
 * 时间相对「今天」生成，保证始终落在 90 天窗口内。
 */
(function (global) {
    var DAY = 24 * 60 * 60 * 1000;
    var WINDOW_DAYS = 90;

    function ago(days, hh, mm) {
        var d = new Date(Date.now() - days * DAY);
        d.setHours(hh || 10, mm || 0, 0, 0);
        return d.getTime();
    }

    function pad(n) {
        return n < 10 ? '0' + n : String(n);
    }

    function fmtTime(ts) {
        var d = new Date(ts);
        return (
            d.getFullYear() +
            '-' +
            pad(d.getMonth() + 1) +
            '-' +
            pad(d.getDate()) +
            ' ' +
            pad(d.getHours()) +
            ':' +
            pad(d.getMinutes())
        );
    }

    function kindLabel(kind) {
        if (kind === 'recharge') return '充值';
        if (kind === 'tip') return '打赏';
        return '提现';
    }

    var CATALOG = [
        {
            id: 'WD20261228143011',
            kind: 'withdraw',
            title: 'USDT 链上提现',
            amount: '-200.00',
            currency: 'USDT',
            status: '失败',
            network: 'TRC20',
            address: 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE',
            fee: '1.40 USDT',
            failReason: '链上广播超时，本金已全额退回可提现余额，未扣手续费',
            at: ago(4, 14, 30)
        },
        {
            id: 'WD20261220110288',
            kind: 'withdraw',
            title: 'USDT 链上提现',
            amount: '-500.00',
            currency: 'USDT',
            status: '处理中',
            network: 'TRC20',
            address: 'TG3XXyExBkPp9nzdajDZsozEu4BkaSJozs',
            fee: '1.50 USDT',
            failReason: '',
            at: ago(12, 11, 2)
        },
        {
            id: 'WD20261205093321',
            kind: 'withdraw',
            title: 'USDT 链上提现',
            amount: '-1,000.00',
            currency: 'USDT',
            status: '已到账',
            network: 'TRC20',
            address: 'TQ4q9xgsQyKkCepXyGMDazh2UcqA6XrXVT',
            fee: '1.40 USDT',
            txHash: '0x8c21…a91f',
            at: ago(27, 9, 33)
        },
        {
            id: 'WD20261118081000',
            kind: 'withdraw',
            title: 'USDT 链上提现',
            amount: '-80.00',
            currency: 'USDT',
            status: '失败',
            network: 'ERC20',
            address: '0xB1d2e3F404ee5678901234567890abcd',
            fee: '2.10 USDT',
            failReason: '风控拦截：收款地址与常用地址不一致，资金已退回',
            at: ago(44, 8, 10)
        },
        {
            id: 'WD20261022120000',
            kind: 'withdraw',
            title: 'USDT 链上提现',
            amount: '-320.00',
            currency: 'USDT',
            status: '已到账',
            network: 'BEP20',
            address: '0x9f3a2b1c4d5e6f708192a3b4c5d6e7f8',
            fee: '0.80 USDT',
            at: ago(71, 12, 0)
        },
        {
            id: 'WD20250801100000',
            kind: 'withdraw',
            title: 'USDT 链上提现（窗口外）',
            amount: '-50.00',
            currency: 'USDT',
            status: '已到账',
            network: 'TRC20',
            address: 'TLegacyOutOfWindow000000000000001',
            fee: '1.00 USDT',
            at: ago(140, 10, 0)
        },
        {
            id: 'RC20261229190844',
            kind: 'recharge',
            title: 'USDT 链上充值',
            amount: '+500.00',
            currency: 'USDT',
            status: '已到账',
            network: 'ERC20',
            address: '平台充值地址 · ERC20',
            fee: '0.00 USDT',
            at: ago(3, 19, 8)
        },
        {
            id: 'RC20261211120001',
            kind: 'recharge',
            title: 'USDT 链上充值',
            amount: '+120.00',
            currency: 'USDT',
            status: '入账中',
            network: 'BEP20',
            address: '平台充值地址 · BEP20',
            fee: '—',
            failReason: '',
            at: ago(21, 12, 0)
        },
        {
            id: 'RC20261128080000',
            kind: 'recharge',
            title: 'USDT 链上充值',
            amount: '+80.00',
            currency: 'USDT',
            status: '失败',
            network: 'TRC20',
            address: '平台充值地址 · TRC20',
            fee: '—',
            failReason: '链上确认不足，未入账，请核对 TxHash',
            at: ago(34, 8, 0)
        },
        {
            id: 'TIP20261230092801',
            kind: 'tip',
            title: '打赏 · 超级火箭',
            amount: '+15.00',
            currency: 'USDT',
            status: '已结算',
            counterparty: 'Emma_Jade',
            note: '直播间礼物结算',
            at: ago(2, 9, 28)
        },
        {
            id: 'TIP20261215044100',
            kind: 'tip',
            title: '主页打赏',
            amount: '+28.00',
            currency: 'USDT',
            status: '已结算',
            counterparty: 'Sophie',
            note: '创作者主页直接打赏',
            at: ago(17, 4, 41)
        },
        {
            id: 'TIP20261102000000',
            kind: 'tip',
            title: '打赏 · 动态',
            amount: '+50.00',
            currency: 'USDT',
            status: '已结算',
            counterparty: 'BlockTrader',
            note: '动态打赏已入可提现',
            at: ago(60, 16, 20)
        }
    ];

    function inWindow(o, now) {
        now = now || Date.now();
        return now - (o.at || 0) <= WINDOW_DAYS * DAY;
    }

    function statusRank(status) {
        if (status === '失败') return 0;
        if (status === '处理中' || status === '入账中') return 1;
        return 2;
    }

    function clone(o) {
        var c = {};
        Object.keys(o).forEach(function (k) {
            c[k] = o[k];
        });
        c.kindLabel = kindLabel(o.kind);
        c.timeLabel = fmtTime(o.at);
        return c;
    }

    function listByKind(kind) {
        return CATALOG.filter(function (o) {
            return o.kind === kind && inWindow(o);
        })
            .slice()
            .sort(function (a, b) {
                var r = statusRank(a.status) - statusRank(b.status);
                if (r) return r;
                return (b.at || 0) - (a.at || 0);
            })
            .map(clone);
    }

    function get(id) {
        var i;
        for (i = 0; i < CATALOG.length; i++) {
            if (CATALOG[i].id === id) return clone(CATALOG[i]);
        }
        return null;
    }

    global.FLCsOrders = {
        WINDOW_DAYS: WINDOW_DAYS,
        kindLabel: kindLabel,
        fmtTime: fmtTime,
        listByKind: listByKind,
        listWithdraw: function () {
            return listByKind('withdraw');
        },
        get: get
    };
})(typeof window !== 'undefined' ? window : this);
