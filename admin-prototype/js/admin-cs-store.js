/**
 * 运营后台 · 人工客服会话（原型 localStorage）
 * 与 C 端「转人工客服」演示数据对齐字段，便于联调说明。
 */
(function (global) {
  var KEY = "fl_admin_cs_sessions_v1";
  var CONFIG_KEY = "fl_admin_cs_config_v1";
  var DEFAULT_TIMEOUT_MIN = 15;

  var SEED = [
    {
      id: "cs_1001",
      status: "queue",
      userName: "Luna",
      uid: "882104",
      channel: "订单咨询",
      orderNo: "TXN20260425190832",
      topic: "订阅续费扣款疑问",
      priority: "normal",
      waitMin: 3,
      agent: null,
      queuedAt: Date.now() - 180000,
      updatedAt: Date.now() - 180000,
      createdAt: Date.now() - 420000,
      tags: ["VIP", "订阅"],
      messages: [
        { from: "user", text: "你好，我的订阅续费扣了 79.9 USDT，想确认是否正常？", at: Date.now() - 400000 },
        { from: "bot", text: "已为你查询订单 TXN20260425190832，显示为 Luna 月度订阅自动续费。", at: Date.now() - 360000 },
        { from: "user", text: "我想转人工确认一下扣款明细。", at: Date.now() - 300000 },
        { from: "system", text: "【排队中】用户申请人工协助，尚未有坐席接入。接入后才可回复。", at: Date.now() - 280000 }
      ]
    },
    {
      id: "cs_1002",
      status: "queue",
      userName: "Neo",
      uid: "771201",
      channel: "提现",
      orderNo: "WD20260425110288",
      topic: "提现长时间未到账",
      priority: "high",
      waitMin: 8,
      agent: null,
      queuedAt: Date.now() - 480000,
      updatedAt: Date.now() - 480000,
      createdAt: Date.now() - 900000,
      tags: ["提现", "加急"],
      consultedOrders: [
        {
          id: "WD20260425110288",
          kind: "withdraw",
          kindLabel: "提现",
          title: "USDT 链上提现",
          amount: "-500.00",
          currency: "USDT",
          status: "处理中",
          network: "TRC20",
          address: "TG3XXyExBkPp9nzdajDZsozEu4BkaSJozs",
          fee: "1.50 USDT",
          timeLabel: "演示种子单",
          intent: "withdraw_fail"
        }
      ],
      orderSnapshot: {
        id: "WD20260425110288",
        kind: "withdraw",
        kindLabel: "提现",
        title: "USDT 链上提现",
        amount: "-500.00",
        currency: "USDT",
        status: "处理中",
        network: "TRC20",
        address: "TG3XXyExBkPp9nzdajDZsozEu4BkaSJozs",
        fee: "1.50 USDT",
        intent: "withdraw_fail"
      },
      messages: [
        { from: "user", text: "链上提现 2 小时了还是处理中，能帮忙看下吗？", at: Date.now() - 880000 },
        { from: "system", text: "【排队中 · 加急】用户申请人工协助，尚未接入。", at: Date.now() - 860000 }
      ]
    },
    {
      id: "cs_1003",
      status: "active",
      userName: "Mila",
      uid: "665902",
      channel: "账户安全",
      orderNo: "—",
      topic: "无法绑定新钱包",
      priority: "normal",
      waitMin: 0,
      agent: "客服 · 小周",
      updatedAt: Date.now() - 60000,
      createdAt: Date.now() - 2400000,
      tags: ["钱包"],
      messages: [
        { from: "user", text: "解绑旧钱包后，新地址一直提示签名失败。", at: Date.now() - 2300000 },
        { from: "agent", text: "你好 Mila，我是小周。请确认 MetaMask 当前网络是否为 Ethereum Mainnet。", at: Date.now() - 2200000 },
        { from: "user", text: "是的，主网。签名弹窗点确认后页面报错。", at: Date.now() - 2000000 },
        { from: "agent", text: "收到，我这边为你重置绑定次数，请 5 分钟后重试并清除站点缓存。", at: Date.now() - 60000 }
      ]
    },
    {
      id: "cs_0998",
      status: "closed",
      userName: "Ryo",
      uid: "559011",
      channel: "积分商城",
      orderNo: "PTS20260424001",
      topic: "积分兑换未到账",
      priority: "low",
      waitMin: 0,
      agent: "客服 · 阿Ken",
      updatedAt: Date.now() - 86400000,
      createdAt: Date.now() - 90000000,
      tags: ["积分"],
      messages: [
        { from: "user", text: "昨天兑换的会员体验包还没生效。", at: Date.now() - 89000000 },
        { from: "agent", text: "已补发权益，24h 内生效，抱歉让你久等。", at: Date.now() - 86400000 },
        { from: "system", text: "会话已结束 · 用户满意度 5/5", at: Date.now() - 86300000 }
      ]
    }
  ];

  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      return Array.isArray(data) ? data : null;
    } catch (e) {
      return null;
    }
  }

  function write(list) {
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
      return true;
    } catch (e) {
      return false;
    }
  }

  function ensureSeed() {
    var list = read();
    if (list && list.length) return list;
    write(SEED);
    return SEED.slice();
  }

  function clampTimeoutMin(n) {
    n = Math.round(Number(n));
    if (!isFinite(n) || n < 1) n = DEFAULT_TIMEOUT_MIN;
    if (n > 1440) n = 1440;
    return n;
  }

  function getConfig() {
    try {
      var raw = localStorage.getItem(CONFIG_KEY);
      var o = raw ? JSON.parse(raw) : {};
      return { queueTimeoutMin: clampTimeoutMin(o.queueTimeoutMin) };
    } catch (e) {
      return { queueTimeoutMin: DEFAULT_TIMEOUT_MIN };
    }
  }

  function setConfig(patch) {
    var next = Object.assign({}, getConfig(), patch || {});
    next.queueTimeoutMin = clampTimeoutMin(next.queueTimeoutMin);
    try {
      localStorage.setItem(CONFIG_KEY, JSON.stringify(next));
    } catch (e) { /* ignore */ }
    expireStaleQueue();
    return next;
  }

  function queueStart(s) {
    return (s && (s.queuedAt || s.createdAt)) || 0;
  }

  function expireStaleQueue() {
    var all = read();
    if (!all || !all.length) return 0;
    var min = getConfig().queueTimeoutMin;
    var limit = min * 60 * 1000;
    var now = Date.now();
    var n = 0;
    all.forEach(function (s) {
      if (!s || s.status !== "queue") return;
      if (now - queueStart(s) < limit) return;
      s.status = "closed";
      s.closedBy = "timeout";
      s.waitMin = 0;
      s.updatedAt = now;
      s.messages = s.messages || [];
      s.messages.push({
        from: "system",
        text: "【已超时关闭】排队超过 " + min + " 分钟无人接入，系统自动关单。用户可重新申请转人工。",
        at: now
      });
      n += 1;
    });
    if (n) write(all);
    return n;
  }

  function list() {
    ensureSeed();
    expireStaleQueue();
    var rows = read() || [];
    return rows.slice().sort(function (a, b) {
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
  }

  function get(id) {
    return list().filter(function (s) { return s.id === id; })[0] || null;
  }

  function save(session) {
    if (!session || !session.id) return false;
    var all = list();
    var idx = -1;
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === session.id) {
        idx = i;
        break;
      }
    }
    session.updatedAt = Date.now();
    if (idx >= 0) all[idx] = session;
    else all.unshift(session);
    return write(all);
  }

  function counts() {
    var all = list();
    var c = { queue: 0, active: 0, closed: 0 };
    all.forEach(function (s) {
      if (s.status === "consult") c.queue += 1;
      else if (c[s.status] != null) c[s.status] += 1;
    });
    return c;
  }

  function resetDemo() {
    write(SEED);
    return SEED.slice();
  }

  function findOpenByUid(uid) {
    uid = String(uid || "");
    if (!uid) return null;
    var rows = list();
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].uid) === uid && (rows[i].status === "queue" || rows[i].status === "active")) {
        return rows[i];
      }
    }
    return null;
  }

  function findAttachableByUid(uid) {
    uid = String(uid || "");
    if (!uid) return null;
    var prefer = ["active", "queue", "consult"];
    var rows = list();
    var p;
    var i;
    for (p = 0; p < prefer.length; p++) {
      for (i = 0; i < rows.length; i++) {
        if (String(rows[i].uid) === uid && rows[i].status === prefer[p]) return rows[i];
      }
    }
    return null;
  }

  function uniqueTags(list) {
    var seen = {};
    var out = [];
    (list || []).forEach(function (t) {
      t = String(t || "").trim();
      if (!t || seen[t]) return;
      seen[t] = 1;
      out.push(t);
    });
    return out;
  }

  function snapshotOrder(order, intent) {
    var o = order || {};
    return {
      id: o.id || "",
      kind: o.kind || "withdraw",
      kindLabel: o.kindLabel || (o.kind === "recharge" ? "充值" : o.kind === "tip" ? "打赏" : "提现"),
      title: o.title || "",
      amount: o.amount || "",
      currency: o.currency || "USDT",
      status: o.status || "",
      network: o.network || "",
      address: o.address || "",
      fee: o.fee || "",
      failReason: o.failReason || "",
      txHash: o.txHash || "",
      counterparty: o.counterparty || "",
      note: o.note || "",
      timeLabel: o.timeLabel || "",
      intent: intent || o.intent || "consult",
      attachedAt: Date.now()
    };
  }

  function attachConsult(opts) {
    opts = opts || {};
    var uid = String(opts.uid || "guest");
    var intent = opts.intent || "consult";
    var snap = snapshotOrder(opts.order, intent);
    var topic =
      intent === "appeal"
        ? "交易申诉 · " + (snap.kindLabel || "订单")
        : "提现失败咨询";
    var existing = findAttachableByUid(uid);
    var now = Date.now();
    var userLine =
      (intent === "appeal" ? "申诉订单：" : "咨询提现单：") +
      (snap.id || "—") +
      " · " +
      (snap.status || "");
    var sysLine =
      "【咨询订单】用户推送了" +
      (snap.kindLabel || "订单") +
      " " +
      (snap.id || "") +
      "（" +
      (snap.status || "") +
      " " +
      (snap.amount || "") +
      " " +
      (snap.currency || "") +
      "）。请在右侧查看完整订单信息。";

    function apply(s) {
      s.consultedOrders = s.consultedOrders || [];
      var dup = s.consultedOrders.some(function (o) {
        return o && o.id === snap.id && o.intent === intent;
      });
      if (!dup) s.consultedOrders.unshift(snap);
      s.orderNo = snap.id || s.orderNo;
      s.orderSnapshot = snap;
      s.topic = topic;
      s.tags = uniqueTags((s.tags || []).concat([
        snap.kindLabel,
        intent === "appeal" ? "申诉" : "提现失败"
      ]));
      s.messages = s.messages || [];
      s.messages.push({ from: "user", text: userLine, at: now });
      s.messages.push({ from: "system", text: sysLine, at: now, order: snap });
      save(s);
      return s;
    }

    if (existing && existing.status !== "closed") {
      return { ok: true, created: false, session: apply(existing) };
    }

    var session = {
      id: "cs_" + now.toString(36),
      status: "consult",
      userName: opts.userName || "用户",
      uid: uid,
      channel: opts.channel || "智能客服",
      orderNo: snap.id || "—",
      orderSnapshot: snap,
      consultedOrders: [snap],
      topic: topic,
      priority: intent === "withdraw_fail" ? "high" : "normal",
      waitMin: 0,
      agent: null,
      source: "c_consult",
      updatedAt: now,
      createdAt: now,
      tags: uniqueTags([
        snap.kindLabel,
        intent === "appeal" ? "申诉" : "提现失败",
        opts.channelTag || "Web"
      ]),
      messages: [
        { from: "user", text: userLine, at: now },
        { from: "system", text: sysLine, at: now, order: snap }
      ]
    };
    save(session);
    return { ok: true, created: true, session: session };
  }

  function requestHuman(opts) {
    opts = opts || {};
    var uid = String(opts.uid || "guest");
    var existing = findOpenByUid(uid);
    if (existing) {
      return { ok: false, reason: existing.status === "active" ? "active" : "queue", session: existing };
    }
    var consult = findAttachableByUid(uid);
    if (consult && consult.status === "consult") {
      consult.status = "queue";
      consult.queuedAt = Date.now();
      consult.waitMin = opts.waitMin || 3;
      consult.source = consult.source || "c_handoff";
      consult.tags = uniqueTags((consult.tags || []).concat(opts.tags || ["转人工"]));
      consult.messages = consult.messages || [];
      consult.messages.push({
        from: "user",
        text: opts.userText || "申请转人工协助",
        at: Date.now()
      });
      consult.messages.push({
        from: "system",
        text: "【排队中】用户从 C 端申请人工协助。咨询订单已保留在右侧，请点「接入当前会话」后再回复。",
        at: Date.now()
      });
      save(consult);
      return { ok: true, upgraded: true, session: consult };
    }
    var id = "cs_" + Date.now().toString(36);
    var session = {
      id: id,
      status: "queue",
      userName: opts.userName || "用户",
      uid: uid,
      channel: opts.channel || "智能客服",
      orderNo: opts.orderNo || "—",
      topic: opts.topic || "转人工协助",
      priority: opts.priority || "normal",
      waitMin: opts.waitMin || 3,
      agent: null,
      source: "c_handoff",
      queuedAt: Date.now(),
      updatedAt: Date.now(),
      createdAt: Date.now(),
      tags: opts.tags || ["转人工"],
      consultedOrders: [],
      messages: [
        { from: "user", text: opts.userText || "申请转人工协助", at: Date.now() },
        {
          from: "system",
          text: "【排队中】用户从 C 端申请人工协助，尚未有坐席接入。请点「接入当前会话」后再回复。",
          at: Date.now()
        }
      ]
    };
    save(session);
    return { ok: true, session: session };
  }

  function queueLeftMin(s) {
    if (!s || s.status !== "queue") return 0;
    var limit = getConfig().queueTimeoutMin * 60 * 1000;
    var left = limit - (Date.now() - queueStart(s));
    if (left <= 0) return 0;
    return Math.max(1, Math.ceil(left / 60000));
  }

  var TYPING_TTL = 6000;

  function setAgentTyping(id, on) {
    var all = read();
    if (!all) return false;
    var i;
    var s;
    for (i = 0; i < all.length; i++) {
      if (all[i] && all[i].id === id) {
        s = all[i];
        break;
      }
    }
    if (!s) return false;
    s.agentTyping = !!on && s.status === "active";
    s.agentTypingAt = s.agentTyping ? Date.now() : 0;
    return write(all);
  }

  function isAgentTyping(s) {
    return !!(
      s &&
      s.status === "active" &&
      s.agentTyping &&
      Date.now() - (s.agentTypingAt || 0) < TYPING_TTL
    );
  }

  global.FLAdminCsStore = {
    KEY: KEY,
    CONFIG_KEY: CONFIG_KEY,
    DEFAULT_TIMEOUT_MIN: DEFAULT_TIMEOUT_MIN,
    list: list,
    get: get,
    save: save,
    counts: counts,
    resetDemo: resetDemo,
    findOpenByUid: findOpenByUid,
    findAttachableByUid: findAttachableByUid,
    attachConsult: attachConsult,
    requestHuman: requestHuman,
    getConfig: getConfig,
    setConfig: setConfig,
    expireStaleQueue: expireStaleQueue,
    queueLeftMin: queueLeftMin,
    setAgentTyping: setAgentTyping,
    isAgentTyping: isAgentTyping
  };
})(typeof window !== "undefined" ? window : this);
