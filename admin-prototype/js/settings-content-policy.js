/**
 * 全局参数 · 内容分级（docs/adult-content-optimization.md §4.7）。
 * 线上已有：成人内容、18+ 人群标签、新人窗口（天）、标签数量上限（照线上页面的文案与布局）。
 * 原型新增：进站年龄确认、成年用户默认显示 18+、需要证件年龄验证的国家、游客可见分级（置灰输入框，不能选中和填写）。
 * 改完点右上角「保存」，谷歌验证后写入 fl_content_policy_v1。
 */
(function () {
  var P = window.FL_CONTENT_POLICY;
  var M = window.AdminModal;
  var form = document.getElementById("cpForm");
  var errEl = document.getElementById("cpErr");
  if (!P || !form) return;

  var draft = null;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function load() {
    var d = P.get();
    draft = {
      adultEnabled: d.adultEnabled !== false,
      audience18Enabled: !!d.audience18Enabled,
      ageGateEnabled: d.ageGateEnabled !== false,
      adultDefaultOn: d.adultDefaultOn !== false,
      ageVerifyRegions: (d.ageVerifyRegions || []).slice(),
      newCreatorDays: d.newCreatorDays || 30,
      tagMax: d.tagMax || 10
    };
  }

  function sw(id, on, disabled) {
    return '<span class="cp-switch"><span>关闭</span>' +
      '<button type="button" role="switch" id="' + id + '" class="ant-switch' + (on ? " ant-switch-checked" : "") + (disabled ? " ant-switch-disabled" : "") + '"' +
      ' aria-checked="' + on + '"' + (disabled ? " disabled" : "") + '><div class="ant-switch-handle"></div><span class="ant-switch-inner"></span></button>' +
      "<span>开启</span></span>";
  }

  function row(label, ctl, hint, opts) {
    opts = opts || {};
    return '<div class="cp-row' + (opts.off ? " is-off" : "") + '">' +
      '<div class="cp-label">' + esc(label) + (opts.isNew ? '<span class="ant-tag ant-tag-purple">新增</span>' : "") + "</div>" +
      '<div class="cp-ctl">' + ctl + (hint ? '<div class="cp-hint">' + hint + "</div>" : "") + "</div></div>";
  }

  function regionTags() {
    var known = (P.REGIONS || []).map(function (r) { return r.name; });
    if (!draft.ageVerifyRegions.length) return '<span class="ant-tag">未配置：所有国家都不需要证件验证</span>';
    return draft.ageVerifyRegions.map(function (n) {
      return '<span class="ant-tag ' + (known.indexOf(n) >= 0 ? "ant-tag-blue" : "") + '">' + esc(n) + "</span>";
    }).join("");
  }

  function paint() {
    var d = draft;
    var adultOff = !d.adultEnabled;
    var depHint = "需先开启成人内容。";
    form.innerHTML =
      row("成人内容", sw("cpAdult", d.adultEnabled, false),
        "关闭后全站不展示 18+ 分级内容，且 18+ 人群标签一并失效。") +
      row("18+ 人群标签", sw("cpAud", d.audience18Enabled, adultOff),
        "需先开启成人内容。用于发布与发现中的 18+ 人群词表。", { off: adultOff }) +
      row("进站年龄确认", sw("cpAgeGate", d.ageGateEnabled, adultOff),
        (adultOff ? depHint : "") + "每台设备首次进站弹一次，用户选择「我已满 18 岁」或「我未满 18 岁」。关闭后不弹，18+ 默认关，用户在设置里打开时填出生日期确认年龄。",
        { off: adultOff, isNew: true }) +
      row("成年用户默认显示 18+", sw("cpAdultDefault", d.adultDefaultOn, adultOff),
        (adultOff ? depHint : "") + "确认已满 18 岁后 18+ 开关默认打开（含游客）。用户当前所在国家需要证件年龄验证时，默认关闭。",
        { off: adultOff, isNew: true }) +
      row("需要证件年龄验证的国家",
        '<input class="ant-input cp-regions" id="cpRegions" placeholder="如：英国, 法国, 巴西" value="' + esc(d.ageVerifyRegions.join(", ")) + '"' + (adultOff ? " disabled" : "") + ">" +
        '<div class="cp-region-tags" id="cpRegionTags">' + regionTags() + "</div>",
        (adultOff ? depHint : "") + "用逗号分隔。用户当前 IP 在这些国家时，须完成身份验证（KYC）才能查看 18+；验证一次，账号长期有效。" +
        "默认值为原型示例（英国、法国、意大利、德国、巴西、澳大利亚），上线名单以法务确认为准。",
        { off: adultOff, isNew: true }) +
      row("游客可见分级",
        '<input class="ant-input cp-locked" value="按进站年龄确认" disabled data-admin-control="skip" aria-label="游客可见分级" tabindex="-1">',
        "游客确认已满 18 岁后与登录用户同规则（18+ 可见、敏感内容按标准档遮罩）；未确认或未满 18 岁只看全年龄。" +
        "游客在需要证件年龄验证的国家看不到 18+（没有账号，无法完成身份验证）。",
        { isNew: true }) +
      row("新人窗口（天）",
        '<div class="cp-num"><input class="ant-input" type="number" id="cpNewDays" min="1" max="365" value="' + esc(d.newCreatorDays) + '"></div>',
        "发现「新人」频道按创作者注册天数计算，范围 1–365。") +
      row("标签数量上限",
        '<div class="cp-num"><input class="ant-input" type="number" id="cpTagMax" min="1" max="30" value="' + esc(d.tagMax) + '"></div>',
        "单条内容可挂标签上限，范围 1–30。");
  }

  function parseRegions(v) {
    var seen = {};
    return String(v || "").split(/[,，、\s]+/).map(function (x) { return x.trim(); }).filter(function (x) {
      if (!x || seen[x]) return false;
      seen[x] = true;
      return true;
    });
  }

  form.addEventListener("click", function (e) {
    var b = e.target.closest(".ant-switch");
    if (!b || b.disabled) return;
    var key = { cpAdult: "adultEnabled", cpAud: "audience18Enabled", cpAgeGate: "ageGateEnabled", cpAdultDefault: "adultDefaultOn" }[b.id];
    if (!key) return;
    draft[key] = !draft[key];
    paint();
  });

  form.addEventListener("input", function (e) {
    if (e.target.id === "cpRegions") {
      draft.ageVerifyRegions = parseRegions(e.target.value);
      document.getElementById("cpRegionTags").innerHTML = regionTags();
    }
    if (e.target.id === "cpNewDays") draft.newCreatorDays = e.target.value;
    if (e.target.id === "cpTagMax") draft.tagMax = e.target.value;
  });

  document.getElementById("cpSave").addEventListener("click", function () {
    var days = parseInt(draft.newCreatorDays, 10);
    var max = parseInt(draft.tagMax, 10);
    var err = "";
    if (!(days >= 1 && days <= 365)) err = "新人窗口须在 1–365 天之间";
    else if (!(max >= 1 && max <= 30)) err = "标签数量上限须在 1–30 之间";
    errEl.textContent = err;
    if (err) return;
    var next = {
      adultEnabled: draft.adultEnabled,
      audience18Enabled: draft.audience18Enabled,
      ageGateEnabled: draft.ageGateEnabled,
      adultDefaultOn: draft.adultDefaultOn,
      ageVerifyRegions: draft.ageVerifyRegions.slice(),
      newCreatorDays: days,
      tagMax: max
    };
    var apply = function () {
      P.set(next);
      load();
      paint();
      if (M && M.notify) M.notify("内容分级已保存", "success");
    };
    if (M && M.confirmGoogle) {
      M.confirmGoogle({
        title: "保存内容分级",
        message: "将影响用户端 Web 与 H5 的 18+ 展示、进站年龄确认与地区身份验证，请输入谷歌验证码确认。",
        onVerified: apply
      });
    } else {
      apply();
    }
  });

  load();
  paint();
})();
