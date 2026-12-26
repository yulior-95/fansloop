/**
 * 后台 · 分类申诉（docs/content-appeal-requirements.md 9.2 第 3 条）。照线上 /content/operation/taxonomy-appeals（2026-12-26 只读查看）：
 * - 筛选：状态（全部 / 待处理 / 已处理 / 已忽略）、关键词（理由 / 标题 / 昵称 / 内容 ID），查询 / 重置。
 * - 行操作：处理（只对待处理）/ 详情。
 * - 「处理分类申诉」：处置 已处理 / 已忽略；已处理再选动作 维持运营调整 / 解锁允许自改 / 再次改分类
 *   （再次改分类要选内容二级和内容分级）；备注选填，写入处理结果并通知创作者。
 * - 「申诉详情」：提交时间、作品、创作者、一级 / 二级、分级、锁定字段、申诉理由、状态、处理动作、处理结果、更新时间。
 * 数据：FL_POST_OVERRIDES.readAppeals()（fl_content_appeals_v1），字段 status / action 与线上一致。
 * 处理结果进用户端「我的申诉 › 内容申诉」和通知「分类申诉结果」。
 */
(function () {
  var O = window.FL_POST_OVERRIDES;
  var M = window.AdminModal;
  var A = window.FL_CA_ADMIN;
  var TX = window.FL_CONTENT_TAXONOMY;
  if (!O || !A) return;
  var esc = A.esc, fmt = A.fmt;
  var STATUS = {
    pending: '<span class="ant-tag ant-tag-orange">待处理</span>',
    handled: '<span class="ant-tag ant-tag-green">已处理</span>',
    ignored: '<span class="ant-tag">已忽略</span>'
  };
  var ACTION = { uphold: '维持运营调整', unlock: '解锁允许自改', reclassify: '再次改分类' };
  var RATING = { all: '全年龄', sensitive: '敏感', adult: '18+' };

  function after(row, field) {
    var c = (row.changes || []).filter(function (x) { return x.field === field; })[0];
    return c ? c.after : '';
  }
  function currentOf(row) {
    var cur = row.postId && O.current ? O.current(row.postId) : null;
    if (cur) return { cat: O.categoryLabel(cur.primaryCategory, cur.categoryId), rating: O.ratingLabel(cur.rating || 'all'), cur: cur };
    if (row.reclassTo) {
      return {
        cat: row.reclassTo.label || O.categoryLabel(row.reclassTo.primaryCategory, row.reclassTo.categoryId),
        rating: RATING[row.reclassTo.rating] || '未调整'
      };
    }
    return { cat: after(row, 'category') || '未调整', rating: after(row, 'rating') || '未调整' };
  }
  function lockedOf(row, cur) {
    if (cur && cur.cur) {
      var rec = (O.record && O.record(row.postId)) || null;
      var locked = (rec && rec.opsLocked) || [];
      if (locked.length) return locked.map(function (f) { return f === 'rating' ? '分级' : '分类'; }).join('、');
      return '无';
    }
    if (row.status === 'handled' && row.action === 'unlock') return '无';
    if (row.status === 'handled' && row.action === 'reclassify') return '分类、分级';
    return (row.changes || []).map(function (c) { return c.field === 'rating' ? '分级' : '分类'; }).join('、') || '无';
  }

  var filter = { status: '', kw: '' };

  function render() {
    var list = O.readAppeals().filter(function (r) {
      if (filter.status && r.status !== filter.status) return false;
      if (filter.kw) {
        var blob = [r.title, r.reason, A.CREATOR.name, r.postId, r.id].join(' ').toLowerCase();
        if (blob.indexOf(filter.kw) < 0) return false;
      }
      return true;
    });
    document.getElementById('taBody').innerHTML = list.map(function (r) {
      var cur = currentOf(r);
      var diff = (r.changes || []).map(function (c) {
        return (c.field === 'rating' ? '分级' : '分类') + '：' + esc(c.before) + ' → ' + esc(c.after);
      }).join('<br>');
      var ops = (r.status === 'pending'
        ? '<button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-ta="handle" data-id="' + esc(r.id) + '">处理</button>' : '') +
        '<button type="button" class="ant-btn ant-btn-link ant-btn-sm" data-ta="detail" data-id="' + esc(r.id) + '">详情</button>';
      return '<tr><td>' + esc(fmt(r.at)) + '</td>' +
        '<td><div class="ta-cell">' + esc(r.title) + '</div><div class="ta-sub">' + diff + '</div></td>' +
        '<td>' + esc(A.CREATOR.name) + '</td><td><div class="ta-cell">' + esc(cur.cat) + '</div></td><td>' + esc(cur.rating) + '</td>' +
        '<td><div class="ta-cell">' + esc(r.reason || '（未填写）') + '</div></td><td>' + (STATUS[r.status] || '') + '</td>' +
        '<td style="white-space:nowrap">' + ops + '</td></tr>';
    }).join('');
    document.getElementById('taEmpty').hidden = list.length > 0;
  }

  function detail(r) {
    var cur = currentOf(r);
    var result = r.status === 'pending' ? '—' : esc(r.note || '');
    M.open({
      title: '申诉详情',
      width: 560,
      body: '<dl class="ca-adm-dl">' +
        '<dt>提交时间</dt><dd>' + esc(fmt(r.at)) + '</dd>' +
        '<dt>作品</dt><dd>' + esc(r.title) + (r.postId ? '<div class="ca-adm-sub">' + esc(r.postId) + '</div>' : '') +
          '<div class="ca-adm-sub">' + (r.changes || []).map(function (c) { return (c.field === 'rating' ? '分级' : '分类') + '「' + esc(c.before) + '」→「' + esc(c.after) + '」'; }).join('<br>') + '</div></dd>' +
        '<dt>创作者</dt><dd>' + esc(A.CREATOR.name) + '</dd>' +
        '<dt>一级 / 二级</dt><dd>' + esc(cur.cat) + '</dd>' +
        '<dt>分级</dt><dd>' + esc(cur.rating) + '</dd>' +
        '<dt>锁定字段</dt><dd>' + esc(lockedOf(r, cur)) + '</dd>' +
        '<dt>申诉理由</dt><dd>' + esc(r.reason || '（未填写）') + '</dd>' +
        '<dt>状态</dt><dd>' + (STATUS[r.status] || '') + '</dd>' +
        '<dt>处理动作</dt><dd>' + esc(r.status === 'handled' ? (ACTION[r.action] || '—') : '—') + '</dd>' +
        '<dt>处理结果</dt><dd>' + result + '</dd>' +
        '<dt>更新时间</dt><dd>' + esc(fmt(r.handledAt || r.at)) + '</dd>' +
        '</dl>',
      footer: [{ text: '关闭', primary: true, onClick: function () { M.close(); } }]
    });
  }

  /** 内容二级：按一级分组的叶子（照线上「选择发布叶子（二级）」） */
  function leafOptions(selected) {
    if (!TX || !TX.getContentL1) return '';
    return TX.getContentL1().map(function (l1) {
      var kids = TX.getL2(l1.id);
      if (!kids.length) return '';
      return '<optgroup label="' + esc(TX.nodeName(l1)) + '">' + kids.map(function (n) {
        return '<option value="' + esc(n.id) + '" data-l1="' + esc(l1.id) + '"' + (n.id === selected ? ' selected' : '') + '>' + esc(TX.nodeName(n)) + '</option>';
      }).join('') + '</optgroup>';
    }).join('');
  }

  function handle(r) {
    var cur = currentOf(r).cur || {};
    var radio = function (name, value, label, checked) {
      return '<label style="margin-right:16px;cursor:pointer"><input type="radio" name="' + name + '" value="' + value + '"' + (checked ? ' checked' : '') + '> ' + label + '</label>';
    };
    M.open({
      title: '处理分类申诉',
      width: 560,
      body: '<div class="ca-adm-form">' +
        '<div class="ca-adm-intro"><b>' + esc(r.title) + '</b><br>申诉理由：' + esc(r.reason || '（未填写）') + '</div>' +
        '<div class="ta-form-row"><span class="ta-form-lb">处置</span><div>' +
          radio('taSt', 'handled', '已处理', true) + radio('taSt', 'ignored', '已忽略', false) + '</div></div>' +
        '<div class="ta-form-row" id="taActRow"><span class="ta-form-lb">动作</span><div>' +
          radio('taAct', 'uphold', ACTION.uphold, true) + radio('taAct', 'unlock', ACTION.unlock, false) + radio('taAct', 'reclassify', ACTION.reclassify, false) + '</div></div>' +
        '<div id="taReclass" hidden>' +
          '<div class="ta-form-row"><span class="ta-form-lb">内容二级</span><div style="flex:1"><select class="ant-input" id="taLeaf" style="width:100%">' +
            '<option value="">选择发布叶子（二级）</option>' + leafOptions(cur.categoryId || '') + '</select></div></div>' +
          '<div class="ta-form-row"><span class="ta-form-lb">内容分级</span><div>' +
            radio('taRating', 'all', '全年龄', (cur.rating || 'all') === 'all') + radio('taRating', 'sensitive', '敏感', cur.rating === 'sensitive') + radio('taRating', 'adult', '18+', cur.rating === 'adult') + '</div></div>' +
        '</div>' +
        '<div class="ta-form-row"><span class="ta-form-lb">备注</span><div style="flex:1">' +
          '<textarea class="ant-input" id="taNote" rows="3" maxlength="300" placeholder="可选，写入处理结果并通知创作者" style="width:100%;resize:vertical"></textarea></div></div>' +
        '<div class="ca-adm-err" id="taErr" hidden>请选择内容二级</div>' +
        '</div>',
      footer: [
        { text: '取消', onClick: function () { M.close(); } },
        {
          text: '提交', primary: true,
          onClick: function () {
            var body = document.querySelector('.fl-modal');
            var st = body.querySelector('input[name=taSt]:checked').value;
            var act = body.querySelector('input[name=taAct]:checked').value;
            var leaf = body.querySelector('#taLeaf');
            var opt = leaf.options[leaf.selectedIndex];
            if (st === 'handled' && act === 'reclassify' && !leaf.value) {
              body.querySelector('#taErr').hidden = false;
              return;
            }
            var done = O.resolveAppeal(r.id, {
              status: st, action: act, note: body.querySelector('#taNote').value,
              categoryId: leaf.value, primaryCategory: opt ? opt.getAttribute('data-l1') : '',
              rating: (body.querySelector('input[name=taRating]:checked') || {}).value
            });
            M.close();
            render();
            if (done) M.toast(st === 'ignored' ? '已忽略' : '已处理：' + ACTION[act], 'success');
          }
        }
      ],
      onMount: function (body) {
        function sync() {
          var st = body.querySelector('input[name=taSt]:checked').value;
          var act = body.querySelector('input[name=taAct]:checked').value;
          body.querySelector('#taActRow').hidden = st !== 'handled';
          body.querySelector('#taReclass').hidden = !(st === 'handled' && act === 'reclassify');
          body.querySelector('#taErr').hidden = true;
        }
        body.addEventListener('change', sync);
        sync();
      }
    });
  }

  document.getElementById('taBody').addEventListener('click', function (e) {
    var b = e.target.closest('[data-ta]');
    if (!b) return;
    var id = b.getAttribute('data-id');
    var r = O.readAppeals().filter(function (x) { return x.id === id; })[0];
    if (!r) return;
    if (b.getAttribute('data-ta') === 'detail') detail(r);
    else handle(r);
  });
  document.getElementById('taQuery').addEventListener('click', function () {
    filter.status = document.getElementById('taStatus').value;
    filter.kw = document.getElementById('taKeyword').value.trim().toLowerCase();
    render();
  });
  document.getElementById('taReset').addEventListener('click', function () {
    document.getElementById('taStatus').value = '';
    document.getElementById('taKeyword').value = '';
    filter = { status: '', kw: '' };
    render();
  });
  O.onChange(render);
  window.addEventListener('fl-content-appeal-change', render);
  render();
})();
