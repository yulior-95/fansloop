/**
 * 我的主页 ·「付费内容」「喜欢」「收藏」卡片点进帖子详情（两端共用）。
 *
 * 线上做法：Web 收藏、H5 三个页签都按内容 id 进帖子详情 /content/{id}（直播进直播间）。
 * 原型对应：
 *   Web → proto-discover-detail-image.html / proto-discover-detail-video.html（按地址参数显示所点帖子）
 *   H5  → content-detail.html（详情数据放 sessionStorage gf_content_detail，与创作者主页进详情同一做法）
 * 返回带回原页签：Web profile.html?pane=xxx，H5 profile.html?tab=xxx。
 *
 * 卡片按封面图片 id 对上下面的演示数据；两端三个页签用同一批图片，标题、作者、计数一致。
 * FL_PROFILE_TILES.mount({ layout: 'web' | 'h5' })
 */
(function (global) {
    var U = 'https://images.unsplash.com/';
    var LUNA = { author: 'Luna 🌙', slug: '', av: 'photo-1494790108377-be9c29b29330', role: '创作者' };
    var LENS = { author: 'Lens 旅记', slug: 'lens_travel', av: 'photo-1438761681033-6461ffad8d80', role: '旅行摄影师' };
    var SEA = { author: '海风日记', slug: 'sea_breeze', av: 'photo-1517841905240-472988babdf9', role: '创作者' };
    var RUN = { author: '东京夜跑团', slug: 'tokyo_run', av: 'photo-1529156069898-49953e39b3ac', role: '创作者' };
    var SILVER = { author: '银盐时代', slug: 'silver_salt', av: 'photo-1544005313-94ddf0286df2', role: '胶片摄影师' };
    var SOUND = { author: '声音之外', slug: 'beyond_sound', av: 'photo-1506794778202-cad84cf45f1d', role: '创作者' };
    var SHANYE = { author: '山野食光', slug: 'shanye_food', av: 'photo-1487412720507-e7ab37603c6f', role: '创作者' };

    function post(cover, title, who, type, likes, comments) {
        return { cover: cover, title: title, who: who, type: type, likes: likes, comments: comments };
    }

    var DATA = {
        /* 我自己的付费作品，与「作品」里同名卡片一致 */
        paid: [
            post('photo-1502602898657-3e91760cbb34', '巴黎铁塔黄昏 · 付费专栏', LUNA, 'image', '986', '148'),
            post('photo-1542435503-956c469947f6', '胶原波海边人像 · 商业样片', LUNA, 'image', '968', '124'),
            post('photo-1502685104226-ee32379fefbe', '高原湖泊倒影 · 风光合集', LUNA, 'image', '1.1k', '86'),
            post('photo-1490806843957-31f4c9a91c65', '富士山晨雾 · 付费原片', LUNA, 'image', '2.4k', '312')
        ],
        likes: [
            post('photo-1469474968028-56623f02e42e', '雪山湖畔的清晨', LENS, 'image', '3.2k', '214'),
            post('photo-1441974231531-c6227db76b6e', '森林里的光 · 延时', SEA, 'video', '2.6k', '158'),
            post('photo-1472214103451-9374bd1c798e', '夏日草原 · 航拍', LENS, 'image', '1.9k', '97'),
            post('photo-1426604966848-d7adac402bff', '峡谷徒步 Vlog', RUN, 'video', '1.4k', '88'),
            post('photo-1454496522488-7a8e488e8606', '银盐胶片里的山', SILVER, 'image', '980', '64'),
            post('photo-1433086966358-54859d0ed716', '瀑布声音采样', SOUND, 'video', '1.1k', '72')
        ],
        bookmarks: [
            post('photo-1519681393784-d120267933ba', '星空下的雪山营地', LENS, 'image', '4.1k', '302'),
            post('photo-1493246507139-91e8fad9978e', '山间小屋 · 慢生活', SHANYE, 'image', '2.2k', '131'),
            post('photo-1464822759023-fed622ff2c3b', '冰川徒步 · 纪录短片', SEA, 'video', '1.7k', '119')
        ]
    };

    function photoId(src) {
        var m = String(src || '').match(/(photo-[0-9a-z-]+)/i);
        return m ? m[1] : '';
    }

    function find(pane, src) {
        var id = photoId(src);
        return (DATA[pane] || []).filter(function (p) { return p.cover === id; })[0] || null;
    }

    function webUrl(pane, p) {
        var q = new URLSearchParams();
        q.set('from', 'profile.html?pane=' + pane);
        q.set('title', p.title);
        q.set('cover', U + p.cover + '?w=1600&q=85');
        q.set('author', p.who.author);
        q.set('av', U + p.who.av + '?w=200');
        q.set('role', p.who.role);
        q.set('likes', p.likes);
        q.set('comments', p.comments);
        return (p.type === 'video' ? 'proto-discover-detail-video.html' : 'proto-discover-detail-image.html') + '?' + q.toString();
    }

    function openH5(pane, p) {
        try {
            global.sessionStorage.setItem('gf_content_detail', JSON.stringify({
                title: p.title,
                author: p.who.author,
                authorAv: U + p.who.av + '?w=120',
                image: U + p.cover + '?w=900&q=85',
                likes: p.likes,
                comments: p.comments,
                desc: p.title,
                type: p.type
            }));
        } catch (e) { /* ignore */ }
        global.location.href = 'content-detail.html?from=' + encodeURIComponent('profile.html?tab=' + pane) +
            (p.type === 'video' ? '&type=video' : '');
    }

    function bind(el, pane, p, layout) {
        el.setAttribute('role', 'link');
        el.setAttribute('tabindex', '0');
        el.setAttribute('aria-label', p.title + ' · ' + p.who.author);
        el.removeAttribute('data-go');
        function go(e) {
            if (e) { e.preventDefault(); e.stopPropagation(); }
            if (layout === 'h5') openH5(pane, p);
            else global.location.href = webUrl(pane, p);
        }
        el.addEventListener('click', go);
        el.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') go(e);
        });
    }

    function mount(opts) {
        var layout = (opts && opts.layout) || 'web';
        Object.keys(DATA).forEach(function (pane) {
            var tiles = layout === 'h5'
                ? document.querySelectorAll('.pf-tab-pane[data-pane="' + pane + '"] .item')
                : document.querySelectorAll('#pane-' + pane + ' .post-tile');
            tiles.forEach(function (el) {
                var img = el.querySelector('img');
                var src = img ? img.getAttribute('src') : el.style.backgroundImage;
                var p = find(pane, src);
                if (p) bind(el, pane, p, layout);
            });
        });
    }

    global.FL_PROFILE_TILES = { mount: mount, data: DATA };
})(window);
