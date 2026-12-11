/**
 * 创作页 · 内容类别选择（图文动态 / 视频作品）
 *
 * 抽屉单选，必须选到二级；类目树由后台「平台内容类别管理」维护。
 * 发布时提交 categoryId（二级）+ primaryCategory（一级）+ 分级、AI 标记、标签与话题。
 */
(function (global) {
    var TX = global.FL_CONTENT_TAXONOMY;
    if (!TX) return;

    var LS_PREFIX = 'fl_cr_category_';
    var picked = { image: null, video: null };
    var extra = {
        image: { rating: 'all', aiLabel: '', tags: [], hashtags: [], lang: '', region: '' },
        video: { rating: 'all', aiLabel: '', tags: [], hashtags: [], lang: '', region: '' }
    };
    var activeType = null;
    var draft = { l1: null, l2: null, l3: null };
    var keyword = '';

    var drawer, colL1, colL2, colL3, resultsEl, searchInput, previewEl, confirmBtn;

    function esc(s) {
        var d = document.createElement('div');
        d.textContent = s == null ? '' : String(s);
        return d.innerHTML;
    }

    function read(type) {
        try {
            var id = localStorage.getItem(LS_PREFIX + type);
            if (id && TX.isAssignable(id)) return id;
            if (id && TX.mapLegacyId) {
                var mapped = TX.mapLegacyId(id);
                return mapped.l2 && TX.isAssignable(mapped.l2) ? mapped.l2 : null;
            }
            return null;
        } catch (e) {
            return null;
        }
    }

    function write(type, id) {
        try {
            if (id) localStorage.setItem(LS_PREFIX + type, id);
            else localStorage.removeItem(LS_PREFIX + type);
        } catch (e) { /* ignore */ }
    }

    function enabledChildren(id) {
        return TX.getChildren(id).filter(function (n) { return n.enabled !== false; });
    }

    function renderTrigger(type) {
        var btn = document.querySelector('.cat-trigger[data-cat-type="' + type + '"]');
        if (!btn) return;
        var id = picked[type];
        var path = id ? TX.getPath(id) : null;
        var valEl = btn.querySelector('.cat-trigger-val');
        var pathEl = btn.querySelector('.cat-trigger-path');
        renderRatingNote(type);
        if (!path) {
            btn.classList.add('is-empty');
            valEl.textContent = '选择内容分类（一级 + 二级）';
            pathEl.textContent = '决定内容出现在发现页哪个频道';
            return;
        }
        btn.classList.remove('is-empty', 'is-invalid');
        valEl.textContent = path[path.length - 1].name;
        pathEl.textContent = (path[0].icon || '') + ' ' + path.map(function (n) { return TX.nodeName(n); }).join(' / ');
    }

    function renderAllTriggers() {
        ['image', 'video'].forEach(renderTrigger);
    }

    function optHtml(node, level, activeId, isLeafLevel) {
        var cls = 'cd-opt' + (node.id === activeId ? ' is-active' : '');
        return (
            '<button type="button" class="' + cls + '" data-cd-pick="' + esc(node.id) + '" data-level="' + level + '">' +
            (level === 1 ? '<span class="ico">' + esc(node.icon || '📁') + '</span>' : '') +
            '<span class="nm">' + esc(node.name) + '</span>' +
            (isLeafLevel
                ? '<i class="fa-solid fa-check tick"></i>'
                : '<i class="fa-solid fa-chevron-right arrow"></i>') +
            '</button>'
        );
    }

    function emptyHtml(text) {
        return '<div class="cd-empty">' + text + '</div>';
    }

    function renderColumns() {
        var l1List = TX.getContentL1().filter(function (n) { return n.enabled !== false; });
        colL1.innerHTML =
            '<div class="cd-col-title">一级分类</div>' +
            (l1List.length
                ? l1List.map(function (n) { return optHtml(n, 1, draft.l1, false); }).join('')
                : emptyHtml('运营尚未配置类目'));

        var l2List = draft.l1 ? enabledChildren(draft.l1) : [];
        colL2.innerHTML =
            '<div class="cd-col-title">二级分类 · 单选</div>' +
            (draft.l1
                ? (l2List.length
                    ? l2List.map(function (n) { return optHtml(n, 2, draft.l2, true); }).join('')
                    : emptyHtml('该分类暂无可选子类，请选择其他分类'))
                : emptyHtml('请先选择左侧一级分类'));
        if (colL3) {
            colL3.hidden = true;
            colL3.innerHTML = '';
        }
    }

    function renderResults() {
        var hits = TX.searchLeaves(keyword);
        if (!hits.length) {
            resultsEl.innerHTML = emptyHtml('未找到相关分类');
            return;
        }
        resultsEl.innerHTML = hits
            .slice(0, 60)
            .map(function (item) {
                var cls = 'cd-result' + (item.node.id === draft.l2 ? ' is-active' : '');
                return (
                    '<button type="button" class="' + cls + '" data-cd-leaf="' + esc(item.node.id) + '">' +
                    esc(item.node.name) +
                    '<span class="rp">' + esc(item.path[0].icon) + ' ' + esc(item.path.map(function (n) { return n.name; }).join(' / ')) + '</span>' +
                    '</button>'
                );
            })
            .join('');
    }

    function renderPreview() {
        var ready = !!(draft.l2 && TX.isAssignable(draft.l2));
        previewEl.innerHTML = ready
            ? '已选择：<b>' + esc(TX.getPathLabel(draft.l2)) + '</b>'
            : '尚未选择 · 选到<b>二级分类</b>即可发布';
        confirmBtn.disabled = !ready;
        confirmBtn.style.opacity = ready ? '' : '0.5';
    }

    function render() {
        var searching = !!keyword;
        colL1.hidden = searching;
        colL2.hidden = searching;
        if (colL3) colL3.hidden = true;
        resultsEl.hidden = !searching;
        if (searching) renderResults();
        else renderColumns();
        renderPreview();
    }

    function setDraftFromLeaf(leafId) {
        var path = leafId && TX.getPath(leafId);
        if (path && path.length >= 2 && TX.isAssignable(leafId)) {
            draft = { l1: path[0].id, l2: path[path.length - 1].id, l3: null };
        } else {
            draft = { l1: null, l2: null, l3: null };
        }
    }

    function open(type) {
        if (!drawer) return;
        activeType = type;
        keyword = '';
        if (searchInput) searchInput.value = '';
        setDraftFromLeaf(picked[type]);
        var label = drawer.querySelector('#catDrawerScope');
        if (label) label.textContent = type === 'video' ? '视频作品' : '图文动态';
        drawer.classList.add('show');
        drawer.setAttribute('aria-hidden', 'false');
        render();
    }

    function close() {
        drawer.classList.remove('show');
        drawer.setAttribute('aria-hidden', 'true');
        activeType = null;
    }

    function onPick(e) {
        var leafBtn = e.target.closest('[data-cd-leaf]');
        if (leafBtn) {
            setDraftFromLeaf(leafBtn.getAttribute('data-cd-leaf'));
            renderResults();
            renderPreview();
            return;
        }
        var btn = e.target.closest('[data-cd-pick]');
        if (!btn) return;
        var level = parseInt(btn.getAttribute('data-level'), 10);
        var id = btn.getAttribute('data-cd-pick');
        if (level === 1) {
            draft.l1 = id;
            draft.l2 = null;
            draft.l3 = null;
        } else if (level === 2) {
            draft.l2 = id;
            draft.l3 = null;
        } else {
            draft.l2 = id;
        }
        render();
    }

    /** 发布页的语言与地区（规格 §3.5，P2）：选填，取标签库 locale 族里启用的项，不计入 10 个 */
    function localeRow() {
        var TG = global.FL_CONTENT_TAGS;
        var all = TG && TG.getTags ? TG.getTags({ family: 'locale' }) : [];
        var langs = all.filter(function (t) { return t.kind === 'lang'; });
        var regions = all.filter(function (t) { return t.kind === 'region'; });
        if (!langs.length && !regions.length) return '';
        function sel(name, label, list) {
            return '<select class="cat-locale-sel" data-locale="' + name + '" aria-label="' + label + '">' +
                '<option value="">' + label + '（不限）</option>' +
                list.map(function (t) { return '<option value="' + esc(t.name) + '">' + esc(t.name) + '</option>'; }).join('') + '</select>';
        }
        return '<div class="cat-extra-row" data-field="locale">' +
            '<span class="cat-extra-label"><i class="fa-solid fa-globe"></i> 语言与地区 <span class="cat-opt">选填</span></span>' +
            '<div class="cat-locale">' + sel('lang', '语言', langs) + sel('region', '地区', regions) + '</div>' +
            '<p class="cat-extra-note">帮平台推给对应语言和地区的观众，不计入标签数。</p>' +
            '</div>';
    }

    function radios(type, field, pairs, current) {
        return '<div class="cat-seg" role="radiogroup">' + pairs.map(function (pair) {
            return '<label class="cat-seg-opt"><input type="radio" name="cat-' + field + '-' + type + '" value="' + pair[0] + '"' +
                (pair[0] === current ? ' checked' : '') + '><span>' + esc(pair[1]) + '</span></label>';
        }).join('') + '</div>';
    }

    /** 选敏感或 18+ 时分级下方的简要说明（规格 §7.1），与「编辑分类与分级」、H5 发布页同一句 */
    var RATING_TIP = {
        sensitive: '敏感内容默认模糊显示，用户点开后才能查看。',
        adult: '仅对已开启 18+ 的成年用户可见。'
    };

    function renderRatingNote(type) {
        var box = document.querySelector('[data-cat-extra="' + type + '"]');
        var el = box && box.querySelector('[data-rating-note]');
        if (!el) return;
        var note = TX.ratingNote ? TX.ratingNote(picked[type]) : '';
        el.textContent = note;
        el.hidden = !note;
    }

    function mountExtra(type) {
        var trigger = document.querySelector('.cat-trigger[data-cat-type="' + type + '"]');
        var field = trigger && trigger.closest('.cat-field');
        var anchor = field || trigger;
        if (!anchor || !anchor.parentNode || document.querySelector('[data-cat-extra="' + type + '"]')) return;
        var box = document.createElement('div');
        box.className = 'cat-extra';
        box.setAttribute('data-cat-extra', type);
        box.innerHTML =
            '<div class="cat-extra-row" data-field="rating">' +
            '<span class="cat-extra-label">内容分级 <span class="cat-req">必选</span></span>' +
            radios(type, 'rating', [['all', '全年龄'], ['sensitive', '敏感'], ['adult', '18+']], extra[type].rating) +
            '<p class="cat-extra-note" data-rating-note hidden></p>' +
            '<p class="cat-extra-note" data-rating-tip hidden></p>' +
            '</div>' +
            '<div class="cat-extra-row" data-field="ai">' +
            '<span class="cat-extra-label">AI 标记 <span class="cat-req">必选</span></span>' +
            radios(type, 'ai', [['none', '非 AI'], ['assisted', 'AI 辅助'], ['generated', 'AI 生成']], extra[type].aiLabel) +
            '<p class="cat-extra-err">请选择 AI 标记后再发布</p>' +
            '</div>' +
            '<div class="cat-extra-row" data-field="tags">' +
            '<span class="cat-extra-label"><i class="fa-solid fa-hashtag"></i> 标签与话题 <span class="cat-extra-count" data-tag-count></span></span>' +
            '<p class="cat-extra-note cat-tag-note">标签用于搜索和推荐，选与作品相关的词。</p>' +
            '<div class="cat-suggest" data-suggest></div>' +
            '<div class="tag-input" data-tag-wrap><span data-chosen class="cat-chosen"></span>' +
            '<input data-tag-input placeholder="输入标签，或 #话题 后回车" /></div>' +
            '</div>' +
            localeRow() +
            '';
        anchor.parentNode.insertBefore(box, anchor.nextSibling);
        box.addEventListener('change', function (e) {
            var input = e.target;
            if (input.name === 'cat-rating-' + type) {
                extra[type].rating = input.value;
                var tip = box.querySelector('[data-rating-tip]');
                tip.textContent = RATING_TIP[input.value] || '';
                tip.hidden = !RATING_TIP[input.value];
                box.querySelector('[data-field="rating"]').classList.remove('is-invalid');
            }
            if (input.name === 'cat-ai-' + type) {
                extra[type].aiLabel = input.value;
                box.querySelector('[data-field="ai"]').classList.remove('is-invalid');
            }
            if (input.hasAttribute && input.hasAttribute('data-locale')) {
                extra[type][input.getAttribute('data-locale')] = input.value;
            }
        });
        var tagInput = box.querySelector('[data-tag-input]');
        tagInput.addEventListener('keydown', function (e) {
            if (e.key !== 'Enter' || e.isComposing) return;
            e.preventDefault();
            addLabel(type, tagInput.value);
            tagInput.value = '';
        });
        box.querySelector('[data-tag-wrap]').addEventListener('click', function (e) {
            if (e.target === e.currentTarget) tagInput.focus();
        });
        box.addEventListener('click', function (e) {
            var sug = e.target.closest('[data-add-suggest]');
            if (sug) addLabel(type, sug.getAttribute('data-add-suggest'));
            var rm = e.target.closest('[data-remove-label]');
            if (rm) removeLabel(type, rm.getAttribute('data-remove-label'));
        });
        renderTagBox(type);
        renderRatingNote(type);
    }

    function tagLimit() {
        var policy = global.FL_CONTENT_POLICY;
        return (policy && policy.get && policy.get().tagMax) || 10;
    }

    function labelCount(type) {
        var bag = extra[type];
        return (bag.tags || []).length + (bag.hashtags || []).length;
    }

    function addLabel(type, raw) {
        var text = String(raw || '').trim();
        if (!text) return;
        var isHash = text.charAt(0) === '#';
        var name = text.replace(/^#\s*/, '');
        if (!name) return;
        var tagsApi = global.FL_CONTENT_TAGS;
        if (tagsApi && tagsApi.isBanned && tagsApi.isBanned(name)) {
            if (global.crShowToast) global.crShowToast('包含不允许的标签');
            return;
        }
        if (labelCount(type) >= tagLimit()) {
            if (global.crShowToast) global.crShowToast('标签和话题合计最多 ' + tagLimit() + ' 个');
            return;
        }
        var list = isHash ? extra[type].hashtags : extra[type].tags;
        if (list.indexOf(name) >= 0) return;
        list.push(name);
        renderTagBox(type);
    }

    function removeLabel(type, key) {
        var parts = String(key).split(':');
        var list = parts[0] === 'hash' ? extra[type].hashtags : extra[type].tags;
        var name = parts.slice(1).join(':');
        extra[type][parts[0] === 'hash' ? 'hashtags' : 'tags'] = list.filter(function (n) { return n !== name; });
        renderTagBox(type);
    }

    function renderTagBox(type) {
        var box = document.querySelector('[data-cat-extra="' + type + '"]');
        if (!box) return;
        var full = labelCount(type) >= tagLimit();
        var count = box.querySelector('[data-tag-count]');
        if (count) {
            count.textContent = labelCount(type) + ' / ' + tagLimit();
            count.classList.toggle('is-full', full);
        }
        var chosen = box.querySelector('[data-chosen]');
        if (chosen) {
            chosen.innerHTML = extra[type].tags.map(function (n) {
                return '<span class="tag-pill">' + esc(n) + ' <span class="x" role="button" aria-label="移除" data-remove-label="tag:' + esc(n) + '">×</span></span>';
            }).concat(extra[type].hashtags.map(function (n) {
                return '<span class="tag-pill"># ' + esc(n) + ' <span class="x" role="button" aria-label="移除" data-remove-label="hash:' + esc(n) + '">×</span></span>';
            })).join('');
        }
        var input = box.querySelector('[data-tag-input]');
        if (input) input.placeholder = full ? '已达上限 ' + tagLimit() + ' 个' : '输入标签，或 #话题 后回车';
        var sug = box.querySelector('[data-suggest]');
        var tagsApi = global.FL_CONTENT_TAGS;
        var rec = (tagsApi && picked[type]) ? tagsApi.suggest(picked[type]) : [];
        if (sug) {
            var left = rec.filter(function (n) { return extra[type].tags.indexOf(n) < 0; });
            sug.hidden = !left.length || full;
            sug.innerHTML = left.length ? '<span class="cat-suggest-label">推荐</span>' + left.map(function (n) {
                return '<button type="button" class="cat-suggest-chip" data-add-suggest="' + esc(n) + '">+ ' + esc(n) + '</button>';
            }).join('') : '';
        }
    }

    function mount() {
        drawer = document.getElementById('catPickerDrawer');
        if (!drawer) return;
        colL1 = document.getElementById('catColL1');
        colL2 = document.getElementById('catColL2');
        colL3 = document.getElementById('catColL3');
        resultsEl = document.getElementById('catSearchResults');
        searchInput = document.getElementById('catDrawerSearch');
        previewEl = document.getElementById('catDrawerPreview');
        confirmBtn = document.getElementById('catDrawerConfirm');

        picked.image = read('image');
        picked.video = read('video');
        renderAllTriggers();
        ['image', 'video'].forEach(mountExtra);

        document.addEventListener('click', function (e) {
            var trigger = e.target.closest('.cat-trigger[data-cat-type]');
            if (trigger) open(trigger.getAttribute('data-cat-type'));
        });

        drawer.addEventListener('click', function (e) {
            if (e.target === drawer) close();
        });
        document.getElementById('catDrawerClose')?.addEventListener('click', close);
        document.getElementById('catDrawerClear')?.addEventListener('click', function () {
            draft = { l1: null, l2: null, l3: null };
            keyword = '';
            if (searchInput) searchInput.value = '';
            render();
        });
        confirmBtn?.addEventListener('click', function () {
            if (!draft.l2 || !activeType || !TX.isAssignable(draft.l2)) return;
            picked[activeType] = draft.l2;
            write(activeType, draft.l2);
            renderTrigger(activeType);
            renderTagBox(activeType);
            if (global.crShowToast) global.crShowToast('内容类别已设为「' + TX.getPathLabel(draft.l2) + '」');
            close();
        });
        [colL1, colL2, colL3, resultsEl].forEach(function (el) {
            if (el) el.addEventListener('click', onPick);
        });
        searchInput?.addEventListener('input', function () {
            keyword = String(searchInput.value || '').trim();
            render();
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && drawer.classList.contains('show')) close();
        });

        TX.onChange(function () {
            ['image', 'video'].forEach(function (t) {
                if (picked[t] && !TX.isAssignable(picked[t])) {
                    picked[t] = null;
                    write(t, null);
                }
            });
            renderAllTriggers();
            if (drawer.classList.contains('show')) render();
        });
    }

    global.FL_CreateCategory = {
        get: function (type) { return picked[type] || null; },
        getRoot: function (type) {
            return picked[type] ? TX.rootIdOf(picked[type]) : null;
        },
        getLabel: function (type) {
            return picked[type] ? TX.getPathLabel(picked[type]) : '';
        },
        getTags: function (type) { return (extra[type] && extra[type].tags) || []; },
        getHashtags: function (type) { return (extra[type] && extra[type].hashtags) || []; },
        commitTags: function (type) {
            var box = document.querySelector('[data-cat-extra="' + type + '"]');
            var input = box && box.querySelector('[data-tag-input]');
            var pending = input ? String(input.value || '').trim() : '';
            if (pending) {
                var before = labelCount(type);
                addLabel(type, pending);
                if (labelCount(type) === before) return false;
                input.value = '';
            }
            var api = global.FL_CONTENT_TAGS;
            var all = (extra[type].tags || []).concat(extra[type].hashtags || []);
            if (api && api.isBanned && all.some(function (name) { return api.isBanned(name); })) {
                if (global.crShowToast) global.crShowToast('包含不允许的标签');
                return false;
            }
            return true;
        },
        getRating: function (type) { return (extra[type] && extra[type].rating) || 'all'; },
        getAiLabel: function (type) { return (extra[type] && extra[type].aiLabel) || ''; },
        /** 语言与地区（选填，不计入标签上限）：{ lang, region }，值为标签名 */
        getLocale: function (type) {
            return { lang: (extra[type] && extra[type].lang) || '', region: (extra[type] && extra[type].region) || '' };
        },
        set: function (type, leafId) {
            if (leafId && !TX.isAssignable(leafId) && TX.mapLegacyId) {
                var mapped = TX.mapLegacyId(leafId);
                leafId = mapped.l2;
            }
            if (leafId && !TX.isAssignable(leafId)) return false;
            picked[type] = leafId || null;
            write(type, picked[type]);
            renderTrigger(type);
            return true;
        },
        /** 发布前校验：二级类目、分级、AI 标记 */
        validate: function (type) {
            var missing = null;
            if (!picked[type]) missing = 'cat';
            else if (!extra[type] || !extra[type].rating) missing = 'rating';
            else if (!extra[type].aiLabel) missing = 'ai';
            if (!missing) return true;
            var sel = missing === 'cat'
                ? '.cat-trigger[data-cat-type="' + type + '"]'
                : '[data-cat-extra="' + type + '"] [data-field="' + missing + '"]';
            var btn = document.querySelector(sel);
            if (btn) {
                btn.classList.add('is-invalid');
                btn.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            return false;
        },
        open: open
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', mount);
    } else {
        mount();
    }
})(window);
