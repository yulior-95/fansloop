/**
 * 创作者主页 · Tab 内容 / 打赏榜 / 私信 / 关注 / 打赏
 */
(function (global) {
    function creatorDisplayName() {
        var h1 = document.querySelector('.cp-info-card h1');
        return (h1 && h1.textContent.trim()) || 'Luna 🌙';
    }
    function showcaseUrl(extra) {
        var q = new URLSearchParams(extra || {});
        q.set('name', creatorDisplayName());
        q.set('from', 'profile');
        return 'creator-showcase.html?' + q.toString();
    }
    function goShowcase(extra) {
        location.href = showcaseUrl(extra);
    }
    var TAB_CONTENT = {
        works: [
            { cover: 'photo-1490806843957-31f4c9a91c65', top: '<i class="fa-solid fa-image"></i> 9 张', title: '富士山五合目 · 零下 4℃ 的清晨', meta: '<span><i class="fa-regular fa-heart"></i> 2.4K</span><span><i class="fa-regular fa-comment"></i> 186</span>' },
            { cover: 'photo-1497636577773-f1231844b336', top: '<i class="fa-solid fa-image"></i> 12 张', title: '京都祇园 · 樱花季的清晨长卷', meta: '<span><i class="fa-regular fa-heart"></i> 1.8K</span>' },
            { cover: 'photo-1514933651103-005eec06c04b', top: '<i class="fa-solid fa-image"></i> 6 张', title: '东京地铁里的色彩与故事', meta: '<span><i class="fa-regular fa-heart"></i> 1.2K</span>' },
            { cover: 'photo-1493612276216-ee3925520721', top: '<i class="fa-solid fa-image"></i> 4 张', title: '五合目咖啡馆地图与心情', meta: '<span><i class="fa-regular fa-eye"></i> 860</span>' },
            { cover: 'photo-1506905925346-21bda4d32df4', top: '<i class="fa-solid fa-image"></i> 8 张', title: '河口湖晨雾与胶片质感', meta: '<span><i class="fa-regular fa-heart"></i> 940</span>' },
            { cover: 'photo-1469474968028-56623f02e42e', top: '<i class="fa-solid fa-image"></i> 11 张', title: '箱根温泉街 · 雨夜霓虹', meta: '<span><i class="fa-regular fa-heart"></i> 1.1K</span>', id: 'cp-w6', rating: 'sensitive' },
            { cover: 'photo-1515886657613-9f3515b0c78f', top: '<i class="fa-solid fa-image"></i> 7 张', title: '私房写真 · 雨夜胶片', meta: '<span><i class="fa-regular fa-heart"></i> 2.0K</span>', id: 'cp-w7', rating: 'adult' }
        ],
        videos: [
            { cover: 'photo-1578271887552-5ac3a72752bc', top: '<i class="fa-solid fa-video"></i> 4:32', title: '凌晨登顶富士山 vlog 全记录', meta: '<span><i class="fa-regular fa-eye"></i> 18.2K</span>' },
            { cover: 'photo-1492684223066-81342ee5ff30', top: '<i class="fa-solid fa-video"></i> 8:15', title: '京都和服街拍 · 幕后调色流程', meta: '<span><i class="fa-regular fa-eye"></i> 9.6K</span>' },
            { cover: 'photo-1516035069371-29a1b244cc32', top: '<i class="fa-solid fa-video"></i> 12:04', title: '暗房冲洗实录 · 银盐显影', meta: '<span><i class="fa-regular fa-eye"></i> 6.3K</span>' },
            { cover: 'photo-1527482790814-241124f1c40f', top: '<i class="fa-solid fa-video"></i> 6:48', title: '旅行背包里有什么 · 器材分享', meta: '<span><i class="fa-regular fa-eye"></i> 4.8K</span>' }
        ],
        exclusive: [
            { cover: 'photo-1542435503-956c469947f6', title: '银盐时代 · 暗房工作流详解', meta: '<span><i class="fa-solid fa-image"></i> 24 张</span>', locked: true },
            { cover: 'photo-1551763150-a3b62f3c4b50', title: '月度合辑 · 4 月精选 24 张', meta: '<span><i class="fa-solid fa-image"></i> 24 张</span>', locked: true },
            { cover: 'photo-1493976040374-85c8e12f0c0e', title: '订阅者专属 · RAW 原片包', meta: '<span><i class="fa-solid fa-file-zipper"></i> 1.2 GB</span>', locked: true },
            { cover: 'photo-1500648767791-00dcc994a43e', title: '幕后花絮 · 富士山露营 48h', meta: '<span><i class="fa-solid fa-video"></i> 22:10</span>', locked: true },
            { cover: 'photo-1438761681033-6461ffad8d80', title: '会员问答整理 · 四月刊', meta: '<span><i class="fa-solid fa-file-lines"></i> 18 页</span>', locked: true },
            { cover: 'photo-1534528741775-53994a69daeb', title: '限定壁纸 · 樱花季 4K', meta: '<span><i class="fa-solid fa-image"></i> 6 张</span>', locked: true }
        ]
    };

    var TIP_RANK_FULL = [
        { rank: 1, name: 'WhaleX', av: 'photo-1500648767791-00dcc994a43e', amount: 1200, sub: '本月 12 次打赏' },
        { rank: 2, name: 'BlockTrader', av: 'photo-1535713875002-d1d0cf377fde', amount: 412, sub: '直播礼物为主' },
        { rank: 3, name: 'Aria', av: 'photo-1438761681033-6461ffad8d80', amount: 188, sub: '动态打赏' },
        { rank: 4, name: 'NeoMaster', av: 'photo-1599566150163-29194dcaad36', amount: 156, sub: '新订阅者' },
        { rank: 5, name: 'Maya', av: 'photo-1502685104226-ee32379fefbe', amount: 98, sub: '直播弹幕礼物' },
        { rank: 6, name: 'Echo', av: 'photo-1517841905240-472988babdf9', amount: 72, sub: '年付会员' },
        { rank: 7, name: 'LensFan', av: 'photo-1527980965255-d3b416303d12', amount: 55, sub: '作品打赏' },
        { rank: 8, name: 'CloudNine', av: 'photo-1544005313-94ddf0286df2', amount: 40, sub: '动态打赏' },
        { rank: 9, name: 'StreetCat', av: 'photo-1507003211169-0a1dd7228f2d', amount: 28, sub: '直播礼物' },
        { rank: 10, name: 'NightOwl', av: 'photo-1494790108377-be9c29b29330', amount: 18, sub: '首次打赏' }
    ];

    function getCreatorName() {
        var h1 = document.querySelector('.cp-info-card .info h1');
        if (!h1) return 'Luna 🌙';
        var clone = h1.cloneNode(true);
        clone.querySelectorAll('.cp-tags-row, .cp-av-badge').forEach(function (n) { n.remove(); });
        return (clone.textContent || 'Luna 🌙').trim();
    }

    function toast(msg) {
        if (typeof global.toast === 'function') {
            global.toast(msg);
            return;
        }
        if (typeof global.alert === 'function') global.alert(msg);
    }

    function esc(s) {
        return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    }

    function renderWorkGrid(items, opts) {
        opts = opts || {};
        if (!items.length) {
            return '<div class="cp-tab-empty"><i class="fa-regular fa-folder-open" style="font-size:28px;display:block;margin-bottom:10px;opacity:0.5"></i>暂无内容</div>';
        }
        var html = '<div class="work-grid">';
        items.forEach(function (item) {
            var top = item.top || (item.locked ? '<i class="fa-solid fa-lock"></i> 会员' : '<i class="fa-solid fa-image"></i>');
            var topCls = item.locked ? ' paid' : '';
            var mask = item.locked
                ? '<div class="paid-mask"><div class="lk"><i class="fa-solid fa-crown"></i></div><div class="tx">订阅可见</div></div>'
                : '';
            // 分级：别人的主页按当前用户的 18+ 与敏感设置过滤（规格 §11，content-rating-view.js）
            var rated = item.rating && item.rating !== 'all'
                ? ' data-rating="' + esc(item.rating) + '" data-rating-id="' + esc(item.id || item.title) + '"'
                : '';
            html += '<div class="work" role="button" tabindex="0" data-work-title="' + esc(item.title) + '"' + rated + '>' +
                '<div class="cv" style="background-image:url(\'https://images.unsplash.com/' + item.cover + '?w=600\')">' +
                mask +
                '<div class="top' + topCls + '">' + top + '</div>' +
                '<div class="bot"><div class="ti">' + esc(item.title) + '</div>' +
                (item.meta ? '<div class="met">' + item.meta + '</div>' : '') +
                '</div></div></div>';
        });
        html += '</div>';
        return html;
    }

    function openWorkDetail(tabId, item) {
        var from = 'creator-profile.html';
        var url;
        if (item && item.locked) {
            url = 'proto-discover-detail-paid-teaser.html';
        } else if (tabId === 'videos') {
            url = 'proto-discover-detail-video.html';
        } else {
            url = 'proto-discover-detail-image.html';
        }
        var q = new URLSearchParams();
        q.set('from', from);
        if (item && item.title) q.set('title', item.title);
        /* 详情页按所点作品显示封面、作者和计数（与 H5 creator-profile-h5.js 进入 content-detail 一致） */
        if (item && item.cover) q.set('cover', 'https://images.unsplash.com/' + item.cover + '?w=1600&q=85');
        q.set('author', getCreatorName());
        var avEl = document.querySelector('.cp-info-card .av-img');
        var avM = avEl && (avEl.style.backgroundImage || '').match(/url\(["']?([^"')]+)["']?\)/);
        if (avM) q.set('av', avM[1]);
        var roleEl = document.querySelector('.cp-info-card .role span');
        if (roleEl && roleEl.textContent.trim()) q.set('role', roleEl.textContent.trim());
        var tmp = document.createElement('div');
        tmp.innerHTML = (item && item.meta) || '';
        tmp.querySelectorAll('span').forEach(function (s) {
            var n = (s.textContent || '').trim();
            if (s.querySelector('.fa-heart')) q.set('likes', n);
            if (s.querySelector('.fa-comment')) q.set('comments', n);
        });
        location.href = url + '?' + q.toString();
    }

    function renderStoreTab(panel) {
        /* legacy no-op: store merged into showcase */
        renderShowcaseTab(panel);
    }

    function renderShowcaseTab(panel) {
        var Dig = global.DigitalAssetsStore;
        var Aff = global.AffiliateShowcaseStore;
        var Pages = global.DigitalAssetPages;
        if (!Dig || !Aff) {
            panel.innerHTML = '<div class="cp-tab-empty">橱窗模块未加载</div>';
            return;
        }
        var digList = Dig.list({ creatorId: Dig.DEMO_CREATOR, listedOnly: true });
        var affList = Aff.listShowcase(Aff.DEMO_CREATOR);
        var cnt = document.getElementById('cpShowcaseCnt');
        if (cnt) cnt.textContent = String(digList.length + affList.length);

        var html = '<div style="margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' +
            '<span style="font-size:12px;color:var(--t-tertiary)">数字资产 ' + digList.length + ' · 实体推广 ' + affList.length + '</span>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
            '<a class="btn btn-primary btn-sm" href="' + showcaseUrl() + '">进入完整橱窗</a>' +
            '</div></div>';

        if (digList.length) {
            html += '<div style="font-size:12px;font-weight:700;color:var(--t-secondary);margin:8px 0">数字资产</div>';
            html += '<div class="da-grid" id="cpShowcaseDaGrid">' + digList.slice(0, 4).map(function (p) {
                return Pages && Pages.cardHtml ? Pages.cardHtml(p) : '';
            }).join('') + '</div>';
        }
        if (affList.length && global.AffiliateCommercePages) {
            html += '<div style="font-size:12px;font-weight:700;color:var(--t-secondary);margin:16px 0 8px">实体推广</div>';
            html += global.AffiliateCommercePages.renderShowcaseList(affList.slice(0, 3), { compact: true });
        }
        if (!digList.length && !affList.length) {
            html += '<div class="cp-tab-empty">橱窗暂无商品</div>';
        }
        panel.innerHTML = html;
        var daGrid = panel.querySelector('#cpShowcaseDaGrid');
        if (daGrid && Pages && Pages.bindCards) Pages.bindCards(daGrid);
        else if (daGrid && Pages) {
            /* bindCards may be private — open via card click fallback */
            Array.prototype.forEach.call(daGrid.querySelectorAll('.da-card'), function (card) {
                card.addEventListener('click', function () {
                    var id = card.getAttribute('data-id');
                    if (global.DigitalAssetCommerceModal) {
                        global.DigitalAssetCommerceModal.openDetail(id);
                    } else {
                        location.href = showcaseUrl() + '&open=' + encodeURIComponent(id);
                    }
                });
            });
        }
        panel.querySelectorAll('.da-card').forEach(function (card) {
            card.addEventListener('click', function () {
                location.href = 'digital-asset-detail.html?id=' + encodeURIComponent(card.getAttribute('data-id'));
            });
        });
        if (global.AffiliateCommercePages && global.AffiliateCommercePages.bindShowcaseActions) {
            global.AffiliateCommercePages.bindShowcaseActions(panel);
        }
    }

    function renderTabPanel(tabId) {
        var panel = document.querySelector('[data-cp-panel="' + tabId + '"]');
        if (!panel) return;
        if (tabId === 'store' || tabId === 'showcase') {
            renderShowcaseTab(panel);
            return;
        }
        var items = TAB_CONTENT[tabId] || [];
        panel.innerHTML = renderWorkGrid(items);
        if (global.FL_RATING_VIEW) global.FL_RATING_VIEW.apply(panel, { mask: '.cv' });
        panel.querySelectorAll('.work').forEach(function (el, idx) {
            el.addEventListener('click', function () {
                openWorkDetail(tabId, items[idx]);
            });
            el.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    el.click();
                }
            });
        });
    }

    function switchTab(tabId) {
        document.querySelectorAll('#cpTabs .tt').forEach(function (tt) {
            var active = tt.getAttribute('data-cp-tab') === tabId;
            tt.classList.toggle('active', active);
            tt.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        document.querySelectorAll('.cp-tab-panel').forEach(function (p) {
            p.classList.toggle('active', p.getAttribute('data-cp-panel') === tabId);
        });
        renderTabPanel(tabId);
    }

    function rankClass(rank) {
        if (rank === 1) return 'gold';
        if (rank === 2) return 'silver';
        if (rank === 3) return 'bronze';
        return '';
    }

    function renderTipRankList() {
        var list = document.getElementById('cpTipRankList');
        if (!list) return;
        var rows = TIP_RANK_FULL.slice();
        if (global.FLTipEvents) {
            var creator = getCreatorName();
            var totals = {};
            global.FLTipEvents.getForCreator(creator).forEach(function (event) {
                var key = event.sender || '匿名用户';
                totals[key] = (totals[key] || 0) + (Number(event.amount) || 0);
            });
            Object.keys(totals).forEach(function (name) {
                var existing = rows.find(function (row) { return row.name === name; });
                if (existing) existing.amount += totals[name];
                else rows.push({ name: name, av: 'photo-1535713875002-d1d0cf377fde', amount: totals[name], sub: '刚刚打赏' });
            });
            rows.sort(function (a, b) { return b.amount - a.amount; });
            rows = rows.slice(0, 10).map(function (row, idx) { return Object.assign({}, row, { rank: idx + 1 }); });
        }
        list.innerHTML = rows.map(function (row) {
            return '<div class="cp-tip-rank-row">' +
                '<span class="rk ' + rankClass(row.rank) + '">' + String(row.rank).padStart(2, '0') + '</span>' +
                '<div class="av" style="background-image:url(\'https://images.unsplash.com/' + row.av + '?w=80\')"></div>' +
                '<div class="meta"><div class="nm">' + esc(row.name) + '</div><div class="sub">' + esc(row.sub) + '</div></div>' +
                '<div class="am">' + row.amount + ' USDT</div>' +
                '</div>';
        }).join('');
    }

    function syncTipStats() {
        if (!global.FLTipEvents) return;
        var totalEl = Array.prototype.slice.call(document.querySelectorAll('.cp-stats .st')).find(function (el) {
            return (el.querySelector('.k')?.textContent || '').indexOf('累计打赏') >= 0;
        });
        var creator = getCreatorName();
        var extra = global.FLTipEvents.getForCreator(creator).reduce(function (sum, event) { return sum + (Number(event.amount) || 0); }, 0);
        if (totalEl && extra > 0) {
            var value = totalEl.querySelector('.v');
            if (value) value.textContent = (12840 + extra).toLocaleString('en-US', { maximumFractionDigits: 2 });
        }
        renderTipRankList();
    }

    function openTipRankOverlay() {
        var ovl = document.getElementById('ovlCpTipRank');
        if (!ovl) return;
        renderTipRankList();
        ovl.classList.add('show');
        ovl.setAttribute('aria-hidden', 'false');
    }

    function closeTipRankOverlay() {
        var ovl = document.getElementById('ovlCpTipRank');
        if (!ovl) return;
        ovl.classList.remove('show');
        ovl.setAttribute('aria-hidden', 'true');
    }

    function refreshCommerceCounts() {
        var Store = global.DigitalAssetsStore;
        var Aff = global.AffiliateShowcaseStore;
        var cntA = document.getElementById('cpShowcaseCnt');
        if (!cntA) return;
        var dig = Store ? Store.list({ creatorId: Store.DEMO_CREATOR, listedOnly: true }).length : 0;
        var aff = Aff ? Aff.listShowcase(Aff.DEMO_CREATOR).length : 0;
        cntA.textContent = String(dig + aff);
    }

    function initTabs() {
        if (!document.getElementById('cpTabs')) return;
        refreshCommerceCounts();
        renderTabPanel('works');
        document.querySelectorAll('#cpTabs .tt').forEach(function (tt) {
            tt.addEventListener('click', function () {
                switchTab(tt.getAttribute('data-cp-tab'));
            });
            tt.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    switchTab(tt.getAttribute('data-cp-tab'));
                }
            });
        });
        var btnShowcase = document.getElementById('cpBtnShowcase');
        if (btnShowcase) btnShowcase.addEventListener('click', function () { goShowcase(); });
        try {
            var tab = new URLSearchParams(location.search).get('tab');
            if (tab === 'store' || tab === 'showcase') switchTab('showcase');
        } catch (e) { /* ignore */ }
    }

    function initTipRank() {
        var btn = document.getElementById('btnCpTipRankFull');
        if (btn) btn.addEventListener('click', openTipRankOverlay);
        var closeBtn = document.getElementById('closeCpTipRank');
        var okBtn = document.getElementById('btnCpTipRankClose');
        if (closeBtn) closeBtn.addEventListener('click', closeTipRankOverlay);
        if (okBtn) okBtn.addEventListener('click', closeTipRankOverlay);
        var ovl = document.getElementById('ovlCpTipRank');
        if (ovl) {
            ovl.addEventListener('click', function (e) {
                if (e.target === ovl) closeTipRankOverlay();
            });
        }
    }

    function initCreatorLevel() {
        var store = global.CreatorLevelStore;
        var badge = document.getElementById('cpCreatorLevelBadge');
        var textEl = document.getElementById('cpCreatorLevelText');
        if (!store || !badge || !textEl) return;

        var name = getCreatorName();
        var badgeData = store.getCreatorBadge(name);
        textEl.textContent = badgeData.badgeText;

        function renderLevelModal() {
            var body = document.getElementById('cpCreatorLevelBody');
            if (!body) return;
            var b = store.getCreatorBadge(name);
            var p = b.progress;
            var w = store.WEEKLY_SCORE_WEIGHTS;
            var weekly = b.rankBoard.find(function (row) { return row.id === store.resolveCreatorKey(name); });
            var wk = weekly ? weekly.weekly : null;

            var tierRows = store.LEVEL_TIERS.map(function (t) {
                var cls = t.level === b.level ? ' class="is-current"' : '';
                return '<tr' + cls + '><td>LV ' + t.level + '</td><td>' + t.label + '</td><td>' + t.minSubs + '+</td><td>' + t.minMonthlyUsdt + '+</td><td>' + t.minWorks + '+</td><td>' + t.creatorSplit + '%</td></tr>';
            }).join('');

            var missingHtml = p.next && p.missing.length
                ? '<ul>' + p.missing.map(function (m) { return '<li>' + m + '</li>'; }).join('') + '</ul>'
                : '<p style="color:var(--success-light)">已达当前最高可升档位（原型演示最高 LV ' + b.level + '）</p>';

            body.innerHTML =
                '<p style="margin:0 0 10px;color:var(--t-tertiary);font-size:11.5px">与粉丝订阅周期（月/季/年付）、评论区粉丝 LV 无关 · 影响平台分成比例</p>' +
                '<div class="cp-level-stat-grid">' +
                    '<div class="cp-level-stat"><div class="k">当前等级</div><div class="v">LV ' + b.level + ' · ' + b.levelLabel + '</div></div>' +
                    '<div class="cp-level-stat"><div class="k">创作者实得</div><div class="v">' + b.creatorSplit + '%</div></div>' +
                    '<div class="cp-level-stat"><div class="k">周榜排名</div><div class="v">TOP ' + b.rank + ' / ' + b.rankTotal + '</div></div>' +
                    '<div class="cp-level-stat"><div class="k">本周热度分</div><div class="v">' + b.rankScore + '</div></div>' +
                '</div>' +
                '<h4>升级进度' + (p.next ? ' → LV ' + p.next.level + ' ' + p.next.label : '') + '</h4>' +
                (p.next ? '<div class="cp-level-progress"><span style="width:' + p.progressPct + '%"></span></div><p style="font-size:11px;color:var(--t-tertiary)">综合完成度 ' + p.progressPct + '%</p>' + missingHtml : missingHtml) +
                '<h4>等级规则（满足全部条件方可升档）</h4>' +
                '<ul>' +
                    '<li>活跃订阅者数、本月创作者收入（USDT）、作品总数</li>' +
                    '<li>LV7 起需完成身份认证</li>' +
                    '<li>等级越高，平台抽成越低（实得比例越高）</li>' +
                '</ul>' +
                '<table class="cp-level-tier-table"><thead><tr><th>LV</th><th>称号</th><th>订阅</th><th>月收入</th><th>作品</th><th>实得</th></tr></thead><tbody>' + tierRows + '</tbody></table>' +
                '<h4>周榜计分（近 7 日 · 每周一 UTC 0:00 重置）</h4>' +
                '<p>热度分 = 新订阅×' + w.newSubs + ' + 打赏 USDT×' + w.tipsUsdt + ' + 互动(赞+评)×' + w.engagement + ' + 直播分钟×' + w.liveMinutes + ' + 发帖×' + w.posts + '</p>' +
                (wk ? '<p style="font-size:11px;color:var(--t-tertiary)">Luna 本周：新订阅 ' + wk.newSubs + ' · 打赏 ' + wk.tipsUsdt + ' USDT · 互动 ' + wk.engagement + ' · 直播 ' + wk.liveMinutes + ' 分钟 · 发帖 ' + wk.posts + '</p>' : '');
        }

        function openLevelModal() {
            renderLevelModal();
            var ovl = document.getElementById('ovlCpCreatorLevel');
            if (ovl) {
                ovl.classList.add('show');
                ovl.setAttribute('aria-hidden', 'false');
            }
        }

        function closeLevelModal() {
            var ovl = document.getElementById('ovlCpCreatorLevel');
            if (ovl) {
                ovl.classList.remove('show');
                ovl.setAttribute('aria-hidden', 'true');
            }
        }

        badge.addEventListener('click', openLevelModal);
        badge.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openLevelModal();
            }
        });
        var closeBtn = document.getElementById('closeCpCreatorLevel');
        var okBtn = document.getElementById('btnCpCreatorLevelClose');
        if (closeBtn) closeBtn.addEventListener('click', closeLevelModal);
        if (okBtn) okBtn.addEventListener('click', closeLevelModal);
        var ovl = document.getElementById('ovlCpCreatorLevel');
        if (ovl) {
            ovl.addEventListener('click', function (e) {
                if (e.target === ovl) closeLevelModal();
            });
        }

        return badgeData;
    }

    function creatorReportId() {
        var name = getCreatorName();
        return 'creator-profile:' + String(name).replace(/\s+/g, '_').slice(0, 48);
    }

    var TIER_PLAN_PRICE = { monthly: '28', quarterly: '75', annual: '268' };

    var TIER_BTN_UNSUBSCRIBED = {
        monthly: { html: '<i class="fa-solid fa-bolt"></i> 立即订阅', open: true },
        quarterly: { html: '<i class="fa-solid fa-bolt"></i> 立即订阅', open: true },
        annual: { html: '<i class="fa-solid fa-gem"></i> 立即订阅', open: true }
    };

    var TIER_BTN_UPGRADE = {
        quarterly: { html: '<i class="fa-solid fa-bolt"></i> 立即订阅', open: true },
        annual: { html: '<i class="fa-solid fa-gem"></i> 升级挚友', open: true }
    };

    function tierPlanTypeFromEl(tier, btn) {
        var planType = btn && btn.getAttribute('data-tier-plan');
        if (planType) return planType;
        if (tier.classList.contains('t1')) return 'monthly';
        if (tier.classList.contains('t2')) return 'quarterly';
        if (tier.classList.contains('t3')) return 'annual';
        return 'monthly';
    }

    function wireTierSubscribeButton(btn, planType, copy) {
        var ctx = creatorSubContext();
        btn.classList.remove('is-tier-current', 'is-tier-included');
        btn.disabled = false;
        btn.classList.add('btn-open-subscribe');
        btn.setAttribute('data-tier-plan', planType);
        if (ctx.name) btn.setAttribute('data-creator', ctx.name);
        if (ctx.uid) btn.setAttribute('data-creator-uid', ctx.uid);
        if (ctx.av) btn.setAttribute('data-av', ctx.av);
        if (TIER_PLAN_PRICE[planType]) btn.setAttribute('data-plan', TIER_PLAN_PRICE[planType]);
        if (copy && copy.open) btn.innerHTML = copy.html;
    }

    function creatorSubContext() {
        var mainBtn = document.querySelector('.cp-act-subscribe');
        return {
            uid: mainBtn && mainBtn.getAttribute('data-creator-uid'),
            name: getCreatorName(),
            av: mainBtn && mainBtn.getAttribute('data-av')
        };
    }

    function readCreatorSubscription() {
        var ctx = creatorSubContext();
        var store = global.FLFanCreatorSubs;
        if (!store || !store.get) return null;
        return store.get(ctx.uid, ctx.name);
    }

    function planUnit(planType) {
        if (planType === 'annual') return 'USDT/年';
        if (planType === 'quarterly') return 'USDT/季';
        return 'USDT/月';
    }

    function planMemberLabel(planType) {
        var store = global.FLFanCreatorSubs;
        var base = store && store.planLabel ? store.planLabel(planType) : planType;
        return base + '会员';
    }

    function resetMainSubscribeButton() {
        var btn = document.querySelector('.cp-act-subscribe.btn-open-subscribe');
        if (!btn) return;
        btn.classList.remove('is-subscribed');
        btn.removeAttribute('data-sub-mode');
        btn.setAttribute('data-plan', '28');
        var labelEl = btn.querySelector('.cp-act-sub__label');
        var metaEl = btn.querySelector('.cp-act-sub__meta');
        var priceB = btn.querySelector('.cp-act-sub__price b');
        var priceSmall = btn.querySelector('.cp-act-sub__price small');
        var icon = btn.querySelector('.cp-act-sub__main > i');
        if (labelEl) labelEl.textContent = '订阅会员';
        if (metaEl) metaEl.textContent = '解锁专属内容与直播';
        if (priceB) priceB.textContent = '28';
        if (priceSmall) priceSmall.textContent = 'USDT/月';
        if (icon) icon.className = 'fa-solid fa-crown';
    }

    function applyUnsubscribedTierButtons() {
        document.querySelectorAll('.sub-tier-row .sub-tier').forEach(function (tier) {
            var btn = tier.querySelector('button');
            if (!btn) return;
            var planType = tierPlanTypeFromEl(tier, btn);
            var copy = TIER_BTN_UNSUBSCRIBED[planType];
            wireTierSubscribeButton(btn, planType, copy);
        });
    }

    function resetCreatorSubscriptionDemo() {
        var ctx = creatorSubContext();
        var store = global.FLFanCreatorSubs;
        if (store && store.remove) store.remove(ctx.uid, ctx.name);
        if (global.FLSubscribeUpgradeDemo && global.FLSubscribeUpgradeDemo.reset) {
            global.FLSubscribeUpgradeDemo.reset();
        }
        applyCreatorSubscriptionState(null);
        try {
            global.dispatchEvent(new CustomEvent('fl-creator-sub-reset', { detail: { uid: ctx.uid, name: ctx.name } }));
        } catch (e) { /* ignore */ }
    }

    function maybeResetSubscriptionFromQuery() {
        try {
            var q = new URLSearchParams(global.location.search);
            if (q.get('fl_reset_sub') !== '1' && q.get('fl_unsub') !== '1') return false;
        } catch (e) {
            return false;
        }
        resetCreatorSubscriptionDemo();
        try {
            var q2 = new URLSearchParams(global.location.search);
            q2.delete('fl_reset_sub');
            q2.delete('fl_unsub');
            var next =
                global.location.pathname +
                (q2.toString() ? '?' + q2.toString() : '') +
                global.location.hash;
            global.history.replaceState(null, '', next);
        } catch (e) { /* ignore */ }
        toast('已恢复为未订阅，可重新走订阅流程');
        return true;
    }

    function applyMainSubscribeButton(sub) {
        var btn = document.querySelector('.cp-act-subscribe.btn-open-subscribe');
        if (!btn || !sub || !sub.planType) return;
        var ctx = creatorSubContext();
        var price = sub.price != null ? sub.price : btn.getAttribute('data-plan');
        btn.classList.add('is-subscribed');
        btn.setAttribute('data-sub-mode', 'renew');
        if (price != null) btn.setAttribute('data-plan', String(price));
        if (ctx.name) btn.setAttribute('data-creator', ctx.name);
        if (ctx.uid) btn.setAttribute('data-creator-uid', ctx.uid);
        if (ctx.av) btn.setAttribute('data-av', ctx.av);

        var labelEl = btn.querySelector('.cp-act-sub__label');
        var metaEl = btn.querySelector('.cp-act-sub__meta');
        var priceB = btn.querySelector('.cp-act-sub__price b');
        var priceSmall = btn.querySelector('.cp-act-sub__price small');
        var icon = btn.querySelector('.cp-act-sub__main > i');
        if (labelEl) labelEl.textContent = planMemberLabel(sub.planType);
        if (metaEl) metaEl.textContent = '专属内容已解锁 · 当前等级';
        if (priceB) priceB.textContent = String(price != null ? price : '');
        if (priceSmall) priceSmall.textContent = planUnit(sub.planType);
        if (icon) icon.className = sub.planType === 'annual' ? 'fa-solid fa-gem' : 'fa-solid fa-crown';
    }

    function applySubTierButtons(sub) {
        if (!sub || !sub.planType) return;
        var rankMap = (global.FLFanCreatorSubs && global.FLFanCreatorSubs.PLAN_RANK) || {
            monthly: 1,
            quarterly: 2,
            annual: 3
        };
        var activeRank = rankMap[sub.planType] || 1;
        document.querySelectorAll('.sub-tier-row .sub-tier').forEach(function (tier) {
            var btn = tier.querySelector('button');
            if (!btn) return;
            var planType = btn.getAttribute('data-tier-plan');
            if (!planType) {
                if (tier.classList.contains('t1')) planType = 'monthly';
                else if (tier.classList.contains('t2')) planType = 'quarterly';
                else if (tier.classList.contains('t3')) planType = 'annual';
            }
            var tierRank = rankMap[planType] || 0;
            btn.classList.remove('is-tier-current', 'is-tier-included', 'btn-open-subscribe');
            btn.disabled = false;

            if (tierRank < activeRank) {
                btn.disabled = true;
                btn.classList.add('is-tier-included');
                btn.textContent = '已包含';
                return;
            }
            if (tierRank === activeRank) {
                btn.disabled = true;
                btn.classList.add('is-tier-current');
                btn.textContent = '当前等级';
                return;
            }
            var copy = TIER_BTN_UPGRADE[planType];
            if (copy && copy.open) wireTierSubscribeButton(btn, planType, copy);
        });
    }

    function applyCreatorSubscriptionState(sub) {
        if (sub === undefined) sub = readCreatorSubscription();
        if (!sub || !sub.planType) {
            resetMainSubscribeButton();
            applyUnsubscribedTierButtons();
            return;
        }
        applyMainSubscribeButton(sub);
        applySubTierButtons(sub);
    }

    function onSubscribePaid(e) {
        var detail = (e && e.detail) || {};
        var ctx = creatorSubContext();
        var matchUid = detail.creatorUserId && ctx.uid && detail.creatorUserId === ctx.uid;
        var matchName = detail.creator && detail.creator === ctx.name;
        if (!matchUid && !matchName) return;
        var sub = readCreatorSubscription();
        if (!sub && detail.planType && global.FLFanCreatorSubs) {
            sub = global.FLFanCreatorSubs.upsert({
                creatorUid: ctx.uid,
                creatorName: ctx.name,
                planType: detail.planType,
                price: detail.price
            });
        }
        applyCreatorSubscriptionState(sub);
    }

    function initCoverTools() {
        var btnShare = document.getElementById('cpCoverBtnShare');
        if (btnShare) {
            btnShare.addEventListener('click', function () {
                if (typeof global.FL_openInteractionModal === 'function') {
                    global.FL_openInteractionModal('share-modal.html');
                    return;
                }
                global.location.href = 'share-modal.html';
            });
        }
        var btnReport = document.getElementById('cpCoverBtnReport');
        if (btnReport) {
            btnReport.addEventListener('click', function () {
                var R = global.FL_ContentReport;
                if (!R || typeof R.open !== 'function') {
                    toast('举报功能暂不可用');
                    return;
                }
                R.open({
                    type: 'content',
                    contentId: creatorReportId(),
                    title: '举报创作者',
                    contentTitle: getCreatorName()
                });
            });
        }
    }

    function init() {
        var levelData = initCreatorLevel();
        initTabs();
        initTipRank();
        syncTipStats();
        global.addEventListener('fl-tip-sent', syncTipStats);
        if (!maybeResetSubscriptionFromQuery()) {
            applyCreatorSubscriptionState();
        }
        global.addEventListener('fl-subscribe-paid', onSubscribePaid);
        initCoverTools();

        var btnDm = document.getElementById('cpBtnDm');
        if (btnDm) {
            btnDm.addEventListener('click', function () {
                var name = getCreatorName();
                location.href = 'messages.html?peer=' + encodeURIComponent(name) + '&from=profile&tab=dm';
            });
        }

        /* 关注：与 H5 共用 gf_creator_follow_v1（主播 handle → true）；切换后派发 fl-creator-follow 供广告归因 */
        var btnFollow = document.getElementById('cpBtnFollow');
        if (btnFollow) {
            var followHandle = global.__flCpHandle || 'lunamoon';
            var readFollow = function () {
                try { return JSON.parse(localStorage.getItem('gf_creator_follow_v1') || '{}') || {}; } catch (e) { return {}; }
            };
            var paintFollow = function (followed) {
                btnFollow.classList.toggle('is-followed', followed);
                var icon = btnFollow.querySelector('i');
                var label = btnFollow.querySelector('span');
                if (icon) icon.className = followed ? 'fa-solid fa-bell' : 'fa-regular fa-bell';
                if (label) label.textContent = followed ? '已关注' : '关注';
            };
            paintFollow(!!readFollow()[followHandle]);
            btnFollow.addEventListener('click', function () {
                var map = readFollow();
                var followed = !map[followHandle];
                if (followed) map[followHandle] = true;
                else delete map[followHandle];
                try { localStorage.setItem('gf_creator_follow_v1', JSON.stringify(map)); } catch (e) { /* ignore */ }
                paintFollow(followed);
                try {
                    global.dispatchEvent(new CustomEvent('fl-creator-follow', { detail: { handle: followHandle, on: followed } }));
                } catch (e2) { /* ignore */ }
            });
        }

        var btnTip = document.getElementById('cpBtnTip');
        if (btnTip && global.FL_buildGiftModalUrl) {
            var lv = levelData && levelData.level ? String(levelData.level) : '7';
            var giftUrl = global.FL_buildGiftModalUrl({
                ctx: 'profile',
                creator: getCreatorName(),
                avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=120',
                tags: '摄影师 · 旅行',
                lv: lv
            });
            btnTip.setAttribute('data-gift-url', giftUrl);
            btnTip.addEventListener('click', function () {
                if (typeof global.FL_openGiftModal === 'function') {
                    global.FL_openGiftModal(btnTip);
                    return;
                }
                if (typeof global.FL_openInteractionModal === 'function') {
                    global.FL_openInteractionModal(giftUrl);
                    return;
                }
                global.location.href = giftUrl;
            });
        }
    }

    global.FLCreatorProfileResetSub = resetCreatorSubscriptionDemo;

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})(typeof window !== 'undefined' ? window : this);
