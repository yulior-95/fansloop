/**
 * 发现页 · 沉浸详情原型交互
 */
(function () {
    var stage = document.getElementById('ddStage');
    if (!stage) return;

    /* 从创作者主页进入：按所点作品替换封面、标题、作者和计数（creator-profile-page.js openWorkDetail） */
    (function applyWorkParams() {
        var q = new URLSearchParams(location.search);
        var title = q.get('title');
        var cover = q.get('cover');
        var author = q.get('author');
        if (title) {
            var tEl = stage.querySelector('.dd-title');
            if (tEl) tEl.textContent = title;
        }
        if (cover && /^https:\/\/images\.unsplash\.com\//.test(cover)) {
            var img = stage.querySelector('.dd-media img');
            var video = stage.querySelector('.dd-media video');
            if (img) { img.src = cover; if (title) img.alt = title; }
            if (video) video.setAttribute('poster', cover);
        }
        if (author) {
            var nEl = stage.querySelector('.dd-creator .n');
            var hEl = stage.querySelector('.dd-creator .h');
            var avEl = stage.querySelector('.dd-creator .av');
            if (nEl) nEl.textContent = author;
            if (hEl) hEl.textContent = q.get('role') || '创作者';
            var av = q.get('av');
            if (avEl && av && /^https:\/\/images\.unsplash\.com\//.test(av)) avEl.style.backgroundImage = "url('" + av + "')";
        }
        var likes = q.get('likes');
        var likeSpan = stage.querySelector('[data-dd-like] span');
        if (likes && likeSpan) likeSpan.textContent = likes;
        var comments = parseInt(String(q.get('comments') || '').replace(/[^\d]/g, ''), 10);
        if (comments > 0) {
            var cSpan = stage.querySelector('[data-dd-comment-open] span');
            var cTotal = document.getElementById('ddCommentTotal');
            if (cSpan) cSpan.textContent = String(comments);
            if (cTotal) cTotal.textContent = comments + ' 条评论';
        }
    })();

    var toastEl = document.getElementById('ddToast');
    var toastTimer;

    function toast(msg) {
        if (!toastEl) return;
        toastEl.textContent = msg;
        toastEl.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
    }

    function isShareModalOpen() {
        var root = document.getElementById('flStandaloneModalRoot');
        return !!(root && root.style.display === 'flex');
    }

    function openShare() {
        if (window.FL_openInteractionModal) {
            window.FL_openInteractionModal('share-modal.html');
            return;
        }
        toast('分享链接已复制（原型）');
    }

    function closeDetail() {
        var params = new URLSearchParams(location.search);
        var from = params.get('from') || params.get('return');
        location.href = from || 'discover.html';
    }

    document.getElementById('ddClose')?.addEventListener('click', closeDetail);
    document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape') return;
        if (isShareModalOpen()) return;
        if (stage.classList.contains('dd-comments-open')) {
            stage.classList.remove('dd-comments-open');
            (document.getElementById('ddCommentList') || {})._flCommentThread && document.getElementById('ddCommentList')._flCommentThread.clearReply();
        } else {
            closeDetail();
        }
    });

    var followBtn = document.getElementById('ddFollow');
    if (followBtn) {
        followBtn.addEventListener('click', function () {
            followBtn.classList.toggle('is-following');
            var on = followBtn.classList.contains('is-following');
            followBtn.setAttribute('aria-label', on ? '已关注' : '关注');
            followBtn.innerHTML = on ? '<i class="fa-solid fa-check"></i>' : '<i class="fa-solid fa-user-plus"></i>';
            toast(on ? '已关注 Lens 旅记' : '已取消关注');
        });
    }

    stage.querySelectorAll('[data-dd-like]').forEach(function (btn) {
        btn.addEventListener('click', function () {
            btn.classList.toggle('is-liked');
            var icon = btn.querySelector('i');
            var count = btn.querySelector('span');
            if (icon) {
                icon.classList.toggle('fa-regular', !btn.classList.contains('is-liked'));
                icon.classList.toggle('fa-solid', btn.classList.contains('is-liked'));
            }
            if (count) {
                var n = parseFloat((count.textContent || '0').replace(/[^\d.]/g, '')) || 0;
                count.textContent = btn.classList.contains('is-liked')
                    ? formatCount(n + 1)
                    : formatCount(Math.max(0, n - 1));
            }
        });
    });

    stage.querySelectorAll('[data-dd-save]').forEach(function (btn) {
        btn.addEventListener('click', function () {
            btn.classList.toggle('is-saved');
            var icon = btn.querySelector('i');
            if (icon) {
                icon.classList.toggle('fa-regular', !btn.classList.contains('is-saved'));
                icon.classList.toggle('fa-solid', btn.classList.contains('is-saved'));
            }
            toast(btn.classList.contains('is-saved') ? '已加入收藏' : '已取消收藏');
        });
    });

    stage.querySelectorAll('[data-dd-share]').forEach(function (btn) {
        btn.addEventListener('click', openShare);
    });

    function formatCount(n) {
        if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + 'w';
        if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
        return String(Math.round(n));
    }

    /* —— 评论抽屉 —— */
    var commentsOpen = stage.classList.contains('dd-comments-open');

    function openComments() {
        if (stage.classList.contains('is-locked')) {
            toast('订阅或解锁后可评论');
            return;
        }
        stage.classList.add('dd-comments-open');
        document.getElementById('ddCommentInput')?.focus();
    }
    function closeComments() {
        stage.classList.remove('dd-comments-open');
        (document.getElementById('ddCommentList') || {})._flCommentThread && document.getElementById('ddCommentList')._flCommentThread.clearReply();
    }

    stage.querySelectorAll('[data-dd-comment-open]').forEach(function (btn) {
        btn.addEventListener('click', openComments);
    });
    document.getElementById('ddCommentsClose')?.addEventListener('click', closeComments);
    stage.querySelector('.dd-comments-backdrop')?.addEventListener('click', closeComments);

    /* —— 评论楼层：一级评论 + 回复（js-web/comment-thread.js）——
     * 页面里写死的评论作为一级评论种子，前两条带演示回复；点「回复」进入「回复 @某人」 */
    var commentList = document.getElementById('ddCommentList');
    var commentInput = document.getElementById('ddCommentInput');
    var sendBtn = document.getElementById('ddSendComment');
    var commentTotal = document.getElementById('ddCommentTotal');
    var railCount = stage.querySelector('[data-dd-comment-open] span');
    var total = parseInt((commentTotal && commentTotal.textContent) || (railCount && railCount.textContent) || '0', 10) || 0;

    function readSeedComments(list) {
        return Array.prototype.map.call(list.querySelectorAll('.dd-comment'), function (el) {
            var who = el.querySelector('.who');
            var time = who && who.querySelector('span');
            var av = el.querySelector('.av');
            var m = av && (av.style.backgroundImage || '').match(/url\(["']?([^"')]+)/);
            var likeBtn = Array.prototype.filter.call(el.querySelectorAll('.acts button'), function (b) { return /赞/.test(b.textContent); })[0];
            return {
                name: who ? who.childNodes[0].textContent.trim() : '用户',
                time: time ? time.textContent.trim() : '',
                av: m ? m[1] : '',
                text: (el.querySelector('.txt') || {}).textContent || '',
                likes: likeBtn ? parseInt(likeBtn.textContent.replace(/\D/g, ''), 10) || 0 : 0
            };
        });
    }

    function updateCommentCount() {
        if (commentTotal) commentTotal.textContent = total + ' 条评论';
        if (railCount) railCount.textContent = total > 999 ? formatCount(total) : String(total);
    }

    if (commentList && window.FL_CommentThread) {
        var creatorName = stage.querySelector('.dd-creator .n');
        var creatorAv = stage.querySelector('.dd-creator .av');
        var cm = creatorAv && (creatorAv.style.backgroundImage || '').match(/url\(["']?([^"')]+)/);
        var seeds = readSeedComments(commentList);
        var thread = window.FL_CommentThread.attach({
            list: commentList,
            input: commentInput,
            send: sendBtn,
            me: { name: 'Luna 🌙', av: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80' },
            toast: toast,
            onCount: function (d) { total += d; updateCommentCount(); }
        });
        thread.load(location.pathname + '|' + ((stage.querySelector('.dd-title') || {}).textContent || ''), function () {
            return window.FL_CommentThread.demo({
                author: creatorName ? creatorName.textContent.trim() : '创作者',
                authorAv: cm ? cm[1].replace(/w=\d+/, 'w=80') : undefined,
                comments: seeds
            });
        }, { keepDraft: true });
        total = Math.max(total, thread.count());
    }

    if (commentInput && sendBtn) {
        sendBtn.disabled = !commentInput.value.trim();
        commentInput.addEventListener('input', function () {
            sendBtn.disabled = !commentInput.value.trim();
        });
    }

    if (commentsOpen) updateCommentCount();

    stage.querySelectorAll('.dd-tags .tg').forEach(function (tg) {
        tg.addEventListener('click', function () { toast('话题：' + tg.textContent); });
    });

    /* —— 视频播放 —— */
    var video = stage.querySelector('video[data-dd-video]');
    if (!video) return;

    var isPlaying = !stage.classList.contains('is-paused');
    var duration = 60;
    var tickTimer;

    var playBtn = stage.querySelector('[data-action="toggle-play"]');
    var muteBtn = stage.querySelector('[data-action="toggle-mute"]');
    var curEl = stage.querySelector('[data-role="current"]');
    var durEl = stage.querySelector('[data-role="duration"]');
    var fillEl = stage.querySelector('[data-role="fill"]');
    var thumbEl = stage.querySelector('[data-role="thumb"]');
    var seekWrap = stage.querySelector('[data-action="seek-wrap"]');
    var pauseHint = stage.querySelector('.dd-pause-hint');

    function fmt(sec) {
        sec = Math.max(0, Math.floor(sec || 0));
        var m = Math.floor(sec / 60);
        var s = sec % 60;
        return m + ':' + (s < 10 ? '0' : '') + s;
    }

    function setPlaying(on) {
        isPlaying = on;
        stage.classList.toggle('is-paused', !on);
        if (playBtn) {
            var ic = playBtn.querySelector('i');
            if (ic) ic.className = on ? 'fa-solid fa-pause' : 'fa-solid fa-play';
            playBtn.setAttribute('aria-label', on ? '暂停' : '播放');
        }
        if (pauseHint) pauseHint.querySelector('i').className = on ? '' : 'fa-solid fa-play';
        if (on) {
            video.play().catch(function () {});
            startTick();
        } else {
            video.pause();
            stopTick();
        }
    }

    function syncUi() {
        var cur = video.currentTime || 0;
        var dur = video.duration && isFinite(video.duration) ? video.duration : duration;
        if (curEl) curEl.textContent = fmt(cur);
        if (durEl) durEl.textContent = fmt(dur);
        var pct = dur > 0 ? (cur / dur) * 100 : 0;
        if (fillEl) fillEl.style.width = pct + '%';
        if (thumbEl) thumbEl.style.left = pct + '%';
    }

    function startTick() {
        stopTick();
        tickTimer = setInterval(syncUi, 250);
    }
    function stopTick() {
        clearInterval(tickTimer);
    }

    video.addEventListener('loadedmetadata', function () {
        if (video.duration && isFinite(video.duration)) duration = video.duration;
        syncUi();
    });
    video.addEventListener('timeupdate', syncUi);
    video.addEventListener('ended', function () { setPlaying(false); });

    playBtn?.addEventListener('click', function (e) {
        e.stopPropagation();
        setPlaying(!isPlaying);
    });

    stage.querySelector('.dd-media')?.addEventListener('click', function (e) {
        if (e.target.closest('[data-disc-vp-controls], [data-action="seek-wrap"], .dd-rail, .dd-top, .dd-bottom')) return;
        setPlaying(!isPlaying);
    });

    var muted = true;
    video.muted = true;
    muteBtn?.addEventListener('click', function (e) {
        e.stopPropagation();
        muted = !muted;
        video.muted = muted;
        muteBtn.classList.toggle('is-muted', muted);
        muteBtn.setAttribute('aria-label', muted ? '开启声音' : '静音');
    });

    function seekTo(clientX) {
        var rail = stage.querySelector('[data-action="seek"]');
        if (!rail) return;
        var rect = rail.getBoundingClientRect();
        var ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
        var dur = video.duration && isFinite(video.duration) ? video.duration : duration;
        video.currentTime = ratio * dur;
        syncUi();
    }

    seekWrap?.addEventListener('click', function (e) {
        e.stopPropagation();
        seekTo(e.clientX);
    });

    setPlaying(isPlaying);
    syncUi();
})();

(function () {
    if (new URLSearchParams(location.search).get('share') !== 'open') return;
    setTimeout(function () {
        if (window.FL_openInteractionModal) window.FL_openInteractionModal('share-modal.html');
    }, 360);
})();
