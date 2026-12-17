/**
 * 评论弹窗 · 父页内联注入后的初始化（关闭、输入区原型交互、权益场景）
 */
(function (global) {
    function bindDismiss(host) {
        if (!host) return;
        host.querySelectorAll('.cm-head .close, [data-fl-modal-dismiss]').forEach(function (el) {
            el.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                if (typeof global.FL_closeStandaloneModal === 'function') {
                    global.FL_closeStandaloneModal();
                }
            });
        });
    }

    function toast(msg) {
        var t = document.getElementById('flSidebarToast');
        if (!t) {
            t = document.createElement('div');
            t.id = 'flSidebarToast';
            t.style.cssText =
                'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:100070;' +
                'padding:10px 18px;border-radius:10px;background:rgba(16,18,30,0.96);' +
                'border:1px solid rgba(168,85,247,0.4);color:#fff;font-size:12px;font-weight:600;' +
                'box-shadow:0 12px 40px rgba(0,0,0,0.45);opacity:0;transition:opacity 0.2s;pointer-events:none;';
            document.body.appendChild(t);
        }
        t.textContent = msg;
        t.style.opacity = '1';
        clearTimeout(t._hideTimer);
        t._hideTimer = setTimeout(function () { t.style.opacity = '0'; }, 2200);
    }

    var AV = 'https://images.unsplash.com/';
    var LUNA = AV + 'photo-1494790108377-be9c29b29330?w=80';

    /** 首页帖子「富士山五合目」的评论楼层（与评论数、置顶语一致） */
    function homeThreads() {
        return [
            {
                id: 'cm-aria', name: 'Aria', av: AV + 'photo-1438761681033-6461ffad8d80?w=120', time: '18 分钟前',
                badges: [{ cls: 'sub', text: '订阅 6 个月' }, { cls: 'lv', text: 'LV 5' }],
                text: '这个角度的富士山真是绝了，能问下用的什么镜头吗？想求一份 RAW 文件参考一下色彩处理 🙏',
                likes: 124, liked: true,
                replies: [
                    { id: 'cm-aria-r1', name: 'Luna 🌙', av: LUNA, creator: true, to: 'Aria', time: '12 分钟前', likes: 36,
                        text: 'Sony A7R5 + 35mm GM，色彩用 Capture One Fuji 配方 ✨ RAW 已上传到本月订阅合辑哟～' },
                    { id: 'cm-aria-r2', name: 'Aria', av: AV + 'photo-1438761681033-6461ffad8d80?w=80', to: 'Luna 🌙', time: '8 分钟前', likes: 8,
                        text: '谢谢～去订阅看一下！' },
                    { id: 'cm-aria-r3', name: 'Mason', av: AV + 'photo-1463453091185-61582044d556?w=80', to: 'Aria', time: '5 分钟前', likes: 3,
                        text: '同款 35GM，这颗镜头拍风光真的稳' }
                ]
            },
            {
                id: 'cm-whalex', name: 'WhaleX', av: AV + 'photo-1500648767791-00dcc994a43e?w=120', time: '26 分钟前',
                badges: [{ cls: 'sub', text: '挚友订阅' }, { cls: 'lv', text: 'LV 9' }],
                text: '刚打赏了一波，画面太治愈了。期待下次去北海道也能看到你的作品 🎁',
                likes: 86, liked: true,
                extra: '<span class="gift-tag"><i class="fa-solid fa-gift" style="color: var(--warning-light)"></i> 已打赏 200 USDT</span>',
                replies: [
                    { id: 'cm-whalex-r1', name: 'Luna 🌙', av: LUNA, creator: true, to: 'WhaleX', time: '20 分钟前', likes: 14,
                        text: '谢谢支持 🎁 北海道之行已经在计划里啦～' }
                ]
            },
            {
                id: 'cm-echo', name: 'Echo', av: AV + 'photo-1517841905240-472988babdf9?w=120', time: '42 分钟前',
                badges: [{ cls: 'lv', text: 'LV 4' }], text: '下次约咖啡馆现场？我也是富士山控～', likes: 42, replies: []
            },
            {
                id: 'cm-luna-self', name: 'Luna 🌙', av: LUNA.replace('w=80', 'w=120'), creator: true, self: true, time: '48 分钟前',
                text: '凌晨的风真的刺骨，但看到云海破晓那一刻一切都值了！大家记得多穿点～', likes: 12, replies: []
            },
            {
                id: 'cm-maya', name: 'Maya', av: AV + 'photo-1502685104226-ee32379fefbe?w=120', time: '1 小时前',
                badges: [{ cls: 'lv', text: 'LV 6' }],
                text: '分享一下五合目附近的咖啡馆图鉴，凌晨等日出真的太冷了，喝到温热的拿铁那一刻整个人都被治愈了 ☕',
                likes: 38,
                replies: [
                    { id: 'cm-maya-r1', name: 'Echo', av: AV + 'photo-1517841905240-472988babdf9?w=80', to: 'Maya', time: '50 分钟前', likes: 4,
                        text: '求店名！下次也去' },
                    { id: 'cm-maya-r2', name: 'Luna 🌙', av: LUNA, creator: true, to: 'Maya', time: '45 分钟前', likes: 9,
                        text: '就是山小屋旁边那家，凌晨 3 点就开门 ☕' }
                ]
            },
            {
                id: 'cm-mason', name: 'Mason', av: AV + 'photo-1463453091185-61582044d556?w=120', time: '2 小时前',
                badges: [{ cls: 'lv', text: 'LV 7' }], text: '第三张构图绝了！前景的小树枝带出空间感，云层叠染太美。', likes: 28, replies: []
            },
            {
                id: 'cm-neo', name: 'NeoMaster', av: AV + 'photo-1599566150163-29194dcaad36?w=120', time: '3 小时前',
                badges: [{ cls: 'lv', text: 'LV 6' }], text: '已经订阅 + 关注，下次出片必看 ❤️', likes: 18, replies: []
            }
        ];
    }

    function bindThread(host, pageUrl) {
        var list = host.querySelector('.cm-body');
        var input = host.querySelector('.cm-input-bar input');
        var send = host.querySelector('.cm-input-bar .send');
        var cnt = host.querySelector('.cm-head .cnt');
        if (!list || !global.FL_CommentThread) return;
        var ct = global.FL_CommentThread.attach({
            list: list,
            input: input,
            send: send,
            barHost: host.querySelector('.cm-input-wrap'),
            toast: toast,
            onCount: function (d) {
                if (cnt) cnt.textContent = String((parseInt(cnt.textContent, 10) || 0) + d);
            },
            onRender: function () {
                if (global.MallBenefitsScenes && global.MallBenefitsScenes.applyCommentHighlightScene) {
                    global.MallBenefitsScenes.applyCommentHighlightScene();
                }
            }
        });
        if (ct) ct.load('comment-modal:' + String(pageUrl || '').split('?')[0], homeThreads);
        host.querySelectorAll('.cm-emoji-bar .em').forEach(function (em) {
            em.addEventListener('click', function () {
                if (!input) return;
                var ch = (em.textContent || '').trim();
                if (!ch || ch.indexOf('+') >= 0) return;
                input.value += ch;
                input.focus();
            });
        });
    }

    function applyBenefitScene(pageUrl) {
        var qs = pageUrl && pageUrl.indexOf('?') >= 0 ? pageUrl.split('?')[1] : '';
        var scene = new URLSearchParams(qs).get('benefitScene');
        if (!scene || !global.MallBenefitsScenes) return;
        if (global.MallVouchersStore && global.MallVouchersStore.ensureDemoScene) {
            global.MallVouchersStore.ensureDemoScene(scene);
        }
        if (global.MallBenefitsScenes.applyCommentHighlightScene) {
            global.MallBenefitsScenes.applyCommentHighlightScene();
        }
    }

    function init(host, pageUrl) {
        if (!host) return;
        bindDismiss(host);
        bindThread(host, pageUrl);
        applyBenefitScene(pageUrl);
    }

    global.FLCommentModalInline = { init: init };
})(typeof window !== 'undefined' ? window : this);
