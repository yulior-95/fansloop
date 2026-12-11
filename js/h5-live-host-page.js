(function () {
    var STORAGE_KEY = 'gf_h5_live_session';
    var CAM_A = 'https://images.unsplash.com/photo-1516280440614-37939bbacd81?w=1200&q=80';
    var CAM_B = 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=1200&q=80';

    function toast(msg) {
        if (window.DigitalH5Nav && window.DigitalH5Nav.toast) {
            window.DigitalH5Nav.toast(msg);
            return;
        }
    }

    function loadSession() {
        try {
            return JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '{}');
        } catch (e) {
            return {};
        }
    }

    function pad(n) { return String(n).padStart(2, '0'); }

    function formatDuration(sec) {
        var h = Math.floor(sec / 3600);
        var m = Math.floor((sec % 3600) / 60);
        var s = sec % 60;
        if (h > 0) return pad(h) + ':' + pad(m) + ':' + pad(s);
        return pad(m) + ':' + pad(s);
    }

    var session = loadSession();
    var title = session.title || '深夜爵士 · 即兴钢琴';
    var descParts = ['手机摄像头推流', 'USDT 打赏已开启'];
    if (session.monetize) {
        if (session.monetize.sub) descParts.push('订阅专属');
        if (session.monetize.ppv) descParts.push('门票 ' + (session.monetize.ppvPrice || '5') + ' USDT');
        if (session.monetize.free && !session.monetize.sub && !session.monetize.ppv) descParts.push('免费公开');
    }
    if (session.permLabel) descParts.push('可见 · ' + session.permLabel);
    var desc = session.desc || descParts.join(' · ');
    var isLive = false;
    var isPaused = false;
    var micOn = true;
    var camFront = true;
    var elapsed = 0;
    var viewers = 128;
    var giftTotal = 40;
    var timerId = null;
    var dmId = null;

    var root = document.getElementById('lhRoot');
    var prepOvl = document.getElementById('lhPrepOvl');
    var pauseOvl = document.getElementById('lhPauseOvl');
    var countdownEl = document.getElementById('lhCountdown');
    var livePill = document.getElementById('lhLivePill');
    var timerEl = document.getElementById('lhTimer');
    var viewersEl = document.getElementById('lhViewers');
    var titleEl = document.getElementById('lhTitle');
    var subEl = document.getElementById('lhSub');
    var danmaku = document.getElementById('lhDanmaku');
    var giftFloat = document.getElementById('lhGiftFloat');
    var btnMic = document.getElementById('lhBtnMic');
    var btnFlip = document.getElementById('lhBtnFlip');

    if (titleEl) titleEl.textContent = title;
    if (subEl) subEl.textContent = desc;
    var prepTitleText = document.getElementById('lhPrepTitleText');
    var prepSubText = document.getElementById('lhPrepSubText');
    if (prepTitleText) prepTitleText.textContent = title;
    if (prepSubText) prepSubText.textContent = desc;
    if (root) root.style.backgroundImage = "url('" + CAM_A + "')";

    var skipPrep = (new URLSearchParams(location.search)).get('prep') === '0';
    if (skipPrep || session.started) {
        if (prepOvl) prepOvl.classList.add('hidden');
        startCountdown();
    }

    function markCheck(idx) {
        var li = document.querySelector('.lh-prep-checks li[data-check="' + idx + '"]');
        if (!li) return;
        li.classList.add('done');
        var ic = li.querySelector('i');
        if (ic) ic.className = 'fa-solid fa-circle-check';
    }

    var perm = { cam: false, mic: false };
    var sysPermOvl = document.getElementById('lhSysPermOvl');
    var sysPermTitle = document.getElementById('lhSysPermTitle');
    var sysPermMsg = document.getElementById('lhSysPermMsg');
    var sysPermAllow = document.getElementById('lhSysPermAllow');
    var sysPermDeny = document.getElementById('lhSysPermDeny');

    function showSysPerm(kind, cb) {
        if (!sysPermOvl || !sysPermTitle || !sysPermMsg || !sysPermAllow || !sysPermDeny) {
            cb(true);
            return;
        }
        if (kind === 'camera') {
            sysPermTitle.textContent = '「GOODFANS」想访问您的相机';
            sysPermMsg.textContent = '用于采集直播画面并推流至观众端。';
        } else {
            sysPermTitle.textContent = '「GOODFANS」想访问您的麦克风';
            sysPermMsg.textContent = '用于直播语音互动与连麦。';
        }
        sysPermOvl.hidden = false;
        sysPermOvl.setAttribute('aria-hidden', 'false');
        sysPermOvl.classList.add('open');

        function finish(granted) {
            sysPermOvl.classList.remove('open');
            sysPermOvl.hidden = true;
            sysPermOvl.setAttribute('aria-hidden', 'true');
            sysPermAllow.onclick = null;
            sysPermDeny.onclick = null;
            cb(granted);
        }
        sysPermAllow.onclick = function () { finish(true); };
        sysPermDeny.onclick = function () { finish(false); };
    }

    function ensureMediaPermissions(done) {
        function afterCam(grantedCam) {
            perm.cam = grantedCam;
            if (grantedCam) markCheck('cam');
            if (!grantedCam) {
                toast('需要相机权限才能开播');
                done(false);
                return;
            }
            if (perm.mic) {
                done(true);
                return;
            }
            showSysPerm('microphone', function (grantedMic) {
                perm.mic = grantedMic;
                if (grantedMic) markCheck('mic');
                if (!grantedMic) toast('需要麦克风权限才能开播');
                done(grantedMic);
            });
        }
        if (perm.cam) {
            afterCam(true);
            return;
        }
        showSysPerm('camera', afterCam);
    }

    document.getElementById('lhBtnGoLive')?.addEventListener('click', function () {
        ensureMediaPermissions(function (ok) {
            if (!ok) return;
            if (prepOvl) prepOvl.classList.add('hidden');
            startCountdown();
        });
    });

    function startCountdown() {
        if (!countdownEl) return beginLive();
        var n = 3;
        countdownEl.classList.add('show');
        countdownEl.textContent = String(n);
        var t = setInterval(function () {
            n -= 1;
            if (n <= 0) {
                clearInterval(t);
                countdownEl.classList.remove('show');
                beginLive();
                return;
            }
            countdownEl.textContent = String(n);
        }, 800);
    }

    var micSimTimer = null;
    var rootHint = document.getElementById('lhRootHint');

    function scheduleMicDemo() {
        if (micSimTimer) clearTimeout(micSimTimer);
        micSimTimer = setTimeout(function () {
            if (isLive && micApplyOn && micQueue && !micQueue.length) addMicApply('Fan_01');
        }, 15000);
    }

    function onLiveStarted() {
        if (rootHint) {
            setTimeout(function () { rootHint.classList.add('show'); }, 800);
            setTimeout(function () { rootHint.classList.remove('show'); }, 5200);
        }
        scheduleMicDemo();
        updateMicLiveChrome();
    }

    function beginLive() {
        isLive = true;
        session.started = true;
        // 开播后发现页「直播中」和所选一级里出现本场（js-web/live-category.js）
        if (window.FL_LIVE_CATEGORY) window.FL_LIVE_CATEGORY.publishLivePost({ title: title });
        try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session)); } catch (e) { /* ignore */ }
        if (livePill) {
            livePill.classList.remove('is-prep');
            livePill.innerHTML = '<span class="dot"></span> LIVE';
        }
        timerId = setInterval(function () {
            if (!isLive || isPaused) return;
            elapsed += 1;
            if (timerEl) timerEl.textContent = formatDuration(elapsed);
            if (elapsed % 12 === 0 && viewers < 9999) {
                viewers += Math.floor(Math.random() * 18) + 3;
                if (viewersEl) viewersEl.innerHTML = '<i class="fa-solid fa-eye"></i> ' + viewers.toLocaleString();
            }
        }, 1000);
        startDanmakuSim();
        toast('直播已开始 · 观众可见');
        onLiveStarted();
        if (window.FLFanClub && FLFanClub.startPrivilegeExamples) FLFanClub.startPrivilegeExamples();
    }

    var DM_SAMPLES = [
        { u: 'Nova', m: '今晚音色太绝了！', kind: 'danmu' },
        { u: 'Ken', m: '已订阅，求 Encore 🎹', kind: 'chat' },
        { u: 'Yuki', m: '可以点《Autumn Leaves》吗', kind: 'chat' },
        { u: '系统', m: '欢迎新订阅者 @River', sys: true },
        { u: 'Yuki', m: '送出星光 ×5', gift: true },
        { u: 'Aria', m: '送出火箭', gift: true }
    ];
    var chatInner = document.getElementById('chatFeedInner');

    function fanBoard(name) {
        if (!window.FLFanClub || !FLFanClub.boardHtmlForName) return '';
        return FLFanClub.boardHtmlForName(name, { compact: true }) || '';
    }

    function appendPublicLine(user, text, opts) {
        opts = opts || {};
        if (!chatInner) return;
        var kind = opts.system ? 'sys' : (opts.kind === 'danmu' ? 'danmu' : 'chat');
        var el = document.createElement('div');
        el.className = 'chat-line is-' + (opts.system ? 'system' : kind);
        el.dataset.user = user;
        el.dataset.kind = kind;
        if (opts.system) {
            el.innerHTML = '<div class="chat-main"><div class="chat-msg"><span class="u">' + user + '</span><span class="m">' + text + '</span></div></div>';
        } else {
            var board = fanBoard(user);
            var tag = '<span class="chat-kind chat-kind--' + kind + '">' + (kind === 'danmu' ? '弹幕' : '发言') + '</span>';
            el.innerHTML =
                '<div class="chat-main"><div class="chat-msg">' +
                '<div class="chat-meta">' + tag + board + '<span class="u">' + user + '</span></div>' +
                '<span class="m">' + text + '</span></div></div>' +
                '<div class="chat-ops">' +
                '<button type="button" class="chat-op" data-act="del" title="删除"><i class="fa-regular fa-trash-can"></i></button>' +
                '<button type="button" class="chat-op" data-act="kick" title="移出"><i class="fa-solid fa-user-slash"></i></button>' +
                '</div>';
        }
        chatInner.appendChild(el);
        while (chatInner.children.length > 80) chatInner.removeChild(chatInner.firstChild);
        chatInner.parentNode.scrollTop = chatInner.parentNode.scrollHeight;
        registerAudienceUser(user);
    }

    function pushDanmaku(item) {
        if (danmakuOn && danmaku && !item.gift) {
            var kind = item.sys ? 'sys' : (item.kind === 'chat' ? 'chat' : 'danmu');
            var el = document.createElement('div');
            el.className = 'lh-dm' + (kind === 'chat' ? ' is-chat' : '');
            if (item.sys) {
                el.innerHTML = '<span class="u">系统</span>' + item.m;
            } else {
                el.innerHTML = (kind === 'danmu' ? '<span class="chat-kind chat-kind--danmu">弹幕</span>' : '<span class="chat-kind chat-kind--chat">发言</span>') +
                    fanBoard(item.u) + '<span class="u">' + item.u + '</span>' + item.m;
            }
            danmaku.appendChild(el);
            while (danmaku.children.length > 6) danmaku.removeChild(danmaku.firstChild);
        }
        if (!item.gift) {
            appendPublicLine(item.u, item.m, { system: !!item.sys, kind: item.kind || 'danmu' });
        }
    }

    function showGiftFloat(text) {
        if (!giftFloatOn || !giftFloat) return;
        var user = String(text || "").split(" ")[0] || "";
        var board = fanBoard(user);
        giftFloat.innerHTML = '<div class="lh-gift-card">' + board + '<i class="fa-solid fa-gift"></i> ' + text + '</div>';
        clearTimeout(showGiftFloat._t);
        showGiftFloat._t = setTimeout(function () { giftFloat.innerHTML = ''; }, 3200);
        giftTotal += Math.floor(Math.random() * 8) + 2;
        if (window.FLLiveStickers && FLLiveStickers.notifyGift) FLLiveStickers.notifyGift(text);
    }

    function startDanmakuSim() {
        var i = 0;
        dmId = setInterval(function () {
            if (!isLive || isPaused) return;
            var item = DM_SAMPLES[i % DM_SAMPLES.length];
            i += 1;
            pushDanmaku(item);
            if (item.gift) showGiftFloat(item.u + ' ' + item.m);
        }, 4500);
    }

    document.getElementById('lhBtnBack')?.addEventListener('click', function () {
        if (isLive && !isPaused) {
            document.getElementById('lhEndOvl')?.classList.add('open');
            return;
        }
        location.href = 'create-live.html';
    });

    btnFlip?.addEventListener('click', function () {
        camFront = !camFront;
        if (root) root.style.backgroundImage = "url('" + (camFront ? CAM_A : CAM_B) + "')";
        toast(camFront ? '已切换前置摄像头' : '已切换后置摄像头');
    });

    btnMic?.addEventListener('click', function () {
        micOn = !micOn;
        btnMic.classList.toggle('off', !micOn);
        btnMic.querySelector('i').className = micOn ? 'fa-solid fa-microphone' : 'fa-solid fa-microphone-slash';
        toast(micOn ? '麦克风已开启' : '麦克风已静音');
    });

    document.getElementById('lhBtnPause')?.addEventListener('click', function () {
        if (!isLive) return;
        isPaused = true;
        pauseOvl?.classList.add('show');
        toast('观众端将看到「主播暂时离开」');
    });

    document.getElementById('lhBtnResume')?.addEventListener('click', function () {
        isPaused = false;
        pauseOvl?.classList.remove('show');
        toast('已继续直播');
    });

    document.getElementById('lhBtnMore')?.addEventListener('click', function () {
        document.getElementById('lhMoreSheet')?.classList.add('open');
    });
    document.getElementById('lhMoreClose')?.addEventListener('click', function () {
        document.getElementById('lhMoreSheet')?.classList.remove('open');
    });
    document.getElementById('lhMoreSheet')?.addEventListener('click', function (e) {
        if (e.target.id === 'lhMoreSheet') e.currentTarget.classList.remove('open');
    });

    var danmakuOn = true;
    var giftFloatOn = true;
    var micApplyOn = true;
    var SLOT_COUNT = 2;
    var audienceSlots = [null, null];
    var micQueue = [];
    var micQueueId = 0;
    var MAX_ADMINS = 5;
    var ADMIN_ROLE_LABEL = '房管 · 本场';
    var admins = [
        { name: 'Nova', av: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=80', role: ADMIN_ROLE_LABEL }
    ];
    var audienceRegistry = {};
    var AV_POOL = [
        'https://images.unsplash.com/photo-1502685104226-ee32379fefbe?w=80',
        'https://images.unsplash.com/photo-1599566150163-29194dcaad36?w=80',
        'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=80'
    ];
    var DEMO_NAMES = ['Fan_01', 'River', 'Yuki', 'Alex', 'Mochi'];

    function registerAudienceUser(name) {
        if (!name || name === '系统') return;
        if (audienceRegistry[name]) return;
        var n = Object.keys(audienceRegistry).length;
        audienceRegistry[name] = { av: AV_POOL[n % AV_POOL.length] };
    }
    DM_SAMPLES.forEach(function (item) { registerAudienceUser(item.u); });
    DEMO_NAMES.forEach(function (name) { registerAudienceUser(name); });

    function isAdminName(name) {
        return admins.some(function (a) { return a.name === name; });
    }
    function findAudience(name) {
        name = String(name || '').trim();
        if (!name) return null;
        if (audienceRegistry[name]) return { name: name, av: audienceRegistry[name].av };
        var idx = DEMO_NAMES.indexOf(name);
        if (idx >= 0) {
            registerAudienceUser(name);
            return { name: name, av: audienceRegistry[name].av };
        }
        return null;
    }
    function updateAdminCap() {
        var cap = document.getElementById('lhAdminCap');
        if (cap) cap.textContent = admins.length + ' / ' + MAX_ADMINS;
    }
    function appointAdmin(name) {
        var info = findAudience(name);
        if (!info) {
            toast('未找到「' + name + '」· 请从列表选择或等待观众发言');
            return false;
        }
        if (isAdminName(info.name)) {
            toast(info.name + ' 已是房管');
            return false;
        }
        if (admins.length >= MAX_ADMINS) {
            toast('房管已满（最多 ' + MAX_ADMINS + ' 人）· 请先移除');
            return false;
        }
        admins.push({ name: info.name, av: info.av, role: ADMIN_ROLE_LABEL });
        toast('已任命 ' + info.name + ' 为房管');
        renderAdmins();
        renderAdminCandidates();
        return true;
    }

    function openSheet(id) {
        var el = document.getElementById(id);
        if (el) {
            el.classList.add('open');
            if (id === 'lhAdminSheet') {
                renderAdminCandidates();
                updateAdminCap();
            }
            if (id === 'lhCohostSheet' && window.H5LiveHostCohost && H5LiveHostCohost.syncToolbarState) {
                H5LiveHostCohost.syncToolbarState();
            }
        }
    }
    function closeSheet(id) {
        var el = document.getElementById(id);
        if (el) el.classList.remove('open');
    }
    document.querySelectorAll('[data-lh-sheet-close]').forEach(function (btn) {
        btn.addEventListener('click', function () {
            closeSheet(btn.getAttribute('data-lh-sheet-close'));
        });
    });
    ['lhChatSheet', 'lhCohostSheet', 'lhAdminSheet', 'lhShareSheet', 'lhMoreSheet', 'lhFanClubSheet'].forEach(function (id) {
        var ovl = document.getElementById(id);
        if (!ovl) return;
        ovl.addEventListener('click', function (e) {
            if (e.target === ovl) ovl.classList.remove('open');
        });
    });

    function toggleSwitch(btn, onChange) {
        if (!btn) return;
        btn.addEventListener('click', function () {
            var on = !btn.classList.contains('on');
            btn.classList.toggle('on', on);
            btn.textContent = on ? '开' : '关';
            btn.setAttribute('aria-pressed', on ? 'true' : 'false');
            if (onChange) onChange(on);
        });
    }

    toggleSwitch(document.getElementById('lhSwitchDanmaku'), function (on) {
        danmakuOn = on;
        if (danmaku) danmaku.style.opacity = on ? '1' : '0.2';
    });
    toggleSwitch(document.getElementById('lhSwitchGiftFloat'), function (on) {
        giftFloatOn = on;
        if (!on && giftFloat) giftFloat.innerHTML = '';
    });

    if (chatInner) {
        chatInner.addEventListener('click', function (e) {
            var line = e.target.closest('.chat-line');
            if (!line || line.classList.contains('is-system')) return;
            var act = e.target.closest('[data-act]');
            if (act) {
                var user = line.dataset.user;
                if (act.getAttribute('data-act') === 'del') {
                    line.remove();
                    toast('已删除该条');
                } else if (act.getAttribute('data-act') === 'kick') {
                    line.remove();
                    toast('已移出 ' + user);
                }
                return;
            }
            chatInner.querySelectorAll('.is-ops').forEach(function (el) {
                if (el !== line) el.classList.remove('is-ops');
            });
            line.classList.toggle('is-ops');
        });
    }
    var speakSeq = 0;
    document.getElementById('btnSimSpeak')?.addEventListener('click', function () {
        var demos = [
            ['Aria', '好'],
            ['Yuki', '可以点《Autumn Leaves》吗'],
            ['Owl', '灯牌粉来支持了，今晚音色太稳。'],
            ['Mint', '从推荐页划过来的，先听两首再决定要不要入团。'],
            ['BlockTrader', '刚入团。钢琴铺底很干净，希望能再来一首慢的，最好带一点即兴。'],
            ['Neo', '主播今晚状态很好，想听完整版《夜曲》或者把刚才那一段再走一遍，中间那段转调和弦特别抓耳，弹完方便的话在公屏回一句歌名。'],
            ['Sage', '想点两首：一首慢爵士给刚进来的人暖场，一首稍微快一点的即兴。如果时间够，最后再把《Autumn Leaves》走完整，副歌那句可以再拖一点，我们跟得上。']
        ];
        var d = demos[speakSeq % demos.length];
        speakSeq += 1;
        var item = { u: d[0], m: d[1], kind: 'chat' };
        pushDanmaku(item);
    });
    document.getElementById('btnSimChat')?.addEventListener('click', function () {
        var demos = [
            ['Mika', '主播今天状态太好了'],
            ['Ken', '可以唱一首慢歌吗'],
            ['Nova', '已打赏，求点名']
        ];
        var d = demos[Math.floor(Math.random() * demos.length)];
        pushDanmaku({ u: d[0], m: d[1], kind: 'danmu' });
    });

    function setMicApplyOnState(on, silent) {
        if (on && window.H5LiveHostCohost && H5LiveHostCohost.isCohostMode && H5LiveHostCohost.isCohostMode()) {
            toast('主播连麦进行中，不可与观众上麦同时开启');
            return;
        }
        micApplyOn = on;
        var sw = document.getElementById('lhSwitchMicApply');
        if (sw) {
            sw.classList.toggle('on', on);
            sw.textContent = on ? '开' : '关';
            sw.setAttribute('aria-pressed', on ? 'true' : 'false');
        }
        if (!on) {
            micQueue = [];
            if (!silent) toast('已关闭观众申请连麦');
        } else if (!silent) {
            toast('观众连麦已开启 · 有申请将弹出提示');
            closeSheet('lhCohostSheet');
        }
        updateMicLiveChrome();
        if (window.H5LiveHostCohost && H5LiveHostCohost.syncToolbarState) {
            H5LiveHostCohost.syncToolbarState();
        }
    }

    toggleSwitch(document.getElementById('lhSwitchMicApply'), function (on) {
        setMicApplyOnState(on, false);
    });

    function updateMicPendingBadge() {
        var badge = document.getElementById('lhMicPendingBadge');
        if (!badge) return;
        if (isLive && micApplyOn && micQueue.length) {
            badge.hidden = false;
            badge.textContent = micQueue.length > 9 ? '9+' : String(micQueue.length);
        } else {
            badge.hidden = true;
        }
    }

    function updateMicApplyBanner() {
        var banner = document.getElementById('lhMicApplyBanner');
        if (!banner) return;
        if (!isLive || !micApplyOn || !micQueue.length) {
            banner.hidden = true;
            delete banner.dataset.activeId;
            updateMicPendingBadge();
            return;
        }
        var item = micQueue[0];
        banner.hidden = false;
        banner.dataset.activeId = item.id;
        var avEl = document.getElementById('lhMicApplyAv');
        var nameEl = document.getElementById('lhMicApplyName');
        if (avEl) avEl.style.backgroundImage = "url('" + item.av + "')";
        if (nameEl) nameEl.textContent = item.name;
        var hint = document.getElementById('lhMicApplyQueueHint');
        if (hint) {
            if (micQueue.length > 1) {
                hint.hidden = false;
                hint.textContent = '还有 ' + (micQueue.length - 1) + ' 人排队';
            } else {
                hint.hidden = true;
                hint.textContent = '';
            }
        }
        updateMicPendingBadge();
    }

    function updateMicLiveChrome() {
        var slotsEl = document.getElementById('lhAudienceSlotsLive');
        var cohostBlock = window.H5LiveHostCohost && H5LiveHostCohost.isCohostMode && H5LiveHostCohost.isCohostMode();
        if (slotsEl) slotsEl.hidden = !isLive || !micApplyOn || cohostBlock;
        if (cohostBlock) {
            var banner = document.getElementById('lhMicApplyBanner');
            if (banner) banner.hidden = true;
        } else {
            updateMicApplyBanner();
        }
        renderAudienceSlots();
    }

    function renderAudienceSlots() {
        var wrap = document.getElementById('lhAudienceSlotsLive');
        if (!wrap) return;
        wrap.innerHTML = audienceSlots.map(function (user, idx) {
            if (user) {
                return '<div class="obs-audience-slot is-speaking" data-slot="' + idx + '">' +
                    '<div class="av-wrap">' +
                    '<div class="av" style="background-image:url(\'' + user.av + '\')"></div>' +
                    '<button type="button" class="lh-slot-kick" data-kick-slot="' + idx + '" aria-label="下麦 ' + user.name + '">' +
                    '<i class="fa-solid fa-xmark"></i></button></div>' +
                    '<span class="nm">' + user.name + '</span></div>';
            }
            return '<div class="obs-audience-slot empty" data-slot="' + idx + '">' +
                '<div class="av-wrap"><div class="av"><i class="fa-solid fa-plus"></i></div></div>' +
                '<span class="nm">空席</span></div>';
        }).join('');
        wrap.querySelectorAll('[data-kick-slot]').forEach(function (btn) {
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                var i = parseInt(btn.getAttribute('data-kick-slot'), 10);
                if (audienceSlots[i]) {
                    toast(audienceSlots[i].name + ' 已被下麦');
                    audienceSlots[i] = null;
                    updateMicLiveChrome();
                }
            });
        });
    }

    function firstEmptySlot() {
        for (var i = 0; i < audienceSlots.length; i++) {
            if (!audienceSlots[i]) return i;
        }
        return -1;
    }

    function acceptMicApply(id) {
        var item = micQueue.filter(function (q) { return q.id === id; })[0];
        if (!item) return;
        var slot = firstEmptySlot();
        if (slot < 0) {
            toast('席位已满，请先下麦或拒绝');
            return;
        }
        micQueue = micQueue.filter(function (q) { return q.id !== id; });
        audienceSlots[slot] = { name: item.name, av: item.av };
        toast('已同意 ' + item.name + ' 上麦');
        pushDanmaku({ u: '系统', m: item.name + ' 已连麦', sys: true });
        updateMicLiveChrome();
    }

    function rejectMicApply(id) {
        var item = micQueue.filter(function (q) { return q.id === id; })[0];
        micQueue = micQueue.filter(function (q) { return q.id !== id; });
        if (item) toast('已拒绝 ' + item.name + ' 的连麦申请');
        updateMicApplyBanner();
    }

    function addMicApply(name) {
        if (window.H5LiveHostCohost && H5LiveHostCohost.isCohostMode && H5LiveHostCohost.isCohostMode()) {
            toast('主播连麦进行中，不可接收观众上麦');
            return;
        }
        if (!micApplyOn) {
            toast('当前未开启观众连麦');
            return;
        }
        if (!isLive) {
            toast('请先开始直播');
            return;
        }
        micQueueId += 1;
        var applicant = name || DEMO_NAMES[micQueueId % DEMO_NAMES.length];
        registerAudienceUser(applicant);
        micQueue.push({
            id: 'q' + micQueueId,
            name: applicant,
            av: AV_POOL[micQueueId % AV_POOL.length],
            wait: '刚刚'
        });
        updateMicApplyBanner();
        toast(applicant + ' 申请连麦');
    }

    function renderAdminCandidates() {
        var list = document.getElementById('lhAdminCandidates');
        var input = document.getElementById('lhAdminSearch');
        if (!list) return;
        var q = input ? String(input.value || '').trim().toLowerCase() : '';
        var names = Object.keys(audienceRegistry).filter(function (name) {
            if (isAdminName(name)) return false;
            if (!q) return true;
            return name.toLowerCase().indexOf(q) >= 0;
        });
        names.sort();
        var atCap = admins.length >= MAX_ADMINS;
        if (!names.length) {
            list.innerHTML = '<li class="lh-admin-cand-empty">' +
                (q ? '没有匹配「' + q + '」的观众' : '暂无观众 · 弹幕互动后将出现在此') +
                '</li>';
            return;
        }
        list.innerHTML = names.slice(0, 12).map(function (name) {
            var av = audienceRegistry[name].av;
            return '<li class="lh-admin-candidate">' +
                '<div class="av" style="background-image:url(\'' + av + '\')"></div>' +
                '<div class="meta"><div class="n">' + name + '</div><div class="s">本场观众</div></div>' +
                '<button type="button" data-add-admin="' + name + '"' + (atCap ? ' disabled' : '') + '>任命</button></li>';
        }).join('');
        list.querySelectorAll('[data-add-admin]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                appointAdmin(btn.getAttribute('data-add-admin'));
            });
        });
    }

    function renderAdmins() {
        var list = document.getElementById('lhAdminList');
        if (!list) return;
        if (!admins.length) {
            list.innerHTML = '<li class="lh-admin-empty" style="justify-content:center;color:var(--text-tertiary)">暂无房管 · 请从上方添加</li>';
            updateAdminCap();
            syncAdminCompose();
            return;
        }
        list.innerHTML = admins.map(function (a, idx) {
            return '<li><div class="av" style="background-image:url(\'' + a.av + '\')"></div>' +
                '<div class="meta"><div class="n">' + a.name + '</div><div class="s">' + a.role + '</div></div>' +
                '<button type="button" data-rm-admin="' + idx + '" aria-label="移除房管 ' + a.name + '">移除</button></li>';
        }).join('');
        list.querySelectorAll('[data-rm-admin]').forEach(function (b) {
            b.addEventListener('click', function () {
                var i = parseInt(b.getAttribute('data-rm-admin'), 10);
                var removed = admins[i];
                if (!removed) return;
                admins.splice(i, 1);
                toast('已取消 ' + removed.name + ' 的房管身份');
                renderAdmins();
                renderAdminCandidates();
            });
        });
        updateAdminCap();
        syncAdminCompose();
    }

    function syncAdminCompose() {
        var empty = document.getElementById('lhAdminComposeEmpty');
        var row = document.getElementById('lhAdminComposeRow');
        var has = admins.length > 0;
        if (empty) empty.hidden = has;
        if (row) row.hidden = !has;
        var input = document.getElementById('lhAdminChatInput');
        if (input && has) input.placeholder = '以房管 ' + admins[0].name + ' 身份发言…';
    }

    function sendAdminChat() {
        var input = document.getElementById('lhAdminChatInput');
        var t = input ? String(input.value || '').trim() : '';
        if (!t) {
            toast('先输入内容');
            return;
        }
        if (!admins.length) {
            toast('请先任命房管后再发送文字发言');
            return;
        }
        if (input) input.value = '';
        appendPublicLine(admins[0].name, t, { kind: 'chat' });
        toast('房管 ' + admins[0].name + ' 发言已发送');
    }

    document.getElementById('lhAdminSearch')?.addEventListener('input', renderAdminCandidates);
    document.getElementById('lhAdminAddBtn')?.addEventListener('click', function () {
        var input = document.getElementById('lhAdminSearch');
        var name = input ? input.value.trim() : '';
        if (!name) {
            toast('请输入或选择观众昵称');
            return;
        }
        if (appointAdmin(name) && input) input.value = '';
    });
    document.getElementById('lhAdminSearch')?.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            document.getElementById('lhAdminAddBtn')?.click();
        }
    });

    updateMicLiveChrome();
    renderAdmins();
    renderAdminCandidates();
    var adminSend = document.getElementById('lhAdminChatSend');
    var adminInput = document.getElementById('lhAdminChatInput');
    if (adminSend) adminSend.addEventListener('click', sendAdminChat);
    if (adminInput) {
        adminInput.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                sendAdminChat();
            }
        });
    }

    document.getElementById('lhMicApplyAccept')?.addEventListener('click', function () {
        var banner = document.getElementById('lhMicApplyBanner');
        var id = banner && banner.dataset.activeId;
        if (id) acceptMicApply(id);
    });
    document.getElementById('lhMicApplyReject')?.addEventListener('click', function () {
        var banner = document.getElementById('lhMicApplyBanner');
        var id = banner && banner.dataset.activeId;
        if (id) rejectMicApply(id);
    });

    var shareInp = document.getElementById('lhShareLink');
    if (shareInp) {
        var slugPath = (session.creatorSlug || 'luna_web3').replace(/^@/, '').replace(/_/g, '-');
        shareInp.value = 'https://goodfans.app/live/' + slugPath;
    }

    document.getElementById('lhMicDemoApply')?.addEventListener('click', function () {
        if (!micApplyOn) {
            toast('请先开启「允许观众申请连麦」');
            return;
        }
        addMicApply();
        closeSheet('lhCohostSheet');
    });

    document.getElementById('lhShareCopy')?.addEventListener('click', function () {
        var inp = document.getElementById('lhShareLink');
        if (inp && navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(inp.value).then(function () { toast('链接已复制'); });
        } else {
            toast('链接已复制（演示）');
        }
    });

    document.querySelectorAll('[data-lh-more]').forEach(function (btn) {
        btn.addEventListener('click', function () {
            var action = btn.getAttribute('data-lh-more');
            closeSheet('lhMoreSheet');
            if (action === 'chat') openSheet('lhChatSheet');
            else if (action === 'cohost') openSheet('lhCohostSheet');
            else if (action === 'admin') openSheet('lhAdminSheet');
            else if (action === 'fanclub') {
                if (window.FLFanClub && FLFanClub.fillSessionJoins) FLFanClub.fillSessionJoins();
                if (window.FLFanClub && FLFanClub.fillHostDashboard) FLFanClub.fillHostDashboard();
                openSheet('lhFanClubSheet');
            }
            else if (action === 'share') openSheet('lhShareSheet');
            else if (action === 'sticker') {
                if (window.FLLiveStickers && FLLiveStickers.openEditor) FLLiveStickers.openEditor();
            }
        });
    });

    function goCreatorProfile() {
        if (!isLive) return;
        if (document.getElementById('lhStage') && document.getElementById('lhStage').classList.contains('ls-editing')) return;
        var back = 'live-host.html' + (skipPrep ? '?prep=0' : '');
        var slug = session.creatorSlug || 'luna_web3';
        location.href = 'creator-profile.html?u=' + encodeURIComponent(slug) +
            '&back=' + encodeURIComponent(back);
    }
    if (root) {
        root.addEventListener('click', goCreatorProfile);
        root.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                goCreatorProfile();
            }
        });
    }
    var origPushDanmaku = pushDanmaku;
    pushDanmaku = function (item) {
        if (!danmakuOn && !item.sys) return;
        registerAudienceUser(item.u);
        origPushDanmaku(item);
        if (document.getElementById('lhAdminSheet')?.classList.contains('open')) {
            renderAdminCandidates();
        }
    };

    var origShowGift = showGiftFloat;
    showGiftFloat = function (text) {
        if (!giftFloatOn) return;
        origShowGift(text);
    };

    document.getElementById('lhBtnEnd')?.addEventListener('click', function () {
        document.getElementById('lhEndOvl')?.classList.add('open');
    });

    document.getElementById('lhEndCancel')?.addEventListener('click', function () {
        document.getElementById('lhEndOvl')?.classList.remove('open');
    });

    document.getElementById('lhEndConfirm')?.addEventListener('click', function () {
        isLive = false;
        if (window.FL_LIVE_CATEGORY) window.FL_LIVE_CATEGORY.endLivePost();
        if (window.H5LiveHostCohost && H5LiveHostCohost.exitCohost) H5LiveHostCohost.exitCohost();
        if (micSimTimer) clearTimeout(micSimTimer);
        micQueue = [];
        updateMicLiveChrome();
        clearInterval(timerId);
        clearInterval(dmId);
        try { sessionStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
        document.getElementById('lhEndDur').textContent = formatDuration(elapsed);
        document.getElementById('lhEndViewers').textContent = viewers.toLocaleString();
        document.getElementById('lhEndGift').textContent = giftTotal.toFixed(1) + ' USDT';
        document.getElementById('lhEndOvl').classList.remove('open');
        document.getElementById('lhSummaryOvl')?.classList.add('open');
    });

    document.getElementById('lhSummaryDone')?.addEventListener('click', function () {
        location.href = 'create.html';
    });

    if (window.H5LiveHostCohost) {
        H5LiveHostCohost.init({
            toast: toast,
            myName: session.hostDisplay || 'Luna 🌙',
            getMicApplyOn: function () { return micApplyOn; },
            setMicApplyOn: setMicApplyOnState,
            getIsLive: function () { return isLive; },
            onCohostChange: function () { updateMicLiveChrome(); }
        });
    }
})();
