/**
 * 创作者收入页 · 账变筛选 / 来源分布周期 / 弹窗导出与规则 / 明细跳转
 */
(function () {
    var DIST_KEYS = ['sub', 'tip', 'live', 'fanclub', 'ppv', 'mall'];
    var DIST_COLORS = {
        sub: '#A855F7',
        tip: '#EC4899',
        live: '#10B981',
        fanclub: '#F97316',
        ppv: '#3B82F6',
        mall: '#38BDF8',
        gift: '#F59E0B'
    };

    /** 原型 · 各周期收入合计（无账变数据时用于扇形图/图例占比） */
    var PROTOTYPE_DIST_TOTAL = {
        '7': 291.18,
        '30': 1280.50,
        '90': 3642.42
    };
    /** 四类主来源占「核心收入」比例（商城收益另计） */
    var DIST_CORE_SHARE = {
        sub: 0.50,
        tip: 0.28,
        live: 0.14,
        ppv: 0.08
    };

    var CHART_PATHS = {
        '7': 'M0,150 Q40,130 80,118 T160,95 T240,70 T320,58 L320,180 L0,180 Z',
        '30': 'M0,140 Q30,120 60,108 T120,90 T180,72 T240,54 T320,36 L320,180 L0,180 Z',
        '90': 'M0,155 Q25,145 50,138 T100,120 T200,88 T280,62 T320,48 L320,180 L0,180 Z'
    };

    var CHART_LINES = {
        '7': 'M0,150 Q40,130 80,118 T160,95 T240,70 T320,58',
        '30': 'M0,140 Q30,120 60,108 T120,90 T180,72 T240,54 T320,36',
        '90': 'M0,155 Q25,145 50,138 T100,120 T200,88 T280,62 T320,48'
    };

    var CHART_X = {
        '7': ['4/19', '4/21', '4/23', '4/24', '4/25'],
        '30': ['4/1', '4/7', '4/14', '4/21', '4/25'],
        '90': ['2/1', '3/1', '3/15', '4/1', '4/25']
    };

    var CHART_PERIOD_LABELS = {
        '7': '近 7 天',
        '30': '近 30 天',
        '90': '近 90 天'
    };

    var ROW_TX = [
        { id: 'tx_sub_001', cat: 'sub' },
        { id: 'tx_tip_002', cat: 'tip' },
        { id: 'tx_live_003', cat: 'live' },
        { id: 'tx_sub_004', cat: 'sub' },
        { id: 'tx_tip_005', cat: 'tip' },
        { id: 'tx_sub_006', cat: 'sub' }
    ];

    var toastEl;
    var currentPeriod = '30';
    var currentFilter = 'all';

    function fmtUsdt(n) {
        return Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function resolveIncomeUser() {
        if (window.FLAuthUiSync && window.FLAuthUiSync.resolveUser) {
            return window.FLAuthUiSync.resolveUser();
        }
        if (window.GoodfansAuth && window.GoodfansAuth.getUser) {
            return window.GoodfansAuth.getUser();
        }
        return null;
    }

    function applyCreatorIncomeForUser(user) {
        user = user || resolveIncomeUser();
        if (!user) user = { role: 'Fan' };

        var monthly = window.FLCreatorIncomeStore && window.FLCreatorIncomeStore.getMonthlyUsdt
            ? window.FLCreatorIncomeStore.getMonthlyUsdt()
            : 0;
        var isCreator = window.FLIdentity && window.FLIdentity.isCreator
            ? window.FLIdentity.isCreator(user)
            : user.role === 'Creator';
        var hasIncome = isCreator && monthly > 0;

        var total = hasIncome ? monthly * 4.28 : 0;
        var today = hasIncome ? monthly / 9 : 0;
        var withdrawable = hasIncome ? monthly * 1.74 : 0;
        var pending = hasIncome ? monthly * 0.5 : 0;
        var digPending = 0;
        if (isCreator && window.DigitalAssetOrdersStore && window.DigitalAssetOrdersStore.sumCreatorEarningsPending) {
            digPending = window.DigitalAssetOrdersStore.sumCreatorEarningsPending() || 0;
            if (digPending > 0) pending += digPending;
        }

        var totalNum = document.querySelector('.total-card .num');
        if (totalNum) totalNum.innerHTML = fmtUsdt(total) + '<span>USDT</span>';

        var deltas = document.querySelectorAll('.total-card .delta .v');
        if (deltas[0]) deltas[0].innerHTML = fmtUsdt(today) + ' USDT' + (hasIncome ? '<small>↑ —</small>' : '');
        if (deltas[1]) deltas[1].innerHTML = fmtUsdt(monthly) + ' USDT' + (hasIncome ? '<small>↑ —</small>' : '');
        if (deltas[2]) deltas[2].innerHTML = hasIncome ? String(Math.round(monthly * 4)) + '<small>位粉丝</small>' : '0<small>位粉丝</small>';

        var wd = document.querySelector('.withdraw-card .top .v');
        if (wd) wd.innerHTML = fmtUsdt(withdrawable) + '<small>USDT</small>';

        var pendWrap = document.querySelector('.withdraw-card .pending');
        var pend = pendWrap && pendWrap.querySelector('b');
        if (pend) pend.textContent = fmtUsdt(pending) + ' USDT';
        if (pendWrap && digPending > 0) {
            pendWrap.innerHTML = '<i class="fa-solid fa-clock"></i> <b>' + fmtUsdt(pending) + ' USDT</b> 结算中（含数字商品 ' +
                (window.DigitalAssetOrdersStore.SETTLEMENT_HOLD_DAYS || 7) + ' 天冷静期）';
        }

        var pieTotal = document.getElementById('distPieTotal');
        if (pieTotal) pieTotal.textContent = fmtUsdt(hasIncome ? monthly : 0);

        if (!hasIncome) {
            if (totalNum) totalNum.textContent = '--';
            if (wd) wd.textContent = '--';
            if (pend) pend.textContent = '--';
            if (pieTotal) pieTotal.textContent = '--';
            if (deltas[0]) deltas[0].textContent = '--';
            if (deltas[1]) deltas[1].textContent = '--';
            if (deltas[2]) deltas[2].textContent = '--';
            document.querySelectorAll('.dist-legend .dist-row .am').forEach(function (el) {
                el.textContent = '--';
            });
            document.querySelectorAll('.dist-legend .dist-row .pcc').forEach(function (el) {
                el.textContent = '--';
            });
        }
        syncDistPeriod(currentPeriod, { hasIncome: hasIncome, legendBlank: !hasIncome });
        if (!hasIncome) {
            var pieTotalEl = document.getElementById('distPieTotal');
            if (pieTotalEl) pieTotalEl.textContent = '--';
        }
    }

    window.FL_applyCreatorIncomeForUser = applyCreatorIncomeForUser;
    window.FLCreatorIncomePage = { paintDistPie: paintDistPieChart, syncDistPeriod: syncDistPeriod };

    function showToast(msg) {
        if (!toastEl) toastEl = document.getElementById('ciToast');
        if (!toastEl) return;
        toastEl.textContent = msg;
        toastEl.classList.add('show');
        clearTimeout(showToast._t);
        showToast._t = setTimeout(function () { toastEl.classList.remove('show'); }, 2600);
    }

    function openModal(page) {
        if (window.FL_openInteractionModal) {
            window.FL_openInteractionModal(page);
            return;
        }
        location.href = page;
    }

    function polarXY(cx, cy, r, deg) {
        var rad = (deg - 90) * Math.PI / 180;
        return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
    }

    function donutSlice(cx, cy, rOut, rIn, startDeg, endDeg) {
        var large = (endDeg - startDeg) > 180 ? 1 : 0;
        var p1 = polarXY(cx, cy, rOut, startDeg);
        var p2 = polarXY(cx, cy, rOut, endDeg);
        var p3 = polarXY(cx, cy, rIn, endDeg);
        var p4 = polarXY(cx, cy, rIn, startDeg);
        return [
            'M', p1.x.toFixed(2), p1.y.toFixed(2),
            'A', rOut, rOut, 0, large, 1, p2.x.toFixed(2), p2.y.toFixed(2),
            'L', p3.x.toFixed(2), p3.y.toFixed(2),
            'A', rIn, rIn, 0, large, 0, p4.x.toFixed(2), p4.y.toFixed(2),
            'Z'
        ].join(' ');
    }

    function highlightDistSegment(key) {
        var svg = document.getElementById('distPieSvg');
        if (svg) {
            svg.querySelectorAll('path[data-key]').forEach(function (p) {
                p.style.opacity = !key || p.getAttribute('data-key') === key ? '1' : '0.35';
            });
        }
        document.querySelectorAll('.dist-legend .dist-row').forEach(function (row) {
            row.classList.toggle('highlight', key && row.getAttribute('data-dist') === key);
            row.classList.toggle('dimmed', key && row.getAttribute('data-dist') !== key);
        });
    }

    function parseAmt(am) {
        if (typeof am === 'number') return am;
        return Number(String(am || '0').replace(/[^0-9.-]/g, '')) || 0;
    }

    function fanClubHostId() {
        if (window.FLFanClubStore && window.FLFanClubStore.resolveHostId) {
            return window.FLFanClubStore.resolveHostId('luna');
        }
        return 'luna';
    }

    function getFanClubJoinUsdt() {
        try {
            if (!window.FLFanClubStore || !window.FLFanClubStore.hostOverview) return 0;
            var ov = window.FLFanClubStore.hostOverview(fanClubHostId());
            return ov && ov.joinIncome > 0 ? ov.joinIncome : 0;
        } catch (e) {
            return 0;
        }
    }

    function getLiveMallParts() {
        var dig = 0;
        var aff = 0;
        try {
            if (window.DigitalAssetOrdersStore && window.DigitalAssetOrdersStore.sumCreatorEarningsSettled) {
                dig = window.DigitalAssetOrdersStore.sumCreatorEarningsSettled() || 0;
            } else if (window.DigitalAssetOrdersStore) {
                dig = window.DigitalAssetOrdersStore.sumCreatorEarnings() || 0;
            }
        } catch (e1) { /* ignore */ }
        try {
            if (window.AffiliateShowcaseStore) {
                aff = window.AffiliateShowcaseStore.sumCreatorCommissions(
                    window.AffiliateShowcaseStore.DEMO_CREATOR) || 0;
            }
        } catch (e2) { /* ignore */ }
        return { dig: dig, aff: aff, total: dig + aff };
    }

    function periodScale(period) {
        return period === '7' ? 0.25 : (period === '90' ? 2.85 : 1);
    }

    function buildPeriodData(period) {
        var factor = periodScale(period);
        var live = getLiveMallParts();
        var mallAmt = Math.round(live.total * factor * 100) / 100;
        var fanAmt = Math.round(getFanClubJoinUsdt() * factor * 100) / 100;
        var monthly = window.FLCreatorIncomeStore && window.FLCreatorIncomeStore.getMonthlyUsdt
            ? window.FLCreatorIncomeStore.getMonthlyUsdt()
            : 0;
        var user = resolveIncomeUser();
        var isCreator = window.FLIdentity && window.FLIdentity.isCreator
            ? window.FLIdentity.isCreator(user)
            : user && user.role === 'Creator';
        var coreTotal = (isCreator && monthly > 0) ? monthly * factor : (PROTOTYPE_DIST_TOTAL[period] || PROTOTYPE_DIST_TOTAL['30']);
        if (!(coreTotal > 0) && !(mallAmt > 0) && !(fanAmt > 0)) return null;

        var baseKeys = ['sub', 'tip', 'live', 'ppv'];
        var newTotal = coreTotal + mallAmt + fanAmt;
        var out = { total: fmtUsdt(newTotal), isPrototypeCore: !(isCreator && monthly > 0) };
        baseKeys.forEach(function (k) {
            var amt = Math.round(coreTotal * (DIST_CORE_SHARE[k] || 0) * 100) / 100;
            var pct = newTotal > 0 ? (amt / newTotal) * 100 : 0;
            out[k] = {
                am: fmtUsdt(amt) + ' USDT',
                pc: pct.toFixed(1) + '%',
                pct: pct
            };
        });
        var mallPct = newTotal > 0 ? (mallAmt / newTotal) * 100 : 0;
        out.mall = {
            am: fmtUsdt(mallAmt) + ' USDT',
            pc: mallPct.toFixed(1) + '%',
            pct: mallPct
        };
        var fanPct = newTotal > 0 ? (fanAmt / newTotal) * 100 : 0;
        out.fanclub = {
            am: fmtUsdt(fanAmt) + ' USDT',
            pc: fanPct.toFixed(1) + '%',
            pct: fanPct
        };
        return out;
    }

    function bindPieSegmentEvents(svg) {
        if (!svg || svg.getAttribute('data-fl-pie-bound') === '1') return;
        svg.setAttribute('data-fl-pie-bound', '1');
        svg.querySelectorAll('path[data-key]').forEach(function (path) {
            var key = path.getAttribute('data-key');
            path.addEventListener('mouseenter', function () { highlightDistSegment(key); });
            path.addEventListener('mouseleave', function () { highlightDistSegment(null); });
            path.addEventListener('click', function () {
                var row = document.querySelector('.dist-legend .dist-row[data-dist="' + key + '"]');
                if (row) row.click();
            });
        });
    }

    function renderPieChart(period, opts) {
        opts = opts || {};
        var data = buildPeriodData(period);
        var svg = document.getElementById('distPieSvg');
        var totalEl = document.getElementById('distPieTotal');
        if (!svg) return;
        if (!data) {
            bindPieSegmentEvents(svg);
            highlightDistSegment(null);
            return;
        }
        svg.classList.toggle('dist-pie-svg--demo', !!data.isPrototypeCore);
        if (totalEl && opts.updateHub !== false) totalEl.textContent = data.total;
        var cx = 100;
        var cy = 100;
        var rOut = 88;
        var rIn = 54;
        var pctSum = DIST_KEYS.reduce(function (s, k) { return s + (data[k] ? data[k].pct : 0); }, 0) || 100;
        var cursor = 0;
        var track = '<path class="dist-pie-track" d="M 100 12 A 88 88 0 1 1 99.99 12 L 100 46 A 54 54 0 1 0 100.01 46 Z" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="1"/>';
        var html = track;
        DIST_KEYS.forEach(function (key) {
            var item = data[key];
            if (!item || !(item.pct > 0)) return;
            var sweep = (item.pct / pctSum) * 360;
            if (sweep <= 0.01) return;
            var start = cursor;
            var end = cursor + sweep;
            cursor = end;
            var color = DIST_COLORS[key] || '#94A3B8';
            html += '<path data-key="' + key + '" fill="' + color + '" d="' +
                donutSlice(cx, cy, rOut, rIn, start, end) + '"></path>';
        });
        if (html === track) return;
        svg.innerHTML = html;
        svg.removeAttribute('data-fl-pie-bound');
        svg.querySelectorAll('path[data-key]').forEach(function (path) {
            var key = path.getAttribute('data-key');
            path.setAttribute('fill', DIST_COLORS[key] || '#94A3B8');
        });
        bindPieSegmentEvents(svg);
        highlightDistSegment(null);
    }

    function creatorHasIncomeForDist() {
        var user = resolveIncomeUser();
        if (!user) return false;
        var monthly = window.FLCreatorIncomeStore && window.FLCreatorIncomeStore.getMonthlyUsdt
            ? window.FLCreatorIncomeStore.getMonthlyUsdt()
            : 0;
        var isCreator = window.FLIdentity && window.FLIdentity.isCreator
            ? window.FLIdentity.isCreator(user)
            : user.role === 'Creator';
        return isCreator && monthly > 0;
    }

    function syncDistPeriod(period, opts) {
        opts = opts || {};
        if (opts.legendBlank == null) opts.legendBlank = !creatorHasIncomeForDist();
        currentPeriod = period;
        var data = buildPeriodData(period);
        if (!data) {
            bindPieSegmentEvents(document.getElementById('distPieSvg'));
            var emptyX = document.querySelector('.chart-x');
            if (emptyX) emptyX.innerHTML = '<span>--</span><span>--</span><span>--</span><span>--</span><span>--</span>';
            return;
        }
        if (!opts.legendBlank) {
            DIST_KEYS.forEach(function (key) {
                var row = document.querySelector('.dist-legend .dist-row.' + key);
                if (!row || !data[key]) return;
                var am = row.querySelector('.am');
                var pcc = row.querySelector('.pcc');
                if (am) am.textContent = data[key].am;
                if (pcc) pcc.textContent = data[key].pc;
            });
        }
        renderPieChart(period, { updateHub: !opts.legendBlank });
        var area = document.querySelector('.chart-svg path[fill^="url"]');
        var line = document.querySelector('.chart-svg path[stroke="#A855F7"]');
        if (area && CHART_PATHS[period]) area.setAttribute('d', CHART_PATHS[period]);
        if (line && CHART_LINES[period]) line.setAttribute('d', CHART_LINES[period]);
        var xWrap = document.querySelector('.chart-x');
        if (xWrap) {
            xWrap.innerHTML = parseAmt(data.total) > 0 && CHART_X[period]
                ? CHART_X[period].map(function (x) { return '<span>' + x + '</span>'; }).join('')
                : '<span>--</span><span>--</span><span>--</span><span>--</span><span>--</span>';
        }
        var periodLabel = document.getElementById('chartPeriodLabel');
        if (periodLabel) periodLabel.textContent = CHART_PERIOD_LABELS[period] || '近 30 天';
    }

    function paintDistPieChart() {
        try {
            syncDistPeriod(currentPeriod);
            if (!creatorHasIncomeForDist()) {
                var pieTotalEl = document.getElementById('distPieTotal');
                if (pieTotalEl) pieTotalEl.textContent = '--';
            }
        } catch (e) { /* keep static SVG fallback */ }
    }

    function bindPeriodTabs() {
        document.querySelectorAll('.dist-card .chart-tabs .ct').forEach(function (tab, idx) {
            tab.addEventListener('click', function () {
                document.querySelectorAll('.dist-card .chart-tabs .ct').forEach(function (t) { t.classList.remove('active'); });
                tab.classList.add('active');
                var map = ['7', '30', '90'];
                syncDistPeriod(map[idx] || '30');
            });
        });
    }

    function rowCategory(row) {
        if (row.getAttribute('data-cat')) return row.getAttribute('data-cat');
        if (row.querySelector('.tag.sub')) return 'sub';
        if (row.querySelector('.tag.tip')) return 'tip';
        if (row.querySelector('.tag.live')) return 'live';
        if (row.querySelector('.tag.ppv') || row.querySelector('.tag.paid')) return 'paid';
        if (row.querySelector('.tag.digital') || row.querySelector('.tag.aff') || row.querySelector('.tag.mall')) return 'mall';
        if (row.querySelector('.tag.fanclub')) return 'fanclub';
        return 'all';
    }

    function applyListFilter(filter) {
        currentFilter = filter;
        var rows = document.querySelectorAll('.list-card .income-row');
        var visible = 0;
        rows.forEach(function (row) {
            var cat = rowCategory(row);
            var show = filter === 'all' || cat === filter;
            row.style.display = show ? '' : 'none';
            if (show) visible++;
        });
        syncIncomeEmpty();
        if (filter !== 'all' && visible === 0) {
            showToast('当前筛选暂无匹配记录');
        }
    }

    function bindListTabs() {
        var map = { '全部': 'all', '订阅': 'sub', '打赏': 'tip', '直播': 'live', '粉丝团': 'fanclub', '付费': 'paid', '商城': 'mall' };
        document.querySelectorAll('.list-card .fl-tabs .ft').forEach(function (tab) {
            tab.addEventListener('click', function () {
                document.querySelectorAll('.list-card .fl-tabs .ft').forEach(function (t) { t.classList.remove('active'); });
                tab.classList.add('active');
                applyListFilter(map[tab.textContent.trim()] || 'all');
            });
        });
    }

    function escHtml(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function renderFanClubIncomeRows() {
        var host = document.getElementById('ciFanClubIncomeRows');
        if (!host) return;
        var html = '';
        try {
            if (window.FLFanClubStore && window.FLFanClubStore.hostOverview) {
                var ov = window.FLFanClubStore.hostOverview(fanClubHostId());
                (ov.members || []).filter(function (m) {
                    return Number(m.paidAmount) > 0;
                }).slice(0, 12).forEach(function (m, i) {
                    html +=
                        '<div class="income-row" data-cat="fanclub" data-tx="tx_fc_' + escHtml(m.uid || i) + '">' +
                        '<div class="av" style="background:linear-gradient(135deg,#F97316,#EA580C);display:flex;align-items:center;justify-content:center"><i class="fa-solid fa-fan" style="color:#fff"></i></div>' +
                        '<div class="info"><div class="nm">' + escHtml(m.name || m.uid) + ' <span class="tag fanclub">粉丝团</span></div>' +
                        '<div class="meta">加入粉丝团 · 入团费 · ' + (m.status === 'active' ? '在团' : '已退团（费用不退）') + '</div></div>' +
                        '<div class="right"><div class="am">+' + fmtUsdt(m.paidAmount) + ' USDT</div><div class="stt">已结算</div></div>' +
                        '</div>';
                });
            }
        } catch (e) { /* ignore */ }
        host.innerHTML = html;
    }

    function renderMallIncomeRows() {
        var host = document.getElementById('ciMallIncomeRows');
        if (!host) return;
        var html = '';
        var dig = window.DigitalAssetOrdersStore;
        var aff = window.AffiliateShowcaseStore;
        if (dig && dig.listEarnings) {
            dig.listEarnings().slice(0, 8).forEach(function (e, i) {
                var st = e.settlementStatus || 'pending';
                var sttHtml;
                if (st === 'reversed') {
                    sttHtml = '<div class="stt" style="color:#FCA5A5"><i class="fa-solid fa-rotate-left"></i> 已退款</div>';
                } else if (st === 'pending') {
                    sttHtml = '<div class="stt"><i class="fa-solid fa-hourglass-half"></i> 冷静期</div>';
                } else {
                    sttHtml = '<div class="stt">已结算</div>';
                }
                html +=
                    '<div class="income-row" data-cat="mall" data-tx="tx_digital_' + escHtml(e.id || i) + '">' +
                    '<div class="av" style="background-image:url(\'' + escHtml(e.coverUrl || 'https://images.unsplash.com/photo-1727722158074-b7916daf6af4?w=80') + '\')"></div>' +
                    '<div class="info"><div class="nm">数字资产销售 <span class="tag digital">数字</span></div>' +
                    '<div class="meta">「' + escHtml(e.productTitle || '数字商品') + '」成交实得 · ' + escHtml(e.createdAt || '') + '</div></div>' +
                    '<div class="right"><div class="am">+' + fmtUsdt(e.amount) + ' USDT</div>' + sttHtml + '</div>' +
                    '</div>';
            });
        }
        if (aff && aff.listCommissions) {
            aff.listCommissions({ creatorId: aff.DEMO_CREATOR }).slice(0, 8).forEach(function (c, i) {
                html +=
                    '<div class="income-row" data-cat="mall" data-tx="tx_aff_' + escHtml(c.id || i) + '">' +
                    '<div class="av" style="background:linear-gradient(135deg,#0EA5E9,#10B981);display:flex;align-items:center;justify-content:center"><i class="fa-solid fa-bag-shopping" style="color:#fff"></i></div>' +
                    '<div class="info"><div class="nm">联盟佣金 <span class="tag aff">佣金</span></div>' +
                    '<div class="meta">「' + escHtml(c.productTitle || '实体选品') + '」回传结算 · ' + escHtml(c.createdAt || '') + '</div></div>' +
                    '<div class="right"><div class="am">+' + fmtUsdt(c.creatorShare) + ' USDT</div><div class="stt">已结算</div></div>' +
                    '</div>';
            });
        }
        if (!html) {
            html = '<div class="income-row" data-cat="mall" style="cursor:default">' +
                '<div class="info"><div class="nm">暂无商城收益明细</div>' +
                '<div class="meta">数字资产成交与联盟佣金回传后将显示在此</div></div></div>';
        }
        host.innerHTML = html;
    }

    function syncIncomeEmpty() {
        var empty = document.getElementById('ciIncomeEmpty');
        if (!empty) return;
        var rows = document.querySelectorAll('.list-card .income-row');
        var has = false;
        rows.forEach(function (row) {
            if (row.style.display === 'none') return;
            has = true;
        });
        empty.hidden = has;
        empty.style.display = has ? 'none' : '';
    }

    function renderTipIncomeRows() {
        var host = document.getElementById('ciTipIncomeRows');
        if (!host) {
            syncIncomeEmpty();
            return;
        }
        var events = window.FLTipEvents && window.FLTipEvents.getLatest
            ? window.FLTipEvents.getLatest(20)
            : [];
        host.innerHTML = events.map(function (event) {
            var sender = escHtml(event.sender || '匿名用户');
            var creator = escHtml(event.creator || '创作者');
            var gift = escHtml(event.gift || '心意');
            var time = event.createdAt ? new Date(event.createdAt).toLocaleString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : '刚刚';
            return '<div class="income-row" data-cat="tip" data-tx="' + escHtml(event.id) + '">' +
                '<div class="av" style="background:linear-gradient(135deg,#F59E0B,#EC4899);display:flex;align-items:center;justify-content:center"><i class="fa-solid fa-gift" style="color:#fff"></i></div>' +
                '<div class="info"><div class="nm">' + sender + ' <span class="tag tip">打赏</span></div>' +
                '<div class="meta">' + creator + ' · ' + gift + ' · ' + time + '</div></div>' +
                '<div class="right"><div class="am">+' + fmtUsdt(event.amount) + ' USDT</div><div class="stt"><i class="fa-solid fa-clock"></i> 结算中</div></div>' +
                '</div>';
        }).join('');
        syncIncomeEmpty();
    }

    function bindIncomeRows() {
        var rows = document.querySelectorAll('.list-card .income-row');
        rows.forEach(function (row) {
            if (row.style.cursor === 'default') return;
            row.style.cursor = 'pointer';
            row.setAttribute('role', 'button');
            row.setAttribute('tabindex', '0');
            function go() {
                var id = row.getAttribute('data-tx') || 'tx_income';
                location.href = 'transaction-detail.html?id=' + encodeURIComponent(id) + '&from=creator-income';
            }
            row.addEventListener('click', go);
            row.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
            });
        });
    }

    function bindHeaderActions() {
        var bell = document.querySelector('.app-header .h-icon');
        if (bell) bell.addEventListener('click', function () { location.href = 'notifications.html?tab=unread'; });
        var avatar = document.querySelector('.app-header .h-avatar');
        if (avatar) {
            avatar.style.cursor = 'pointer';
            avatar.addEventListener('click', function () { location.href = 'profile.html'; });
        }
    }

    function bindExportReport() {
        function goExport(e) {
            if (e) {
                e.preventDefault();
                e.stopPropagation();
            }
            openModal('transactions-export.html?from=creator-income');
        }
        var dedicated = document.getElementById('btnCreatorIncomeExport');
        if (dedicated) dedicated.addEventListener('click', goExport);
        document.querySelectorAll('.page-head .ph-r .btn').forEach(function (btn) {
            if (btn.id === 'btnCreatorIncomeExport') return;
            if (btn.textContent.indexOf('导出') >= 0) {
                btn.removeAttribute('onclick');
                btn.addEventListener('click', goExport);
            }
        });
    }

    function openRulesOverlay() {
        var overlay = document.getElementById('ciRulesOverlay');
        if (!overlay) return;
        overlay.classList.add('show');
        overlay.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
    }

    function closeRulesOverlay() {
        var overlay = document.getElementById('ciRulesOverlay');
        if (!overlay) return;
        overlay.classList.remove('show');
        overlay.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
    }

    function bindRulesOverlay() {
        var overlay = document.getElementById('ciRulesOverlay');
        var btnOpen = document.getElementById('btnIncomeRules');
        if (btnOpen) {
            btnOpen.addEventListener('click', function (e) {
                e.preventDefault();
                openRulesOverlay();
            });
        }
        if (overlay) {
            overlay.addEventListener('click', function () { closeRulesOverlay(); });
        }
        var btnClose = document.getElementById('ciRulesClose');
        if (btnClose) btnClose.addEventListener('click', closeRulesOverlay);
        var btnTx = document.getElementById('ciRulesTx');
        if (btnTx) {
            btnTx.addEventListener('click', function () {
                closeRulesOverlay();
                location.href = 'transactions.html';
            });
        }
        var btnWd = document.getElementById('ciRulesWithdraw');
        if (btnWd) {
            btnWd.addEventListener('click', function () {
                closeRulesOverlay();
                location.href = 'withdraw-fiat.html';
            });
        }
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && overlay && overlay.classList.contains('show')) {
                closeRulesOverlay();
            }
        });
    }

    function bindWithdrawCard() {
        var pending = document.querySelector('.withdraw-card .pending');
        if (pending) {
            pending.style.cursor = 'pointer';
            pending.addEventListener('click', function () {
                var dp = window.DigitalAssetOrdersStore && window.DigitalAssetOrdersStore.sumCreatorEarningsPending
                    ? window.DigitalAssetOrdersStore.sumCreatorEarningsPending()
                    : 0;
                if (dp > 0) {
                    showToast('数字商品收入需满 ' + (window.DigitalAssetOrdersStore.SETTLEMENT_HOLD_DAYS || 7) +
                        ' 天且无退款后，才计入可提现余额');
                    return;
                }
                showToast('当前暂无可用的结算数据');
            });
        }
    }

    function bindDeltaHints() {
        document.querySelectorAll('.total-card .delta.delta-action').forEach(function (delta) {
            delta.addEventListener('click', function () {
                var label = (delta.querySelector('.l') || {}).textContent || '';
                if (label.indexOf('订阅') >= 0) location.href = 'subscriptions.html';
            });
        });
    }

    function bindDistRows() {
        var labels = {
            sub: '付费订阅',
            tip: '粉丝打赏',
            live: '直播收入',
            ppv: '付费内容',
            mall: '商品收益',
            fanclub: '粉丝团',
            gift: '私信礼物'
        };
        document.querySelectorAll('.dist-legend .dist-row').forEach(function (row) {
            var key = row.getAttribute('data-dist') || DIST_KEYS.find(function (k) { return row.classList.contains(k); });
            if (!key) return;
            row.style.cursor = 'pointer';
            row.addEventListener('mouseenter', function () { highlightDistSegment(key); });
            row.addEventListener('mouseleave', function () { highlightDistSegment(null); });
            row.addEventListener('click', function () {
                var tabName = key === 'sub' ? '订阅'
                    : key === 'tip' ? '打赏'
                    : key === 'live' ? '直播'
                    : key === 'fanclub' ? '粉丝团'
                    : key === 'ppv' ? '付费'
                    : key === 'mall' ? '商城'
                    : '全部';
                document.querySelectorAll('.list-card .fl-tabs .ft').forEach(function (t) {
                    t.classList.toggle('active', t.textContent.trim() === tabName);
                });
                if (key === 'gift') {
                    applyListFilter('all');
                    showToast('私信礼物明细可在账变记录中查看');
                    return;
                }
                applyListFilter(key === 'ppv' ? 'paid' : (key === 'mall' ? 'mall' : key));
                showToast('已筛选「' + (labels[key] || key) + '」明细');
                var listCard = document.querySelector('.list-card');
                if (listCard && listCard.scrollIntoView) {
                    listCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            });
        });
    }

    function applyDeepLinks() {
        var params = new URLSearchParams(location.search);
        if (params.get('export') === 'open') openModal('transactions-export.html?from=creator-income');
        if (params.get('rules') === 'open') openRulesOverlay();
        var tab = params.get('tab');
        if (tab) {
            document.querySelectorAll('.list-card .fl-tabs .ft').forEach(function (t) {
                if (t.textContent.trim() === tab) t.click();
            });
        }
        var period = params.get('period');
        if (period) {
            var idx = { '7': 0, '30': 1, '90': 2 }[period];
            var tabs = document.querySelectorAll('.dist-card .chart-tabs .ct');
            if (tabs[idx]) tabs[idx].click();
        }
    }

    function syncCommerceCard() {
        var live = getLiveMallParts();
        var digCnt = 0;
        var affCnt = 0;
        try {
            if (window.DigitalAssetOrdersStore) digCnt = window.DigitalAssetOrdersStore.listEarnings().length;
        } catch (e1) { /* ignore */ }
        try {
            if (window.AffiliateShowcaseStore) {
                affCnt = window.AffiliateShowcaseStore.listCommissions({
                    creatorId: window.AffiliateShowcaseStore.DEMO_CREATOR
                }).length;
            }
        } catch (e2) { /* ignore */ }
        var el = document.getElementById('ciDigitalEarn');
        var cnt = document.getElementById('ciDigitalCnt');
        var el2 = document.getElementById('ciAffiliateEarn');
        var cnt2 = document.getElementById('ciAffiliateCnt');
        if (el) el.textContent = live.dig > 0 ? fmtUsdt(live.dig) + ' USDT' : '--';
        if (cnt) cnt.textContent = digCnt > 0 ? digCnt + ' 笔' : '--';
        if (el2) el2.textContent = live.aff > 0 ? fmtUsdt(live.aff) + ' USDT' : '--';
        if (cnt2) cnt2.textContent = affCnt > 0 ? affCnt + ' 笔' : '--';
    }

    function init() {
        bindPeriodTabs();
        bindListTabs();
        renderTipIncomeRows();
        renderFanClubIncomeRows();
        renderMallIncomeRows();
        bindIncomeRows();
        bindHeaderActions();
        bindExportReport();
        bindRulesOverlay();
        bindWithdrawCard();
        bindDeltaHints();
        bindDistRows();
        bindPieSegmentEvents(document.getElementById('distPieSvg'));
        syncCommerceCard();
        applyCreatorIncomeForUser();
        paintDistPieChart();
        applyDeepLinks();
        window.addEventListener('fl-tip-sent', function () {
            renderTipIncomeRows();
            bindIncomeRows();
            applyListFilter(currentFilter);
        });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();

    window.addEventListener('fl-digital-refund', function () {
        renderMallIncomeRows();
        bindIncomeRows();
        syncCommerceCard();
        applyCreatorIncomeForUser();
    });
    window.addEventListener('fl-digital-purchase', function () {
        renderMallIncomeRows();
        bindIncomeRows();
        syncCommerceCard();
        applyCreatorIncomeForUser();
    });

    window.addEventListener('fl-fan-club-changed', function () {
        renderFanClubIncomeRows();
        bindIncomeRows();
        applyCreatorIncomeForUser();
        paintDistPieChart();
    });

    window.addEventListener('goodfans-auth-change', function () {
        applyCreatorIncomeForUser();
    });
    window.addEventListener('fl-auth-prototype-ready', function () {
        applyCreatorIncomeForUser();
        paintDistPieChart();
        if (window.FLAuthUiSync && window.FLAuthUiSync.apply) window.FLAuthUiSync.apply();
    });
    window.addEventListener('fl-web-icons-ready', function () {
        paintDistPieChart();
    });
})();
