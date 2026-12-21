/**
 * 通知中心 · 页内弹窗交互（不跳转新页）
 */
(function () {
        function toast(msg, type) {
        type = type || 'info';
        var host = document.getElementById('nfToastHost');
        if (!host) return;
        var el = document.createElement('div');
        el.className = 'nf-toast ' + type;
        var icon = type === 'ok' ? 'fa-circle-check' : type === 'err' ? 'fa-circle-xmark' : 'fa-circle-info';
        el.innerHTML = '<i class="fa-solid ' + icon + '"></i><span></span>';
        el.querySelector('span').textContent = msg;
        host.appendChild(el);
        setTimeout(function () { el.remove(); }, 2800);
    }

    function openOvl(id) {
        var o = document.getElementById(id);
        if (o) o.classList.add('show');
    }
    function closeOvl(id) {
        var o = document.getElementById(id);
        if (o) o.classList.remove('show');
    }
    function closeAllOvl() {
        document.querySelectorAll('.nf-overlay.show').forEach(function (o) {
            o.classList.remove('show');
        });
    }

    document.querySelectorAll('.nf-overlay').forEach(function (ovl) {
        ovl.addEventListener('click', function (e) {
            if (e.target === ovl) closeAllOvl();
        });
    });
    document.querySelectorAll('[data-nf-close]').forEach(function (btn) {
        btn.addEventListener('click', function () {
            var id = btn.getAttribute('data-nf-close');
            if (id) closeOvl(id);
            else closeAllOvl();
        });
    });

    /* —— 通知设置弹窗 + 快捷设置：6 个分组总开关，读写 FLNotifyCatalog（fl_notify_prefs_v2） —— */
    var C = window.FLNotifyCatalog;

    function groupTitle(key) {
        var g = C && C.GROUPS.filter(function (x) { return x.key === key; })[0];
        return g ? g.title : key;
    }

    function renderModalSwitches() {
        if (!C) return;
        var p = C.load();
        C.renderGroupSwitches(document.getElementById('nfSettingsGroups'), { draft: p, rowClass: 'nf-setting-row' });
        var dndStart = document.getElementById('nfDndStart');
        var dndEnd = document.getElementById('nfDndEnd');
        if (dndStart) dndStart.value = p.dnd.start;
        if (dndEnd) dndEnd.value = p.dnd.end;
        var dndOn = document.getElementById('nfDndOn');
        if (dndOn) {
            dndOn.classList.toggle('on', !!p.dnd.on);
            dndOn.setAttribute('aria-checked', p.dnd.on ? 'true' : 'false');
        }
    }

    document.getElementById('nfDndOn')?.addEventListener('click', function (e) {
        e.stopPropagation();
        toggleSwitch(this);
    });

    function renderQuickSwitches() {
        if (!C) return;
        C.renderGroupSwitches(document.getElementById('nfQuickGroups'), { rowClass: 'nfc-quick-row' });
    }

    function toggleSwitch(sw) {
        sw.classList.toggle('on');
        sw.setAttribute('aria-checked', sw.classList.contains('on') ? 'true' : 'false');
    }

    document.getElementById('btnNfSettings')?.addEventListener('click', function () {
        document.getElementById('nfSettingsAlert')?.classList.remove('show', 'ok', 'err');
        renderModalSwitches();
        openOvl('nfOvlSettings');
    });

    // 弹窗里只改草稿，点「保存设置」才写入
    document.getElementById('nfSettingsGroups')?.addEventListener('click', function (e) {
        var sw = e.target.closest('[data-nf-group]');
        if (!sw) return;
        e.stopPropagation();
        toggleSwitch(sw);
    });

    // 快捷设置即时生效，和设置页分组总开关同步
    var quickHost = document.getElementById('nfQuickGroups');
    if (quickHost) {
        quickHost.addEventListener('click', function (e) {
            var sw = e.target.closest('[data-nf-group]');
            if (!sw || !C) return;
            toggleSwitch(sw);
            var key = sw.getAttribute('data-nf-group');
            var on = sw.classList.contains('on');
            C.setGroup(key, on);
            toast((on ? '已开启「' : '已关闭「') + groupTitle(key) + '」', on ? 'ok' : 'info');
        });
        renderQuickSwitches();
        window.addEventListener('fl-notify-prefs-changed', renderQuickSwitches);
        window.addEventListener('storage', function (e) { if (C && e.key === C.STORE_KEY) renderQuickSwitches(); });
    }

    document.getElementById('btnNfSettingsSave')?.addEventListener('click', function (e) {
        var btn = document.getElementById('btnNfSettingsSave');
        var alertEl = document.getElementById('nfSettingsAlert');
        var fail = new URLSearchParams(location.search).get('saveFail') === '1' || e.shiftKey;

        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> 保存中…';

        setTimeout(function () {
            btn.disabled = false;
            btn.innerHTML = '<i class="fa-solid fa-check"></i> 保存设置';

            if (fail) {
                if (alertEl) {
                    alertEl.className = 'nf-alert err show';
                    alertEl.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i><span>保存失败：网络超时，请稍后重试（原型：URL 加 <code>?saveFail=1</code> 或 Shift+保存 模拟失败）</span>';
                }
                toast('通知设置保存失败', 'err');
                return;
            }

            if (C) {
                var p = C.load();
                document.querySelectorAll('#nfSettingsGroups [data-nf-group]').forEach(function (sw) {
                    p.groups[sw.getAttribute('data-nf-group')] = sw.classList.contains('on');
                });
                p.dnd = {
                    on: !!document.getElementById('nfDndOn')?.classList.contains('on'),
                    start: document.getElementById('nfDndStart')?.value || '22:00',
                    end: document.getElementById('nfDndEnd')?.value || '08:00'
                };
                C.save(p);
            }

            if (alertEl) {
                alertEl.className = 'nf-alert ok show';
                alertEl.innerHTML = '<i class="fa-solid fa-circle-check"></i><span>设置已保存，将按新规则推送通知。</span>';
            }
            toast('通知设置已保存', 'ok');
            setTimeout(function () { closeOvl('nfOvlSettings'); }, 900);
        }, 1100);
    });

    /* —— 日期分组：折叠 / 仅看本日 —— */
    var activeDayFilter = null;

    function getDaySections() {
        var list = document.querySelector('.nf-list');
        if (!list) return [];
        var sections = [];
        var cur = null;
        Array.prototype.forEach.call(list.children, function (node) {
            if (node.classList.contains('nf-day')) {
                cur = { day: node, items: [] };
                sections.push(cur);
            } else if (node.classList.contains('nf-item') && cur) {
                cur.items.push(node);
            }
        });
        return sections;
    }

    function applyDayFilter(dayKey) {
        var sections = getDaySections();
        sections.forEach(function (sec) {
            var key = sec.day.getAttribute('data-day');
            var match = !dayKey || key === dayKey;
            sec.day.classList.toggle('is-active', !!dayKey && key === dayKey);
            sec.items.forEach(function (item) {
                item.classList.toggle('nf-day-hidden', !!dayKey && key !== dayKey);
            });
        });
        document.querySelectorAll('.nf-day').forEach(function (d) {
            if (!dayKey) d.classList.remove('is-active');
        });
    }

    // 与线上一致：右侧展开时显示「收起 ↑」，收起后显示「展开 ↓」；用 class 隐藏，不和分类筛选的 display 互相覆盖
    function setDayCollapsed(dayEl, collapsed) {
        dayEl.classList.toggle('is-collapsed', collapsed);
        dayEl.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        var t = dayEl.querySelector('.nf-day-toggle');
        if (t) t.innerHTML = collapsed ? '展开 <i class="fa-solid fa-chevron-down"></i>' : '收起 <i class="fa-solid fa-chevron-up"></i>';
        var section = getDaySections().find(function (s) { return s.day === dayEl; });
        if (section) section.items.forEach(function (item) { item.classList.toggle('nf-day-collapsed', collapsed); });
    }

    document.querySelectorAll('.nf-day').forEach(function (dayEl) {
        dayEl.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dayEl.click(); }
        });
        dayEl.addEventListener('click', function (e) {
            if (e.target.closest('button')) return;
            var key = dayEl.getAttribute('data-day');
            setDayCollapsed(dayEl, !dayEl.classList.contains('is-collapsed'));
            if (e.altKey && key) {
                activeDayFilter = activeDayFilter === key ? null : key;
                applyDayFilter(activeDayFilter);
                toast(activeDayFilter ? '仅显示：' + dayEl.textContent.split('·')[0].trim() : '已显示全部日期', 'info');
            }
        });
    });

    /* —— 标记已读（供外部 filter 脚本调用） —— */
    function markItemRead(item) {
        if (!item || !item.classList.contains('nf-item')) return;
        if (item.classList.contains('unread')) {
            item.classList.remove('unread');
            window.dispatchEvent(new CustomEvent('fl-nf-unread-changed'));
        }
    }

    /* —— 通知项操作（事件委托） —— */
    var ctx = { user: '', post: '', avatar: '' };

    function fillReplyModal() {
        document.getElementById('nfReplyTo').textContent = ctx.user || '用户';
        var ta = document.getElementById('nfReplyText');
        if (ta) ta.value = '';
    }

    document.querySelector('.nf-list')?.addEventListener('click', function (e) {
        var btn = e.target.closest('.nf-act button, .nf-act a');
        var item = e.target.closest('.nf-item');
        // 带 data-nf-href 的通知（如「订阅已到期」）：点整条或按钮都跳到对应页面
        var hrefHost = (btn && btn.getAttribute('data-nf-href')) ? btn : (item && !btn && item.getAttribute('data-nf-href') ? item : null);
        if (hrefHost) {
            e.preventDefault();
            e.stopPropagation();
            markItemRead(item);
            location.href = hrefHost.getAttribute('data-nf-href');
            return;
        }
        if (!btn || !item) {
            if (item && !e.target.closest('.nf-act') && !e.target.closest('button')) {
                if (tryOpenAnnouncement(item)) return;
                openDetailFromItem(item);
            }
            return;
        }
        e.stopPropagation();
        e.preventDefault();

        var label = (btn.textContent || '').replace(/\s+/g, ' ').trim();
        var av = item.querySelector('.av-mini');
        ctx.avatar = av ? getComputedStyle(av).backgroundImage.replace(/^url\(["']?|["']?\)$/g, '') : '';
        var nameEl = item.querySelector('.nf-text b');
        ctx.user = nameEl ? nameEl.textContent : '用户';
        ctx.post = item.querySelector('.nf-meta span')?.textContent || '相关动态';

        markItemRead(item);

        if (label.indexOf('感谢') >= 0) {
            btn.classList.add('is-done');
            btn.innerHTML = '<i class="fa-solid fa-check"></i> 已感谢';
            toast('已向 ' + ctx.user + ' 发送感谢', 'ok');
            return;
        }
        if (label.indexOf('回复') >= 0) {
            fillReplyModal();
            openOvl('nfOvlReply');
            return;
        }
        if (label.indexOf('欢迎私信') >= 0) {
            document.getElementById('nfDmTo').textContent = ctx.user;
            document.getElementById('nfDmText').value = '感谢订阅！欢迎查看我的专属内容～';
            openOvl('nfOvlDm');
            return;
        }
        if (label.indexOf('主页') >= 0) {
            location.href = 'creator-profile.html';
            return;
        }
        if (label.indexOf('点赞') >= 0) {
            btn.classList.add('is-liked');
            btn.innerHTML = '<i class="fa-solid fa-heart"></i> 已赞';
            toast('已点赞评论', 'ok');
            return;
        }
        if (label.indexOf('立即观看') >= 0) {
            var liveN = itemData(item);
            if (liveN && (liveN.badge === '预告' || liveN.badge === '预约') && openLiveFromItem(item, liveN)) return;
            location.href = 'live-detail.html';
            return;
        }
        if (label.indexOf('开播提醒') >= 0) {
            var remindN = itemData(item);
            var remindId = remindN && remindN.post && remindN.post.id;
            var tax = window.FL_DISCOVER_TAXONOMY;
            var remindPost = remindId && tax && tax.getPost ? tax.getPost(remindId) : (remindId ? { id: remindId } : null);
            if (remindPost && tax && tax.setPreviewReminded) tax.setPreviewReminded(remindPost, true);
            else if (remindId) {
                try {
                    var list = JSON.parse(localStorage.getItem('fl_live_preview_reminds') || '[]');
                    if (list.indexOf(remindId) < 0) list.push(remindId);
                    localStorage.setItem('fl_live_preview_reminds', JSON.stringify(list.filter(function (x) { return x !== 'off:' + remindId; })));
                } catch (err) { /* ignore */ }
            }
            var actHost = btn.closest('.nf-act');
            if (actHost) actHost.remove();
            toast('已加入开播提醒', 'ok');
            return;
        }
        if (label.indexOf('查看预告') >= 0) {
            openPreviewTarget(item);
            return;
        }
        if (label.indexOf('取消提醒') >= 0) {
            item.remove();
            window.dispatchEvent(new CustomEvent('fl-nf-unread-changed'));
            toast('已取消开播提醒', 'ok');
            return;
        }
        if (label.indexOf('钱包') >= 0) {
            openDetailFromItem(item);
            return;
        }
        if (label.indexOf('查看动态') >= 0) {
            openPostFromItem(item);
            return;
        }
        if (label.indexOf('续费') >= 0 || label.indexOf('立即续费') >= 0) {
            openOvl('nfOvlRenew');
            return;
        }
        if (label.indexOf('查看详情') >= 0 || label.indexOf('查看活动') >= 0) {
            if (tryOpenAnnouncement(item)) return;
            openDetailFromItem(item);
            return;
        }
    });

    function tryOpenAnnouncement(item) {
        var id = window.FL_nfGetAnnouncementId ? window.FL_nfGetAnnouncementId(item) : item.getAttribute('data-nf-announcement-id');
        if (!id) return false;
        if (window.FL_nfOpenAnnouncement && window.FL_nfOpenAnnouncement(id)) return true;
        return false;
    }

    /* —— 通知详情卡片（与线上 Web 一致）：数据来自 notification-center-data.js 的条目 —— */
    var ACCENT = { live: 'danger', income: 'warning', review: 'brand', system: 'brand', subscription: 'brand', expiry: 'warning', comment: 'info', like: 'danger', follow: 'success' };
    var previewCtx = { item: null };

    function itemData(item) {
        var D = window.FLNotifyCenterData;
        var idx = item && item.getAttribute('data-nf-idx');
        return D && idx != null ? D.ITEMS[+idx] : null;
    }

    function isLiveNotice(n) {
        return n && n.tab === 'live' && (n.badge === '预告' || n.badge === '预约');
    }

    function plain(html) {
        var d = document.createElement('div');
        d.innerHTML = html || '';
        return (d.textContent || '').replace(/\s+/g, ' ').trim();
    }

    function setHidden(el, hide) { if (el) el.hidden = !!hide; }

    // 开播通知：与线上一致打开「进入直播间」卡片
    function openLiveFromItem(item, n) {
        var ovl = document.getElementById('nfOvlLive');
        if (!ovl || !n) return false;
        var D = window.FLNotifyCenterData;
        var name = item.querySelector('.nf-text b')?.textContent || '主播';
        var m = (n.text || '').match(/「([^」]+)」/);
        var p = ovl.querySelector('.nf-modal-head p');
        if (p) p.textContent = name + (m ? ' · ' + m[1] : '');
        var img = ovl.querySelector('.nf-live-embed img');
        if (img && n.thumb) img.src = D.img(n.thumb, 800);
        openOvl('nfOvlLive');
        return true;
    }

    // 新粉丝：与线上一致打开「创作者主页」小卡片（头像、昵称、「创作者 · 已关注了你」），主按钮「打开完整主页」
    function openProfileFromItem(item, n) {
        var ovl = document.getElementById('nfOvlProfile');
        if (!ovl) return false;
        var D = window.FLNotifyCenterData;
        var name = item.querySelector('.nf-text b')?.textContent || '用户';
        var nm = document.getElementById('nfProfileName');
        if (nm) nm.textContent = name;
        var av = document.getElementById('nfProfileAv');
        if (av && n && n.av && D) av.style.backgroundImage = "url('" + D.img(n.av, 120) + "')";
        var sub = document.getElementById('nfProfileSub');
        if (sub) sub.textContent = '创作者 · 已关注了你';
        openOvl('nfOvlProfile');
        return true;
    }

    document.getElementById('btnNfProfileOpen')?.addEventListener('click', function () {
        location.href = 'creator-profile.html';
    });

    function previewInfo(n) {
        var p = (n && n.preview) || {};
        var titleMatch = n && (n.text || '').match(/「([^」]+)」/);
        return {
            reserved: !!(p.reserved || (n && n.badge === '预约')),
            creator: p.creator || '',
            title: p.title || (titleMatch ? titleMatch[1] : '直播预告'),
            desc: p.desc || '',
            time: p.time || ''
        };
    }

    function openLivePreviewFromItem(item, n) {
        var ovl = document.getElementById('nfOvlLivePreview');
        if (!ovl || !n) return false;
        var D = window.FLNotifyCenterData;
        var info = previewInfo(n);
        previewCtx.item = item;
        var badge = document.getElementById('nfLivePreviewBadge');
        if (badge) badge.textContent = n.badge || '预告';
        var creatorName = document.getElementById('nfLivePreviewCreatorName');
        if (creatorName) creatorName.textContent = info.creator || '创作者';
        var when = document.getElementById('nfLivePreviewWhen');
        if (when) when.textContent = D ? D.timeText(n) : (n.time || '—');
        var cover = document.getElementById('nfLivePreviewCover');
        if (cover) {
            cover.src = n.thumb && D ? D.img(n.thumb, 1000) : '';
            cover.alt = info.title;
        }
        var reserved = document.getElementById('nfLivePreviewReserved');
        if (reserved) reserved.hidden = !info.reserved;
        var av = document.getElementById('nfLivePreviewAv');
        if (av) av.style.backgroundImage = n.av && D ? "url('" + D.img(n.av, 80) + "')" : '';
        var creator = document.getElementById('nfLivePreviewCreator');
        if (creator) creator.textContent = info.creator || '创作者';
        var title = document.getElementById('nfLivePreviewTitle');
        if (title) title.textContent = info.title;
        var desc = document.getElementById('nfLivePreviewDesc');
        if (desc) desc.textContent = info.desc || '';
        var time = document.getElementById('nfLivePreviewTime');
        if (time) time.textContent = info.time || '—';
        var icon = document.querySelector('#nfLivePreviewHeading i');
        if (icon) icon.className = 'fa-regular fa-calendar-check nf-accent-brand';
        openOvl('nfOvlLivePreview');
        return true;
    }

    function openPreviewTarget(item) {
        item = item || previewCtx.item;
        if (!item) return;
        closeOvl('nfOvlLivePreview');
        var n = itemData(item);
        var postId = n && n.post && n.post.id;
        // 线上 Web「查看预告」进入 /content/{id} 贴文详情；原型发现页用 ?post= 打开同一条预告详情
        if (document.body.classList.contains('page-notifications-web') && postId) {
            location.href = 'discover.html?post=' + encodeURIComponent(postId);
            return;
        }
        openPostFromItem(item);
    }

    function openDetailFromItem(item) {
        if (tryOpenAnnouncement(item)) return;
        var n = itemData(item);
        // 已关播的开播提醒不再进直播间，走通用详情并显示「直播已结束」
        if (n && n.tab === 'live' && n.badge === '开播' && n.state !== 'ended' && openLiveFromItem(item, n)) return;
        if (isLiveNotice(n) && n.liveState === 'live' && openLiveFromItem(item, n)) return;
        if (isLiveNotice(n) && n.liveState !== 'ended' && n.liveState !== 'live' && openLivePreviewFromItem(item, n)) return;
        if (n && n.tab === 'follow' && openProfileFromItem(item, n)) return;
        var D = window.FLNotifyCenterData;
        var d = (n && n.detail) || {};
        var badge = item.getAttribute('data-nf-badge') || '通知';
        var tab = item.getAttribute('data-nf-type');
        var endedLive = isLiveNotice(n) && n.liveState === 'ended';
        var icon = endedLive ? 'fa-regular fa-circle-stop' : (d.icon || (n && n.fa) || 'fa-solid fa-bell');
        var accent = endedLive ? 'brand' : (d.accent || ACCENT[tab] || 'brand');
        var textPlain = d.text || (n ? plain(n.text) : plain(item.querySelector('.nf-text')?.innerHTML));
        // 标题：平台类通知取开头加粗的事件名（如「广告审核通过」），用户触发的取正文第一句（如「Aria 评论了你的动态…」）
        var lead = n ? (n.text.match(/^<b>([^<]+)<\/b>/) || [])[1] : null;
        var title = endedLive ? '已结束' : (d.title || (lead && !n.av ? lead : textPlain.split(/[：:，,。]/)[0].slice(0, 40)) || badge);
        if (lead && !n.av && !d.text) textPlain = plain(n.text.replace(/^<b>[^<]+<\/b>\s*/, ''));

        document.getElementById('nfDetailBadge').textContent = badge;
        document.getElementById('nfDetailTitle').innerHTML = '<i class="' + icon + ' nfc-accent-' + accent + '"></i>' + C.esc(title);
        var timeEl = document.getElementById('nfDetailTime');
        timeEl.textContent = n && D ? D.timeText(n) : (item.querySelector('.nf-meta span')?.textContent || '').trim();
        // 直播互动与开播的状态胶囊（已失效 / 已处理 / 直播已结束）跟在时间后面，与列表一致
        if (n && n.state && D && D.stateHtml) timeEl.insertAdjacentHTML('beforeend', D.stateHtml(n));
        var endedEl = document.getElementById('nfDetailEnded');
        if (endedEl) endedEl.hidden = !endedLive;

        var imgId = d.img || (n && n.thumb);
        var img = document.getElementById('nfDetailImg');
        if (img) {
            img.hidden = !imgId;
            if (imgId) { img.src = D.img(imgId, 1000); img.alt = title; }
        }
        var money = document.getElementById('nfDetailMoney');
        setHidden(money, !d.amount);
        if (d.amount) {
            money.querySelector('strong').textContent = d.amount;
            money.querySelector('p').textContent = textPlain;
        }
        var txt = document.getElementById('nfDetailText');
        txt.textContent = textPlain;
        // 正文与标题重复（如「Aria 评论了你的动态…」）时只留标题和引用
        setHidden(txt, !!d.amount || textPlain.replace(/[：:\s]+$/, '') === title.replace(/[：:\s]+$/, ''));
        var quote = document.getElementById('nfDetailQuote');
        setHidden(quote, !(n && n.quote));
        if (n && n.quote) quote.textContent = n.quote;
        var kv = document.getElementById('nfDetailKv');
        setHidden(kv, !(d.kv && d.kv.length));
        if (d.kv) kv.innerHTML = d.kv.map(function (r) { return '<li><span>' + C.esc(r[0]) + '</span><span>' + C.esc(r[1]) + '</span></li>'; }).join('');

        // 主按钮：条目上的主操作（带跳转的）或金额类「查看钱包流水」
        var primary = document.getElementById('nfDetailPrimary');
        var act = n && (n.acts || []).filter(function (a) { return a.href; })[0];
        var href = act && D ? D.pick(act.href) : null;
        if (!href && d.amount) { href = 'wallet.html'; act = { label: '查看钱包流水' }; }
        var postAct = n && (n.acts || []).filter(function (a) { return a.post; })[0];
        if (!postAct && endedLive && n.post) postAct = { label: '查看动态', post: 1 };
        setHidden(primary, !href && !postAct);
        if (!href && postAct) {
            primary.textContent = postAct.label;
            primary.onclick = function () { closeOvl('nfOvlDetail'); openPostFromItem(item); };
        }
        if (href) {
            primary.innerHTML = (d.amount && !n.ad ? '<i class="fa-solid fa-wallet"></i> ' : '') + C.esc(act.label);
            primary.onclick = function () { location.href = href; };
        }
        setHidden(document.querySelector('#nfOvlDetail .nf-modal-body'), false);
        document.querySelector('#nfOvlDetail .nf-modal').classList.toggle('has-img', !!imgId);
        openOvl('nfOvlDetail');
    }

    /* —— 模拟推送横幅点开详情（mac-notification-banner.js 调用）：横幅只带标题 / 类型 / 时间，用同一张详情卡片展示 —— */
    function openDetailPayload(payload) {
        payload = payload || {};
        var ovl = document.getElementById('nfOvlDetail');
        if (!ovl) return false;
        document.getElementById('nfDetailBadge').textContent = payload.type || '通知';
        document.getElementById('nfDetailTitle').textContent = payload.title || '通知详情';
        document.getElementById('nfDetailTime').textContent = payload.time || '—';
        var endedEl = document.getElementById('nfDetailEnded');
        if (endedEl) endedEl.hidden = true;
        setHidden(document.getElementById('nfDetailImg'), true);
        setHidden(document.getElementById('nfDetailMoney'), true);
        setHidden(document.getElementById('nfDetailQuote'), true);
        setHidden(document.getElementById('nfDetailKv'), true);
        var txt = document.getElementById('nfDetailText');
        txt.textContent = payload.desc || '';
        setHidden(txt, !payload.desc);
        // 横幅没带正文时整块正文区不占位，避免标题和按钮之间留一条空白
        setHidden(ovl.querySelector('.nf-modal-body'), !payload.desc);
        setHidden(document.getElementById('nfDetailPrimary'), true);
        ovl.querySelector('.nf-modal').classList.remove('has-img');
        openOvl('nfOvlDetail');
        return true;
    }

    function openPostFromItem(item) {
        var n = itemData(item);
        var D = window.FLNotifyCenterData;
        var post = (n && n.post) || {};
        if (window.FL_openContentDetail) {
            window.FL_openContentDetail({
                id: post.id,
                title: post.title,
                image: post.image && D ? D.img(post.image, 1200) : undefined,
                author: n && n.preview && n.preview.creator
            });
            return true;
        }
        var preview = !!(post && (
            /^lp-/.test(post.id || '') ||
            post.type === 'live-preview' ||
            post.livePreview ||
            (window.FL_DISCOVER_TAXONOMY && window.FL_DISCOVER_TAXONOMY.isLivePreview && window.FL_DISCOVER_TAXONOMY.isLivePreview(post)) ||
            (window.FL_DISCOVER_TAXONOMY && window.FL_DISCOVER_TAXONOMY.getPost && window.FL_DISCOVER_TAXONOMY.isLivePreview && window.FL_DISCOVER_TAXONOMY.isLivePreview(window.FL_DISCOVER_TAXONOMY.getPost(post.id)))
        ));
        location.href = post.id
            ? ('content-detail.html?id=' + encodeURIComponent(post.id) + (preview ? '&type=live-preview' : '') + '&v=23')
            : 'content-detail.html?v=23';
        return true;
    }

    document.getElementById('btnNfReplySend')?.addEventListener('click', function () {
        var text = (document.getElementById('nfReplyText')?.value || '').trim();
        if (!text) {
            toast('请输入回复内容', 'err');
            return;
        }
        closeOvl('nfOvlReply');
        toast('回复已发送给 ' + (ctx.user || '用户'), 'ok');
    });

    document.getElementById('btnNfDmSend')?.addEventListener('click', function () {
        closeOvl('nfOvlDm');
        toast('私信已发送', 'ok');
    });

    document.getElementById('btnNfLiveJoin')?.addEventListener('click', function () {
        closeOvl('nfOvlLive');
        toast('正在进入直播间（原型演示）', 'info');
    });

    document.getElementById('btnNfViewPreview')?.addEventListener('click', function () {
        openPreviewTarget(previewCtx.item);
    });

    document.getElementById('btnNfRenewConfirm')?.addEventListener('click', function () {
        closeOvl('nfOvlRenew');
        toast('续费成功，订阅权益已延长 30 天', 'ok');
    });

    document.getElementById('btnNfWalletGo')?.addEventListener('click', function () {
        closeOvl('nfOvlWallet');
        toast('钱包余额与流水可在资产页查看（原型不跳转）', 'info');
    });

    window.FL_nfToast = toast;
    window.FL_nfOpenDetail = openDetailFromItem;
    window.FL_nfOpenDetailPayload = openDetailPayload;
})();
