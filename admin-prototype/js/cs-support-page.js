/**
 * 运营后台 · 人工客服工作台
 */
(function () {
  var M = window.AdminModal;
  var Store = window.FLAdminCsStore;
  if (!Store) return;

  var tab = "queue";
  var activeId = null;

  var elKpi = document.getElementById("csKpi");
  var elList = document.getElementById("csQueueList");
  var elChatHd = document.getElementById("csChatTitle");
  var elMsgs = document.getElementById("csChatMsgs");
  var elCtx = document.getElementById("csContext");
  var elInput = document.getElementById("csReplyInput");
  var elEmpty = document.getElementById("csChatEmpty");

  function esc(s) {
    return M && M.esc
      ? M.esc(String(s == null ? "" : s))
      : String(s == null ? "" : s)
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;");
  }

  function fmtTime(ts) {
    if (!ts) return "—";
    var d = new Date(ts);
    var p = function (n) { return n < 10 ? "0" + n : String(n); };
    return p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }

  function priorityTag(p) {
    if (p === "high") return '<span class="ant-tag ant-tag-red">加急</span>';
    if (p === "low") return '<span class="ant-tag ant-tag-default">低</span>';
    return '<span class="ant-tag ant-tag-blue">普通</span>';
  }

  function statusLabel(s) {
    if (s === "queue") return "排队中";
    if (s === "active") return "进行中";
    if (s === "closed") return "已结束";
    return s;
  }

  function filtered() {
    return Store.list().filter(function (s) {
      if (tab === "queue") return s.status === "queue" || s.status === "consult";
      return s.status === tab;
    });
  }

  function renderKpi() {
    var c = Store.counts();
    if (!elKpi) return;
    elKpi.innerHTML =
      '<div class="pill">排队中<strong>' + c.queue + "</strong></div>" +
      '<div class="pill">进行中<strong>' + c.active + "</strong></div>" +
      '<div class="pill">今日已结束<strong>' + c.closed + "</strong></div>";
  }

  function renderList() {
    if (!elList) return;
    var rows = filtered();
    if (!rows.length) {
      elList.innerHTML = '<div class="cs-empty">当前 Tab 暂无会话</div>';
      return;
    }
    if (!activeId || !rows.some(function (r) { return r.id === activeId; })) {
      activeId = rows[0].id;
    }
    elList.innerHTML = rows
      .map(function (s) {
        var cls = s.id === activeId ? "cs-queue-item active" : "cs-queue-item";
        var wait =
          s.status === "consult"
            ? " · 已推送订单 · 未转人工"
            : s.status === "queue"
            ? " · 排队中，尚未接入 · " +
              (Store.queueLeftMin ? Store.queueLeftMin(s) : s.waitMin || 0) +
              " 分钟内未接入将自动关单"
            : s.status === "active"
              ? " · 已接入" + (s.agent ? " · " + s.agent : "")
              : s.closedBy === "timeout"
                ? " · 超时自动关单"
                : "";
        return (
          '<button type="button" class="' +
          cls +
          '" data-id="' +
          esc(s.id) +
          '">' +
          '<div class="row1"><span>' +
          esc(s.userName) +
          "</span>" +
          priorityTag(s.priority) +
          "</div>" +
          '<div class="sub">' +
          esc(s.topic) +
          wait +
          "</div>" +
          "</button>"
        );
      })
      .join("");
  }

  function renderChat() {
    var s = activeId ? Store.get(activeId) : null;
    if (!s) {
      if (elChatHd) elChatHd.textContent = "请选择会话";
      if (elMsgs) elMsgs.innerHTML = "";
      if (elCtx) elCtx.innerHTML = "";
      if (elEmpty) elEmpty.hidden = false;
      return;
    }
    if (elEmpty) elEmpty.hidden = true;
    if (elChatHd) {
      var stage =
        s.status === "consult"
          ? '<span class="ant-tag ant-tag-blue" style="font-weight:400;margin-left:6px">咨询订单 · 未转人工</span>'
          : s.status === "queue"
          ? '<span class="ant-tag ant-tag-orange" style="font-weight:400;margin-left:6px">排队中 · 尚未接入</span>'
          : s.status === "active"
            ? '<span class="ant-tag ant-tag-green" style="font-weight:400;margin-left:6px">已接入 · 可回复</span>'
            : s.closedBy === "timeout"
              ? '<span class="ant-tag ant-tag-red" style="font-weight:400;margin-left:6px">已结束 · 超时关单</span>'
              : '<span class="ant-tag ant-tag-default" style="font-weight:400;margin-left:6px">已结束</span>';
      elChatHd.innerHTML = esc(s.userName) + " · " + esc(s.topic) + " " + stage;
    }
    if (elMsgs) {
      elMsgs.innerHTML = (s.messages || [])
        .map(function (m) {
          var role = m.from === "user" ? "user" : m.from === "agent" ? "agent" : "system";
          var extra = "";
          var txt = String(m.text || "");
          if (role === "system") {
            if (txt.indexOf("咨询订单") >= 0) extra = " is-join";
            else if (txt.indexOf("排队") >= 0) extra = " is-queue";
            else if (txt.indexOf("已接入") >= 0) extra = " is-join";
          }
          return (
            '<div class="cs-msg ' +
            role +
            extra +
            '">' +
            esc(m.text) +
            '<div class="meta">' +
            fmtTime(m.at) +
            "</div></div>"
          );
        })
        .join("");
      elMsgs.scrollTop = elMsgs.scrollHeight;
    }
    if (elCtx) {
      var orders = s.consultedOrders && s.consultedOrders.length
        ? s.consultedOrders
        : s.orderSnapshot
          ? [s.orderSnapshot]
          : [];
      var orderHtml = orders.length
        ? '<div class="cs-order-hd">咨询订单</div>' +
          orders
            .map(function (o) {
              var href =
                o.kind === "recharge"
                  ? "orders-recharge.html?order=" + encodeURIComponent(o.id || "")
                  : o.kind === "withdraw"
                    ? "orders-withdraw.html?order=" + encodeURIComponent(o.id || "")
                    : "users-ledger.html?order=" + encodeURIComponent(o.id || "");
              return (
                '<div class="cs-order-card">' +
                '<div class="cs-order-card-ttl">' +
                esc(o.kindLabel || o.kind || "订单") +
                " · " +
                esc(o.id || "—") +
                (o.intent === "appeal"
                  ? '<span class="ant-tag ant-tag-purple" style="margin-left:6px">申诉</span>'
                  : o.intent === "withdraw_fail"
                    ? '<span class="ant-tag ant-tag-red" style="margin-left:6px">提现失败</span>'
                    : "") +
                "</div>" +
                '<div class="cs-order-kv"><span>标题</span><b>' +
                esc(o.title || "—") +
                "</b></div>" +
                '<div class="cs-order-kv"><span>金额</span><b>' +
                esc(o.amount || "—") +
                " " +
                esc(o.currency || "") +
                "</b></div>" +
                '<div class="cs-order-kv"><span>状态</span><b>' +
                esc(o.status || "—") +
                "</b></div>" +
                '<div class="cs-order-kv"><span>时间</span><b>' +
                esc(o.timeLabel || "—") +
                "</b></div>" +
                (o.network
                  ? '<div class="cs-order-kv"><span>网络</span><b>' + esc(o.network) + "</b></div>"
                  : "") +
                (o.address
                  ? '<div class="cs-order-kv"><span>地址</span><b>' + esc(o.address) + "</b></div>"
                  : "") +
                (o.fee
                  ? '<div class="cs-order-kv"><span>手续费</span><b>' + esc(o.fee) + "</b></div>"
                  : "") +
                (o.counterparty
                  ? '<div class="cs-order-kv"><span>对方</span><b>' + esc(o.counterparty) + "</b></div>"
                  : "") +
                (o.failReason
                  ? '<div class="cs-order-kv"><span>失败原因</span><b>' + esc(o.failReason) + "</b></div>"
                  : "") +
                (o.note
                  ? '<div class="cs-order-kv"><span>备注</span><b>' + esc(o.note) + "</b></div>"
                  : "") +
                '<a class="ant-btn ant-btn-link ant-btn-sm" href="' +
                href +
                '" style="padding:0;height:auto">查看后台订单页</a>' +
                "</div>"
              );
            })
            .join("")
        : '<p class="cs-order-empty">用户尚未在窗口内推送充值 / 提现 / 打赏订单。</p>';
      elCtx.innerHTML =
        "<dl>" +
        "<dt>UID</dt><dd>" +
        esc(s.uid) +
        "</dd>" +
        "<dt>渠道</dt><dd>" +
        esc(s.channel) +
        "</dd>" +
        "<dt>关联单号</dt><dd>" +
        esc(s.orderNo) +
        "</dd>" +
        "<dt>会话阶段</dt><dd>" +
        (s.status === "consult"
          ? "智能客服已收单（未申请人工，不占用排队超时）"
          : s.status === "queue"
            ? "排队中（尚未接入，用户端仍是智能客服；超时将自动关单）"
            : s.status === "active"
              ? "已接入人工"
              : s.closedBy === "timeout"
                ? "已结束（排队超时无人接入，系统关单）"
                : "已结束") +
        "</dd>" +
        "<dt>接待客服</dt><dd>" +
        esc(s.agent || "—") +
        "</dd>" +
        "<dt>标签</dt><dd>" +
        (s.tags || []).map(function (t) {
          return '<span class="ant-tag">' + esc(t) + "</span>";
        }).join(" ") +
        "</dd>" +
        "<dt>创建时间</dt><dd>" +
        fmtTime(s.createdAt) +
        "</dd>" +
        "</dl>" +
        orderHtml +
        '<button type="button" class="ant-btn ant-btn-sm" id="csGoUser" style="margin-top:10px"><i class="fa-solid fa-user"></i> 打开用户详情</button>';
      var go = document.getElementById("csGoUser");
      if (go) {
        go.addEventListener("click", function () {
          location.href = "users-list.html?uid=" + encodeURIComponent(s.uid);
        });
      }
    }
  }

  function renderAll() {
    renderKpi();
    renderList();
    renderChat();
    syncActions();
  }

  function syncActions() {
    var s = activeId ? Store.get(activeId) : null;
    var btnTake = document.getElementById("csBtnTake");
    var btnClose = document.getElementById("csBtnClose");
    var btnSend = document.getElementById("csBtnSend");
    if (btnTake) btnTake.disabled = !s || (s.status !== "queue" && s.status !== "consult");
    if (btnClose) btnClose.disabled = !s || s.status === "closed";
    if (btnSend) btnSend.disabled = !s || s.status === "closed" || s.status === "queue" || s.status === "consult";
    if (elInput) {
      elInput.placeholder =
        s && (s.status === "queue" || s.status === "consult")
          ? "尚未接入不可回复，请先点「接入当前会话」"
          : "输入回复，Enter 发送 · Shift+Enter 换行";
    }
  }

  function takeSession() {
    var s = activeId ? Store.get(activeId) : null;
    if (!s || (s.status !== "queue" && s.status !== "consult")) return;
    s.status = "active";
    s.agent = "客服 · 当前坐席";
    s.waitMin = 0;
    s.messages = s.messages || [];
    s.messages.push({
      from: "system",
      text: "【已接入】坐席已接入。用户端将提示「人工客服已接入」。",
      at: Date.now()
    });
    s.agentTyping = false;
    s.agentTypingAt = 0;
    Store.save(s);
    tab = "active";
    document.querySelectorAll(".cs-tabs button").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-tab") === tab);
    });
    renderAll();
    if (M) M.toast("已接入会话");
  }

  function closeSession() {
    var s = activeId ? Store.get(activeId) : null;
    if (!s || s.status === "closed") return;
    M &&
      M.confirm({
        title: "结束会话",
        content: "确认结束与「" + s.userName + "」的客服会话？",
        onOk: function () {
          s.status = "closed";
          s.agentTyping = false;
          s.agentTypingAt = 0;
          s.messages.push({
            from: "system",
            text: "会话已结束。",
            at: Date.now()
          });
          Store.save(s);
          renderAll();
          M.toast("会话已结束");
        }
      });
  }

  function sendReply() {
    var s = activeId ? Store.get(activeId) : null;
    if (!s || s.status !== "active" || !elInput) return;
    var text = elInput.value.trim();
    if (!text) return;
    s.agentTyping = false;
    s.agentTypingAt = 0;
    s.messages.push({ from: "agent", text: text, at: Date.now() });
    Store.save(s);
    elInput.value = "";
    if (Store.setAgentTyping) Store.setAgentTyping(s.id, false);
    renderChat();
  }

  document.querySelectorAll(".cs-tabs button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      tab = btn.getAttribute("data-tab") || "queue";
      document.querySelectorAll(".cs-tabs button").forEach(function (b) {
        b.classList.toggle("active", b === btn);
      });
      activeId = null;
      renderAll();
    });
  });

  if (elList) {
    elList.addEventListener("click", function (e) {
      var row = e.target.closest("[data-id]");
      if (!row) return;
      activeId = row.getAttribute("data-id");
      renderAll();
    });
  }

  function fillCfg() {
    var el = document.getElementById("csTimeoutMin");
    if (!el || !Store.getConfig) return;
    el.value = String(Store.getConfig().queueTimeoutMin);
  }

  var btnSaveCfg = document.getElementById("csBtnSaveCfg");
  if (btnSaveCfg) {
    btnSaveCfg.addEventListener("click", function () {
      var el = document.getElementById("csTimeoutMin");
      var n = el ? Number(el.value) : 15;
      var cfg = Store.setConfig({ queueTimeoutMin: n });
      if (el) el.value = String(cfg.queueTimeoutMin);
      renderAll();
      if (M) M.toast("已保存：排队 " + cfg.queueTimeoutMin + " 分钟无人接入将自动关单");
    });
  }

  document.getElementById("csBtnTake")?.addEventListener("click", takeSession);
  document.getElementById("csBtnClose")?.addEventListener("click", closeSession);
  document.getElementById("csBtnSend")?.addEventListener("click", sendReply);
  document.getElementById("csBtnReset")?.addEventListener("click", function () {
    Store.resetDemo();
    tab = "queue";
    activeId = null;
    document.querySelectorAll(".cs-tabs button").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-tab") === "queue");
    });
    renderAll();
    if (M) M.toast("已恢复演示数据");
  });

  document.querySelectorAll(".cs-quick button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      if (!elInput) return;
      elInput.value = btn.getAttribute("data-text") || "";
      elInput.focus();
      pulseTyping();
    });
  });

  function pulseTyping() {
    var s = activeId ? Store.get(activeId) : null;
    if (!Store.setAgentTyping || !s) return;
    var on = !!(s.status === "active" && elInput && String(elInput.value || "").trim());
    Store.setAgentTyping(s.id, on);
  }

  if (elInput) {
    elInput.addEventListener("input", pulseTyping);
    elInput.addEventListener("blur", function () {
      if (!String(elInput.value || "").trim() && activeId && Store.setAgentTyping) {
        Store.setAgentTyping(activeId, false);
      }
    });
    elInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendReply();
      }
    });
  }

  fillCfg();
  renderAll();
  setInterval(function () {
    Store.expireStaleQueue();
    renderAll();
  }, 15000);
})();
