/**
 * 内容申诉 · 共用界面（docs/content-appeal-requirements.md 3.1、3.2、3.4）。Web 与 H5 共用。
 * - 状态胶囊、申诉表单（Web 居中弹窗 / H5 手机框内底部弹层）、提示、只读详情跳转与详情里的状态块
 * - 页面里带 data-ca-act 的按钮由这里统一处理：
 *     appeal       打开申诉表单（data-ca-id）
 *     view-appeal  进「我的申诉 › 内容申诉」这条申诉记录
 *     view-work    打开平台下架作品的只读详情
 * 依赖 js-web/content-appeal-store.js（FL_ContentAppeal）。
 */
(function (global) {
    var S = global.FL_ContentAppeal;
    if (!S) return;
    var isH5 = /\/pages\//.test(location.pathname);

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    var CSS = [
        ':root{--ca-red-fg:#FCA5A5;--ca-red-bg:rgba(239,68,68,.16);--ca-red-bd:rgba(248,113,113,.38);',
        '--ca-amber-fg:#FDE68A;--ca-amber-bg:rgba(245,158,11,.18);--ca-amber-bd:rgba(251,191,36,.38);',
        '--ca-gray-fg:#CBD5E1;--ca-gray-bg:rgba(148,163,184,.18);--ca-gray-bd:rgba(148,163,184,.35);',
        '--ca-green-fg:#A7F3D0;--ca-green-bg:rgba(16,185,129,.16);--ca-green-bd:rgba(52,211,153,.38);',
        '--ca-violet-fg:#E9D5FF;',
        '--ca-fg:var(--t-primary,var(--text-primary,#f4f4f5));--ca-fg2:var(--t-secondary,var(--text-secondary,rgba(244,244,245,.7)));',
        '--ca-fg3:var(--t-tertiary,var(--text-tertiary,rgba(244,244,245,.5)));--ca-card:var(--bg-card,#16161f);',
        '--ca-line:var(--border,var(--border-color,rgba(255,255,255,.08)));--ca-dlg:#17171f;--ca-input:rgba(255,255,255,.04)}',
        '.ca-pill{display:inline-flex;align-items:center;gap:4px;height:20px;padding:0 8px;border-radius:999px;font-size:11px;font-weight:700;line-height:1;white-space:nowrap;border:1px solid transparent}',
        '.ca-pill i{font-size:10px}',
        '.ca-pill--forced_off,.ca-pill--denied-red{color:var(--ca-red-fg);background:var(--ca-red-bg);border-color:var(--ca-red-bd)}',
        '.ca-pill--off_appeal,.ca-pill--pending{color:var(--ca-amber-fg);background:var(--ca-amber-bg);border-color:var(--ca-amber-bd)}',
        '.ca-pill--off_denied,.ca-pill--denied{color:var(--ca-gray-fg);background:var(--ca-gray-bg);border-color:var(--ca-gray-bd)}',
        '.ca-pill--restored,.ca-pill--approved{color:var(--ca-green-fg);background:var(--ca-green-bg);border-color:var(--ca-green-bd)}',
        '.ca-ovl{position:fixed;inset:0;z-index:10080;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.6)}',
        '.ca-ovl.is-h5{position:absolute;align-items:flex-end;padding:0;z-index:2000}',
        '.ca-dlg{width:100%;max-width:460px;max-height:calc(100% - 32px);overflow:auto;border-radius:16px;background:var(--ca-dlg);border:1px solid var(--ca-line);color:var(--ca-fg);padding:20px 22px;box-shadow:0 24px 60px rgba(0,0,0,.45)}',
        '.ca-ovl.is-h5 .ca-dlg{max-width:none;max-height:86%;border-radius:18px 18px 0 0;padding:16px 16px calc(18px + env(safe-area-inset-bottom,0px))}',
        '.ca-dlg h3{margin:0 0 12px;font-size:16px;font-weight:800}',
        '.ca-obj{display:flex;gap:12px;padding:12px;border-radius:12px;background:var(--ca-input);border:1px solid var(--ca-line)}',
        '.ca-obj img{width:64px;height:64px;border-radius:10px;object-fit:cover;flex-shrink:0;background:#222}',
        '.ca-obj .t{font-size:14px;font-weight:700;line-height:1.35;word-break:break-word}',
        '.ca-obj .m{margin-top:4px;font-size:12px;color:var(--ca-fg3)}',
        '.ca-obj .r{margin-top:6px;font-size:12px;line-height:1.5;color:var(--ca-fg2)}',
        '.ca-lb{display:block;margin:14px 0 6px;font-size:13px;font-weight:700}.ca-lb em{color:#F87171;font-style:normal;margin-left:2px}',
        '.ca-dlg textarea{width:100%;min-height:104px;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid var(--ca-line);background:var(--ca-input);color:var(--ca-fg);font:inherit;font-size:13px;line-height:1.55;resize:vertical}',
        '.ca-dlg textarea:focus{outline:none;border-color:rgba(168,85,247,.6)}',
        '.ca-count{text-align:right;font-size:11px;color:var(--ca-fg3);margin-top:4px}',
        '.ca-lb .ca-lb-hint{margin-left:8px;font-size:11px;font-weight:500;color:var(--ca-fg3)}',
        '.ca-ev-up{display:flex;flex-wrap:wrap;gap:8px}',
        '.ca-ev-it{position:relative;width:64px;height:64px;border-radius:10px;border:1px solid var(--ca-line);background:#222 center/cover no-repeat;flex-shrink:0}',
        '.ca-ev-it button{position:absolute;top:-6px;right:-6px;width:20px;height:20px;padding:0;border-radius:50%;border:0;background:rgba(15,15,20,.85);color:#fff;font-size:10px;line-height:20px;cursor:pointer}',
        '.ca-ev-add{width:64px;height:64px;border-radius:10px;border:1px dashed rgba(168,85,247,.5);background:var(--ca-input);color:var(--ca-fg2);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font-size:11px;cursor:pointer;flex-shrink:0}',
        '.ca-ev-add i{font-size:16px;color:#C084FC}',
        '.ca-ev-add:disabled{opacity:.5;cursor:wait}',
        '.ca-ev-err{margin:6px 0 0;font-size:12px;color:var(--ca-red-fg)}',
        '.ca-rule{margin-top:8px;font-size:12px;line-height:1.55;color:var(--ca-fg3)}',
        '.ca-ft{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}',
        '.ca-ovl.is-h5 .ca-ft button{flex:1}',
        '.ca-btn{height:36px;padding:0 18px;border-radius:10px;border:1px solid var(--ca-line);background:transparent;color:var(--ca-fg);font-size:13px;font-weight:600;cursor:pointer}',
        '.ca-btn.is-primary{border:0;background:linear-gradient(135deg,#8B5CF6,#EC4899);color:#fff}',
        '.ca-btn:disabled{opacity:.45;cursor:not-allowed}',
        '.ca-toast{position:fixed;left:50%;bottom:88px;transform:translateX(-50%);z-index:10090;max-width:min(86vw,420px);padding:10px 16px;border-radius:10px;background:rgba(24,24,32,.96);border:1px solid rgba(255,255,255,.12);color:#fff;font-size:13px;line-height:1.45;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,.3)}',
        '.ca-toast.is-h5{position:absolute;bottom:96px;max-width:300px}',
        /* 只读详情里的状态块（4.4 第 3 条） */
        '.ca-sb{padding:12px 14px;border-radius:12px;background:var(--ca-red-bg);border:1px solid var(--ca-red-bd);color:var(--ca-fg);font-size:12.5px;line-height:1.55}',
        '.ca-sb-hd{display:flex;align-items:center;gap:6px;font-weight:700;color:var(--ca-red-fg)}',
        '.ca-sb-st{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-top:8px;font-size:11.5px;color:var(--ca-fg3);font-variant-numeric:tabular-nums}',
        '.ca-sb p{margin:6px 0 0;color:var(--ca-fg2);word-break:break-word}.ca-sb p b{color:var(--ca-fg);font-weight:600}',
        '.ca-sb p.is-hint{color:var(--ca-amber-fg)}',
        '.ca-sb-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}',
        '.ca-sb-btn{height:30px;padding:0 14px;border-radius:8px;border:1px solid rgba(168,85,247,.45);background:rgba(168,85,247,.12);color:var(--ca-violet-fg);font-size:12px;font-weight:700;cursor:pointer}',
        '.ca-sb-btn.is-primary{border:0;background:linear-gradient(135deg,#EF4444,#EC4899);color:#fff}',
        '.ca-sb-btn i{margin-right:4px;font-size:11px}'
    ].join('');

    function injectStyle() {
        if (document.getElementById('caUiStyle')) return;
        var st = document.createElement('style');
        st.id = 'caUiStyle';
        st.textContent = CSS;
        document.head.appendChild(st);
    }

    var PILL_ICON = {
        off_appeal: 'fa-hourglass-half', off_denied: 'fa-circle-xmark',
        restored: 'fa-circle-check', forced_off: 'fa-ban'
    };
    /** 状态胶囊：传对象时按展示状态，传字符串时按 key */
    function pill(itOrKey) {
        var key = typeof itOrKey === 'string' ? itOrKey : S.status(itOrKey).key;
        return '<span class="ca-pill ca-pill--' + esc(key) + '"><i class="fa-solid ' + (PILL_ICON[key] || 'fa-ban') + '" aria-hidden="true"></i>' + esc(S.STAGE_LABEL[key] || '') + '</span>';
    }

    /** 状态胶囊后面的时间：下架 / 提交申诉 / 处理 */
    function stageTime(it) { return S.status(it).time; }

    var ACT_ICON = { appeal: 'fa-solid fa-gavel', 'view-appeal': 'fa-regular fa-file-lines' };

    /** 按状态的说明行（3.4、4.4）。where = 'profile'（我的主页作品的只读详情）| 'other'（创建页面板、橱窗） */
    function infoLines(it, where) {
        var st = S.status(it);
        var out = [];
        if (st.key === 'off_appeal') {
            out.push({ hint: true, html: where === 'profile' ? '平台通常 3 个工作日内处理，申诉期间不可删除作品。'
                : '每次下架只能申诉一次，提交后不能撤回或修改。平台通常 3 个工作日内处理，申诉结果请留意通知消息。' });
        } else if (st.key === 'off_denied') {
            out.push({ html: '<b>驳回说明：</b>' + esc(st.note || '') });
        }
        return out;
    }

    /** 主操作按钮（4.4 表）。cls(a) 返回按钮 class */
    function actionButtons(it, cls, withIcon) {
        return S.actions(it).map(function (a) {
            return '<button type="button" class="' + cls(a) + '" data-ca-act="' + a.act + '" data-ca-id="' + esc(it.id) + '">' +
                (withIcon === false ? '' : '<i class="' + ACT_ICON[a.act] + '" aria-hidden="true"></i> ') + a.label + '</button>';
        }).join('');
    }

    function toast(msg) {
        if (isH5 && global.DigitalH5Nav && global.DigitalH5Nav.toast) return global.DigitalH5Nav.toast(msg);
        injectStyle();
        var t = document.createElement('div');
        t.className = 'ca-toast' + (isH5 ? ' is-h5' : '');
        t.setAttribute('role', 'status');
        t.textContent = msg;
        document.body.appendChild(t);
        setTimeout(function () { t.remove(); }, 2600);
    }

    function recordHref(no) {
        return 'my-appeals.html?tab=content' + (no ? '&id=' + encodeURIComponent(no) : '');
    }

    /** 只读详情的提示条纯文本（没有加载状态块时的兜底，3.4） */
    function readOnlyNote(it) {
        var st = S.status(it);
        var t = '作品已被平台下架，仅你可见。下架原因：' + it.reason + '。';
        if (st.key === 'off_appeal') t += '平台通常 3 个工作日内处理，申诉结果请留意通知消息。';
        else if (st.key === 'off_denied') t += '申诉未通过：' + (st.note || '') + '。';
        else t += '如有异议可以申诉。';
        return t;
    }

    /**
     * 只读详情里的状态块（4.4 第 3 条）：标题行、状态胶囊 + 时间、下架原因、按状态的说明行、主按钮。
     * 我的主页卡片上只有状态胶囊和主按钮，原因和说明在这里看。
     */
    function statusBlock(idOrItem) {
        var it = typeof idOrItem === 'string' ? S.get(idOrItem) : idOrItem;
        if (!it || it.stage === 'restored') return '';
        injectStyle();
        var st = S.status(it);
        var isProduct = it.kind === 'product';
        var lines = '';
        if (isProduct) {
            /* 数字商品详情（4.5 第 8 条）：三种状态都不能编辑、上架、移除 */
            if (st.key === 'forced_off') lines = '<p>平台下架期间不能编辑商品。如有异议可以申诉，每次下架只能申诉一次，提交后不能撤回或修改。</p>';
            else if (st.key === 'off_appeal') lines = '<p class="is-hint">平台通常 3 个工作日内处理，申诉期间不能编辑商品。</p>';
            else if (st.key === 'off_denied') lines = '<p><b>驳回说明：</b>' + esc(st.note || '') + '</p><p>商品保持下架，不能编辑。如仍有异议，请联系客服。</p>';
        } else {
            lines = infoLines(it, 'profile').map(function (l) {
                return '<p' + (l.hint ? ' class="is-hint"' : '') + '>' + l.html + '</p>';
            }).join('');
            if (st.key === 'forced_off') lines += '<p>如有异议可以申诉。每次下架只能申诉一次，提交后不能撤回或修改。</p>';
        }
        return '<div class="ca-sb" role="status" data-ca-sb="' + esc(it.id) + '">' +
            '<div class="ca-sb-hd"><i class="fa-solid fa-ban" aria-hidden="true"></i>' +
            (isProduct ? '商品已被平台下架，暂停售卖' : '作品已被平台下架，仅你可见') + '</div>' +
            '<div class="ca-sb-st">' + pill(it) + '<span>' + esc(st.time) + '</span></div>' +
            '<p><b>下架原因：</b>' + esc(it.reason) + '</p>' + lines +
            '<div class="ca-sb-acts">' + actionButtons(it, function (a) { return 'ca-sb-btn' + (a.primary ? ' is-primary' : ''); }) + '</div></div>';
    }

    function openReadOnly(id, from) {
        var it = S.get(id);
        if (!it) return;
        if (!isH5 && typeof global.FL_openContentDetail === 'function') {
            global.FL_openContentDetail({
                id: 'ca-' + it.id, title: it.title, image: it.cover,
                desc: '来自个人主页「下架」列表 · ' + it.type + '。',
                likes: it.likes || '0', comments: it.comments || '0',
                readOnly: true, readOnlyNote: readOnlyNote(it), caId: it.id
            });
            return;
        }
        var back = from || (isH5 ? 'profile.html?works=unlisted' : 'profile.html?works=unlisted');
        try {
            sessionStorage.setItem('gf_content_detail', JSON.stringify({
                title: it.title, author: 'Luna 🌙',
                authorAv: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80',
                image: it.cover, likes: it.likes || '0', comments: it.comments || '0',
                desc: '来自个人主页「下架」列表。', type: it.type === '视频' ? 'video' : 'image',
                id: 'ca-' + it.id, readOnlyNote: readOnlyNote(it)
            }));
        } catch (e) { /* ignore */ }
        if (isH5) {
            location.href = 'content-detail.html?unlisted=1&from=' + encodeURIComponent(back) + (it.type === '视频' ? '&type=video' : '');
        } else {
            location.href = 'profile.html?works=unlisted&view=' + encodeURIComponent(it.id);
        }
    }

    /** 申诉表单（3.2）。opts.onDone(item) 在提交成功后调用 */
    function openForm(id, opts) {
        opts = opts || {};
        var it = S.get(id);
        if (!it) return;
        if (it.stage !== 'forced_off' || it.appeal) {
            toast(it.stage === 'off_appeal' ? '申诉处理中，平台通常 3 个工作日内处理'
                : it.stage === 'restored' ? '已恢复上架' : '每次下架只能申诉一次，可在「我的申诉」查看');
            return;
        }
        injectStyle();
        var ovl = document.createElement('div');
        ovl.className = 'ca-ovl' + (isH5 ? ' is-h5' : '');
        var what = it.kind === 'product' ? '数字商品' : '作品';
        ovl.innerHTML =
            '<div class="ca-dlg" role="dialog" aria-modal="true" aria-labelledby="caDlgTitle">' +
            '<h3 id="caDlgTitle">申诉' + what + '下架</h3>' +
            '<div class="ca-obj"><img src="' + esc(it.cover) + '" alt="">' +
            '<div><div class="t">' + esc(it.title) + '</div>' +
            '<div class="m">' + esc(it.type) + ' · ' + esc(S.fmtTime(it.removedAt)) + ' 被平台下架</div>' +
            '<div class="r">下架原因：' + esc(it.reason) + '</div></div></div>' +
            '<label class="ca-lb" for="caReason">申诉说明<em>*</em></label>' +
            '<textarea id="caReason" maxlength="300" placeholder="请说明需要复核的原因，最多 300 字"></textarea>' +
            '<div class="ca-count"><span id="caCount">0</span>/300</div>' +
            '<div class="ca-lb">凭证图片<span class="ca-lb-hint">选填，最多 ' + S.EVIDENCE_MAX + ' 张，单张 ≤ ' + S.EVIDENCE_MAX_MB + 'MB</span></div>' +
            '<div class="ca-ev-up" id="caEvList"></div>' +
            '<input type="file" id="caEvInput" accept="image/jpeg,image/png,image/webp" multiple hidden>' +
            '<p class="ca-ev-err" id="caEvErr" hidden></p>' +
            '<p class="ca-rule">每次下架只能申诉一次，提交后不能撤回或修改。平台通常 3 个工作日内处理，申诉结果请留意通知消息。</p>' +
            '<div class="ca-ft"><button type="button" class="ca-btn" data-ca-cancel>取消</button>' +
            '<button type="button" class="ca-btn is-primary" data-ca-submit disabled>提交申诉</button></div></div>';
        document.body.appendChild(ovl);
        var ta = ovl.querySelector('textarea');
        var cnt = ovl.querySelector('#caCount');
        var sub = ovl.querySelector('[data-ca-submit]');
        ta.addEventListener('input', function () {
            cnt.textContent = String(ta.value.length);
            sub.disabled = !ta.value.trim();
        });
        /* 凭证图片：读本地文件，缩到 800px 内存成 JPEG（原型存在 localStorage，真实环境上传后存地址） */
        var images = [];
        var busy = 0;
        var evList = ovl.querySelector('#caEvList');
        var evInput = ovl.querySelector('#caEvInput');
        var evErr = ovl.querySelector('#caEvErr');
        function evError(msg) { evErr.textContent = msg || ''; evErr.hidden = !msg; }
        function renderEv() {
            evList.innerHTML = images.map(function (src, i) {
                return '<div class="ca-ev-it" style="background-image:url(\'' + src + '\')"><button type="button" data-ca-ev-del="' + i + '" aria-label="删除这张图片"><i class="fa-solid fa-xmark"></i></button></div>';
            }).join('') + (images.length + busy < S.EVIDENCE_MAX
                ? '<button type="button" class="ca-ev-add" data-ca-ev-add' + (busy ? ' disabled' : '') + '><i class="fa-solid ' + (busy ? 'fa-spinner fa-spin' : 'fa-plus') + '"></i>' + (busy ? '处理中' : '添加图片') + '</button>' : '');
        }
        function shrink(file, done) {
            var fr = new FileReader();
            fr.onload = function () {
                var img = new Image();
                img.onload = function () {
                    var k = Math.min(1, 800 / Math.max(img.width, img.height));
                    var c = document.createElement('canvas');
                    c.width = Math.max(1, Math.round(img.width * k));
                    c.height = Math.max(1, Math.round(img.height * k));
                    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
                    done(c.toDataURL('image/jpeg', 0.75));
                };
                img.onerror = function () { done(null); };
                img.src = fr.result;
            };
            fr.onerror = function () { done(null); };
            fr.readAsDataURL(file);
        }
        function addFiles(list) {
            var files = Array.prototype.slice.call(list || []);
            evError('');
            if (!files.length) return;
            if (images.length + files.length > S.EVIDENCE_MAX) return evError('最多上传 ' + S.EVIDENCE_MAX + ' 张图片');
            if (files.some(function (f) { return !/^image\/(jpeg|png|webp)$/.test(f.type); })) return evError('仅支持 JPG、PNG、WebP 图片');
            if (files.some(function (f) { return f.size > S.EVIDENCE_MAX_MB * 1024 * 1024; })) return evError('单张图片不能超过 ' + S.EVIDENCE_MAX_MB + 'MB');
            busy = files.length;
            renderEv();
            files.forEach(function (f) {
                shrink(f, function (url) {
                    busy--;
                    if (url) images.push(url); else evError('有图片读取失败，请换一张');
                    renderEv();
                });
            });
        }
        evInput.addEventListener('change', function () { addFiles(evInput.files); evInput.value = ''; });
        renderEv();
        setTimeout(function () { ta.focus(); }, 30);
        function close() { ovl.remove(); document.removeEventListener('keydown', onKey, true); }
        function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
        document.addEventListener('keydown', onKey, true);
        ovl.addEventListener('click', function (e) {
            if (e.target === ovl || e.target.closest('[data-ca-cancel]')) return close();
            if (e.target.closest('[data-ca-ev-add]')) return evInput.click();
            var del = e.target.closest('[data-ca-ev-del]');
            if (del) { images.splice(+del.getAttribute('data-ca-ev-del'), 1); evError(''); return renderEv(); }
            if (!e.target.closest('[data-ca-submit]') || sub.disabled) return;
            if (busy) return evError('图片还在处理，请稍候再提交');
            var done = S.submit(id, ta.value, images);
            close();
            if (!done) return toast('提交失败，请刷新后重试');
            toast('申诉已提交，平台通常 3 个工作日内处理');
            if (opts.onDone) opts.onDone(done);
        });
    }

    document.addEventListener('click', function (e) {
        var btn = e.target.closest && e.target.closest('[data-ca-act]');
        if (!btn) return;
        var act = btn.getAttribute('data-ca-act');
        var id = btn.getAttribute('data-ca-id');
        if (!act || btn.hasAttribute('data-ca-own')) return;
        e.preventDefault();
        e.stopPropagation();
        var it = S.get(id);
        if (act === 'appeal') openForm(id);
        else if (act === 'view-appeal') location.href = recordHref(it && it.appeal ? it.appeal.no : '');
        else if (act === 'view-work') openReadOnly(id, btn.getAttribute('data-ca-from'));
    });

    global.FL_ContentAppealUI = {
        isH5: isH5,
        esc: esc,
        injectStyle: injectStyle,
        pill: pill,
        stageTime: stageTime,
        infoLines: infoLines,
        actionButtons: actionButtons,
        ACT_ICON: ACT_ICON,
        toast: toast,
        recordHref: recordHref,
        readOnlyNote: readOnlyNote,
        statusBlock: statusBlock,
        openReadOnly: openReadOnly,
        openForm: openForm
    };
})(typeof window !== 'undefined' ? window : this);
