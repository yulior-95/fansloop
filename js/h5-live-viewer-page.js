(function () {
    var params = new URLSearchParams(location.search);
    var host = params.get('host') || 'luna';
    var creator = params.get('creator') ? decodeURIComponent(params.get('creator')) : 'Luna 🌙';
    var nav = params.get('nav') || 'home';

    var PRESETS = {
        luna: {
            name: 'Luna 🌙',
            title: '爵士夜即兴 · 手机开播',
            av: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=160',
            bg: 'https://images.unsplash.com/photo-1516280440614-37939bbacd81?w=1200&q=80'
        },
        yeyu: {
            name: '夜雨听弦',
            title: '深夜电台 · 即兴钢琴',
            av: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=160',
            bg: 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=1200&q=80'
        },
        coffee: {
            name: '咖啡店主',
            title: '早晨手冲直播',
            av: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=160',
            bg: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1200&q=80'
        }
    };

    var cfg = PRESETS[host] || PRESETS.luna;
    if (window.FLFanClubStore) FLFanClubStore.setContextHost(host);
    if (window.FLFanClub && FLFanClub.startPrivilegeExamples) {
        setTimeout(function () { FLFanClub.startPrivilegeExamples(); }, 400);
    }
    if (creator && creator !== cfg.name) cfg = Object.assign({}, cfg, { name: creator });

    function toast(msg) {
        if (window.DigitalH5Nav && window.DigitalH5Nav.toast) window.DigitalH5Nav.toast(msg);
    }

    var video = document.getElementById('lvVideo');
    if (video) video.style.backgroundImage = "url('" + cfg.bg + "')";

    var nameEl = document.getElementById('lvHostName');
    var titleEl = document.getElementById('lvLiveTitle');
    var avEl = document.getElementById('lvHostAv');
    if (nameEl) nameEl.textContent = cfg.name;
    if (titleEl) titleEl.textContent = cfg.title;
    if (avEl) avEl.style.backgroundImage = "url('" + cfg.av + "')";

    var back = document.getElementById('lvBack');
    if (back) {
        back.addEventListener('click', function () {
            if (nav === 'home') location.href = 'home.html';
            else if (nav === 'subs') location.href = 'subscriptions.html';
            else location.href = 'home.html';
        });
    }

    var chat = document.getElementById('lvChat');
    var seeds = [
        { sys: true, text: '欢迎进入直播间，请文明发言' },
        { user: 'Mason', text: '欢迎来到直播间，点歌走弹幕～' },
        { user: 'Fan_01', text: '来了来了！' },
        { user: 'Mila', text: '声音好治愈 🎹' }
    ];
    function pushLine(item, animate) {
        if (!chat) return;
        var div = document.createElement('div');
        div.className = 'line' + (item.sys ? ' sys' : '') + (animate ? ' in' : '');
        var badge = '';
        var lv = item.levelObj;
        if (!lv && !item.sys && (item.user === '我' || item.user === '你') && window.FLFanClub && FLFanClub.snap && FLFanClub.snap().level) {
            lv = FLFanClub.snap().level;
        }
        if (lv && window.FLFanClub) badge = FLFanClub.lightboardHtml(lv);
        div.innerHTML = item.sys ? item.text : badge + '<b>' + item.user + '</b> ' + item.text;
        chat.appendChild(div);
        while (chat.children.length > 36) chat.removeChild(chat.firstChild);
        chat.scrollTop = chat.scrollHeight;
    }
    seeds.forEach(function (s) { pushLine(s, false); });

    var fakeUsers = [
        { name: 'Mila', lv: 2 }, { name: 'NeoMaster', lv: 8 }, { name: 'Aria', lv: 5 },
        { name: 'Echo', lv: 1 }, { name: 'Maya', lv: 4 }, { name: 'WhaleX', lv: 10 },
        { name: 'Fan_88', lv: 3 }, { name: '星河', lv: 7 }, { name: 'Vivi', lv: 6 }, { name: '可可', lv: 9 }
    ];
    var samples = ['666', '主播加油', '这段太好听了', '求 Encore', '来了来了', '好听！', '爱了爱了', '再来一段'];
    var gifts = ['玫瑰 ×1', '钻石 ×1', '火箭 ×1', '小心心 ×9'];
    function tickFakeChat() {
        if (document.visibilityState === 'hidden') {
            setTimeout(tickFakeChat, 1200);
            return;
        }
        var user = fakeUsers[Math.floor(Math.random() * fakeUsers.length)];
        var lv = window.FLFanClub && FLFanClub.levelByNumber ? FLFanClub.levelByNumber(user.lv) : null;
        var roll = Math.random();
        if (roll < 0.12) {
            pushLine({ sys: true, text: user.name + ' 进入直播间' }, true);
        } else if (roll < 0.3) {
            if (window.FLFanClub && FLFanClub.pushGiftBanner) {
                FLFanClub.pushGiftBanner({
                    name: user.name,
                    gift: gifts[Math.floor(Math.random() * gifts.length)],
                    levelObj: lv
                });
            }
        } else {
            pushLine({ user: user.name, text: samples[Math.floor(Math.random() * samples.length)], levelObj: lv }, true);
        }
        var burst = Math.random() < 0.22;
        setTimeout(tickFakeChat, burst ? (160 + Math.random() * 220) : (520 + Math.random() * 1100));
    }
    setTimeout(tickFakeChat, 380);

    var input = document.getElementById('lvChatInput');
    var danmuLayer = document.getElementById('lvDanmuLayer');
    function pushDanmu(text) {
        if (!danmuLayer) return;
        var line = document.createElement('span');
        line.className = 'dm-line';
        line.style.top = (8 + Math.random() * 70) + '%';
        line.textContent = text;
        danmuLayer.appendChild(line);
        if (window.FLFanClub && FLFanClub.applyDanmuStyle && String(text).indexOf('我') === 0) {
            FLFanClub.applyDanmuStyle(line, '我');
        }
        setTimeout(function () { if (line.parentNode) line.parentNode.removeChild(line); }, 7200);
    }
    function sendChat() {
        var t = (input && input.value || '').trim();
        if (!t) {
            toast('先说点什么再发送');
            if (input) input.focus();
            return;
        }
        if (window.FLFanClub && FLFanClub.guardSpeak && !FLFanClub.guardSpeak()) return;
        if (window.FLLiveSendMode && FLLiveSendMode.isDanmu()) {
            pushDanmu('我：' + t);
            toast('弹幕已发送');
            if (window.FLFanClub) FLFanClub.notifyDanmu();
        } else {
            pushLine({ user: '我', text: t });
            if (window.FLFanClub) FLFanClub.notifyChat();
        }
        if (input) input.value = '';
    }
    if (input) {
        input.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') { e.preventDefault(); sendChat(); }
        });
    }
    var sendBtn = document.getElementById('lvBtnSend');
    if (sendBtn) sendBtn.addEventListener('click', sendChat);
    if (window.FLLiveSendMode) FLLiveSendMode.bind(document);

    document.getElementById('lvBtnMicApply')?.addEventListener('click', function () {
        toast('已提交上麦申请，等待主播同意（演示）');
    });
    document.getElementById('lvBtnGift')?.addEventListener('click', function () {
        toast('打开礼物面板 · USDT 打赏（演示）');
        if (window.FLFanClub) {
            var meLv = FLFanClub.snap && FLFanClub.snap() ? FLFanClub.snap().level : null;
            if (FLFanClub.pushGiftBanner) FLFanClub.pushGiftBanner({ name: '我', gift: '钻石', levelObj: meLv });
            FLFanClub.notifyGift(6, '钻石');
            if (window.FLLiveStickers && FLLiveStickers.notifyGift) FLLiveStickers.notifyGift('钻石');
        }
    });
    document.getElementById('lvBtnShare')?.addEventListener('click', function () {
        toast('直播链接已复制（演示）');
        if (window.FLFanClub) FLFanClub.notifyShare();
    });

    var follow = document.getElementById('lvBtnFollow');
    if (follow) {
        follow.addEventListener('click', function () {
            var on = follow.classList.toggle('on');
            follow.textContent = on ? '已关注' : '关注';
            toast(on ? '已关注 ' + cfg.name : '已取消关注');
        });
    }
})();
