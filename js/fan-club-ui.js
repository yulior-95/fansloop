/**
 * 粉丝团 UI：入团、灯牌、弹幕/进场/礼物特效、主播收费设置
 */
(function (global) {
    var Store = function () { return global.FLFanClubStore; };

    function qs(id) { return document.getElementById(id); }
    function escFc(s) {
        return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
        });
    }

    function toast(msg) {
        if (global.DigitalH5Nav && DigitalH5Nav.toast) return DigitalH5Nav.toast(msg);
        var el = qs("ldToast") || qs("lhToast") || qs("fcToast");
        if (!el) {
            el = document.createElement("div");
            el.id = "fcToast";
            el.className = "fc-toast";
            el.setAttribute("role", "status");
            el.setAttribute("aria-live", "polite");
            document.body.appendChild(el);
        }
        el.textContent = msg;
        el.classList.add("show");
        clearTimeout(el._t);
        el._t = setTimeout(function () { el.classList.remove("show"); }, 2400);
    }

    function hostId() {
        var S = Store();
        return S ? S.resolveHostId(global.__FL_FC_HOST) : "novaplay";
    }

    function hostName() {
        try {
            if (global.LiveViewHost && LiveViewHost.getCurrent) return LiveViewHost.getCurrent().name;
        } catch (e) { /* ignore */ }
        var n = qs("liveHostName") || qs("lvHostName") || qs("ldAbHostNm");
        if (n && n.textContent) return n.textContent.trim();
        return "主播";
    }

    function snap() {
        var S = Store();
        return S ? S.snapshot(hostId()) : null;
    }

    var SKIN_ICON = {
        ember: "fa-fire",
        frost: "fa-snowflake",
        neon: "fa-bolt",
        aurora: "fa-wand-magic-sparkles",
        royal: "fa-crown",
        myth: "fa-dragon"
    };

    function skinKey(levelObj) {
        var s = levelObj && levelObj.skin ? String(levelObj.skin) : "none";
        return s === "none" || !s ? "" : s;
    }

    function lightboardHtml(levelObj, opts) {
        if (!levelObj) return "";
        opts = opts || {};
        var skin = skinKey(levelObj);
        var ic = SKIN_ICON[skin] || "fa-fan";
        var dim = opts.dim ? " is-dim" : "";
        var title = opts.dim ? "灯牌已熄灭 · 互动后重新点亮" : ("粉丝团 Lv." + levelObj.level + " " + levelObj.name + (skin || (levelObj.skinAsset && levelObj.skinAsset.dataUrl) ? " · 专属皮肤" : ""));
        var icon = (levelObj.skinAsset && levelObj.skinAsset.dataUrl)
            ? '<img class="fc-skin-img" src="' + levelObj.skinAsset.dataUrl + '" alt="">'
            : '<i class="fa-solid ' + ic + '"></i>';
        return (
            '<span class="fc-lightboard' + (skin ? " fc-skin-" + skin : "") + dim + (opts.compact ? " fc-lightboard--mini" : "") + '" title="' + title + '">' +
            icon + '<span class="lv">Lv.' + levelObj.level + "</span></span>"
        );
    }

    function fxMediaHtml(asset, cls) {
        if (!asset || !asset.dataUrl) return "";
        var mime = String(asset.mime || "");
        var name = String(asset.name || "");
        if (/^video\//.test(mime) || /\.(mp4|webm|mov)$/i.test(name)) {
            return '<video class="' + cls + '" src="' + asset.dataUrl + '" autoplay muted loop playsinline></video>';
        }
        return '<img class="' + cls + '" src="' + asset.dataUrl + '" alt="">';
    }

    function levelByNumber(n) {
        var list = (Store() && Store().load().levels) || [];
        var hit = null;
        list.forEach(function (lv) {
            if (Number(lv.level) === Number(n)) hit = lv;
        });
        return hit;
    }

    function giftEmoji(name) {
        var n = String(name || "");
        if (/玫瑰/.test(n)) return "🌹";
        if (/钻石/.test(n)) return "💎";
        if (/火箭/.test(n)) return "🚀";
        if (/啤酒/.test(n)) return "🍺";
        if (/蛋糕/.test(n)) return "🎂";
        if (/独角兽/.test(n)) return "🦄";
        if (/小心心|心/.test(n) && !/心意/.test(n)) return "💗";
        return "🎁";
    }

    var giftComboQueue = [];
    var giftComboBusy = [null, null];
    var GIFT_COMBO_MAX = 2;
    var GIFT_COMBO_HOLD = 2000;

    function giftComboRoot() {
        return document.getElementById("liveGiftCombo") || document.getElementById("lvGiftCombo");
    }

    function clearGiftBanners() {
        giftComboQueue = [];
        giftComboBusy = [null, null];
        var root = giftComboRoot();
        if (root) root.innerHTML = "";
    }

    function flushGiftBanners() {
        var root = giftComboRoot();
        if (!root) return;
        for (var i = 0; i < GIFT_COMBO_MAX; i++) {
            if (giftComboBusy[i] || !giftComboQueue.length) continue;
            showGiftBanner(root, i, giftComboQueue.shift());
        }
    }

    function showGiftBanner(root, slot, item) {
        var el = document.createElement("div");
        var skin = item.skin || skinKey(item.levelObj);
        var lv = item.levelObj || null;
        el.className = "live-gift-combo-item" + (skin ? " fc-skin-" + skin : "");
        var board = lv ? lightboardHtml(lv) : "";
        var rawGift = String(item.gift || "礼物");
        var parsed = rawGift.match(/^(.*?)(?:\s*[×xX]\s*(\d+)\s*)?$/);
        var giftName = ((parsed && parsed[1]) ? parsed[1] : rawGift).trim() || "礼物";
        var emoji = item.emoji || giftEmoji(giftName);
        var count = item.count || (parsed && parsed[2] ? Number(parsed[2]) : 1) || 1;
        el.innerHTML =
            '<span class="gci-av">' + escFc(String(item.name || "粉").charAt(0)) + "</span>" +
            '<span class="gci-meta">' + board + '<b class="gci-name">' + escFc(item.name || "观众") + "</b></span>" +
            '<span class="gci-sent">送出</span>' +
            '<span class="gci-gift">' + emoji + " " + escFc(giftName) + "</span>" +
            '<span class="gci-x">x' + count + "</span>";
        root.appendChild(el);
        giftComboBusy[slot] = el;
        setTimeout(function () {
            el.classList.add("is-out");
            setTimeout(function () {
                if (el.parentNode) el.parentNode.removeChild(el);
                if (giftComboBusy[slot] === el) giftComboBusy[slot] = null;
                flushGiftBanners();
            }, 320);
        }, GIFT_COMBO_HOLD);
    }

    function pushGiftBanner(item) {
        if (!item) return;
        giftComboQueue.push(item);
        flushGiftBanners();
    }

    function danmuClass(levelObj) {
        if (!levelObj) return "";
        if (levelObj.danmu === "rainbow") return "fc-dm-rainbow";
        if (levelObj.danmu === "gold") return "fc-dm-gold";
        if (levelObj.danmu === "gradient") return "fc-dm-gradient";
        return "";
    }

    function levelByDanmuKind(kind) {
        var S = Store();
        var list = (S && S.load ? S.load().levels : null) || [];
        for (var i = 0; i < list.length; i++) {
            if (list[i].danmu === kind) return list[i];
        }
        return null;
    }

    function levelByEntranceKind(kind) {
        var S = Store();
        var list = (S && S.load ? S.load().levels : null) || [];
        for (var i = 0; i < list.length; i++) {
            if (list[i].entrance === kind) return list[i];
        }
        return null;
    }

    function privilegeExampleCast() {
        return [
            { name: "Aria", level: levelByDanmuKind("gradient") || levelByEntranceKind("simple"), av: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=80" },
            { name: "Owl", level: levelByDanmuKind("gold") || levelByEntranceKind("luxury"), av: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=80" },
            { name: "WhaleX", level: levelByDanmuKind("rainbow") || levelByEntranceKind("legendary"), av: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=80" }
        ].filter(function (row) { return row.level; });
    }

    function danmuHostEl() {
        return qs("dmLayerScroll") || qs("lvDanmuLayer") || qs("danmakuLayer") || qs("ldAbGiftFly") || qs("lhDanmaku");
    }

    function paintDanmuEl(el, user, text, levelObj) {
        if (!el) return;
        var lv = levelObj || (memberByName(user) && memberByName(user).level);
        var cls = danmuClass(lv);
        if (cls) el.classList.add(cls);
        var label = (user ? user + "：" : "") + (text || "");
        if (cls && lv) {
            el.innerHTML = '<span class="fc-dm-tag">Lv.' + lv.level + "</span> " + escFc(label);
        } else if (!el.childElementCount) {
            el.textContent = label;
        }
    }

    function stageEl() {
        return (
            qs("liveRoomPlayer") ||
            qs("livePlayer") ||
            qs("ldAbPlayer") ||
            qs("lvStage") ||
            qs("lhStage") ||
            qs("hostStage")
        );
    }

    function ensureFxLayer() {
        var stage = stageEl();
        if (!stage) return null;
        var st = getComputedStyle(stage);
        if (st.position === "static") stage.style.position = "relative";
        var layer = stage.querySelector(".fc-fx-layer");
        if (!layer) {
            layer = document.createElement("div");
            layer.className = "fc-fx-layer";
        }
        if (layer.parentNode !== stage || stage.lastElementChild !== layer) {
            stage.appendChild(layer);
        }
        return layer;
    }

    function playEntrance(force, opts) {
        opts = opts || {};
        var s = snap() || {};
        var lv = opts.level || s.level;
        if (!lv) return;
        if (lv.entrance === "none" && !(lv.entranceAsset && lv.entranceAsset.dataUrl)) return;
        var key = "fl_fc_enter_" + (s.hostId || hostId()) + (opts.name ? "_" + opts.name : "_self");
        if (!force && !opts.name) {
            try {
                if (sessionStorage.getItem(key) === "1") return;
                sessionStorage.setItem(key, "1");
            } catch (e) { /* ignore */ }
        }
        var layer = ensureFxLayer();
        if (!layer) return;
        var kind = lv.entrance === "legendary" ? "legendary" : lv.entrance === "luxury" ? "luxury" : "simple";
        var kindLabel = kind === "legendary" ? "传说进场" : kind === "luxury" ? "豪华进场" : "进场特效";
        var el = document.createElement("div");
        el.className = "fc-entrance " + kind;
        var enterMedia = fxMediaHtml(lv.entranceAsset, "fc-entrance-media");
        if (enterMedia) el.classList.add("has-media");
        var who = opts.name || "我";
        var av = opts.avatar || "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80";
        el.innerHTML =
            '<span class="fc-entrance-shine" aria-hidden="true"></span>' +
            enterMedia +
            '<span class="fc-entrance-kind">' + kindLabel + "</span>" +
            '<span class="av" style="background-image:url(\'' + av + "')\"></span>" +
            '<div class="fc-entrance-copy"><b>' + escFc(who) + "</b><em>粉丝团 Lv." + lv.level + " " + escFc(lv.name) + "</em></div>";
        layer.appendChild(el);
        setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, kind === "legendary" ? 4200 : 3200);
    }

    function spawnPrivilegeDanmu(user, text, levelObj) {
        var host = danmuHostEl();
        if (!host) return;
        var id = host.id || "";
        var el;
        if (id === "lhDanmaku") {
            el = document.createElement("div");
            el.className = "lh-dm is-chat";
            paintDanmuEl(el, user, text, levelObj);
            host.appendChild(el);
            while (host.children.length > 6) host.removeChild(host.firstChild);
            return;
        }
        el = document.createElement(id === "dmLayerScroll" || id === "lvDanmuLayer" ? "span" : "div");
        if (id === "ldAbGiftFly") el.className = "fly chat";
        else if (id === "danmakuLayer") el.className = "danmaku-item chat";
        else el.className = "dm-line";
        el.style.top = (10 + Math.random() * 58) + "%";
        if (id === "danmakuLayer" || id === "ldAbGiftFly") {
            el.style.setProperty("--dm-fly-dur", (7 + Math.random() * 4) + "s");
        }
        paintDanmuEl(el, user, text, levelObj);
        host.appendChild(el);
        setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 9000);
        while (host.children.length > 22) host.removeChild(host.firstChild);
    }

    var privExTimer = 0;
    function startPrivilegeExamples() {
        if (privExTimer) {
            clearInterval(privExTimer);
            privExTimer = 0;
        }
        var cast = privilegeExampleCast();
        if (!cast.length) return;
        var enterRows = cast.filter(function (row) { return row.level.entrance && row.level.entrance !== "none"; });
        enterRows.forEach(function (row, i) {
            setTimeout(function () {
                playEntrance(true, { name: row.name, level: row.level, avatar: row.av });
            }, 500 + i * 1700);
        });
        var dmRows = cast.filter(function (row) { return row.level.danmu && row.level.danmu !== "none"; });
        if (!dmRows.length) return;
        var lines = ["今晚太稳了", "灯牌亮起来了", "冲冲冲", "这段绝了", "已订阅求 Encore"];
        function shoot() {
            var row = dmRows[Math.floor(Math.random() * dmRows.length)];
            spawnPrivilegeDanmu(row.name, lines[Math.floor(Math.random() * lines.length)], row.level);
        }
        setTimeout(shoot, 350);
        setTimeout(shoot, 1200);
        setTimeout(shoot, 2100);
        privExTimer = setInterval(shoot, 2600);
    }

    function playGiftFx(giftName, price) {
        var s = snap();
        if (!s || !s.level) return;
        if (s.level.giftFx === "none" && !(s.level.giftFxAsset && s.level.giftFxAsset.dataUrl)) return;
        var layer = ensureFxLayer();
        if (!layer) return;
        var kind = s.level.giftFx;
        var el = document.createElement("div");
        el.className = "fc-gift-fx " + kind;
        var label = giftName || "礼物";
        var giftMedia = fxMediaHtml(s.level.giftFxAsset, "fc-gift-media");
        var text = "";
        if (kind === "named") {
            text = "Lv." + s.level.level + " 传说粉专属<br>" + label + (price ? " · " + price + " USDT" : "");
        } else if (kind === "burst") {
            text = "✦ 粉丝团专属特效 · " + label + " ✦";
        } else {
            text = "粉丝团光轨 · " + label;
        }
        if (giftMedia) {
            el.classList.add("has-media");
            el.innerHTML = giftMedia + '<span class="fc-gift-fx-cap">' + text + "</span>";
        } else {
            el.innerHTML = text;
        }
        layer.appendChild(el);
        setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2000);
    }

    function applyDanmuStyle(el, name) {
        if (!el) return;
        var lv = null;
        if (name) {
            var m = memberByName(name);
            lv = m && m.level;
        }
        if (!lv) {
            var s = snap();
            lv = s && s.level;
        }
        var cls = danmuClass(lv);
        if (!cls) return;
        el.classList.add(cls);
        if (lv && el.dataset.fcDm !== "1") {
            el.dataset.fcDm = "1";
            var raw = el.textContent || "";
            el.innerHTML = '<span class="fc-dm-tag">Lv.' + lv.level + "</span> " + escFc(raw);
        }
    }

    function prefixBadge(htmlName) {
        var s = snap();
        if (!s || !s.level || s.boardLit === false) return htmlName;
        return lightboardHtml(s.level) + htmlName;
    }

    function refreshJoinButtons() {
        var s = snap();
        document.querySelectorAll("[data-fc-join]").forEach(function (btn) {
            if (!s) return;
            var compact = !!btn.closest(".fc-join-slot, .lv-host, .ld-ab-host-chip");
            if (s.isMember && s.level) {
                btn.classList.add("is-member");
                btn.innerHTML = '<i class="fa-solid fa-fan"></i><span class="lbl">' + (compact ? "Lv." + s.level.level : "粉丝团 Lv." + s.level.level) + "</span>";
                btn.title = s.level.name + " · 亲密值 " + s.member.intimacy;
            } else {
                btn.classList.remove("is-member");
                var hs = s.hostSettings;
                var fee = hs.paid && hs.price ? hs.price + "U" : "免费";
                btn.innerHTML = '<i class="fa-solid fa-fan"></i><span class="lbl">' + (compact ? "粉丝团" : "粉丝团 " + fee) + "</span>";
                btn.title = "申请加入粉丝团" + (hs.paid && hs.price ? " · " + fee : " · 免费");
            }
        });
    }

    function bindJoinBtn(b) {
        if (!b || b.getAttribute("data-fc-bound") === "1") return b;
        b.setAttribute("data-fc-bound", "1");
        function go(e) {
            e.stopPropagation();
            openJoinModal();
        }
        b.addEventListener("click", go, true);
        return b;
    }

    function makeJoinBtn() {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "fc-join-btn";
        b.setAttribute("data-fc-join", "1");
        return bindJoinBtn(b);
    }

    function injectJoinIfNeeded() {
        document.querySelectorAll(".live-host-chip [data-fc-join]").forEach(function (btn) {
            var slot = qs("fcJoinSlot") || document.querySelector("[data-fc-join-slot]");
            if (slot) slot.appendChild(btn);
            else btn.remove();
        });
        document.querySelectorAll("[data-fc-join-slot]").forEach(function (slot) {
            if (!slot.querySelector("[data-fc-join]")) slot.appendChild(makeJoinBtn());
            if (slot.getAttribute("data-fc-slot-bound") === "1") return;
            slot.setAttribute("data-fc-slot-bound", "1");
            slot.addEventListener("click", function (e) {
                if (!e.target.closest("[data-fc-join]")) return;
                e.stopPropagation();
                openJoinModal();
            }, true);
        });
        var anchors = [qs("btnFollow"), qs("ldAbBtnFollow"), qs("lvBtnFollow")];
        anchors.forEach(function (a) {
            if (!a || !a.parentNode) return;
            if (a.closest(".live-host-chip, .ld-ab-host-chip, .lv-host")) return;
            if (a.parentNode.querySelector("[data-fc-join]")) return;
            if (document.querySelector("[data-fc-join-slot] [data-fc-join]")) return;
            a.insertAdjacentElement("afterend", makeJoinBtn());
        });
        bindSheetChrome();
        refreshJoinButtons();
    }

    function sheetEl() {
        return qs("liveFanClubSheet");
    }

    function bindSheetChrome() {
        var sheet = sheetEl();
        if (sheet && sheet.getAttribute("data-fc-sheet-bound") !== "1") {
            sheet.setAttribute("data-fc-sheet-bound", "1");
            sheet.addEventListener("click", function (e) { e.stopPropagation(); });
        }
        var cancel = qs("fcJoinCancel");
        if (cancel && cancel.getAttribute("data-fc-bound") !== "1") {
            cancel.setAttribute("data-fc-bound", "1");
            cancel.addEventListener("click", closeJoinModal);
        }
        var ok = qs("fcJoinOk");
        if (ok && ok.getAttribute("data-fc-ok-bound") !== "1") {
            ok.setAttribute("data-fc-ok-bound", "1");
            ok.addEventListener("click", confirmJoin);
        }
        bindPayChrome();
        bindLeaveChrome();
    }

    function bindLeaveChrome() {
        if (global.__fcLeaveBound) return;
        global.__fcLeaveBound = true;
        document.addEventListener("click", function (e) {
            if (e.target.closest("#fcJoinLeave")) {
                e.preventDefault();
                confirmLeave();
                return;
            }
            if (e.target.closest("#fcDimBoard")) {
                e.preventDefault();
                var S = Store();
                if (S && S.dimBoard) S.dimBoard();
                refreshJoinButtons();
                fillJoinPanel(snap() || {}, S);
                toast("灯牌已熄灭（演示）");
            }
        });
    }

    function modalHost() {
        return qs("liveRoomOverlay") || qs("lvStage") || document.body;
    }

    function payStepsHtml() {
        return (
            '<div class="fc-pay-step" id="fcPayRecharge">' +
            '  <div class="fc-pay-warn"><i class="fa-solid fa-circle-exclamation"></i><span id="fcPayNeedText">余额不足，请先充值后再加入粉丝团。</span></div>' +
            '  <div class="fc-pay-rows">' +
            '    <div class="row"><span>当前余额</span><b id="fcPayBalNow">—</b></div>' +
            '    <div class="row"><span>入团费用</span><b id="fcPayDue">—</b></div>' +
            '    <div class="row need"><span>还需充值</span><b id="fcPayGap">—</b></div>' +
            "  </div>" +
            '  <div class="fc-pay-amts" id="fcPayAmts">' +
            '    <button type="button" data-fc-amt="50">50 USDT</button>' +
            '    <button type="button" data-fc-amt="100" class="on">100 USDT</button>' +
            '    <button type="button" data-fc-amt="200">200 USDT</button>' +
            "  </div>" +
            '  <div class="fc-pay-actions">' +
            '    <button type="button" class="ghost" id="fcPayRechargeBack">返回</button>' +
            '    <button type="button" class="fc-sheet-cta" id="fcPayRechargeOk" style="margin:0;flex:1.4">确认充值</button>' +
            "  </div>" +
            '  <button type="button" class="fc-pay-link" id="fcPayGoWallet">前往充值页</button>' +
            "</div>" +
            '<div class="fc-pay-step" id="fcPayPwd">' +
            '  <div class="fc-pay-rows">' +
            '    <div class="row"><span>支付项目</span><b>粉丝团入团</b></div>' +
            '    <div class="row"><span>支付金额</span><b id="fcPwdAmt">—</b></div>' +
            '    <div class="row"><span>扣款后余额</span><b id="fcPwdAfter">—</b></div>' +
            "  </div>" +
            '  <div class="fc-pwd-stage"><h4>请输入支付密码</h4><p>6 位资金密码 · 与登录密码不同</p></div>' +
            '  <div class="fc-pwd-dots" id="fcPwdDots"><span></span><span></span><span></span><span></span><span></span><span></span></div>' +
            '  <div class="fc-pwd-pad" id="fcPwdPad">' +
            '    <button type="button" data-digit="1">1</button><button type="button" data-digit="2">2</button><button type="button" data-digit="3">3</button>' +
            '    <button type="button" data-digit="4">4</button><button type="button" data-digit="5">5</button><button type="button" data-digit="6">6</button>' +
            '    <button type="button" data-digit="7">7</button><button type="button" data-digit="8">8</button><button type="button" data-digit="9">9</button>' +
            '    <button type="button" data-action="clear"><i class="fa-solid fa-delete-left"></i></button>' +
            '    <button type="button" data-digit="0">0</button>' +
            '    <button type="button" data-action="submit"><i class="fa-solid fa-check"></i></button>' +
            "  </div>" +
            '  <p class="fc-pwd-hint">演示密码 <b style="color:#c4b5fd">123456</b></p>' +
            '  <button type="button" class="ghost" id="fcPayPwdBack" style="height:40px;border:0;border-radius:12px;background:rgba(255,255,255,.08);color:#fff;font-weight:700;cursor:pointer">返回</button>' +
            "</div>"
        );
    }

    function joinBodyHtml() {
        return (
            '<div class="fc-sheet-body" id="fcJoinMain">' +
            '  <div class="fc-sheet-hero">' +
            '    <div class="fc-sheet-mark" aria-hidden="true"><i class="fa-solid fa-fan"></i></div>' +
            "    <div>" +
            '      <div class="fc-sheet-kicker" id="fcJoinKicker">FAN CLUB</div>' +
            '      <p class="fc-sheet-lead" id="fcJoinLead"></p>' +
            "    </div>" +
            "  </div>" +
            '  <div class="fc-fee-card" id="fcJoinFeeCard">' +
            '    <div class="fc-fee-label" id="fcJoinFeeLabel">入团费用</div>' +
            '    <div class="fc-price" id="fcJoinPrice"></div>' +
            '    <div class="fc-fee-hint" id="fcJoinFeeHint"></div>' +
            '    <div class="fc-level-track" id="fcJoinLevelTrack" hidden><div class="fc-level-fill" id="fcJoinLevelFill"></div></div>' +
            "  </div>" +
            '  <div class="fc-priv-head" id="fcJoinPrivHead">入团即享</div>' +
            '  <ul class="fc-priv">' +
            '    <li><span class="fc-priv-ic" data-ic="badge" aria-hidden="true"><i class="fa-solid fa-id-badge"></i></span><span><b>粉丝灯牌</b><em>出现在公屏发言、弹幕昵称旁与送礼横条上；飘屏弹幕另走等级样式</em><span class="fc-board-demo" id="fcPrivBoardDemo"></span></span></li>' +
            '    <li><span class="fc-priv-ic" data-ic="fx" aria-hidden="true"><i class="fa-solid fa-wand-magic-sparkles"></i></span><span><b>身份特效</b><em>升级解锁弹幕样式、进场特效与礼物效果</em></span></li>' +
            '    <li><span class="fc-priv-ic" data-ic="heart" aria-hidden="true"><i class="fa-solid fa-heart"></i></span><span><b>亲密升级</b><em>看播、发言、送礼累计亲密值，每日有上限</em></span></li>' +
            "  </ul>" +
            '  <div class="fc-rules" id="fcJoinRules">' +
            '    <div class="fc-priv-head">如何获得亲密值</div>' +
            '    <p class="fc-rules-lead">入团后，以下行为会给<strong>当前主播</strong>累计亲密值；达到阈值即可升级。后台可调整分值与上限。</p>' +
            '    <ul class="fc-rules-list" id="fcJoinRulesList"></ul>' +
            '    <p class="fc-rules-foot">未入团前的互动不计。关注、订阅、上麦、举报不计。每日上限按自然日重置，亲密值不跨主播。粉丝团身份不过期；灯牌连续 7 日无互动会熄灭（身份仍保留）。可随时退团，费用不退。</p>' +
            "  </div>" +
            '  <div class="fc-wallet" id="fcJoinBal"></div>' +
            '  <button type="button" class="fc-sheet-cta" id="fcJoinOk">确认加入</button>' +
            '  <button type="button" class="fc-leave-btn" id="fcJoinLeave" hidden>退出粉丝团</button>' +
            "</div>" +
            payStepsHtml()
        );
    }

    function ensureModal() {
        if (sheetEl() || qs("fcJoinOvl")) return;
        var ov = document.createElement("div");
        ov.id = "fcJoinOvl";
        ov.className = "fc-modal-ovl";
        ov.innerHTML =
            '<div class="fc-modal" role="dialog" aria-labelledby="fcJoinTitle">' +
            '  <div class="fc-modal-head">' +
            '    <h3 id="fcJoinTitle">加入粉丝团</h3>' +
            '    <button type="button" class="fc-modal-x" id="fcJoinCancel" aria-label="关闭"><i class="fa-solid fa-xmark"></i></button>' +
            "  </div>" +
            joinBodyHtml() +
            "</div>";
        modalHost().appendChild(ov);
        ov.addEventListener("click", function (e) {
            if (e.target === ov) closeJoinModal();
        });
        bindSheetChrome();
    }

    var RULE_IC = {
        join: "fa-handshake",
        watch_min: "fa-clock",
        chat: "fa-comment-dots",
        danmu: "fa-bolt",
        cheer: "fa-thumbs-up",
        gift_usdt: "fa-gift",
        share: "fa-share-nodes"
    };

    function rulePtsLabel(r) {
        var n = Number(r.points) || 0;
        if (r.id === "gift_usdt") return "+" + n + " / 1 USDT";
        if (r.id === "watch_min") return "+" + n + " / 分钟";
        return "+" + n + " / 次";
    }

    function ruleCapLabel(r) {
        var cap = Number(r.cap) || 0;
        if (r.capType === "once") return "奖励仅 " + cap + " 次";
        if (r.id === "gift_usdt") return "每日该行为最多 +" + cap + " 亲密值";
        if (r.id === "watch_min") return "每日最多计 " + cap + " 分钟";
        return "每日最多 " + cap + " 次";
    }

    function fillJoinRules(s) {
        var list = qs("fcJoinRulesList");
        if (!list) return;
        var rules = (s && s.rules && s.rules.length) ? s.rules : ((Store() && Store().DEFAULT_RULES) || []);
        list.innerHTML = rules.map(function (r) {
            var ic = RULE_IC[r.id] || "fa-heart";
            return (
                "<li>" +
                '<i class="fa-solid ' + ic + '" aria-hidden="true"></i>' +
                '<span class="nm">' + escFc(r.name) + "</span>" +
                '<span class="pts">' + escFc(rulePtsLabel(r)) + "</span>" +
                '<span class="cap">' + escFc(ruleCapLabel(r)) + "</span>" +
                "</li>"
            );
        }).join("");
    }

    function fillJoinPanel(s, S) {
        var body = qs("fcJoinMain") || document.querySelector(".fc-sheet-body");
        var title = qs("fcJoinTitle");
        var kicker = qs("fcJoinKicker");
        var lead = qs("fcJoinLead");
        var price = qs("fcJoinPrice");
        var feeCard = qs("fcJoinFeeCard");
        var feeLabel = qs("fcJoinFeeLabel");
        var feeHint = qs("fcJoinFeeHint");
        var track = qs("fcJoinLevelTrack");
        var fill = qs("fcJoinLevelFill");
        var privHead = qs("fcJoinPrivHead");
        var bal = qs("fcJoinBal");
        var ok = qs("fcJoinOk");
        var leaveBtn = qs("fcJoinLeave");
        var host = hostName();
        fillJoinRules(s);
        var boardDemo = qs("fcPrivBoardDemo");
        if (boardDemo) {
            var previewLv = (s.isMember && s.level) ? s.level : ((s.levels && s.levels[0]) || { level: 1, name: "初心粉", skin: "none" });
            boardDemo.innerHTML = lightboardHtml(previewLv, { dim: !!(s.isMember && s.boardLit === false) });
        }
        if (body) body.classList.toggle("is-member", !!(s.isMember && s.level));
        if (s.isMember && s.level && s.member) {
            var next = s.nextLevel;
            var cur = Number(s.member.intimacy) || 0;
            var floor = Number(s.level.intimacy) || 0;
            var ceil = next ? Number(next.intimacy) : floor;
            var pct = next && ceil > floor ? Math.max(6, Math.min(100, Math.round(((cur - floor) / (ceil - floor)) * 100))) : 100;
            if (title) title.textContent = "我的粉丝团";
            if (kicker) kicker.textContent = "LV." + s.level.level + " · " + s.level.name;
            if (lead) lead.textContent = "你已加入「" + host + "」粉丝团";
            if (feeCard) {
                feeCard.classList.add("is-member");
                feeCard.classList.remove("is-free");
            }
            if (feeLabel) feeLabel.textContent = "当前亲密值";
            if (price) price.innerHTML = String(cur) + '<span class="u">亲密值</span>';
            if (feeHint) feeHint.textContent = next ? ("距 " + next.name + " 还需 " + (ceil - cur)) : "已满级";
            if (track) track.hidden = false;
            if (fill) fill.style.width = pct + "%";
            if (privHead) privHead.textContent = "已解锁权益";
            if (bal) {
                bal.innerHTML = s.boardLit
                    ? '<i class="fa-solid fa-fan"></i>灯牌已点亮 · 7 日内互动可保持 <button type="button" class="fc-link" id="fcDimBoard">演示熄灭</button>'
                    : '<i class="fa-solid fa-fan"></i>灯牌已熄灭 · 看播或发言即可重新点亮';
            }
            if (ok) ok.style.display = "none";
            if (leaveBtn) leaveBtn.hidden = false;
            return;
        }
        var hs = s.hostSettings || { paid: false, price: 0 };
        if (title) title.textContent = "加入粉丝团";
        if (kicker) kicker.textContent = host ? String(host).replace(/^@/, "").toUpperCase() : "FAN CLUB";
        if (lead) {
            lead.textContent = hs.paid
                ? "加入「" + host + "」粉丝团，解锁灯牌与等级特权"
                : "「" + host + "」已开放免费入团，加入即可点亮灯牌";
        }
        if (feeCard) {
            feeCard.classList.remove("is-member");
            feeCard.classList.toggle("is-free", !hs.paid);
        }
        if (feeLabel) feeLabel.textContent = "入团费用";
        if (price) {
            price.innerHTML = hs.paid
                ? Number(hs.price).toFixed(2) + '<span class="u">USDT</span>'
                : '免费<span class="u">入团</span>';
        }
        if (feeHint) {
            feeHint.textContent = hs.paid ? "从钱包 USDT 余额扣除，入团后不退款" : "无需支付，确认后立即生效";
        }
        if (track) track.hidden = true;
        if (privHead) privHead.textContent = "入团即享";
        if (bal) {
            bal.innerHTML = '<i class="fa-solid fa-wallet"></i>钱包可用 ' + S.walletBalance().toFixed(2) + " USDT";
        }
        if (ok) {
            ok.style.display = "";
            ok.classList.toggle("is-paid", !!hs.paid);
            ok.innerHTML = hs.paid
                ? '<i class="fa-solid fa-wallet" aria-hidden="true"></i><span>支付 ' + Number(hs.price).toFixed(2) + " USDT 加入</span>"
                : '<i class="fa-solid fa-fan" aria-hidden="true"></i><span>免费加入</span>';
        }
        if (leaveBtn) leaveBtn.hidden = true;
    }

    var pwdBuf = "";
    var rechargePick = 100;

    function joinPrice() {
        var s = snap() || {};
        var hs = s.hostSettings || { paid: false, price: 0 };
        return hs.paid ? Number(hs.price) || 0 : 0;
    }

    function addWallet(amt) {
        amt = Number(amt) || 0;
        if (global.LiveWalletStore && LiveWalletStore.add) return LiveWalletStore.add(amt);
        try {
            var k = "goodfans_wallet_usdt";
            var b = parseFloat(localStorage.getItem(k));
            if (isNaN(b)) b = 100;
            b = Math.round((b + amt) * 100) / 100;
            localStorage.setItem(k, String(b));
            return b;
        } catch (e) {
            return 0;
        }
    }

    function verifyPayPwd(pwd) {
        if (global.FLPayPasswordStore && FLPayPasswordStore.verify) return !!FLPayPasswordStore.verify(pwd);
        return String(pwd) === "123456";
    }

    function showFcStep(name) {
        var main = qs("fcJoinMain");
        var rec = qs("fcPayRecharge");
        var pwd = qs("fcPayPwd");
        if (main) main.style.display = name === "main" ? "" : "none";
        if (rec) rec.classList.toggle("on", name === "recharge");
        if (pwd) pwd.classList.toggle("on", name === "pwd");
        var title = qs("fcJoinTitle");
        if (title) {
            var s = snap() || {};
            title.textContent = name === "recharge"
                ? "余额不足，去充值"
                : name === "pwd"
                    ? "输入支付密码"
                    : (s.isMember ? "我的粉丝团" : "加入粉丝团");
        }
    }

    function money(n) {
        return (Math.round(Number(n) * 100) / 100).toFixed(2) + " USDT";
    }

    function fillPaySummary() {
        var S = Store();
        var price = joinPrice();
        var bal = S ? S.walletBalance() : 0;
        var gap = Math.max(0, price - bal);
        var setTxt = function (id, v) {
            var el = qs(id);
            if (el) el.textContent = v;
        };
        setTxt("fcPayBalNow", money(bal));
        setTxt("fcPayDue", money(price));
        setTxt("fcPayGap", money(gap));
        setTxt("fcPayNeedText", "钱包余额不足，还需 " + money(gap) + " 才能加入粉丝团。");
        setTxt("fcPwdAmt", money(price));
        setTxt("fcPwdAfter", money(Math.max(0, bal - price)));
        if (gap > 0) {
            rechargePick = gap <= 50 ? 50 : gap <= 100 ? 100 : 200;
            document.querySelectorAll("[data-fc-amt]").forEach(function (b) {
                b.classList.toggle("on", Number(b.getAttribute("data-fc-amt")) === rechargePick);
            });
        }
    }

    function renderPwdDots(err) {
        var wrap = qs("fcPwdDots");
        if (!wrap) return;
        wrap.querySelectorAll("span").forEach(function (dot, i) {
            dot.classList.toggle("on", !err && i < pwdBuf.length);
            dot.classList.toggle("err", !!err);
        });
    }

    function submitPayPwd() {
        if (pwdBuf.length < 6) return;
        if (!verifyPayPwd(pwdBuf)) {
            renderPwdDots(true);
            toast("支付密码错误");
            setTimeout(function () {
                pwdBuf = "";
                renderPwdDots(false);
            }, 420);
            return;
        }
        finishJoin();
    }

    function bindPayChrome() {
        var amts = qs("fcPayAmts");
        if (amts && amts.getAttribute("data-fc-bound") !== "1") {
            amts.setAttribute("data-fc-bound", "1");
            amts.addEventListener("click", function (e) {
                var btn = e.target.closest("[data-fc-amt]");
                if (!btn) return;
                rechargePick = Number(btn.getAttribute("data-fc-amt")) || 100;
                amts.querySelectorAll("[data-fc-amt]").forEach(function (b) {
                    b.classList.toggle("on", b === btn);
                });
            });
        }
        var recOk = qs("fcPayRechargeOk");
        if (recOk && recOk.getAttribute("data-fc-bound") !== "1") {
            recOk.setAttribute("data-fc-bound", "1");
            recOk.addEventListener("click", function () {
                addWallet(rechargePick);
                toast("充值成功 +" + rechargePick + " USDT");
                fillPaySummary();
                fillJoinPanel(snap() || {}, Store());
                if (Store().walletBalance() >= joinPrice()) {
                    pwdBuf = "";
                    renderPwdDots(false);
                    showFcStep("pwd");
                }
            });
        }
        var recBack = qs("fcPayRechargeBack");
        if (recBack && recBack.getAttribute("data-fc-bound") !== "1") {
            recBack.setAttribute("data-fc-bound", "1");
            recBack.addEventListener("click", function () { showFcStep("main"); });
        }
        var goWallet = qs("fcPayGoWallet");
        if (goWallet && goWallet.getAttribute("data-fc-bound") !== "1") {
            goWallet.setAttribute("data-fc-bound", "1");
            goWallet.addEventListener("click", function () {
                var need = Math.max(0, joinPrice() - (Store() ? Store().walletBalance() : 0));
                var web = /pages-web/.test(location.pathname);
                if (web) {
                    location.href = "recharge.html?need=" + encodeURIComponent(String(Math.ceil(need || 0)));
                    return;
                }
                toast("请选择充值金额后点确认充值");
            });
        }
        var pad = qs("fcPwdPad");
        if (pad && pad.getAttribute("data-fc-bound") !== "1") {
            pad.setAttribute("data-fc-bound", "1");
            pad.addEventListener("click", function (e) {
                var btn = e.target.closest("button");
                if (!btn) return;
                var act = btn.getAttribute("data-action");
                var digit = btn.getAttribute("data-digit");
                if (act === "clear") {
                    pwdBuf = pwdBuf.slice(0, -1);
                    renderPwdDots(false);
                    return;
                }
                if (act === "submit") {
                    submitPayPwd();
                    return;
                }
                if (digit && pwdBuf.length < 6) {
                    pwdBuf += digit;
                    renderPwdDots(false);
                    if (pwdBuf.length === 6) submitPayPwd();
                }
            });
        }
        var pwdBack = qs("fcPayPwdBack");
        if (pwdBack && pwdBack.getAttribute("data-fc-bound") !== "1") {
            pwdBack.setAttribute("data-fc-bound", "1");
            pwdBack.addEventListener("click", function () { showFcStep("main"); });
        }
    }

    function closeJoinModal() {
        showFcStep("main");
        pwdBuf = "";
        renderPwdDots(false);
        var sheet = sheetEl();
        if (sheet) {
            sheet.classList.remove("show");
            sheet.setAttribute("aria-hidden", "true");
        }
        var ov = qs("fcJoinOvl");
        if (ov) ov.classList.remove("open");
        try {
            if (typeof window.syncLiveRoomSheetBackdrop === "function") window.syncLiveRoomSheetBackdrop();
        } catch (e) { /* ignore */ }
    }

    function openJoinModal() {
        try {
            var S = Store();
            if (!S) {
                toast("粉丝团暂不可用");
                return;
            }
            ensureModal();
            bindSheetChrome();
            fillJoinPanel(snap() || {}, S);
            showFcStep("main");
            var sheet = sheetEl();
            if (sheet) {
                var overlay = qs("liveRoomOverlay");
                if (overlay && sheet.parentNode !== overlay) overlay.appendChild(sheet);
                ["liveGiftSheet", "liveShareSheet", "liveSettingsPop", "liveMoreSheet", "liveToolSheet"].forEach(function (id) {
                    var el = qs(id);
                    if (el) el.classList.remove("show");
                });
                sheet.classList.add("show");
                sheet.setAttribute("aria-hidden", "false");
                try {
                    if (typeof window.syncLiveRoomSheetBackdrop === "function") window.syncLiveRoomSheetBackdrop();
                } catch (e2) { /* ignore */ }
                return;
            }
            var ov = qs("fcJoinOvl");
            if (ov) {
                var host = modalHost();
                if (host && ov.parentNode !== host) host.appendChild(ov);
                ov.classList.add("open");
            }
        } catch (err) {
            try { console.warn("[粉丝团] openJoinModal", err); } catch (e3) { /* ignore */ }
            toast("无法打开粉丝团");
        }
    }

    function finishJoin() {
        var S = Store();
        if (!S) return;
        var res = S.join(hostId());
        if (!res.ok && res.reason === "balance") {
            toast("余额不足，请先充值");
            fillPaySummary();
            showFcStep("recharge");
            return;
        }
        closeJoinModal();
        var paidTip = res.paid ? "已支付 " + res.paid + " USDT 并" : "";
        toast(res.already
            ? "你已在粉丝团中"
            : (res.rejoin ? paidTip + "重新加入粉丝团" : paidTip + "加入粉丝团"));
        if (!res.already) postJoinWelcomeChat();
        refreshJoinButtons();
        playEntrance(true);
    }

    function postJoinWelcomeChat() {
        var S = Store();
        var txt = "";
        try {
            var hs = S && S.getHostSettings ? S.getHostSettings(hostId()) : null;
            txt = hs && hs.welcome ? String(hs.welcome).trim() : "";
        } catch (e) { txt = ""; }
        if (!txt) return;
        var viewer = "我";
        try {
            var u = global.GoodfansAuth && GoodfansAuth.getUser ? GoodfansAuth.getUser() : null;
            viewer = (u && (u.displayName || u.name || u.nickname)) || "我";
        } catch (e2) { /* ignore */ }
        var line = viewer + " 加入粉丝团 · " + txt;
        var stream = qs("liveChatStream");
        if (stream) {
            var d = document.createElement("div");
            d.className = "live-chat-msg live-chat-in live-chat-sys fc-join-chat";
            d.innerHTML = "<b>系统:</b>" + escFc(line);
            stream.appendChild(d);
            stream.scrollTop = stream.scrollHeight;
            return;
        }
        var webBody = qs("chatBody");
        if (webBody) {
            var row = document.createElement("div");
            row.className = "chat-sys fc-join-chat";
            row.innerHTML = '<i class="fa-solid fa-fan" style="margin-right:4px"></i>' + escFc(line);
            webBody.appendChild(row);
            webBody.scrollTop = webBody.scrollHeight;
            return;
        }
        var abBody = qs("ldAbChatBody");
        if (abBody) {
            var ab = document.createElement("div");
            ab.className = "ld-ab-sys fc-join-chat";
            ab.innerHTML = '<i class="fa-solid fa-fan" style="margin-right:4px"></i>' + escFc(line);
            abBody.appendChild(ab);
            abBody.scrollTop = abBody.scrollHeight;
            return;
        }
        var hostFeed = qs("chatFeedInner");
        if (hostFeed) {
            var el = document.createElement("div");
            el.className = "chat-line is-system fc-join-chat";
            el.innerHTML = '<div class="chat-main"><div class="chat-msg"><span class="u">系统</span><span class="m">' + escFc(line) + "</span></div></div>";
            hostFeed.appendChild(el);
            return;
        }
        var h5Chat = qs("lvChat");
        if (h5Chat) {
            var h5 = document.createElement("div");
            h5.className = "line sys in fc-join-chat";
            h5.innerHTML = "<b>系统</b> " + escFc(line);
            h5Chat.appendChild(h5);
            h5Chat.scrollTop = h5Chat.scrollHeight;
        }
    }

    function confirmLeave() {
        var S = Store();
        if (!S || !S.leave) return;
        if (!window.confirm("确定退出该主播的粉丝团？\n\n退出后灯牌与特权立即失效，已付费用不退还。亲密值与等级会保留，再次加入需重新支付入团费用，入团奖励不再发放。")) return;
        S.leave();
        refreshJoinButtons();
        fillJoinPanel(snap() || {}, S);
        toast("已退出粉丝团");
    }

    function confirmJoin() {
        var S = Store();
        if (!S) return;
        var s = snap() || {};
        if (s.isMember) {
            closeJoinModal();
            return;
        }
        var price = joinPrice();
        if (!price) {
            finishJoin();
            return;
        }
        fillPaySummary();
        if (S.walletBalance() < price) {
            toast("余额不足，请先充值");
            showFcStep("recharge");
            return;
        }
        pwdBuf = "";
        renderPwdDots(false);
        showFcStep("pwd");
    }

    function award(action, extra) {
        var S = Store();
        if (!S) return;
        var r = S.award(action, Object.assign({ hostId: hostId() }, extra || {}));
        if (r && r.leveledUp) {
            toast("粉丝团升级为 Lv." + r.level.level + " " + r.level.name);
            refreshJoinButtons();
        }
        return r;
    }

    function muteRemainLabel(until) {
        var ms = Number(until) - Date.now();
        if (ms <= 0) return "灯牌亮";
        var h = Math.floor(ms / 3600000);
        var m = Math.max(1, Math.ceil((ms % 3600000) / 60000));
        if (h >= 20) return "禁言中 · 约 1 天";
        if (h >= 1) return "禁言中 · " + h + " 小时" + (m < 60 && h < 4 ? m + " 分" : "");
        return "禁言中 · " + m + " 分钟";
    }

    function muteHoursLabel(hours) {
        var h = Math.round(Number(hours) || 0);
        if (h >= 24 && h % 24 === 0) return (h / 24) + " 天";
        return h + " 小时";
    }

    function applyMuteHours(ov, hours) {
        var S = Store();
        var target = ov && ov.getAttribute("data-uid");
        var h = Math.round(Number(hours) || 0);
        if (!S || !S.mute || !target) return;
        if (h < 1) {
            toast("请填写至少 1 小时");
            return;
        }
        if (h > 24 * 30) {
            toast("最长 30 天");
            return;
        }
        S.mute(manageHostId(), target, h);
        ov.hidden = true;
        toast("已禁言 " + muteHoursLabel(h));
        fillHostDashboard(manageHostId());
    }

    function openMutePicker(uid, name) {
        var S = Store();
        if (!S || !S.mute) return;
        var ov = qs("fcMuteSheet");
        if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
        ov = document.createElement("div");
        ov.id = "fcMuteSheet";
        ov.className = "fc-mute-ovl";
        ov.innerHTML =
            '<div class="fc-mute-card" role="dialog" aria-labelledby="fcMuteTitle">' +
            '<h4 id="fcMuteTitle">禁言成员</h4>' +
            '<p id="fcMuteWho"></p>' +
            '<p class="fc-manage-hint">禁言期间不能公屏发言、不能发弹幕。时效到点自动解除。</p>' +
            '<div class="fc-mute-actions">' +
            '<button type="button" class="btn btn-secondary" data-fc-mute-h="1">1 小时</button>' +
            '<button type="button" class="btn btn-secondary" data-fc-mute-h="3">3 小时</button>' +
            '<button type="button" class="btn btn-secondary" data-fc-mute-h="24">1 天</button>' +
            "</div>" +
            '<div class="fc-mute-custom">' +
            '<span>自定义</span>' +
            '<input type="number" id="fcMuteCustomN" min="1" max="720" step="1" value="2" aria-label="自定义时长">' +
            '<div class="fc-mute-unit" id="fcMuteCustomUnit" data-unit="hour">' +
            '<button type="button" class="fc-mute-unit-btn" data-fc-unit-toggle aria-haspopup="listbox" aria-expanded="false">' +
            '<span data-fc-unit-label>小时</span><i class="fa-solid fa-chevron-down"></i></button>' +
            '<div class="fc-mute-unit-menu" hidden role="listbox">' +
            '<button type="button" role="option" class="is-on" data-fc-unit="hour">小时</button>' +
            '<button type="button" role="option" data-fc-unit="day">天</button>' +
            "</div></div>" +
            '<button type="button" class="btn btn-primary" data-fc-mute-apply>确定</button>' +
            "</div>" +
            '<button type="button" class="btn btn-secondary fc-mute-cancel" data-fc-mute-cancel>取消</button>' +
            "</div>";
        document.body.appendChild(ov);
        ov.setAttribute("data-uid", uid || "");
        var who = qs("fcMuteWho");
        if (who) who.textContent = "对「" + (name || "该成员") + "」选择禁言时长";
        ov.addEventListener("click", function (e) {
            var unitWrap = ov.querySelector(".fc-mute-unit");
            var unitMenu = ov.querySelector(".fc-mute-unit-menu");
            var unitBtn = ov.querySelector("[data-fc-unit-toggle]");
            function closeUnit() {
                if (unitMenu) unitMenu.hidden = true;
                if (unitWrap) unitWrap.classList.remove("open");
                if (unitBtn) unitBtn.setAttribute("aria-expanded", "false");
            }
            if (e.target === ov || (e.target.closest && e.target.closest("[data-fc-mute-cancel]"))) {
                ov.hidden = true;
                return;
            }
            var unitOpt = e.target.closest && e.target.closest("[data-fc-unit]");
            if (unitOpt && unitWrap) {
                var u = unitOpt.getAttribute("data-fc-unit") || "hour";
                unitWrap.setAttribute("data-unit", u);
                var lab = ov.querySelector("[data-fc-unit-label]");
                if (lab) lab.textContent = u === "day" ? "天" : "小时";
                ov.querySelectorAll("[data-fc-unit]").forEach(function (b) {
                    b.classList.toggle("is-on", b.getAttribute("data-fc-unit") === u);
                });
                closeUnit();
                return;
            }
            if (e.target.closest && e.target.closest("[data-fc-unit-toggle]")) {
                var open = unitMenu && unitMenu.hidden;
                if (open) {
                    if (unitMenu) unitMenu.hidden = false;
                    if (unitWrap) unitWrap.classList.add("open");
                    if (unitBtn) unitBtn.setAttribute("aria-expanded", "true");
                } else closeUnit();
                return;
            }
            closeUnit();
            var applyBtn = e.target.closest && e.target.closest("[data-fc-mute-apply]");
            if (applyBtn) {
                var n = Number((qs("fcMuteCustomN") || {}).value);
                var unit = (unitWrap && unitWrap.getAttribute("data-unit")) || "hour";
                applyMuteHours(ov, unit === "day" ? n * 24 : n);
                return;
            }
            var hBtn = e.target.closest && e.target.closest("[data-fc-mute-h]");
            if (!hBtn) return;
            applyMuteHours(ov, hBtn.getAttribute("data-fc-mute-h"));
        });
        ov.hidden = false;
    }

    function guardSpeak() {
        var S = Store();
        if (!S || !S.mutedUntil) return true;
        var until = S.mutedUntil(hostId());
        if (!until) return true;
        toast("你已被禁言，暂时不能发言或发弹幕（" + muteRemainLabel(until).replace("禁言中 · ", "") + "后解除）");
        return false;
    }

    function notifyChat() { return award("chat"); }
    function notifyDanmu() { return award("danmu"); }
    function notifyCheer() { return award("cheer"); }
    function notifyShare() { return award("share"); }
    function notifyGift(price, name) {
        var r = award("gift_usdt", { amount: price });
        playGiftFx(name, price);
        return r;
    }

    var watchTimer = null;
    function startWatchTicker() {
        if (watchTimer) return;
        watchTimer = setInterval(function () {
            var live = document.body.classList.contains("live-room-open") ||
                document.body.classList.contains("page-live-detail") ||
                document.body.classList.contains("is-live-detail-ab") ||
                document.body.classList.contains("page-h5-live-viewer") ||
                (qs("liveRoomOverlay") && qs("liveRoomOverlay").classList.contains("show"));
            if (!live) return;
            var s = snap();
            if (!s || !s.isMember) return;
            award("watch_min", { minutes: 1 });
        }, 60000);
    }

    function moneyShort(n) {
        return (Math.round(Number(n || 0) * 100) / 100).toFixed(2);
    }

    function manageHostId() {
        var S = Store();
        if (!S) return "luna";
        if (global.__FL_FC_HOST) return S.resolveHostId(global.__FL_FC_HOST);
        if (S.selfHostId) return S.selfHostId();
        return "luna";
    }

    var memberPage = 1;
    var memberPageSize = 20;
    var memberQuery = "";

    function applyMemberFilter() {
        var inp = qs("fcHostSearch");
        memberQuery = inp ? String(inp.value || "").trim().toLowerCase() : "";
        memberPage = 1;
        fillHostDashboard(null, { keepToolbar: true });
    }

    function fillHostDashboard(hostHint, opts) {
        var S = Store();
        if (!S || !S.hostOverview) return;
        var hid = hostHint || manageHostId();
        var ov = S.hostOverview(hid);
        var liveCount = qs("fcHostLiveCount");
        if (liveCount) liveCount.textContent = String(ov.activeCount);
        var root = qs("fcHostDash");
        if (!root) return;
        var manage = document.body.classList.contains("page-creator-fan-club");
        var colSpan = manage ? 8 : 7;
        var size = manage ? memberPageSize : 10;
        var q = memberQuery;
        var filtered = ov.members.filter(function (m) {
            if (!q) return true;
            return String(m.name || "").toLowerCase().indexOf(q) >= 0;
        });
        var total = filtered.length;
        var pages = Math.max(1, Math.ceil(total / size));
        if (memberPage > pages) memberPage = pages;
        if (memberPage < 1) memberPage = 1;
        var start = (memberPage - 1) * size;
        var slice = filtered.slice(start, start + size);
        var rows = slice.map(function (m, i) {
            var rank = start + i + 1;
            var lv = m.level ? ("Lv." + m.level.level + " " + m.level.name) : "已退团";
            var board = m.status !== "active" ? "已退团" : (m.boardLit ? "灯牌亮" : "灯牌熄");
            if (m.mutedUntil) board = muteRemainLabel(m.mutedUntil);
            var act = "";
            if (manage) {
                if (m.status === "active") {
                    var muteBtn = m.mutedUntil
                        ? '<button type="button" class="fc-unmute" data-fc-unmute="' + escFc(m.uid) + '">解除禁言</button>'
                        : '<button type="button" class="fc-mute" data-fc-mute="' + escFc(m.uid) + '" data-fc-name="' + escFc(m.name) + '">禁言</button>';
                    act = '<td class="fc-ops">' + muteBtn +
                        '<button type="button" class="fc-kick" data-fc-kick="' + escFc(m.uid) + '">移出</button></td>';
                } else {
                    act = "<td>—</td>";
                }
            }
            return (
                '<tr data-name="' + escFc(m.name) + '">' +
                "<td>" + (m.status === "active" ? rank : "—") + "</td>" +
                "<td>" + escFc(m.name) + (m.self ? " <em>我</em>" : "") + "</td>" +
                "<td>" + escFc(lv) + "</td>" +
                "<td>" + m.intimacy + "</td>" +
                "<td>" + moneyShort(m.giftUsdt) + "</td>" +
                "<td>" + moneyShort(m.paidAmount) + "</td>" +
                "<td>" + board + "</td>" +
                act +
                "</tr>"
            );
        }).join("");
        var from = total ? start + 1 : 0;
        var to = Math.min(start + size, total);
        var pager = '<div class="fc-dash-pager">' +
            '<span class="fc-dash-pager-meta">共 ' + total + ' 人' + (q ? "（筛选）" : "") +
            (total ? " · " + from + "–" + to : "") + "</span>" +
            '<div class="fc-dash-pager-nav">' +
            '<button type="button" class="fc-pg" data-fc-pg="prev"' + (memberPage <= 1 ? " disabled" : "") + ">上一页</button>" +
            '<span class="fc-pg-num">' + memberPage + " / " + pages + "</span>" +
            '<button type="button" class="fc-pg" data-fc-pg="next"' + (memberPage >= pages ? " disabled" : "") + ">下一页</button>" +
            "</div></div>";
        var sizeSel = manage
            ? '<label class="fc-dash-size">每页 <select id="fcHostPageSize">' +
              [20, 50, 100].map(function (n) {
                  return '<option value="' + n + '"' + (n === memberPageSize ? " selected" : "") + ">" + n + "</option>";
              }).join("") +
              "</select></label>"
            : "";
        root.innerHTML =
            '<div class="fc-dash-kpis">' +
            '  <div><b>' + ov.activeCount + '</b><span>在团人数</span></div>' +
            '  <div><b>' + ov.litCount + '</b><span>灯牌点亮</span></div>' +
            '  <div><b>' + moneyShort(ov.joinIncome) + '</b><span>入团费 USDT</span></div>' +
            '  <div><b>' + moneyShort(ov.giftIncome) + '</b><span>团员礼物 USDT</span></div>' +
            "</div>" +
            '<p class="fc-dash-lead">亲密值合计 ' + ov.intimacySum +
            (ov.leftCount ? " · 已退团 " + ov.leftCount + " 人（费用不退，仍计入入团费）" : "") +
            "。贡献按亲密值排序。入团费计入创作者收入「粉丝团」分类；团员礼物仍记直播收入。</p>" +
            (manage ? '<div class="fc-dash-filter"><input type="search" id="fcHostSearch" placeholder="搜索成员昵称" autocomplete="off" value="' + escFc(memberQuery) + '">' + sizeSel + "</div>" : "") +
            '<div class="fc-dash-table-wrap"><table class="fc-dash-table">' +
            "<thead><tr><th>#</th><th>成员</th><th>等级</th><th>亲密值</th><th>礼物</th><th>入团费</th><th>状态</th>" +
            (manage ? "<th>操作</th>" : "") +
            "</tr></thead>" +
            "<tbody>" + (rows || '<tr><td colspan="' + colSpan + '">暂无粉丝团成员</td></tr>') + "</tbody>" +
            "</table></div>" + pager;
        var title = qs("fcHostDashTitle");
        if (title) {
            title.textContent = document.body.classList.contains("page-creator-fan-club")
                ? "粉丝团管理"
                : (ov.hostName + " 的粉丝团");
        }
        if (!root._fcDashBound) {
            root._fcDashBound = true;
            root.addEventListener("click", function (e) {
                var t = e.target.closest ? e.target : null;
                if (!t || !t.closest) return;
                var pg = t.closest("[data-fc-pg]");
                if (pg && !pg.disabled) {
                    memberPage += pg.getAttribute("data-fc-pg") === "next" ? 1 : -1;
                    fillHostDashboard(manageHostId());
                    return;
                }
                var kick = t.closest("[data-fc-kick]");
                var muteBtn = t.closest("[data-fc-mute]");
                var unmuteBtn = t.closest("[data-fc-unmute]");
                if (kick) {
                    var uid = kick.getAttribute("data-fc-kick");
                    if (!uid) return;
                    if (!window.confirm("将该成员移出粉丝团？\n灯牌与特权立即失效，已付入团费不退，亲密值保留。")) return;
                    S.hostRemoveMember(manageHostId(), uid);
                    toast("已移出该成员");
                    fillHostDashboard(manageHostId());
                    return;
                }
                if (unmuteBtn) {
                    var uidU = unmuteBtn.getAttribute("data-fc-unmute");
                    if (!uidU) return;
                    S.unmute(manageHostId(), uidU);
                    toast("已解除禁言");
                    fillHostDashboard(manageHostId());
                    return;
                }
                if (muteBtn) {
                    openMutePicker(muteBtn.getAttribute("data-fc-mute"), muteBtn.getAttribute("data-fc-name") || "");
                }
            });
            root.addEventListener("input", function (e) {
                if (e.target && e.target.id === "fcHostSearch") applyMemberFilter();
            });
            root.addEventListener("change", function (e) {
                if (e.target && e.target.id === "fcHostPageSize") {
                    memberPageSize = Number(e.target.value) || 20;
                    memberPage = 1;
                    fillHostDashboard(manageHostId());
                }
            });
        }
        if (opts && opts.keepToolbar) {
            var search = qs("fcHostSearch");
            if (search) {
                search.focus();
                var len = search.value.length;
                try { search.setSelectionRange(len, len); } catch (err) {}
            }
        }
    }

    function liveSessionStart() {
        try {
            var k = "fl_live_session_start";
            var v = Number(sessionStorage.getItem(k) || 0);
            if (!v) {
                v = Date.now();
                sessionStorage.setItem(k, String(v));
            }
            return v;
        } catch (e) {
            return Date.now();
        }
    }

    function sessionJoinLog() {
        try {
            return JSON.parse(sessionStorage.getItem("fl_fc_session_join_log") || "[]");
        } catch (e) {
            return [];
        }
    }

    function writeSessionJoinLog(rows) {
        try { sessionStorage.setItem("fl_fc_session_join_log", JSON.stringify(rows || [])); } catch (e) { /* ignore */ }
    }

    function seedSessionJoinLog() {
        if (sessionJoinLog().length) return;
        var S = Store();
        if (!S || !S.hostOverview) return;
        var ov = S.hostOverview(manageHostId());
        var picks = ov.members.filter(function (m) { return m.status === "active"; }).slice(-2);
        var start = liveSessionStart();
        writeSessionJoinLog(picks.map(function (m, i) {
            return { uid: m.uid, name: m.name, at: start + (i + 1) * 40000, paid: Number(m.paidAmount) > 0 };
        }));
    }

    function timeAgo(ts) {
        var d = Date.now() - Number(ts || 0);
        if (d < 15000) return "刚刚";
        if (d < 60000) return Math.max(1, Math.round(d / 1000)) + " 秒前";
        if (d < 3600000) return Math.max(1, Math.round(d / 60000)) + " 分钟前";
        return Math.max(1, Math.round(d / 3600000)) + " 小时前";
    }

    function memberByName(name) {
        var S = Store();
        if (!S || !S.hostOverview) return null;
        var n = String(name || "");
        var hit = null;
        S.hostOverview(manageHostId()).members.forEach(function (m) {
            if (m.status === "active" && m.name === n) hit = m;
        });
        return hit;
    }

    function boardHtmlForName(name, opts) {
        var m = memberByName(name);
        if (!m || !m.level) return "";
        opts = opts || {};
        return lightboardHtml(m.level, { dim: !m.boardLit, compact: !!opts.compact });
    }

    function fillSessionJoins() {
        var listEl = qs("fcSessionJoinList");
        if (!listEl) return;
        var S = Store();
        if (!S) return;
        seedSessionJoinLog();
        var start = liveSessionStart();
        var seen = {};
        var rows = [];
        (S.sessionJoins ? S.sessionJoins(manageHostId(), start) : []).forEach(function (m) {
            seen[m.uid] = 1;
            rows.push(m);
        });
        sessionJoinLog().forEach(function (row) {
            if (!row || seen[row.uid]) return;
            var mem = S.getMember ? S.getMember(row.uid, manageHostId()) : null;
            var lv = mem && S.levelFor ? S.levelFor(mem.intimacy) : (memberByName(row.name) && memberByName(row.name).level);
            rows.push({
                uid: row.uid,
                name: row.name,
                joinedAt: row.at,
                paidAmount: row.paid ? 1 : 0,
                level: lv || levelByNumber(1),
                boardLit: true,
                status: "active"
            });
        });
        rows.sort(function (a, b) { return (Number(b.joinedAt) || 0) - (Number(a.joinedAt) || 0); });
        var countEl = qs("fcSessionJoinCount");
        if (countEl) countEl.textContent = String(rows.length);
        var empty = qs("fcSessionJoinEmpty");
        if (empty) empty.hidden = rows.length > 0;
        listEl.innerHTML = rows.map(function (m) {
            var board = m.level ? lightboardHtml(m.level, { dim: m.boardLit === false }) : "";
            var fee = Number(m.paidAmount) > 0 ? "付费入团" : "免费加入";
            return (
                '<li>' +
                '<span class="fc-sj-main">' + board + '<b>' + escFc(m.name) + "</b></span>" +
                '<span class="fc-sj-meta">' + fee + " · " + timeAgo(m.joinedAt) + "</span>" +
                "</li>"
            );
        }).join("");
        var sim = qs("btnSimFcJoin");
        if (sim && !sim._fcBound) {
            sim._fcBound = true;
            sim.addEventListener("click", function () {
                var names = ["River", "Sora", "Lena", "Hana", "Zoe"];
                var name = names[Math.floor(Math.random() * names.length)];
                S.join(manageHostId(), { skipPay: true, uid: "fan_live_" + Date.now(), name: name });
                toast(name + " 加入粉丝团");
                fillSessionJoins();
            });
        }
    }

    function bindHostSettings() {
        var S = Store();
        if (!S) return;
        var paidBtn = qs("fcHostPaidSwitch");
        var priceInp = qs("fcHostPrice");
        var welcomeInp = qs("fcHostWelcome");
        var saveBtn = qs("fcHostSave");
        if (!paidBtn && !priceInp && !welcomeInp) return;
        function isPaidUi() {
            var onSeg = document.querySelector("[data-fc-join-mode].on");
            if (onSeg) return onSeg.getAttribute("data-fc-join-mode") === "paid";
            return !!(paidBtn && paidBtn.classList.contains("on"));
        }
        function paint(opts) {
            opts = opts || {};
            var hid = manageHostId();
            var hs = S.getHostSettings(hid);
            if (paidBtn) {
                paidBtn.classList.toggle("on", hs.paid);
                paidBtn.setAttribute("aria-pressed", hs.paid ? "true" : "false");
            }
            document.querySelectorAll("[data-fc-join-mode]").forEach(function (b) {
                var paid = b.getAttribute("data-fc-join-mode") === "paid";
                b.classList.toggle("on", hs.paid ? paid : !paid);
            });
            var amountBlock = qs("fcJoinAmountBlock");
            if (amountBlock) amountBlock.hidden = !hs.paid;
            if (priceInp) {
                priceInp.disabled = !hs.paid;
                if (document.activeElement !== priceInp) priceInp.value = hs.paid ? (hs.price || 0) : (priceInp.value || 0);
            }
            var pNow = Number(priceInp && priceInp.value) || 0;
            document.querySelectorAll("[data-fc-price]").forEach(function (c) {
                c.classList.toggle("on", Math.abs(Number(c.getAttribute("data-fc-price")) - pNow) < 0.001);
            });
            var priceRow = priceInp && priceInp.closest ? priceInp.closest(".fc-host-row") : null;
            if (priceRow) priceRow.classList.toggle("is-off", !hs.paid);
            if (welcomeInp && document.activeElement !== welcomeInp) {
                welcomeInp.value = hs.welcome || "";
            }
            var cnt = qs("fcWelcomeCount");
            if (cnt && welcomeInp) cnt.textContent = String((welcomeInp.value || "").length) + "/80";
            if (opts.dash !== false) fillHostDashboard(hid);
        }
        paint();
        document.querySelectorAll("[data-fc-join-mode]").forEach(function (b) {
            if (b._fcBound) return;
            b._fcBound = true;
            b.addEventListener("click", function () {
                var on = b.getAttribute("data-fc-join-mode") === "paid";
                var price = Number(priceInp && priceInp.value) || 6.6;
                if (on && !(price > 0)) price = 6.6;
                S.setHostSettings(manageHostId(), { paid: on, price: price });
                paint({ dash: false });
                toast(on ? "已设为付费入团，仅对新申请生效" : "已设为免费加入，已有成员不受影响");
            });
        });
        document.querySelectorAll("[data-fc-price]").forEach(function (c) {
            if (c._fcBound) return;
            c._fcBound = true;
            c.addEventListener("click", function () {
                var v = Number(c.getAttribute("data-fc-price")) || 0;
                if (priceInp) priceInp.value = v;
                S.setHostSettings(manageHostId(), { paid: true, price: v });
                paint({ dash: false });
            });
        });
        if (paidBtn && !paidBtn._fcBound) {
            paidBtn._fcBound = true;
            paidBtn.addEventListener("click", function () {
                var on = !paidBtn.classList.contains("on");
                S.setHostSettings(manageHostId(), { paid: on, price: Number(priceInp && priceInp.value) || 0 });
                paint({ dash: false });
                toast(on ? "已开启付费入团，仅对新申请生效" : "已设为免费加入，已有成员不受影响");
            });
        }
        if (saveBtn && !saveBtn._fcBound) {
            saveBtn._fcBound = true;
            saveBtn.addEventListener("click", function () {
                var on = isPaidUi();
                S.setHostSettings(manageHostId(), {
                    paid: on,
                    price: Number(priceInp && priceInp.value) || 0,
                    welcome: welcomeInp ? welcomeInp.value : undefined
                });
                toast("设置已保存");
                var prev = saveBtn.innerHTML;
                saveBtn.innerHTML = '<i class="fa-solid fa-check"></i> 已保存';
                saveBtn.classList.add("is-saved");
                saveBtn.disabled = true;
                clearTimeout(saveBtn._fcSaved);
                saveBtn._fcSaved = setTimeout(function () {
                    saveBtn.innerHTML = prev;
                    saveBtn.classList.remove("is-saved");
                    saveBtn.disabled = false;
                }, 1800);
            });
        }
        if (priceInp && !priceInp._fcBound) {
            priceInp._fcBound = true;
            priceInp.addEventListener("change", function () {
                S.setHostSettings(manageHostId(), { price: Number(priceInp.value) || 0 });
            });
        }
        if (welcomeInp && !welcomeInp._fcBound) {
            welcomeInp._fcBound = true;
            welcomeInp.addEventListener("change", function () {
                S.setHostSettings(manageHostId(), { welcome: welcomeInp.value });
            });
            welcomeInp.addEventListener("input", function () {
                var cnt = qs("fcWelcomeCount");
                if (cnt) cnt.textContent = String((welcomeInp.value || "").length) + "/80";
            });
        }
    }

    function boot() {
        try {
            if (!Store()) return;
            injectJoinIfNeeded();
            bindHostSettings();
            fillHostDashboard();
            fillSessionJoins();
            bindLeaveChrome();
            startWatchTicker();
            var b = document.body.classList;
            if (b.contains("page-live-detail") || b.contains("is-live-detail-ab") || b.contains("page-h5-live-viewer") || b.contains("page-live-host")) {
                startPrivilegeExamples();
            }
        } catch (err) { /* ignore */ }
    }

    global.FLFanClub = {
        boot: boot,
        snap: snap,
        hostId: hostId,
        setHost: function (id) {
            if (Store()) Store().setContextHost(id);
            refreshJoinButtons();
        },
        lightboardHtml: lightboardHtml,
        levelByNumber: levelByNumber,
        pushGiftBanner: pushGiftBanner,
        clearGiftBanners: clearGiftBanners,
        prefixBadge: prefixBadge,
        applyDanmuStyle: applyDanmuStyle,
        playEntrance: playEntrance,
        startPrivilegeExamples: startPrivilegeExamples,
        playGiftFx: playGiftFx,
        notifyChat: notifyChat,
        notifyDanmu: notifyDanmu,
        guardSpeak: guardSpeak,
        notifyCheer: notifyCheer,
        notifyShare: notifyShare,
        notifyGift: notifyGift,
        openJoinModal: openJoinModal,
        refresh: refreshJoinButtons,
        fillHostDashboard: fillHostDashboard,
        fillSessionJoins: fillSessionJoins,
        boardHtmlForName: boardHtmlForName,
        danmuClassForName: function (name) {
            var m = memberByName(name);
            return m && m.level ? danmuClass(m.level) : "";
        },
        syncHostManage: function (id) {
            if (id && Store()) Store().setContextHost(id);
            bindHostSettings();
            fillHostDashboard(id);
        }
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", boot);
    } else {
        boot();
    }
    global.addEventListener("fl-fan-club-changed", function () {
        refreshJoinButtons();
        fillHostDashboard();
        fillSessionJoins();
    });
    global.addEventListener("storage", function (e) {
        if (!e || e.key !== "fl_fan_club_v1") return;
        refreshJoinButtons();
        fillHostDashboard();
        fillSessionJoins();
    });
})(typeof window !== "undefined" ? window : this);
