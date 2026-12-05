(function () {
  var S = window.FLFanClubStore;
  if (!S) return;

  var MAX_ASSET = 800 * 1024;
  var ACCEPT_FX = "image/png,image/jpeg,image/gif,image/webp,video/webm,video/mp4";
  var ACCEPT_SKIN = "image/png,image/jpeg,image/gif,image/webp,image/svg+xml";

  function el(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function toast(msg) {
    if (window.AdminModal && AdminModal.toast) AdminModal.toast(msg);
    else alert(msg);
  }

  function persist(levels, rules, okMsg) {
    var res = S.saveAdminConfig(levels, rules);
    if (res && res.ok === false) {
      toast("素材过大，浏览器存储已满。请改用更小的图片或短视频（建议 ≤ 800KB）");
      return false;
    }
    if (okMsg) toast(okMsg);
    return true;
  }

  function assetBox(field, i, asset, accept) {
    var has = !!(asset && asset.dataUrl);
    var mime = has ? String(asset.mime || "") : "";
    var preview;
    if (!has) preview = '<span class="fc-asset-thumb is-empty">无</span>';
    else if (/^video\//.test(mime)) preview = '<video class="fc-asset-thumb" src="' + asset.dataUrl + '" muted></video>';
    else preview = '<img class="fc-asset-thumb" src="' + asset.dataUrl + '" alt="">';
    return (
      '<div class="fc-asset">' +
      preview +
      '<div class="fc-asset-ops">' +
      '<label class="ant-btn ant-btn-sm">' +
      '<input type="file" hidden accept="' + accept + '" data-lv-file="' + field + '" data-i="' + i + '">' +
      "上传</label>" +
      (has ? '<button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-lv-clear="' + field + '" data-i="' + i + '">清除</button>' : "") +
      '<span class="fc-asset-name">' + (has ? esc(asset.name) : "可替换素材") + "</span>" +
      "</div></div>"
    );
  }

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
          "</select>" + assetBox("entranceAsset", i, lv.entranceAsset, ACCEPT_FX) + "</td>" +
          '<td><select class="ant-input" data-lv-gf="' + i + '">' +
          opt("none", "无", lv.giftFx) + opt("trail", "光轨 Lv5+", lv.giftFx) +
          opt("burst", "爆屏 Lv8+", lv.giftFx) + opt("named", "冠名 Lv10", lv.giftFx) +
          "</select>" + assetBox("giftFxAsset", i, lv.giftFxAsset, ACCEPT_FX) + "</td>" +
          '<td><select class="ant-input" data-lv-skin="' + i + '">' +
          opt("none", "无（Lv1–4）", lv.skin) +
          opt("ember", "赤焰 Lv5", lv.skin) +
          opt("frost", "霜华 Lv6", lv.skin) +
          opt("neon", "霓虹 Lv7", lv.skin) +
          opt("aurora", "极光 Lv8", lv.skin) +
          opt("royal", "殿堂 Lv9", lv.skin) +
          opt("myth", "神话 Lv10", lv.skin) +
          "</select>" + assetBox("skinAsset", i, lv.skinAsset, ACCEPT_SKIN) + "</td>" +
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
          "<td>" + (r.capType === "once" ? "仅一次" : "每日") + "</td>" +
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
      var cap = document.querySelector('[data-r-cap="' + i + '"]');
      if (p) r.points = Number(p.value) || 0;
      if (cap) r.cap = Number(cap.value) || 0;
    });
    return st;
  }

  function save() {
    var st = collect();
    persist(st.levels, st.rules, "已保存，用户端立即生效（原型）");
  }

  function applyAsset(i, field, asset) {
    var st = collect();
    if (!st.levels[i]) return;
    st.levels[i][field] = asset;
    if (persist(st.levels, st.rules)) render();
  }

  var tbL = el("fcLevelBody");
  if (tbL && tbL.getAttribute("data-fc-asset-bound") !== "1") {
    tbL.setAttribute("data-fc-asset-bound", "1");
    tbL.addEventListener("change", function (e) {
      var inp = e.target.closest("[data-lv-file]");
      if (!inp || !inp.files || !inp.files[0]) return;
      var file = inp.files[0];
      var i = Number(inp.getAttribute("data-i"));
      var field = inp.getAttribute("data-lv-file");
      if (file.size > MAX_ASSET) {
        toast("文件超过 800KB，请压缩后再传（原型存在浏览器本地）");
        inp.value = "";
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        applyAsset(i, field, {
          name: file.name,
          mime: file.type || "",
          dataUrl: String(reader.result || "")
        });
      };
      reader.readAsDataURL(file);
    });
    tbL.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-lv-clear]");
      if (!btn) return;
      applyAsset(Number(btn.getAttribute("data-i")), btn.getAttribute("data-lv-clear"), null);
    });
  }

  el("btnSaveFc") && el("btnSaveFc").addEventListener("click", save);
  el("btnResetFc") && el("btnResetFc").addEventListener("click", function () {
    if (!confirm("恢复默认等级阈值、亲密值规则和已上传素材？不会清空已入团用户。")) return;
    persist(S.DEFAULT_LEVELS, S.DEFAULT_RULES, "已恢复默认");
    render();
  });
  render();
})();
