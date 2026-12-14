/**
 * 直播贴纸 UI：创建页预览 + 开播中编辑 + 观众展示
 */
(function (global) {
    var Store = function () { return global.FLLiveStickerStore; };

    function qs(id) { return document.getElementById(id); }
    function esc(s) {
        return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
        });
    }
    function isH5() {
        return /\/pages\//.test(location.pathname.replace(/\\/g, "/"));
    }
    function toast(msg) {
        if (global.DigitalH5Nav && DigitalH5Nav.toast) return DigitalH5Nav.toast(msg);
        var el = qs("ldToast") || qs("lhToast") || qs("fcToast");
        if (!el) {
            el = document.createElement("div");
            el.id = "fcToast";
            el.className = "fc-toast";
            document.body.appendChild(el);
        }
        el.textContent = msg;
        el.classList.add("show");
        clearTimeout(el._t);
        el._t = setTimeout(function () { el.classList.remove("show"); }, 2200);
    }

    var TYPE_LABEL = { image: "图片", text: "特效文字", static: "表情+文字", carousel: "表情轮播" };
    var FS_MIN = 8;
    var FS_MAX = 48;
    var W_MIN = 8;
    var W_MAX = 92;
    var H_MIN = 6;
    var H_MAX = 90;

    function defaultFontSize(type) {
        return type === "text" ? 14 : type === "image" ? 12 : 10;
    }
    function clampFontSize(n, type) {
        return Math.max(FS_MIN, Math.min(FS_MAX, Number(n) || defaultFontSize(type)));
    }
    function clampW(n) { return Math.max(W_MIN, Math.min(W_MAX, Number(n) || 24)); }
    function clampH(n) { return Math.max(H_MIN, Math.min(H_MAX, Number(n) || 12)); }
    function clampXY(n, lo, hi) { return Math.max(lo, Math.min(hi, Number(n) || 50)); }
    function portraitMode() { return isH5(); }

    /* 竖屏不改 Web 横屏坐标，单独记一份 h5 摆放；没改过就按手机宽度放大并收进安全区 */
    function fitPortrait(s) {
        var type = s.type;
        var baseW = Number(s.w) || 24;
        var minW = type === "image" ? 46 : type === "text" ? 40 : 36;
        var w = clampW(Math.max(baseW, minW, Math.round(baseW * 1.7)));
        var edge = 4;
        var half = w / 2;
        var lo = half + edge;
        var hi = 100 - half - edge;
        var rawX = Number(s.x);
        if (isNaN(rawX)) rawX = 50;
        var x = rawX >= 58 ? hi : rawX <= 42 ? lo : clampXY(rawX, lo, hi);
        var y = clampXY(s.y, 8, 88);
        var fsFloor = type === "text" ? 13 : type === "image" ? 12 : 11;
        var fontSize = clampFontSize(Math.max(Number(s.fontSize) || fsFloor, fsFloor), type);
        var h = Number(s.h) > 0 ? clampH(s.h) : 0;
        return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: h, fontSize: fontSize };
    }

    function viewGeom(s) {
        if (!s) return { x: 50, y: 50, w: 24, h: 0, fontSize: 12 };
        if (!portraitMode()) {
            return {
                x: Number(s.x) || 50,
                y: Number(s.y) || 50,
                w: Number(s.w) || 24,
                h: Number(s.h) > 0 ? Number(s.h) : 0,
                fontSize: clampFontSize(s.fontSize, s.type)
            };
        }
        var b = s.h5;
        if (b && b.x != null && b.y != null && b.w != null) {
            return {
                x: Number(b.x),
                y: Number(b.y),
                w: clampW(b.w),
                h: Number(b.h) > 0 ? clampH(b.h) : 0,
                fontSize: clampFontSize(b.fontSize || s.fontSize, s.type)
            };
        }
        return fitPortrait(s);
    }

    function commitGeom(id, patch) {
        var S = Store();
        if (!S) return;
        if (!portraitMode()) {
            S.patch(id, patch);
            return;
        }
        var row = S.list().filter(function (s) { return s.id === id; })[0];
        if (!row) return;
        var box = viewGeom(row);
        if (patch.x != null) box.x = patch.x;
        if (patch.y != null) box.y = patch.y;
        if (patch.w != null) box.w = patch.w;
        if (patch.h != null) box.h = patch.h;
        if (patch.fontSize != null) box.fontSize = patch.fontSize;
        S.patch(id, {
            h5: {
                x: Math.round(box.x),
                y: Math.round(box.y),
                w: Math.round(box.w),
                h: box.h ? Math.round(box.h) : 0,
                fontSize: clampFontSize(box.fontSize, row.type)
            }
        });
    }

    function handlesHtml(id) {
        if (!state.editing) return "";
        if (portraitMode() && state.selectedId && state.selectedId !== id) return "";
        return "n,s,e,w,ne,nw,se,sw".split(",").map(function (d) {
            return '<i class="ls-h ls-h-' + d + '" data-dir="' + d + '"></i>';
        }).join("");
    }

    function syncSizeInputs(id, w, h) {
        var wInp = document.querySelector('input[data-ls-field="w"][data-ls-id="' + id + '"]');
        var hInp = document.querySelector('input[data-ls-field="h"][data-ls-id="' + id + '"]');
        if (wInp && w != null) wInp.value = String(Math.round(w));
        if (hInp && h != null) hInp.value = String(Math.round(h));
    }

    function applyItemBox(el, box) {
        if (box.x != null) el.style.left = box.x + "%";
        if (box.y != null) el.style.top = box.y + "%";
        if (box.w != null) el.style.width = box.w + "%";
        if (box.h != null) {
            el.style.height = box.h + "%";
            el.classList.add("has-h");
        }
    }

    var state = {
        stage: null,
        layer: null,
        dock: null,
        editable: false,
        editing: false,
        drag: null,
        modalOpen: false,
        selectedId: null,
        itemsExpanded: false,
        panelCollapsed: false
    };

    function ensureSelected(list) {
        if (!list || !list.length) {
            state.selectedId = null;
            return;
        }
        if (state.selectedId && list.some(function (s) { return s.id === state.selectedId; })) return;
        state.selectedId = list[0].id;
    }

    function selectSticker(id, refreshDock) {
        if (!id) return;
        var changed = state.selectedId !== id;
        state.selectedId = id;
        if (changed) state.itemsExpanded = false;
        if (!changed) return;
        if (state.layer) {
            state.layer.querySelectorAll(".ls-item").forEach(function (el) {
                var on = el.getAttribute("data-ls-id") === id;
                el.classList.toggle("is-selected", on);
                el.querySelectorAll(".ls-h").forEach(function (h) { h.remove(); });
                if (on && state.editing) el.insertAdjacentHTML("beforeend", handlesHtml(id));
            });
        }
        if (refreshDock !== false && state.editing) renderDock();
    }

    function isCreatePage() {
        return !!(qs("lsCreateStage") || qs("lsCreateWrap"));
    }

    function stageEl() {
        if (state.modalOpen && qs("lsModalStage")) return qs("lsModalStage");
        return (
            qs("hostStage") ||
            qs("lhStage") ||
            qs("lsCreateStage") ||
            qs("liveRoomPlayer") ||
            qs("livePlayer") ||
            qs("ldAbPlayer") ||
            qs("lvStage")
        );
    }

    function isHostLike() {
        return !!(qs("hostStage") || qs("lhStage") || qs("lsCreateStage") || qs("lsModalStage"));
    }

    function ensureLayer() {
        var stage = stageEl();
        if (!stage) return null;
        if (getComputedStyle(stage).position === "static") stage.style.position = "relative";
        var layer = stage.querySelector(".ls-layer");
        if (!layer) {
            layer = document.createElement("div");
            layer.className = "ls-layer";
            stage.appendChild(layer);
        }
        state.stage = stage;
        state.layer = layer;
        return layer;
    }

    function rowHtml(it) {
        return '<div class="ls-row" data-gift="' + esc(it.giftName || "") + '"><span class="em">' +
            esc(it.emoji || "⭐") + '</span><span class="tx">' + esc(it.text || "") + "</span></div>";
    }

    function itemHtml(s) {
        if (s.type === "image") {
            var inner = s.src
                ? '<img alt="" src="' + esc(s.src) + '">'
                : '<div class="ls-image-art is-' + esc(s.tone || "promo") + '">' +
                    '<div class="k">' + esc(s.title || "海报") + "</div>" +
                    (s.sub ? '<div class="s">' + esc(s.sub) + "</div>" : "") +
                    (s.extra ? '<div class="e">' + esc(s.extra) + "</div>" : "") +
                    "</div>";
            if (state.editable) {
                return '<div class="ls-image">' + inner + "</div>";
            }
            return '<button type="button" class="ls-image" data-ls-link="' + esc(s.id) + '">' + inner + "</button>";
        }
        if (s.type === "text") {
            return '<div class="ls-text is-' + esc(s.style || "caption") + '">' + esc(s.text || "") + "</div>";
        }
        var items = normalizeItems(s.items);
        var rows = items.map(rowHtml).join("");
        if (s.type === "carousel") {
            rows = '<div class="ls-carousel"><div class="ls-carousel-track">' + rows + rows + "</div></div>";
        }
        return '<div class="ls-menu">' + (s.heading ? '<div class="hd">' + esc(s.heading) + "</div>" : "") + rows + "</div>";
    }

    function render() {
        bindOpenModalButtons();
        var S = Store();
        var layer = ensureLayer();
        if (!S || !layer) return;
        var all = S.list();
        var list = state.editing ? all : all.filter(function (s) { return s.visible !== false; });
        if (state.editing) ensureSelected(all);
        layer.classList.toggle("is-edit", !!state.editing);
        layer.classList.toggle("is-touch", portraitMode());
        document.querySelectorAll(".ls-editing").forEach(function (el) {
            if (el !== state.stage) el.classList.remove("ls-editing");
        });
        if (state.stage) state.stage.classList.toggle("ls-editing", !!state.editing && !state.modalOpen && portraitMode());
        layer.innerHTML = list.map(function (s) {
            var g = viewGeom(s);
            var fs = clampFontSize(g.fontSize, s.type);
            var hasH = Number(g.h) > 0;
            var selected = state.editing && state.selectedId === s.id;
            return (
                '<div class="ls-item ls-type-' + s.type + (hasH ? " has-h" : "") + (selected ? " is-selected" : "") +
                (s.visible === false ? " is-hidden" : "") + '" data-ls-id="' + esc(s.id) + '" data-ls-type="' + esc(s.type) + '"' +
                ' style="left:' + Number(g.x) + '%;top:' + Number(g.y) + '%;width:' + Number(g.w) + '%;' +
                (hasH ? "height:" + Number(g.h) + "%;" : "") + "--ls-fs:" + fs + 'px;">' +
                itemHtml(s) + handlesHtml(s.id) + "</div>"
            );
        }).join("");
        bindLayer();
        bindOpenModalButtons();
        if (isCreatePage() && !state.modalOpen) {
            renderCreateEntry();
            return;
        }
        if (state.editable) renderDock();
    }

    function bindLayer() {
        var layer = state.layer;
        if (!layer) return;
        layer.querySelectorAll("[data-ls-link]").forEach(function (btn) {
            btn.addEventListener("click", function (e) {
                e.preventDefault();
                e.stopPropagation();
                if (state.editable) return;
                openLink(btn.getAttribute("data-ls-link"));
            });
        });
        if (!state.editable) return;
        layer.querySelectorAll(".ls-item").forEach(function (el) {
            el.addEventListener("pointerdown", function (e) {
                if (!state.editing) return;
                if (e.button != null && e.button !== 0) return;
                e.preventDefault();
                e.stopPropagation();
                var id = el.getAttribute("data-ls-id");
                if (portraitMode()) selectSticker(id, true);
                var t = e.target && e.target.nodeType === 1 ? e.target : (e.target && e.target.parentElement);
                var handle = t && t.closest ? t.closest(".ls-h") : null;
                var rect = (state.layer || state.stage).getBoundingClientRect();
                if (handle) {
                    state.drag = {
                        id: id,
                        mode: "resize",
                        dir: handle.getAttribute("data-dir") || "",
                        startX: e.clientX,
                        startY: e.clientY,
                        x: parseFloat(el.style.left) || 50,
                        y: parseFloat(el.style.top) || 50,
                        w: parseFloat(el.style.width) || 24,
                        h: parseFloat(el.style.height) || ((el.offsetHeight / rect.height) * 100)
                    };
                    el.classList.add("is-resizing");
                } else {
                    state.drag = { id: id, mode: "move" };
                    el.classList.add("is-dragging");
                }
                try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
            });
            el.addEventListener("pointermove", function (e) {
                if (!state.drag || state.drag.id !== el.getAttribute("data-ls-id")) return;
                e.preventDefault();
                var rect = (state.layer || state.stage).getBoundingClientRect();
                if (state.drag.mode === "resize") {
                    var dx = ((e.clientX - state.drag.startX) / rect.width) * 100;
                    var dy = ((e.clientY - state.drag.startY) / rect.height) * 100;
                    var dir = state.drag.dir;
                    var w = state.drag.w;
                    var h = state.drag.h;
                    var x = state.drag.x;
                    var y = state.drag.y;
                    if (dir.indexOf("e") >= 0) w = clampW(state.drag.w + dx);
                    if (dir.indexOf("w") >= 0) w = clampW(state.drag.w - dx);
                    if (dir.indexOf("s") >= 0) h = clampH(state.drag.h + dy);
                    if (dir.indexOf("n") >= 0) h = clampH(state.drag.h - dy);
                    var yMax = dragYLimit(rect);
                    x = clampXY(state.drag.x + (w - state.drag.w) / 2, 8, 92);
                    y = clampXY(state.drag.y + (h - state.drag.h) / 2, 4, yMax);
                    var box = { x: x, y: y, w: w };
                    if (dir.indexOf("n") >= 0 || dir.indexOf("s") >= 0) box.h = h;
                    applyItemBox(el, box);
                    state.drag.cur = box;
                    syncSizeInputs(state.drag.id, w, box.h);
                    return;
                }
                var mx = clampXY(((e.clientX - rect.left) / rect.width) * 100, 6, 94);
                var my = clampXY(((e.clientY - rect.top) / rect.height) * 100, 4, dragYLimit(rect));
                applyItemBox(el, { x: mx, y: my });
                state.drag.x = mx;
                state.drag.y = my;
            });
            function finishDrag() {
                if (!state.drag || state.drag.id !== el.getAttribute("data-ls-id")) return;
                var S = Store();
                var d = state.drag;
                if (S && d.mode === "resize" && d.cur) {
                    var patch = { x: Math.round(d.cur.x), y: Math.round(d.cur.y), w: Math.round(d.cur.w) };
                    if (d.cur.h != null) patch.h = Math.round(d.cur.h);
                    commitGeom(d.id, patch);
                } else if (S && d.mode === "move" && d.x != null) {
                    commitGeom(d.id, { x: Math.round(d.x), y: Math.round(d.y) });
                }
                el.classList.remove("is-dragging");
                el.classList.remove("is-resizing");
                state.drag = null;
            }
            el.addEventListener("pointerup", finishDrag);
            el.addEventListener("pointercancel", finishDrag);
            el.addEventListener("wheel", function (e) {
                if (!state.editing) return;
                e.preventDefault();
                e.stopPropagation();
                var id = el.getAttribute("data-ls-id");
                var type = el.getAttribute("data-ls-type");
                var S = Store();
                var row = S && S.list().filter(function (s) { return s.id === id; })[0];
                var cur = clampFontSize(row && viewGeom(row).fontSize, type);
                var step = e.deltaY > 0 ? -1 : 1;
                if (Math.abs(e.deltaY) > 80) step *= 2;
                var next = clampFontSize(cur + step, type);
                if (next === cur) return;
                el.style.setProperty("--ls-fs", next + "px");
                if (S) commitGeom(id, { fontSize: next });
                var inp = document.querySelector('input[data-ls-field="fontSize"][data-ls-id="' + id + '"]');
                if (inp) inp.value = String(next);
            }, { passive: false });
        });
    }

    function openLink(id) {
        var S = Store();
        var row = S && S.list().filter(function (s) { return s.id === id; })[0];
        if (!row || (!row.hrefWeb && !row.hrefH5)) return;
        location.href = isH5() ? (row.hrefH5 || "creator-showcase.html") : (row.hrefWeb || "creator-showcase.html");
    }

    function dockParent() {
        if (state.modalOpen) {
            var side = document.querySelector(".ls-modal-side");
            if (side) return side;
        }
        var stage = state.stage;
        if (!stage) return null;
        if (stage.id === "hostStage" && stage.parentElement) {
            stage.parentElement.classList.add("ls-dock-host");
            return stage.parentElement;
        }
        return stage;
    }

    function ensureModal() {
        if (qs("lsEditorModal")) return qs("lsEditorModal");
        var el = document.createElement("div");
        el.id = "lsEditorModal";
        el.className = "ls-modal" + (isH5() ? " ls-modal--h5" : "");
        el.innerHTML =
            '<div class="ls-modal-backdrop" data-ls-close></div>' +
            '<div class="ls-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="lsModalTitle">' +
            '<div class="ls-modal-head">' +
            '<div><h3 id="lsModalTitle">画面贴纸</h3>' +
            '<p>' + (isH5()
                ? "点选贴纸后拖动摆放，底部改内容。"
                : "拖贴纸改位置，拖边角改宽高，滚轮改字号。开播后仍可改。") + "</p></div>" +
            '<button type="button" class="ls-modal-done" data-ls-close>完成</button></div>' +
            '<div class="ls-modal-body">' +
            '<div class="ls-modal-stage-wrap"><div class="ls-create-stage ls-modal-stage" id="lsModalStage"></div></div>' +
            '<div class="ls-modal-side"></div></div></div>';
        document.body.appendChild(el);
        el.querySelectorAll("[data-ls-close]").forEach(function (btn) {
            btn.addEventListener("click", closeModal);
        });
        if (!document._lsEscBound) {
            document._lsEscBound = true;
            document.addEventListener("keydown", function (e) {
                if (e.key === "Escape" && state.modalOpen) closeModal();
            });
        }
        return el;
    }

    function openModal() {
        var wrap = qs("lsCreateWrap");
        if (wrap) {
            var leftover = wrap.querySelector(":scope > .ls-dock");
            if (leftover) leftover.remove();
            wrap.classList.remove("ls-dock-host");
        }
        ensureModal();
        state.modalOpen = true;
        state.editable = true;
        state.editing = true;
        document.body.classList.add("ls-modal-open");
        render();
    }

    function closeModal() {
        if (state.layer) {
            state.layer.style.bottom = "";
            state.layer.style.top = "";
        }
        state.modalOpen = false;
        state.editing = false;
        state.stage = null;
        state.layer = null;
        document.body.classList.remove("ls-modal-open");
        render();
    }

    function bindOpenModalButtons() {
        document.querySelectorAll(".ls-open-modal").forEach(function (btn) {
            if (btn._lsBound) return;
            btn._lsBound = true;
            btn.addEventListener("click", function (e) {
                e.preventDefault();
                openModal();
            });
        });
    }

    function renderCreateEntry() {
        var wrap = qs("lsCreateWrap");
        if (!wrap) return;
        var leftover = wrap.querySelector(":scope > .ls-dock");
        if (leftover) leftover.remove();
        wrap.classList.remove("ls-dock-host");
        bindOpenModalButtons();
    }

    /* 编辑层始终铺满画布，避免收起/展开面板时改高度导致贴纸百分比位移 */
    function syncEditSafeArea() {
        var layer = state.layer || ensureLayer();
        if (!layer) return;
        if (!portraitMode() || !state.editing) {
            layer.style.bottom = "";
            layer.style.top = "";
            return;
        }
        layer.style.top = "0px";
        layer.style.bottom = "0px";
    }

    function dragYLimit(rect) {
        if (!portraitMode() || !state.editing || !rect || !rect.height) return 94;
        var panel = document.querySelector(".ls-panel--mobile");
        var panelH = panel ? panel.getBoundingClientRect().height : 0;
        if (!panelH) return 94;
        var max = ((rect.height - panelH - 12) / rect.height) * 100;
        return Math.max(18, Math.min(94, max));
    }

    function renderDock() {
        if (!state.stage) return;
        if (portraitMode() && !state.modalOpen && !state.editing) {
            var idleHost = dockParent();
            var idle = idleHost && idleHost.querySelector(":scope > .ls-dock");
            if (idle) idle.remove();
            state.dock = null;
            syncEditSafeArea();
            return;
        }
        var host = dockParent();
        var leftover = state.stage.querySelector(".ls-dock");
        if (leftover && leftover.parentElement === state.stage && host !== state.stage) leftover.remove();
        var dock = host.querySelector(":scope > .ls-dock");
        if (!dock) {
            dock = document.createElement("div");
            dock.className = "ls-dock";
            host.appendChild(dock);
        }
        state.dock = dock;
        var S = Store();
        var list = S ? S.list() : [];
        ensureSelected(list);
        var panel = "";
        if (state.editing) {
            if (portraitMode()) {
                panel = mobilePanelHtml(list);
            } else {
                panel =
                    '<div class="ls-panel">' +
                    "<h4>画面贴纸</h4>" +
                    '<p class="ls-hint">四种形态：图片、特效文字、表情+文字、轮播菜单。拖到画面任意位置。开播后仍可改。</p>' +
                    '<div class="row">' +
                    '<button type="button" class="add" data-ls-add="image">+ 图片</button>' +
                    '<button type="button" class="add" data-ls-add="text">+ 文字</button>' +
                    '<button type="button" class="add" data-ls-add="static">+ 表情文字</button>' +
                    '<button type="button" class="add" data-ls-add="carousel">+ 轮播</button>' +
                    "</div>" +
                    list.map(cardHtml).join("") +
                    "</div>";
            }
        }
        if (state.modalOpen) {
            dock.className = "ls-dock is-modal" + (portraitMode() ? " is-mobile" : "");
            dock.innerHTML = panel;
        } else if (portraitMode()) {
            dock.className = "ls-dock is-sheet is-mobile";
            dock.innerHTML = panel;
        } else {
            dock.innerHTML =
                '<button type="button" class="ls-dock-btn' + (state.editing ? " is-on" : "") + '" data-ls-toggle>' +
                (state.editing ? "完成摆放" : "贴纸") + "</button>" + panel;
        }
        var tog = dock.querySelector("[data-ls-toggle]");
        if (tog) tog.addEventListener("click", function () {
            state.editing = !state.editing;
            if (!state.editing) state.selectedId = null;
            render();
        });
        dock.querySelectorAll("[data-ls-add]").forEach(function (btn) {
            btn.addEventListener("click", function () { addSticker(btn.getAttribute("data-ls-add")); });
        });
        dock.querySelectorAll("[data-ls-pick]").forEach(function (btn) {
            btn.addEventListener("click", function () {
                selectSticker(btn.getAttribute("data-ls-pick"), true);
            });
        });
        dock.querySelectorAll("[data-ls-items-expand]").forEach(function (btn) {
            btn.addEventListener("click", function () {
                state.itemsExpanded = true;
                renderDock();
            });
        });
        dock.querySelectorAll("[data-ls-panel-fold]").forEach(function (btn) {
            btn.addEventListener("click", function (e) {
                e.preventDefault();
                e.stopPropagation();
                state.panelCollapsed = !state.panelCollapsed;
                renderDock();
            });
        });
        dock.querySelectorAll("[data-ls-vis]").forEach(function (btn) {
            btn.addEventListener("click", function () {
                var id = btn.getAttribute("data-ls-vis");
                var row = list.filter(function (s) { return s.id === id; })[0];
                if (!row) return;
                S.patch(id, { visible: row.visible === false });
                render();
            });
        });
        dock.querySelectorAll("[data-ls-del]").forEach(function (btn) {
            btn.addEventListener("click", function () {
                var id = btn.getAttribute("data-ls-del");
                S.remove(id);
                if (state.selectedId === id) state.selectedId = null;
                render();
            });
        });
        dock.querySelectorAll("[data-ls-field]").forEach(function (inp) {
            inp.addEventListener("change", function () { applyField(inp); });
        });
        dock.querySelectorAll("[data-ls-fs]").forEach(function (btn) {
            btn.addEventListener("click", function () {
                var id = btn.getAttribute("data-ls-id");
                var row = list.filter(function (s) { return s.id === id; })[0];
                if (!row) return;
                var next = clampFontSize(viewGeom(row).fontSize + Number(btn.getAttribute("data-ls-fs")), row.type);
                commitGeom(id, { fontSize: next });
                render();
            });
        });
        dock.querySelectorAll("[data-ls-item-key]").forEach(function (inp) {
            inp.addEventListener("change", function () { applyItemField(inp); });
        });
        dock.querySelectorAll("[data-ls-emo-open]").forEach(function (btn) {
            btn.addEventListener("click", function (e) {
                e.preventDefault();
                e.stopPropagation();
                if (btn.parentElement.querySelector(".ls-emo-sheet")) closeEmojiSheet();
                else openEmojiSheet(btn);
            });
        });
        dock.querySelectorAll("[data-ls-item-add]").forEach(function (btn) {
            btn.addEventListener("click", function () { addItemRow(btn.getAttribute("data-ls-item-add")); });
        });
        dock.querySelectorAll("[data-ls-item-del]").forEach(function (btn) {
            btn.addEventListener("click", function () {
                removeItemRow(btn.getAttribute("data-ls-item-del"), Number(btn.getAttribute("data-ls-item-i")));
            });
        });
        requestAnimationFrame(syncEditSafeArea);
    }

    function applyField(inp) {
        var S = Store();
        var id = inp.getAttribute("data-ls-id");
        var field = inp.getAttribute("data-ls-field");
        var val = inp.value;
        if (field === "imagePreset") {
            var p = S.IMAGE_PRESETS.filter(function (x) { return x.key === val; })[0] || S.IMAGE_PRESETS[0];
            S.patch(id, { preset: p.key, title: p.title, sub: p.sub, extra: p.extra, tone: p.tone, src: p.src || "", hrefWeb: p.hrefWeb, hrefH5: p.hrefH5 });
        } else if (field === "w") {
            commitGeom(id, { w: clampW(val) });
        } else if (field === "h") {
            commitGeom(id, { h: val === "" ? 0 : clampH(val) });
        } else if (field === "fontSize") {
            commitGeom(id, { fontSize: clampFontSize(val) });
        } else {
            var o = {};
            o[field] = val;
            S.patch(id, o);
        }
        render();
    }

    function fontField(s, fs) {
        if (!portraitMode()) {
            return '<label class="ls-lab">字号 px</label>' +
                '<input data-ls-field="fontSize" data-ls-id="' + s.id + '" type="number" min="' + FS_MIN + '" max="' + FS_MAX + '" value="' + fs + '" title="字体大小，画布上滚轮也可调">';
        }
        return '<div class="ls-fs-row">' +
            '<button type="button" data-ls-fs="-1" data-ls-id="' + s.id + '" aria-label="减小字号">−</button>' +
            '<span class="ls-fs-val">' + fs + "</span>" +
            '<button type="button" data-ls-fs="1" data-ls-id="' + s.id + '" aria-label="增大字号">+</button>' +
            '<input data-ls-field="fontSize" data-ls-id="' + s.id + '" type="hidden" value="' + fs + '">' +
            "</div>";
    }

    function stickerCaption(s) {
        if (s.type === "image") return s.title || "图片";
        if (s.type === "text") return s.text || "文字";
        if (s.heading) return s.heading;
        return (s.items && s.items.length ? s.items.length : 0) + " 条";
    }

    function mobilePanelHtml(list) {
        var selected = list.filter(function (s) { return s.id === state.selectedId; })[0];
        var chips = list.map(function (s) {
            var on = s.id === state.selectedId ? " is-on" : "";
            var hide = s.visible === false ? " is-off" : "";
            return '<button type="button" class="ls-chip' + on + hide + '" data-ls-pick="' + s.id + '">' +
                '<span class="ls-chip-k">' + (TYPE_LABEL[s.type] || s.type) + "</span>" +
                '<span class="ls-chip-v">' + esc(stickerCaption(s)) + "</span></button>";
        }).join("");
        var done = state.modalOpen
            ? ""
            : '<button type="button" class="ls-sheet-done" data-ls-toggle>完成</button>';
        var foldLabel = state.panelCollapsed ? "展开" : "收起";
        var foldIcon = state.panelCollapsed ? "fa-chevron-up" : "fa-chevron-down";
        var foldBtn =
            '<button type="button" class="ls-sheet-fold" data-ls-panel-fold aria-expanded="' +
            (state.panelCollapsed ? "false" : "true") + '"><i class="fa-solid ' + foldIcon + '"></i> ' + foldLabel + "</button>";
        if (state.panelCollapsed) {
            return (
                '<div class="ls-panel ls-panel--mobile is-collapsed">' +
                '<button type="button" class="ls-sheet-grab is-btn" data-ls-panel-fold aria-label="展开面板"></button>' +
                '<div class="ls-sheet-bar ls-sheet-bar--mini">' +
                '<button type="button" class="ls-sheet-mini" data-ls-panel-fold>' +
                '<strong>画面贴纸</strong><span>' + list.length + " 个 · 点此看整体</span></button>" +
                '<div class="ls-sheet-tools">' + foldBtn + done + "</div></div></div>"
            );
        }
        return (
            '<div class="ls-panel ls-panel--mobile">' +
            '<button type="button" class="ls-sheet-grab is-btn" data-ls-panel-fold aria-label="收起面板"></button>' +
            '<div class="ls-sheet-bar"><div><h4>画面贴纸</h4><p class="ls-hint">点选后拖动摆放；想看整体效果可先收起面板</p></div>' +
            '<div class="ls-sheet-tools">' + foldBtn + done + "</div></div>" +
            '<div class="ls-add-row">' +
            '<button type="button" class="ls-add-pill" data-ls-add="image"><i class="fa-solid fa-image"></i>图片</button>' +
            '<button type="button" class="ls-add-pill" data-ls-add="text"><i class="fa-solid fa-font"></i>文字</button>' +
            '<button type="button" class="ls-add-pill" data-ls-add="static"><i class="fa-regular fa-face-smile"></i>表情</button>' +
            '<button type="button" class="ls-add-pill" data-ls-add="carousel"><i class="fa-solid fa-arrows-rotate"></i>轮播</button>' +
            "</div>" +
            (list.length ? '<div class="ls-chip-row">' + chips + "</div>" : '<p class="ls-empty">还没有贴纸，点上方添加</p>') +
            (selected ? compactCardHtml(selected) : "") +
            "</div>"
        );
    }

    function compactCardHtml(s) {
        var S = Store();
        var g = viewGeom(s);
        var fs = clampFontSize(g.fontSize, s.type);
        var body = "";
        if (s.type === "image") {
            body =
                '<select data-ls-field="imagePreset" data-ls-id="' + s.id + '">' +
                S.IMAGE_PRESETS.map(function (p) {
                    return '<option value="' + p.key + '"' + (p.key === s.preset ? " selected" : "") + ">" + p.label + "</option>";
                }).join("") + "</select>" +
                '<input data-ls-field="title" data-ls-id="' + s.id + '" value="' + esc(s.title || "") + '" placeholder="主标题">' +
                '<input data-ls-field="sub" data-ls-id="' + s.id + '" value="' + esc(s.sub || "") + '" placeholder="副标题">' +
                '<input data-ls-field="extra" data-ls-id="' + s.id + '" value="' + esc(s.extra || "") + '" placeholder="补充信息">';
        } else if (s.type === "text") {
            body =
                '<select data-ls-field="style" data-ls-id="' + s.id + '">' +
                S.TEXT_STYLES.map(function (st) {
                    return '<option value="' + st.key + '"' + (st.key === s.style ? " selected" : "") + ">" + st.label + "</option>";
                }).join("") + "</select>" +
                '<input data-ls-field="text" data-ls-id="' + s.id + '" value="' + esc(s.text || "") + '" placeholder="文案">';
        } else {
            body =
                '<input data-ls-field="heading" data-ls-id="' + s.id + '" value="' + esc(s.heading || "") + '" placeholder="标题（可空）">' +
                itemsEditorHtml(s);
        }
        return (
            '<div class="ls-card ls-card--focus">' +
            '<div class="ls-card-top">' +
            '<div class="ti">' + (TYPE_LABEL[s.type] || s.type) + "</div>" +
            '<div class="ls-card-acts">' +
            '<button type="button" data-ls-vis="' + s.id + '">' + (s.visible === false ? "显示" : "隐藏") + "</button>" +
            '<button type="button" class="danger" data-ls-del="' + s.id + '">删除</button></div></div>' +
            '<div class="ls-size-row">' +
            '<label>宽<input data-ls-field="w" data-ls-id="' + s.id + '" type="number" min="' + W_MIN + '" max="' + W_MAX + '" value="' + Number(g.w || 30) + '"></label>' +
            '<label>高<input data-ls-field="h" data-ls-id="' + s.id + '" type="number" min="' + H_MIN + '" max="' + H_MAX + '" value="' + (Number(g.h) > 0 ? Number(g.h) : "") + '" placeholder="自动"></label>' +
            '<div class="ls-size-fs"><span>字号</span>' + fontField(s, fs) + "</div></div>" +
            body +
            "</div>"
        );
    }

    function cardHtml(s) {
        var S = Store();
        var g = viewGeom(s);
        var fs = clampFontSize(g.fontSize, s.type);
        var extra =
            '<label class="ls-lab">宽度 %</label>' +
            '<input data-ls-field="w" data-ls-id="' + s.id + '" type="number" min="' + W_MIN + '" max="' + W_MAX + '" value="' + Number(g.w || 30) + '" title="宽度，也可拖贴纸左右边">' +
            '<label class="ls-lab">高度 %</label>' +
            '<input data-ls-field="h" data-ls-id="' + s.id + '" type="number" min="' + H_MIN + '" max="' + H_MAX + '" value="' + (Number(g.h) > 0 ? Number(g.h) : "") + '" placeholder="自适应" title="高度，也可拖贴纸上下边">' +
            fontField(s, fs);
        if (s.type === "image") {
            extra += '<label class="ls-lab">样式</label>' +
                '<select data-ls-field="imagePreset" data-ls-id="' + s.id + '">' +
                S.IMAGE_PRESETS.map(function (p) {
                    return '<option value="' + p.key + '"' + (p.key === s.preset ? " selected" : "") + ">" + p.label + "</option>";
                }).join("") + "</select>" +
                '<label class="ls-lab">主标题</label>' +
                '<input data-ls-field="title" data-ls-id="' + s.id + '" value="' + esc(s.title || "") + '" placeholder="主标题">' +
                '<label class="ls-lab">副标题</label>' +
                '<input data-ls-field="sub" data-ls-id="' + s.id + '" value="' + esc(s.sub || "") + '" placeholder="如：倒计时第 53 天">' +
                '<label class="ls-lab">补充信息</label>' +
                '<input data-ls-field="extra" data-ls-id="' + s.id + '" value="' + esc(s.extra || "") + '" placeholder="如：19:30–20:30">';
        } else if (s.type === "text") {
            extra += '<select data-ls-field="style" data-ls-id="' + s.id + '">' +
                S.TEXT_STYLES.map(function (st) {
                    return '<option value="' + st.key + '"' + (st.key === s.style ? " selected" : "") + ">" + st.label + "</option>";
                }).join("") + "</select>" +
                '<input data-ls-field="text" data-ls-id="' + s.id + '" value="' + esc(s.text || "") + '" placeholder="文案">';
        } else if (s.type === "static" || s.type === "carousel") {
            extra += '<label class="ls-lab">标题（可空）</label>' +
                '<input data-ls-field="heading" data-ls-id="' + s.id + '" value="' + esc(s.heading || "") + '" placeholder="如：点歌">' +
                '<label class="ls-lab">表情 + 文字</label>' +
                itemsEditorHtml(s);
        } else {
            extra += itemsEditorHtml(s);
        }
        var sub = stickerCaption(s);
        return (
            '<div class="ls-card"><div class="meta"><div class="ti">' + (TYPE_LABEL[s.type] || s.type) +
            '</div><div class="sub">' + esc(sub) + "</div>" + extra + "</div>" +
            '<div class="acts">' +
            '<button type="button" data-ls-vis="' + s.id + '">' + (s.visible === false ? "显示" : "隐藏") + "</button>" +
            '<button type="button" data-ls-del="' + s.id + '">删除</button></div></div>'
        );
    }

    function emojiList(current) {
        var S = Store();
        var list = (S && S.EMOJIS ? S.EMOJIS.slice() : ["⭐"]);
        if (current && list.indexOf(current) < 0) list.unshift(current);
        return list;
    }

    function normalizeItems(raw) {
        var S = Store();
        if (typeof raw === "string") return S ? S.parseItems(raw) : [];
        return Array.isArray(raw) ? raw.slice() : [];
    }

    function itemsEditorHtml(s) {
        var items = normalizeItems(s.items);
        if (!items.length) items = [{ emoji: "⭐", text: "", giftName: "" }];
        var limit = portraitMode() && !state.itemsExpanded ? 3 : items.length;
        var shown = items.slice(0, limit);
        var more = items.length - shown.length;
        return '<div class="ls-items">' +
            shown.map(function (it, i) {
                var em = it && it.emoji ? it.emoji : "⭐";
                var tx = it && it.text ? it.text : "";
                return (
                    '<div class="ls-item-edit">' +
                    '<button type="button" class="ls-emo-pick" data-ls-emo-open="' + s.id + '" data-ls-item-i="' + i + '" title="选择表情">' + esc(em) + "</button>" +
                    '<input data-ls-item-id="' + s.id + '" data-ls-item-i="' + i + '" data-ls-item-key="text" placeholder="填写文字" value="' + esc(tx) + '">' +
                    '<button type="button" class="ls-item-x" data-ls-item-del="' + s.id + '" data-ls-item-i="' + i + '" title="删除这行">×</button>' +
                    "</div>"
                );
            }).join("") +
            (more > 0
                ? '<button type="button" class="ls-item-more" data-ls-items-expand>还有 ' + more + " 条，展开</button>"
                : "") +
            '<button type="button" class="ls-item-add" data-ls-item-add="' + s.id + '">+ 添加一条</button></div>';
    }

    function stickerItems(id) {
        var S = Store();
        var row = S && S.list().filter(function (s) { return s.id === id; })[0];
        return row ? normalizeItems(row.items) : [];
    }

    function closeEmojiSheet() {
        var old = document.querySelector(".ls-emo-sheet");
        if (old) old.remove();
    }

    function openEmojiSheet(btn) {
        closeEmojiSheet();
        var id = btn.getAttribute("data-ls-emo-open");
        var i = Number(btn.getAttribute("data-ls-item-i"));
        var sheet = document.createElement("div");
        sheet.className = "ls-emo-sheet";
        sheet.innerHTML = emojiList(btn.textContent.trim()).map(function (em) {
            return '<button type="button" class="ls-emo-opt" data-em="' + esc(em) + '">' + em + "</button>";
        }).join("");
        btn.parentElement.appendChild(sheet);
        sheet.addEventListener("click", function (e) {
            var em = e.target && e.target.getAttribute("data-em");
            if (!em) return;
            var S = Store();
            var items = stickerItems(id);
            if (!items[i]) items[i] = { emoji: "⭐", text: "", giftName: "" };
            items[i].emoji = em;
            S.patch(id, { items: items });
            closeEmojiSheet();
            render();
        });
    }

    function applyItemField(inp) {
        var S = Store();
        var id = inp.getAttribute("data-ls-item-id");
        var i = Number(inp.getAttribute("data-ls-item-i"));
        var key = inp.getAttribute("data-ls-item-key");
        var items = stickerItems(id);
        if (!items[i]) items[i] = { emoji: "⭐", text: "", giftName: "" };
        items[i][key] = inp.value;
        S.patch(id, { items: items });
        render();
    }

    function addItemRow(id) {
        var S = Store();
        var items = stickerItems(id);
        if (items.length >= 12) return toast("最多 12 条");
        items.push({ emoji: "⭐", text: "", giftName: "" });
        S.patch(id, { items: items });
        render();
    }

    function removeItemRow(id, i) {
        var S = Store();
        var items = stickerItems(id).filter(function (_, idx) { return idx !== i; });
        S.patch(id, { items: items });
        render();
    }

    function addSticker(kind) {
        var S = Store();
        if (!S) return;
        var made = kind === "image" ? S.makeImage("promo")
            : kind === "text" ? S.makeText()
            : kind === "carousel" ? S.makeCarousel()
            : S.makeStatic();
        var r = S.upsert(made);
        if (!r.ok) return toast(r.reason);
        if (r.sticker && r.sticker.id) state.selectedId = r.sticker.id;
        render();
    }

    function giftMatchName(name, giftName) {
        var a = String(name || "");
        var b = String(giftName || "");
        return a && b && (b.indexOf(a) >= 0 || a.indexOf(b) >= 0);
    }

    function notifyGift(giftName) {
        var layer = state.layer || ensureLayer();
        if (!layer) return;
        layer.querySelectorAll(".ls-row[data-gift]").forEach(function (row) {
            var hit = giftMatchName(row.getAttribute("data-gift"), giftName);
            row.classList.toggle("is-hit", hit);
            if (hit) {
                var wrap = row.closest(".ls-item");
                if (wrap) {
                    wrap.classList.add("is-hit");
                    clearTimeout(wrap._hit);
                    wrap._hit = setTimeout(function () { wrap.classList.remove("is-hit"); row.classList.remove("is-hit"); }, 4200);
                }
            }
        });
    }

    function mount() {
        if (isH5()) document.body.classList.add("ls-h5");
        state.editable = isHostLike();
        if (isCreatePage()) state.editing = false;
        bindOpenModalButtons();
        ensureLayer();
        render();
        window.addEventListener("storage", function (e) {
            if (e.key === (Store() && Store().KEY)) render();
        });
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
    else mount();

    global.FLLiveStickers = {
        render: render,
        notifyGift: notifyGift,
        openEditor: function () {
            if (isCreatePage()) return openModal();
            state.editable = true;
            state.editing = true;
            render();
        }
    };
})(window);
