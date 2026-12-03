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
        var el = qs("ldToast") || qs("lhToast");
        if (el) {
            el.textContent = msg;
            el.classList.add("show");
            clearTimeout(el._t);
            el._t = setTimeout(function () { el.classList.remove("show"); }, 2400);
            return;
        }
        try { console.log("[粉丝团]", msg); } catch (e) { /* ignore */ }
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

    function lightboardHtml(levelObj) {
        if (!levelObj) return "";
        var skin = skinKey(levelObj);
        var ic = SKIN_ICON[skin] || "fa-fan";
        return (
            '<span class="fc-lightboard' + (skin ? " fc-skin-" + skin : "") + '" title="粉丝团 Lv.' +
            levelObj.level + " " + levelObj.name + (skin ? " · 专属皮肤" : "") + '">' +
            '<i class="fa-solid ' + ic + '"></i><span class="lv">Lv.' + levelObj.level + "</span></span>"
        );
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

    function stageEl() {
        return (
            qs("liveRoomPlayer") ||
            qs("livePlayer") ||
            qs("ldAbPlayer") ||
            qs("lvVideo") ||
            qs("lvStage") ||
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
            stage.appendChild(layer);
        }
        return layer;
    }

    function playEntrance(force) {
        var s = snap();
        if (!s || !s.level || s.level.entrance === "none") return;
        var key = "fl_fc_enter_" + s.hostId;
        if (!force) {
            try {
                if (sessionStorage.getItem(key) === "1") return;
                sessionStorage.setItem(key, "1");
            } catch (e) { /* ignore */ }
        }
        var layer = ensureFxLayer();
        if (!layer) return;
        var el = document.createElement("div");
        el.className = "fc-entrance " + (s.level.entrance === "legendary" ? "legendary" : s.level.entrance === "luxury" ? "luxury" : "");
        el.innerHTML =
            '<span class="av" style="background-image:url(\'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80\')"></span>' +
            "<div>粉丝团 <b>Lv." + s.level.level + " " + s.level.name + "</b> 进入直播间</div>";
        layer.appendChild(el);
        setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3200);
    }

    function playGiftFx(giftName, price) {
        var s = snap();
        if (!s || !s.level || s.level.giftFx === "none") return;
        var layer = ensureFxLayer();
        if (!layer) return;
        var kind = s.level.giftFx;
        var el = document.createElement("div");
        el.className = "fc-gift-fx " + kind;
        var label = giftName || "礼物";
        if (kind === "named") {
            el.innerHTML = "Lv." + s.level.level + " 传说粉专属<br>" + label + (price ? " · " + price + " USDT" : "");
        } else if (kind === "burst") {
            el.textContent = "✦ 粉丝团专属特效 · " + label + " ✦";
        } else {
            el.textContent = "粉丝团光轨 · " + label;
        }
        layer.appendChild(el);
        setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2000);
    }

    function applyDanmuStyle(el) {
        var s = snap();
        if (!el || !s || !s.level) return;
        var cls = danmuClass(s.level);
        if (cls) el.classList.add(cls);
    }

    function prefixBadge(htmlName) {
        var s = snap();
        if (!s || !s.level) return htmlName;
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
            '    <li><span class="fc-priv-ic" data-ic="badge" aria-hidden="true"><i class="fa-solid fa-id-badge"></i></span><span><b>粉丝灯牌</b><em>公屏发言时，昵称旁展示等级 ICON</em></span></li>' +
            '    <li><span class="fc-priv-ic" data-ic="fx" aria-hidden="true"><i class="fa-solid fa-wand-magic-sparkles"></i></span><span><b>身份特效</b><em>升级解锁弹幕样式、进场特效与礼物效果</em></span></li>' +
            '    <li><span class="fc-priv-ic" data-ic="heart" aria-hidden="true"><i class="fa-solid fa-heart"></i></span><span><b>亲密升级</b><em>看播、发言、送礼累计亲密值，每日有上限</em></span></li>' +
            "  </ul>" +
            '  <div class="fc-rules" id="fcJoinRules">' +
            '    <div class="fc-priv-head">如何获得亲密值</div>' +
            '    <p class="fc-rules-lead">入团后，以下行为会给<strong>当前主播</strong>累计亲密值；达到阈值即可升级。后台可调整分值与上限。</p>' +
            '    <ul class="fc-rules-list" id="fcJoinRulesList"></ul>' +
            '    <p class="fc-rules-foot">未入团前的互动不计。关注、订阅、上麦、举报不计。每日上限按自然日重置，亲密值不跨主播。</p>' +
            "  </div>" +
            '  <div class="fc-wallet" id="fcJoinBal"></div>' +
            '  <button type="button" class="fc-sheet-cta" id="fcJoinOk">确认加入</button>' +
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
        if (r.capType === "once") return "终身 " + cap + " 次";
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
        var host = hostName();
        fillJoinRules(s);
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
            if (price) price.innerHTML = String(cur) + '<span class="u">INT</span>';
            if (feeHint) feeHint.textContent = next ? ("距 " + next.name + " 还需 " + (ceil - cur)) : "已满级";
            if (track) track.hidden = false;
            if (fill) fill.style.width = pct + "%";
            if (privHead) privHead.textContent = "已解锁权益";
            if (bal) bal.innerHTML = '<i class="fa-solid fa-fan"></i>发言灯牌已点亮';
            if (ok) ok.style.display = "none";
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
            ok.textContent = hs.paid ? "支付并加入" : "免费加入";
        }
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
            title.textContent = name === "recharge" ? "余额不足，去充值" : name === "pwd" ? "输入支付密码" : "加入粉丝团";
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
        toast(res.already ? "你已在粉丝团中" : (res.paid ? "已支付 " + res.paid + " USDT 并加入粉丝团" : "已加入粉丝团"));
        refreshJoinButtons();
        playEntrance(true);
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

    function bindHostSettings() {
        var S = Store();
        if (!S) return;
        var hid = S.resolveHostId(global.__FL_FC_HOST || "luna");
        var paidBtn = qs("fcHostPaidSwitch");
        var priceInp = qs("fcHostPrice");
        var saveBtn = qs("fcHostSave");
        if (!paidBtn && !priceInp) return;
        function paint() {
            var hs = S.getHostSettings(hid);
            if (paidBtn) {
                paidBtn.classList.toggle("on", hs.paid);
                paidBtn.setAttribute("aria-pressed", hs.paid ? "true" : "false");
            }
            if (priceInp) {
                priceInp.disabled = !hs.paid;
                if (document.activeElement !== priceInp) priceInp.value = hs.price || 0;
            }
        }
        paint();
        if (paidBtn && !paidBtn._fcBound) {
            paidBtn._fcBound = true;
            paidBtn.addEventListener("click", function () {
                var on = !paidBtn.classList.contains("on");
                S.setHostSettings(hid, { paid: on, price: Number(priceInp && priceInp.value) || 0 });
                paint();
                toast(on ? "已开启付费入团" : "已设为免费加入");
            });
        }
        if (saveBtn && !saveBtn._fcBound) {
            saveBtn._fcBound = true;
            saveBtn.addEventListener("click", function () {
                var on = paidBtn ? paidBtn.classList.contains("on") : true;
                S.setHostSettings(hid, { paid: on, price: Number(priceInp && priceInp.value) || 0 });
                toast("粉丝团收费设置已保存");
            });
        }
        if (priceInp && !priceInp._fcBound) {
            priceInp._fcBound = true;
            priceInp.addEventListener("change", function () {
                S.setHostSettings(hid, { price: Number(priceInp.value) || 0 });
            });
        }
    }

    function boot() {
        try {
            if (!Store()) return;
            injectJoinIfNeeded();
            bindHostSettings();
            startWatchTicker();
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
        playGiftFx: playGiftFx,
        notifyChat: notifyChat,
        notifyDanmu: notifyDanmu,
        notifyCheer: notifyCheer,
        notifyShare: notifyShare,
        notifyGift: notifyGift,
        openJoinModal: openJoinModal,
        refresh: refreshJoinButtons
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", boot);
    } else {
        boot();
    }
    global.addEventListener("fl-fan-club-changed", refreshJoinButtons);
})(typeof window !== "undefined" ? window : this);
