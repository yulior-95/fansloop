/**
 * 评论楼层（Web / H5 共用）
 * —— 一级评论 + 回复（两层：回复某条回复时也挂在一级评论下，正文带 @对方）
 * —— 每条一级评论默认露出前 2 条回复，其余「展开 N 条回复」/「收起回复」
 * —— 点任意评论或回复的「回复」→ 输入框上方出现「回复 @某人」提示条（可取消），发送后回复落到该楼层
 * —— 未进入回复状态时，发送 = 对帖子发一级评论
 *
 * 用法：
 *   var ct = FL_CommentThread.attach({ list, input, send, barHost, me, toast, onCount });
 *   ct.load('post-key', function () { return FL_CommentThread.demo({ author: 'Luna 🌙' }); });
 *   ct.setReadOnly(true);  // 只读（如已下架作品）：能看评论、展开回复，不能评论、回复、点赞
 * 同一 key 的楼层数据在本页内存中保留（关掉再打开评论仍在），不落 localStorage。
 */
(function (global) {
    var DEFAULT_ME = { name: 'Luna 🌙', av: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80' };
    var VISIBLE_REPLIES = 2;
    var cache = {};
    var seq = 0;

    function uid(prefix) {
        seq += 1;
        return (prefix || 'c') + '-' + Date.now().toString(36) + '-' + seq;
    }

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function img(id, w) {
        if (!id) return '';
        if (/^https?:/.test(id)) return id;
        return 'https://images.unsplash.com/' + id + '?w=' + (w || 80);
    }

    function fmt(n) {
        n = Number(n) || 0;
        if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + 'w';
        if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
        return String(n);
    }

    var FANS = [
        { name: 'Aria', av: img('photo-1438761681033-6461ffad8d80'), text: '这个角度太绝了！能出一期后期教程吗？', time: '18 分钟前', likes: 124 },
        { name: 'Neo', av: img('photo-1599566150163-29194dcaad36'), text: '已收藏，期待下一组 🙌', time: '32 分钟前', likes: 46 },
        { name: 'BlockTrader', av: img('photo-1535713875002-d1d0cf377fde'), text: '画面太美了，打赏支持！', time: '1 小时前', likes: 21 },
        { name: 'Echo', av: img('photo-1517841905240-472988babdf9'), text: '下次约现场？我也想去这里拍～', time: '2 小时前', likes: 8 }
    ];
    var MIA = { name: 'Mia', av: img('photo-1544005313-94ddf0286df2') };

    /**
     * 通用演示楼层：前两条一级评论带回复（含作者回复、回复的回复、折叠回复）
     * opts.author / opts.authorAv：帖子作者；opts.comments：可选，自带一级评论 [{name, av, text, time}]
     */
    function demo(opts) {
        opts = opts || {};
        var author = opts.author || 'Luna 🌙';
        var authorAv = opts.authorAv || DEFAULT_ME.av;
        var base = (opts.comments && opts.comments.length ? opts.comments : FANS).map(function (c, i) {
            return {
                id: uid('c'),
                name: c.name || c.user || '用户',
                av: c.av || c.avatar || FANS[i % FANS.length].av,
                text: c.text || '',
                time: c.time || FANS[i % FANS.length].time,
                likes: c.likes != null ? c.likes : Math.max(3, 60 - i * 17),
                replies: []
            };
        });
        if (base[0]) {
            base[0].replies = [
                { id: uid('r'), name: author, av: authorAv, creator: true, to: base[0].name, text: '谢谢喜欢～下一组已经在准备了，敬请期待 ✨', time: '12 分钟前', likes: 36 },
                { id: uid('r'), name: base[0].name, av: base[0].av, to: author, text: '太好了，已经开了更新提醒！', time: '8 分钟前', likes: 8 },
                { id: uid('r'), name: MIA.name, av: MIA.av, to: base[0].name, text: '同蹲，一起等更新 🙌', time: '5 分钟前', likes: 2 }
            ];
        }
        if (base[1]) {
            base[1].replies = [
                { id: uid('r'), name: author, av: authorAv, creator: true, to: base[1].name, text: '感谢支持 ❤️', time: '20 分钟前', likes: 12 }
            ];
        }
        return base;
    }

    function likeHtml(item) {
        return '<span data-ct-act="like" class="' + (item.liked ? 'liked' : '') + '" role="button" tabindex="0" aria-label="点赞">' +
            '<i class="' + (item.liked ? 'fa-solid' : 'fa-regular') + ' fa-heart"></i>' +
            (item.likes ? ' ' + fmt(item.likes) : '') + '</span>';
    }

    function textHtml(item) {
        return (item.to ? '<span class="at">@' + esc(item.to) + '</span> ' : '') + esc(item.text);
    }

    function headHtml(item, isReply) {
        var badges = '';
        if (item.creator) badges += '<span class="badge creator">作者</span>';
        if (!isReply && item.badges) {
            badges += item.badges.map(function (b) {
                return '<span class="badge ' + esc(b.cls || 'lv') + '">' + esc(b.text) + '</span>';
            }).join('');
        }
        return '<div class="head"><span class="nm' + (item.creator ? ' creator' : '') + '">' + esc(item.name) + '</span>' +
            badges + '<span class="time">' + esc(item.time || '刚刚') + '</span></div>';
    }

    function replyHtml(t, r, folded) {
        return '<div class="reply" data-ct-id="' + esc(r.id) + '"' + (folded ? ' hidden' : '') + (r.self ? ' data-mb-self-comment="1"' : '') + '>' +
            '<div class="av" style="background-image:url(\'' + esc(r.av) + '\')"></div>' +
            '<div class="body">' + headHtml(r, true) +
            '<div class="text">' + textHtml(r) + '</div>' +
            '<div class="actions">' + likeHtml(r) +
            '<span data-ct-act="reply" role="button" tabindex="0">回复</span></div></div></div>';
    }

    function threadHtml(t) {
        var n = t.replies ? t.replies.length : 0;
        var folded = Math.max(0, n - VISIBLE_REPLIES);
        var replies = '';
        if (n) {
            replies = '<div class="replies">' + t.replies.map(function (r, i) {
                return replyHtml(t, r, !t._open && i >= VISIBLE_REPLIES);
            }).join('');
            if (folded) {
                replies += '<div class="more-replies" data-ct-act="more" role="button" tabindex="0">' +
                    (t._open ? '收起回复 <i class="fa-solid fa-chevron-up"></i>' : '展开 ' + folded + ' 条回复 <i class="fa-solid fa-chevron-down"></i>') +
                    '</div>';
            }
            replies += '</div>';
        }
        return '<div class="comment" data-ct-id="' + esc(t.id) + '"' + (t.self ? ' data-mb-self-comment="1"' : '') + '>' +
            '<div class="av" style="background-image:url(\'' + esc(t.av) + '\')"></div>' +
            '<div class="body">' + headHtml(t, false) +
            '<div class="text">' + textHtml(t) + '</div>' +
            '<div class="actions">' + likeHtml(t) +
            '<span data-ct-act="reply" role="button" tabindex="0"><i class="fa-regular fa-comment"></i> 回复' + (n ? ' (' + n + ')' : '') + '</span>' +
            (t.extra || '') + '</div>' +
            replies + '</div></div>';
    }

    function attach(opts) {
        var list = opts.list;
        if (!list) return null;
        if (list._flCommentThread) return list._flCommentThread;

        var input = opts.input;
        var send = opts.send;
        var me = opts.me || DEFAULT_ME;
        var toast = opts.toast || function () {};
        var onCount = opts.onCount || function () {};
        var emptyText = opts.emptyText || '还没有评论，来说两句吧';
        var threads = [];
        var target = null; /* { threadId, itemId, name } */
        var readOnly = false;
        var placeholder = input ? input.getAttribute('placeholder') || '说点什么…' : '';

        list.classList.add('fl-ct');

        var bar = null;
        var barHost = opts.barHost || (input && input.parentNode);
        if (barHost) {
            bar = document.createElement('div');
            bar.className = 'fl-ct-replybar';
            bar.hidden = true;
            bar.innerHTML = '<span class="lb">回复 <b></b></span>' +
                '<button type="button" class="x" aria-label="取消回复"><i class="fa-solid fa-xmark"></i></button>';
            barHost.insertBefore(bar, barHost.firstChild);
            if (!opts.barHost) barHost.classList.add('fl-ct-compose');
            bar.querySelector('.x').addEventListener('click', function () {
                clearTarget();
                if (input) input.focus({ preventScroll: true });
            });
        }

        function findThread(id) {
            for (var i = 0; i < threads.length; i++) if (threads[i].id === id) return threads[i];
            return null;
        }

        function findItem(id) {
            for (var i = 0; i < threads.length; i++) {
                var t = threads[i];
                if (t.id === id) return { thread: t, item: t };
                for (var j = 0; j < (t.replies || []).length; j++) {
                    if (t.replies[j].id === id) return { thread: t, item: t.replies[j] };
                }
            }
            return null;
        }

        function render() {
            list.innerHTML = threads.length
                ? threads.map(threadHtml).join('')
                : '<div class="fl-ct-empty">' + esc(readOnly ? '暂无评论' : emptyText) + '</div>';
            if (readOnly) {
                /* 只读：去掉「回复」，点赞数只显示、不能点 */
                list.querySelectorAll('[data-ct-act="reply"]').forEach(function (el) { el.remove(); });
                list.querySelectorAll('[data-ct-act="like"]').forEach(function (el) {
                    el.removeAttribute('data-ct-act');
                    el.removeAttribute('role');
                    el.removeAttribute('tabindex');
                    el.removeAttribute('aria-label');
                    el.classList.add('is-static');
                });
            }
            markTarget();
            if (typeof opts.onRender === 'function') opts.onRender(list);
        }

        function markTarget() {
            list.querySelectorAll('.is-reply-target').forEach(function (el) { el.classList.remove('is-reply-target'); });
            if (!target) return;
            var el = list.querySelector('[data-ct-id="' + target.itemId + '"]');
            if (el) el.classList.add('is-reply-target');
        }

        function setTarget(found) {
            target = { threadId: found.thread.id, itemId: found.item.id, name: found.item.name };
            if (bar) {
                bar.querySelector('b').textContent = '@' + found.item.name;
                bar.hidden = false;
            }
            if (input) {
                input.setAttribute('placeholder', '回复 @' + found.item.name + '…');
                input.focus({ preventScroll: true });
            }
            markTarget();
        }

        function clearTarget() {
            target = null;
            if (bar) bar.hidden = true;
            if (input) input.setAttribute('placeholder', placeholder);
            markTarget();
        }

        function flash(id) {
            var el = list.querySelector('[data-ct-id="' + id + '"]');
            if (!el) return;
            el.classList.add('fl-ct-new');
            /* 只滚评论所在的滚动容器，不用 scrollIntoView（会连带滚动外层页面 / H5 手机框） */
            var box = list;
            while (box && box !== document.body) {
                var oy = getComputedStyle(box).overflowY;
                if ((oy === 'auto' || oy === 'scroll') && box.scrollHeight > box.clientHeight) break;
                box = box.parentElement;
            }
            if (box && box !== document.body) {
                var er = el.getBoundingClientRect();
                var br = box.getBoundingClientRect();
                if (er.top < br.top) box.scrollTop += er.top - br.top - 8;
                else if (er.bottom > br.bottom) box.scrollTop += er.bottom - br.bottom + 8;
            }
            setTimeout(function () { el.classList.remove('fl-ct-new'); }, 1600);
        }

        function submit() {
            if (!input || readOnly) return;
            var text = (input.value || '').trim();
            if (!text) {
                toast(target ? '请输入回复内容' : '请输入评论内容');
                return;
            }
            var node = { id: uid(target ? 'r' : 'c'), name: me.name, av: me.av, text: text, time: '刚刚', likes: 0, self: true };
            var t = target && findThread(target.threadId);
            if (t) {
                node.to = target.name;
                t.replies = t.replies || [];
                t.replies.push(node);
                t._open = true;
                clearTarget();
                toast('回复已发布');
            } else {
                node.replies = [];
                threads.unshift(node);
                toast('评论已发布');
            }
            input.value = '';
            try { input.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) { /* old engines */ }
            render();
            flash(node.id);
            onCount(1);
        }

        list.addEventListener('click', function (e) {
            var act = e.target.closest('[data-ct-act]');
            if (!act || !list.contains(act)) return;
            e.preventDefault();
            e.stopPropagation();
            var kind = act.getAttribute('data-ct-act');
            var host = act.closest('[data-ct-id]');
            if (kind === 'more') {
                var tEl = act.closest('.comment');
                var th = tEl && findThread(tEl.getAttribute('data-ct-id'));
                if (th) { th._open = !th._open; render(); }
                return;
            }
            var found = host && findItem(host.getAttribute('data-ct-id'));
            if (!found || readOnly) return;
            if (kind === 'reply') {
                if (typeof opts.canReply === 'function' && !opts.canReply()) return;
                setTarget(found);
            } else if (kind === 'like') {
                found.item.liked = !found.item.liked;
                found.item.likes = Math.max(0, (Number(found.item.likes) || 0) + (found.item.liked ? 1 : -1));
                act.outerHTML = likeHtml(found.item);
            }
        });
        list.addEventListener('keydown', function (e) {
            if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('[data-ct-act]')) {
                e.preventDefault();
                e.target.click();
            }
        });

        if (send) send.addEventListener('click', function (e) {
            e.preventDefault();
            submit();
        });
        if (input) input.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' && !e.isComposing) {
                e.preventDefault();
                submit();
            } else if (e.key === 'Escape' && target) {
                e.stopPropagation();
                clearTarget();
            }
        });

        var api = {
            /** 载入某帖的楼层：同 key 复用内存中的数据 */
            load: function (key, factory, loadOpts) {
                key = String(key || 'default');
                if (!cache[key]) cache[key] = (typeof factory === 'function' ? factory() : factory) || [];
                threads = cache[key];
                threads.forEach(function (t) { t._open = false; });
                clearTarget();
                if (input && !(loadOpts && loadOpts.keepDraft)) input.value = '';
                render();
                return threads;
            },
            /** 一级评论 + 回复的条数 */
            count: function () {
                return threads.reduce(function (s, t) { return s + 1 + (t.replies ? t.replies.length : 0); }, 0);
            },
            clearReply: clearTarget,
            render: render,
            /** 只读开关：开了以后不能评论、回复、点赞（展开 / 收起回复照常） */
            setReadOnly: function (on) {
                readOnly = !!on;
                list.classList.toggle('fl-ct-readonly', readOnly);
                if (readOnly) clearTarget();
                render();
            }
        };
        list._flCommentThread = api;
        return api;
    }

    global.FL_CommentThread = { attach: attach, demo: demo, esc: esc, img: img };
})(typeof window !== 'undefined' ? window : this);
