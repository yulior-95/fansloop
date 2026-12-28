/**
 * 内容详情右侧抽屉 · 作品/动态预览（抖音式布局）
 */
(function (global) {
    function initDrawer() {
    var root = document.getElementById('contentDetailDrawer');
    if (!root) return false;

    var SAMPLE_COMMENTS = [
        { user: 'Aria', av: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=80', text: '这个角度太绝了！能出一期后期教程吗？', time: '18 分钟前' },
        { user: 'Neo', av: 'https://images.unsplash.com/photo-1599566150163-29194dcaad36?w=80', text: '已收藏，期待下一组 🙌', time: '32 分钟前' },
        { user: 'BlockTrader', av: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=80', text: '画面太美了，打赏支持！', time: '1 小时前' }
    ];
    var currentPayload = null;
    var READONLY_NOTE = '作品已下架，仅你可见。可以查看详情和评论，不能再点赞、评论或回复。';

    /**
     * 只读（已下架作品）：顶部提示条；点赞、转发、分享、收藏、举报置灰；
     * 评论输入框换成一行说明；评论楼层不能回复、点赞（js-web/comment-thread.js setReadOnly）
     */
    function applyReadOnly(on, customNote, caId) {
        root.classList.toggle('is-readonly', on);
        var body = root.querySelector('.cdd-body');
        var note = root.querySelector('.cdd-readonly-note');
        if (on && !note && body) {
            note = document.createElement('div');
            note.className = 'cdd-readonly-note';
            note.setAttribute('role', 'status');
            note.innerHTML = '<i class="fa-solid fa-eye-slash"></i><span></span>';
            body.insertBefore(note, body.firstChild);
        }
        if (note) {
            note.hidden = !on;
            renderNote(note, on, customNote, caId);
        }
        root.querySelectorAll('.cdd-actions button[data-cdd-act]').forEach(function (b) {
            b.disabled = on;
            if (on) b.setAttribute('aria-disabled', 'true');
            else b.removeAttribute('aria-disabled');
        });
        var compose = root.querySelector('.cdd-compose');
        var off = root.querySelector('.cdd-compose-off');
        if (on && !off && compose) {
            off = document.createElement('div');
            off.className = 'cdd-compose-off';
            off.innerHTML = '<i class="fa-solid fa-lock"></i>作品已下架，不能评论或回复';
            compose.parentNode.insertBefore(off, compose.nextSibling);
        }
        if (compose) compose.hidden = on;
        if (off) off.hidden = !on;
    }

    /**
     * 提示条内容。平台下架的作品（caId）：换成内容申诉的状态块——状态、下架原因、说明、申诉按钮
     * （js-web/content-appeal-ui.js statusBlock，docs/content-appeal-requirements.md 4.4 第 3 条）；
     * 页面没加载申诉脚本时退回一行文字 customNote。
     */
    function renderNote(note, on, customNote, caId) {
        var caUI = global.FL_ContentAppealUI;
        var sb = on && caId && caUI && caUI.statusBlock ? caUI.statusBlock(caId) : '';
        note.classList.toggle('is-sb', !!sb);
        note.classList.toggle('is-platform', !sb && !!customNote);
        if (caId) note.setAttribute('data-ca-id', caId); else note.removeAttribute('data-ca-id');
        if (sb) { note.innerHTML = sb; return; }
        note.innerHTML = '<i class="fa-solid ' + (customNote ? 'fa-ban' : 'fa-eye-slash') + '"></i><span></span>';
        note.querySelector('span').textContent = customNote || READONLY_NOTE;
    }
    global.addEventListener('fl-content-appeal-change', function () {
        var note = root.querySelector('.cdd-readonly-note[data-ca-id]');
        if (!note || note.hidden) return;
        var caUI = global.FL_ContentAppealUI;
        var id = note.getAttribute('data-ca-id');
        var it = global.FL_ContentAppeal && global.FL_ContentAppeal.get(id);
        renderNote(note, true, it && caUI ? caUI.readOnlyNote(it) : '', id);
    });

    function toast(msg) {
        var el = root.querySelector('.cdd-toast');
        if (!el) return;
        el.textContent = msg;
        el.classList.add('show');
        setTimeout(function () { el.classList.remove('show'); }, 2200);
    }

    function parseCount(raw) {
        if (typeof raw === 'number' && isFinite(raw)) return Math.max(0, Math.floor(raw));
        var txt = String(raw == null ? '' : raw).trim().toLowerCase();
        if (!txt) return 0;
        var k = txt.match(/^(\d+(?:\.\d+)?)\s*k$/i);
        if (k) return Math.round(Number(k[1]) * 1000);
        var w = txt.match(/^(\d+(?:\.\d+)?)\s*w$/i);
        if (w) return Math.round(Number(w[1]) * 10000);
        var n = Number(txt.replace(/[^\d.]/g, ''));
        return isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
    }

    function setCommentTotal(total) {
        var n = Math.max(0, Number(total) || 0);
        root.setAttribute('data-comment-total', String(n));
        var totalEl = root.querySelector('#cddCommentsTotal');
        if (totalEl) totalEl.textContent = n + ' 条评论';
        root.querySelectorAll('[data-cdd-comment-count]').forEach(function (el) { el.textContent = String(n); });
    }

    /** 评论楼层：一级评论 + 回复（js-web/comment-thread.js） */
    var threadApi = null;
    function ensureThread() {
        if (threadApi || !global.FL_CommentThread) return threadApi;
        threadApi = global.FL_CommentThread.attach({
            list: root.querySelector('#cddCommentList'),
            input: root.querySelector('#cddCommentInput'),
            send: root.querySelector('#cddSendComment'),
            toast: toast,
            onCount: function (d) {
                setCommentTotal(Number(root.getAttribute('data-comment-total') || 0) + d);
            }
        });
        return threadApi;
    }

    function open(payload) {
        payload = payload || {};
        currentPayload = payload;
        var title = payload.title || '作品详情';
        var image = payload.image || 'https://images.unsplash.com/photo-1490806843957-31f4c9a91c65?w=1200';
        var author = payload.author || 'Luna 🌙';
        var authorAv = payload.authorAv || 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80';
        var likes = payload.likes || '1.5k';
        var comments = payload.comments || 0;
        var desc = payload.desc || '创作者发布的图文动态，支持点赞、评论、转发与收藏。';
        var commentsData = Array.isArray(payload.commentItems) && payload.commentItems.length
            ? payload.commentItems
            : SAMPLE_COMMENTS.slice();

        root.querySelector('#cddTitle').textContent = title;
        var previewHost = root.querySelector('#cddLivePreview');
        var tax = global.FL_DISCOVER_TAXONOMY;
        var previewPost = payload.id && tax && tax.getPost ? tax.getPost(payload.id) : null;
        if (!previewPost && payload.livePreview) {
            previewPost = {
                id: payload.id || payload.previewId || '',
                type: 'live-preview',
                livePreview: true,
                scheduledAt: payload.scheduledAt || '',
                previewReminded: !!payload.previewReminded
            };
        }
        if (previewHost) {
            if (previewPost && tax && tax.previewChipHtml && tax.isLivePreview(previewPost)) {
                previewHost.innerHTML = tax.previewChipHtml(previewPost);
                if (tax.bindPreviewChip) tax.bindPreviewChip(previewHost, previewPost);
            } else {
                previewHost.innerHTML = '';
            }
        }
        root.querySelector('#cddDesc').textContent = desc;
        root.querySelector('#cddMediaImg').src = image;
        root.querySelector('#cddAuthorName').textContent = author;
        root.querySelector('#cddAuthorAv').style.backgroundImage = "url('" + authorAv + "')";
        root.querySelector('#cddLikeCount').textContent = likes;

        var readOnly = !!payload.readOnly;
        applyReadOnly(readOnly, readOnly ? payload.readOnlyNote : '', readOnly ? payload.caId : '');
        var thread = ensureThread();
        if (thread && thread.setReadOnly) thread.setReadOnly(readOnly);
        if (thread) {
            thread.load('cdd:' + (payload.id || payload.contentId || title), function () {
                return global.FL_CommentThread.demo({ author: author, authorAv: authorAv, comments: commentsData });
            });
            setCommentTotal(Math.max(thread.count(), parseCount(comments)));
        } else {
            setCommentTotal(Math.max(commentsData.length, parseCount(comments)));
        }

        root.querySelectorAll('.cdd-actions button[data-cdd-act]').forEach(function (b) {
            b.classList.remove('liked', 'saved');
        });

        root.classList.add('show');
        root.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
    }

    function close() {
        if (threadApi) threadApi.clearReply();
        root.classList.remove('show');
        root.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
    }

    root.querySelector('.cdd-backdrop')?.addEventListener('click', close);
    root.querySelector('.cdd-close')?.addEventListener('click', close);
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && root.classList.contains('show')) close();
    });

    root.querySelector('.cdd-actions')?.addEventListener('click', function (e) {
        var btn = e.target.closest('button[data-cdd-act]');
        if (!btn || btn.disabled) return;
        var act = btn.getAttribute('data-cdd-act');
        if (act === 'like') {
            btn.classList.toggle('liked');
            var n = root.querySelector('#cddLikeCount');
            toast(btn.classList.contains('liked') ? '已点赞' : '已取消点赞');
        }
        if (act === 'save') {
            btn.classList.toggle('saved');
            toast(btn.classList.contains('saved') ? '已收藏' : '已取消收藏');
        }
        if (act === 'share' || act === 'forward') {
            if (window.FL_openInteractionModal) {
                window.FL_openInteractionModal('share-modal.html');
            } else {
                toast(act === 'share' ? '链接已复制，可分享给好友' : '已打开转发面板（原型）');
            }
            return;
        }
        if (act === 'report') {
            var R = global.FL_ContentReport;
            if (!R) {
                toast('举报功能暂不可用');
                return;
            }
            var cid = (currentPayload && (currentPayload.id || currentPayload.contentId)) ||
                ('cdd-' + (currentPayload && currentPayload.title ? currentPayload.title : Date.now()));
            R.open({
                type: (currentPayload && currentPayload.kind === 'video') ? 'video' : 'image',
                contentId: String(cid),
                toast: toast,
                onDone: function () {
                    close();
                    var card = document.querySelector('[data-content-id="' + cid + '"], [data-post-id="' + cid + '"]');
                    if (card) card.remove();
                }
            });
        }
    });

    global.FL_openContentDetail = open;
    global.FL_closeContentDetail = close;

    /** opts.readOnly：已下架作品，只能看详情和评论 */
    global.FL_openContentDetailFromCard = function (card, opts) {
        if (!card) return;
        var readOnly = !!(opts && opts.readOnly);
        var titleEl = card.querySelector('.work-title');
        var thumb = card.querySelector('.work-thumb');
        var meta = card.querySelector('.thumb-meta');
        var likes = '1.2k';
        var comments = '128';
        if (meta) {
            var spans = meta.querySelectorAll('span');
            if (spans[0]) likes = spans[0].textContent.replace(/[^\d.kw]/gi, '').trim() || likes;
            if (spans[1]) comments = spans[1].textContent.replace(/[^\d.kw]/gi, '').trim() || comments;
        }
        var img = '';
        if (thumb) {
            var m = (thumb.style.backgroundImage || '').match(/url\(["']?([^"')]+)["']?\)/);
            if (m) img = m[1];
        }
        open({
            title: titleEl ? titleEl.textContent.trim() : '作品',
            image: img,
            desc: readOnly ? '来自个人主页「下架」列表。' : '来自个人主页作品列表 · 支持互动与评论。',
            likes: likes,
            comments: comments,
            readOnly: readOnly
        });
    };
    return true;
    }

    if (!initDrawer()) {
        document.addEventListener('DOMContentLoaded', initDrawer, { once: true });
    }
})(window);
