/**
 * 内容审核页 · 分级复审（规格 §7.2）。
 * 创作者调低发现页帖子的分级后写 ratingPending，这里通过（写回 rating）或驳回（清空）。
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
        '<td><button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-rr-act="approve" data-id="' + esc(row.id) + '">通过</button>' +
        '<button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-rr-act="reject" data-id="' + esc(row.id) + '" style="color:#ff4d4f">驳回</button></td>' +
        '</tr>';
    }).join('');
  }

  document.getElementById('crRatingBody').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-rr-act]');
    if (!btn) return;
    var id = btn.getAttribute('data-id');
    var approve = btn.getAttribute('data-rr-act') === 'approve';
    var ok = approve ? O.approvePending(id) : O.rejectPending(id);
    render();
    if (ok && M && M.toast) M.toast(approve ? '已通过，用户端按新分级展示' : '已驳回，保持原分级', approve ? 'success' : 'info');
  });

  O.onChange(render);
  render();
})();
