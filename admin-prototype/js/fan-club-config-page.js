(function () {
  var S = window.FLFanClubStore;
  if (!S) return;

  function el(id) { return document.getElementById(id); }

  function render() {
    var st = S.load();
    var tbL = el("fcLevelBody");
    var tbR = el("fcRuleBody");
    if (tbL) {
      tbL.innerHTML = st.levels.map(function (lv, i) {
        return (
          "<tr>" +
          '<td>Lv.' + lv.level + "</td>" +
          '<td><input class="ant-input" data-lv-int="' + i + '" type="number" min="0" value="' + lv.intimacy + '"></td>' +
          '<td><input class="ant-input" data-lv-name="' + i + '" value="' + lv.name + '"></td>' +
          '<td><select class="ant-input" data-lv-dm="' + i + '">' +
          opt("none", "无", lv.danmu) + opt("gradient", "渐变 Lv3+", lv.danmu) +
          opt("gold", "金边 Lv5+", lv.danmu) + opt("rainbow", "彩虹 Lv8+", lv.danmu) +
          "</select></td>" +
          '<td><select class="ant-input" data-lv-en="' + i + '">' +
          opt("none", "无", lv.entrance) + opt("simple", "普通 Lv4+", lv.entrance) +
          opt("luxury", "豪华 Lv7+", lv.entrance) + opt("legendary", "传说 Lv10", lv.entrance) +
          "</select></td>" +
          '<td><select class="ant-input" data-lv-gf="' + i + '">' +
          opt("none", "无", lv.giftFx) + opt("trail", "光轨 Lv5+", lv.giftFx) +
          opt("burst", "爆屏 Lv8+", lv.giftFx) + opt("named", "冠名 Lv10", lv.giftFx) +
          "</select></td>" +
          '<td><select class="ant-input" data-lv-skin="' + i + '">' +
          opt("none", "无（Lv1–4）", lv.skin) +
          opt("ember", "赤焰 Lv5", lv.skin) +
          opt("frost", "霜华 Lv6", lv.skin) +
          opt("neon", "霓虹 Lv7", lv.skin) +
          opt("aurora", "极光 Lv8", lv.skin) +
          opt("royal", "殿堂 Lv9", lv.skin) +
          opt("myth", "神话 Lv10", lv.skin) +
          "</select></td>" +
          "</tr>"
        );
      }).join("");
    }
    if (tbR) {
      tbR.innerHTML = st.rules.map(function (r, i) {
        return (
          "<tr>" +
          "<td><code>" + r.id + "</code></td>" +
          "<td>" + r.name + "</td>" +
          '<td><input class="ant-input" data-r-pts="' + i + '" type="number" min="0" value="' + r.points + '"></td>' +
          "<td>" + (r.capType === "once" ? "终身" : "每日") + "</td>" +
          '<td><input class="ant-input" data-r-cap="' + i + '" type="number" min="0" value="' + r.cap + '"></td>' +
          "<td>" + (r.note || "") + "</td>" +
          "</tr>"
        );
      }).join("");
    }
  }

  function opt(v, label, cur) {
    return '<option value="' + v + '"' + (cur === v ? " selected" : "") + ">" + label + "</option>";
  }

  function collect() {
    var st = S.load();
    st.levels.forEach(function (lv, i) {
      var a = document.querySelector('[data-lv-int="' + i + '"]');
      var b = document.querySelector('[data-lv-name="' + i + '"]');
      var c = document.querySelector('[data-lv-dm="' + i + '"]');
      var d = document.querySelector('[data-lv-en="' + i + '"]');
      var e = document.querySelector('[data-lv-gf="' + i + '"]');
      var sk = document.querySelector('[data-lv-skin="' + i + '"]');
      if (a) lv.intimacy = Number(a.value) || 0;
      if (b) lv.name = b.value.trim() || lv.name;
      if (c) lv.danmu = c.value;
      if (d) lv.entrance = d.value;
      if (e) lv.giftFx = e.value;
      if (sk) lv.skin = sk.value;
    });
    st.rules.forEach(function (r, i) {
      var p = document.querySelector('[data-r-pts="' + i + '"]');
      var c = document.querySelector('[data-r-cap="' + i + '"]');
      if (p) r.points = Number(p.value) || 0;
      if (c) r.cap = Number(c.value) || 0;
    });
    return st;
  }

  function save() {
    var st = collect();
    S.saveAdminConfig(st.levels, st.rules);
    if (window.AdminModal && AdminModal.toast) AdminModal.toast("已保存，用户端立即生效（原型）");
    else alert("已保存");
  }

  el("btnSaveFc") && el("btnSaveFc").addEventListener("click", save);
  el("btnResetFc") && el("btnResetFc").addEventListener("click", function () {
    if (!confirm("恢复默认等级阈值与亲密值规则？不会清空已入团用户。")) return;
    var fresh = { levels: S.DEFAULT_LEVELS, rules: S.DEFAULT_RULES };
    S.saveAdminConfig(fresh.levels, fresh.rules);
    render();
  });
  render();
})();
