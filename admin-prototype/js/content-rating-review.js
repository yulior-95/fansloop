/**
 * 内容审核页 · 分级复审（规格 §7.2）。
 * 创作者调低发现页帖子的分级后写 ratingPending，这里通过（写回 rating）或驳回（清空，并记驳回原因）。
 * 列、「详情 / 通过 / 驳回」、驳回必填原因（最多 300 字）照线上（docs/content-appeal-requirements.md 9.2 第 2 条）；创作者端本次不改。
 * 「详情」与线上一样打开内容审核的「内容详情」弹窗（content-review-page.js FL_CR_DETAIL）。
 * 数据：FL_POST_OVERRIDES（fl_discover_post_category_overrides_v1）。
 */
(function () {
  var M = window.AdminModal;
  var O = window.FL_POST_OVERRIDES;
  if (!O) return;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function fmt(iso) {
    var d = iso ? new Date(iso) : null;
    if (!d || isNaN(d.getTime())) return '—';
    var p = function (n) { return n < 10 ? '0' + n : String(n); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function tag(r) {
    var cls = r === 'adult' ? 'ant-tag-red' : r === 'sensitive' ? 'ant-tag-orange' : 'ant-tag-green';
    return '<span class="ant-tag ' + cls + '">' + esc(O.ratingLabel(r)) + '</span>';
  }

  function sec(iso) {
    var d = iso ? new Date(iso) : null;
    return d && !isNaN(d.getTime()) ? fmt(iso) + ':' + ('0' + d.getSeconds()).slice(-2) : '—';
  }

  /** 分级复审行 → 内容详情弹窗的数据（字段同 content-review-page.js 的审核行） */
  function detailRow(row) {
    var DT = window.FL_DISCOVER_TAXONOMY;
    var p = (DT && DT.basePost ? DT.basePost(row.id) : null) || {};
    var cover = p.cover && DT.coverUrl ? DT.coverUrl(p.cover) : '';
    var video = /video/.test(p.type || '');
    var me = row.handle === '@lunamoon' && window.FL_CA_ADMIN ? window.FL_CA_ADMIN.CREATOR : null;
    var pub = p.publishedAt ? p.publishedAt + (p.publishedAt.length <= 10 ? 'T10:00:00' : '') : '';
    return {
      id: row.id, title: row.title, type: video ? '视频' : '图文', noReclass: true,
      primaryCategory: p.primaryCategory, categoryId: p.categoryId, rating: row.rating,
      submission: video ? { text: p.caption || '—', visibility: '公开', videoCover: cover }
        : { text: p.caption || '—', visibility: '公开', images: cover ? [cover] : [] },
      machine: { result: 'pass', at: sec(pub) },
      /* 发现页里 @lunamoon 就是用户端「我的主页」的演示账号，与强制下架作品同一个人 */
      user: me ? { uid: me.uid, nickname: row.author, email: me.email, role: me.role, kyc: me.kyc, registeredAt: me.registeredAt }
        : { uid: '—', nickname: row.author, email: '—', role: 'Creator', kyc: '—', registeredAt: '—' },
      status: 'approved',
      submittedAt: sec(pub), auditUpdatedAt: sec(row.at), lastAuditor: '系统',
      timeline: [
        { who: row.author || '创作者', action: '申请调整分级', at: sec(row.at),
          note: O.ratingLabel(row.rating) + ' → ' + O.ratingLabel(row.ratingPending) + '，等待分级复审' },
        { who: '系统机审', action: '机审通过并自动上架', at: sec(pub) }
      ]
    };
  }

  function render() {
    var list = O.listPending();
    var body = document.getElementById('crRatingBody');
    var empty = document.getElementById('crRatingEmpty');
    var badge = document.getElementById('crRatingBadge');
    if (!body) return;
    if (badge) badge.textContent = String(list.length);
    if (empty) empty.hidden = list.length > 0;
    body.innerHTML = list.map(function (row) {
      return '<tr>' +
        '<td><div class="cr-cell-title">' + esc(row.title) + '</div><div style="font-size:12px;color:rgba(0,0,0,.45)">' + esc(row.id) + '</div></td>' +
        '<td>' + esc(row.author) + ' <span style="color:rgba(0,0,0,.45)">' + esc(row.handle) + '</span></td>' +
        '<td>' + tag(row.rating) + '</td>' +
        '<td>' + tag(row.ratingPending) + '</td>' +
        '<td class="cr-cell-time">' + esc(fmt(row.at)) + '</td>' +
        '<td style="white-space:nowrap"><button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-rr-act="detail" data-id="' + esc(row.id) + '">详情</button>' +
        '<button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-rr-act="approve" data-id="' + esc(row.id) + '">通过</button>' +
        '<button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-rr-act="reject" data-id="' + esc(row.id) + '" style="color:#ff4d4f">驳回</button></td>' +
        '</tr>';
    }).join('');
  }

  document.getElementById('crRatingBody').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-rr-act]');
    if (!btn) return;
    var id = btn.getAttribute('data-id');
    var act = btn.getAttribute('data-rr-act');
    if (act === 'detail') {
      var dr = O.listPending().filter(function (r) { return r.id === id; })[0];
      if (dr && window.FL_CR_DETAIL) window.FL_CR_DETAIL.open(detailRow(dr));
      return;
    }
    var approve = act === 'approve';
    if (approve) {
      var ok = O.approvePending(id);
      render();
      if (ok && M && M.toast) M.toast('已通过，用户端按新分级展示', 'success');
      return;
    }
    var row = O.listPending().filter(function (r) { return r.id === id; })[0];
    if (!row || !window.FL_CA_ADMIN) return;
    window.FL_CA_ADMIN.reasonModal({
      title: '驳回分级申请',
      intro: '<b>' + esc(row.title) + '</b><br>当前「' + esc(O.ratingLabel(row.rating)) + '」，申请改为「' + esc(O.ratingLabel(row.ratingPending)) + '」',
      label: '驳回原因',
      placeholder: '例如：画面含明显裸露，不符合「敏感」分级',
      hint: '驳回原因将通知创作者。',
      max: 300,
      okText: '驳回', danger: true,
      onOk: function (reason) {
        var done = O.rejectPending(id, reason);
        render();
        if (done && M && M.toast) M.toast('已驳回，保持原分级', 'info');
      }
    });
  });

  O.onChange(render);
  render();
})();
