/**
 * H5 话题详情 · 帖子行内互动（赞 / 藏 / 打赏·送礼）；点帖子或评论进帖子详情（照线上）
 */
(function (global) {
    function toast(msg) {
        if (global.DigitalH5Nav && typeof global.DigitalH5Nav.toast === 'function') {
            global.DigitalH5Nav.toast(msg);
        }
    }

    function creatorFromPost(article) {
        if (!article) return { name: '创作者', avatar: '' };
        var nm = article.querySelector('.head .nm');
        var av = article.querySelector('.head .av');
        var name = nm ? (nm.textContent || '').trim() : '创作者';
        var avatar = '';
        if (av && av.style && av.style.backgroundImage) {
            var m = av.style.backgroundImage.match(/url\(["']?([^"')]+)/);
            if (m && m[1]) avatar = m[1];
        }
        return { name: name, avatar: avatar };
    }

    function plainText(article) {
        var el = article && article.querySelector('.text');
        if (!el) return '';
        var clone = el.cloneNode(true);
        clone.querySelectorAll('.tag').forEach(function (t) { t.remove(); });
        return (clone.textContent || '').replace(/\s+/g, ' ').trim();
    }

    function countOf(article, iconClass) {
        var icon = article.querySelector('.h5-td-actions-row .' + iconClass);
        return icon && icon.parentElement ? (icon.parentElement.textContent || '').trim() : '';
    }

    /**
     * 照线上：话题页点帖子或评论进帖子详情，评论在详情页里。
     * 图文 → content-detail.html（帖子信息放 sessionStorage gf_content_detail，与创作者主页同一做法）；
     * 视频 → video-detail.html；直播 → 直播间。
     */
    function openDetail(article) {
        if (!article) return;
        // 敏感遮罩还在时先解除遮罩，不直接进详情
        var mask = article.querySelector('.fl-rv-mask');
        if (mask) { mask.click(); return; }
        if (article.querySelector('.h5-td-media--live')) {
            global.location.href = 'live-detail.html';
            return;
        }
        var text = plainText(article);
        var title = text.length > 40 ? text.slice(0, 40) + '…' : text;
        if (article.querySelector('.h5-td-media--video')) {
            global.location.href = 'video-detail.html?from=topic-detail.html&title=' + encodeURIComponent(title);
            return;
        }
        var creator = creatorFromPost(article);
        var img = article.querySelector('.h5-td-media img');
        try {
            global.sessionStorage.setItem('gf_content_detail', JSON.stringify({
                title: title,
                desc: text,
                author: creator.name,
                authorAv: creator.avatar,
                image: img ? img.getAttribute('src').replace(/\?.*$/, '') + '?w=1200&q=80' : '',
                likes: countOf(article, 'fa-heart'),
                comments: countOf(article, 'fa-comment').replace(/[^\d]/g, '')
            }));
        } catch (e) { /* ignore */ }
        global.location.href = 'content-detail.html?from=topic-detail.html';
    }

    function bindCardOpen() {
        var root = document.getElementById('h5TdTabPanels');
        if (!root) return;
        root.addEventListener('click', function (e) {
            var article = e.target.closest('.h5-td-post');
            if (!article || !root.contains(article)) return;
            if (e.target.closest('.h5-td-actions-row, video, .tag, a, button, .h5-td-media--live')) return;
            openDetail(article);
        });
    }

    function bindActions(tipApi) {
        var root = document.getElementById('tdTabPanels') || document.getElementById('h5TdTabPanels') || document;
        root.addEventListener('click', function (e) {
            if (e.target.closest('[data-h5-topic-share]')) return;
            var span = e.target.closest('.h5-td-actions-row span');
            if (!span) return;
            var icon = span.querySelector('i');
            if (!icon) return;
            e.preventDefault();
            e.stopPropagation();

            var article = span.closest('.h5-td-post');

            if (icon.classList.contains('fa-gift') || /打赏|送礼/.test(span.textContent || '')) {
                if (tipApi && typeof tipApi.open === 'function') {
                    var c = creatorFromPost(article);
                    tipApi.open({ name: c.name, avatar: c.avatar });
                } else {
                    toast('打赏功能暂不可用');
                }
                return;
            }

            if (icon.classList.contains('fa-heart')) {
                var liked = span.classList.toggle('liked');
                icon.className = liked ? 'fa-solid fa-heart' : 'fa-regular fa-heart';
                if (liked) icon.style.color = '#ff3b5c';
                else icon.style.color = '';
                toast(liked ? '点赞成功' : '已取消点赞');
                return;
            }

            if (icon.classList.contains('fa-comment')) {
                openDetail(article);
                return;
            }

            if (icon.classList.contains('fa-bookmark')) {
                var saved = span.classList.toggle('saved');
                icon.className = saved ? 'fa-solid fa-bookmark' : 'fa-regular fa-bookmark';
                toast(saved ? '收藏成功' : '已取消收藏');
            }
        }, true);
    }

    function bind() {
        bindCardOpen();
        var tipApi = null;
        if (global.H5TipSheet && typeof global.H5TipSheet.init === 'function') {
            tipApi = global.H5TipSheet.init({
                overlayId: 'tdShareOverlay',
                sheetId: 'tdTipSheet',
                nameId: 'tdTipTargetName',
                avId: 'tdTipTargetAv',
                balanceId: 'tdTipBalance',
                gridId: 'tdTipGrid',
                sendId: 'tdTipSendBtn'
            });
            if (tipApi && typeof tipApi.open === 'function') {
                var baseOpen = tipApi.open;
                tipApi.open = function (cfg) {
                    ['tdShareSheet', 'tdShareDmSheet', 'tdShareGroupSheet'].forEach(function (id) {
                        var el = document.getElementById(id);
                        if (el) el.classList.remove('show');
                    });
                    baseOpen(cfg);
                };
            }
        }
        bindActions(tipApi);
        document.querySelectorAll('.h5-td-actions-row span').forEach(function (span) {
            if (!span.hasAttribute('data-h5-topic-share') && span.querySelector('i')) {
                span.setAttribute('role', 'button');
                span.setAttribute('tabindex', '0');
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bind);
    } else {
        bind();
    }
})(typeof window !== 'undefined' ? window : this);
