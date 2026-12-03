/**
 * 运营后台 · 平台内容类别管理（频道 / 内容一级 / 二级）
 * 数据源与前台共用 js-web/content-taxonomy-store.js，保存即对前台生效。
 */
(function () {
  var TX = window.FL_CONTENT_TAXONOMY;
  var M = window.AdminModal;
  if (!TX || !M) return;

  var esc = M.esc;
  var ICON_CHOICES = ['🔥', '☕', '🎨', '🎬', '💬', '💞', '🌌', '🌿', '💡', '🎧', '🎮', '🍜', '🧘', '🛍️', '🐾', '📚'];

  var tree = TX.getTree();
  var selected = { l1: null, l2: null, l3: null };
  var keyword = '';

  function persist(msg) {
    tree = TX.save(tree);
    if (msg) M.toast(msg);
    render();
  }

  function removeFromTree(id) {
    function walk(nodes) {
      if (!nodes) return false;
      for (var i = 0; i < nodes.length; i++) {
        if (nodes[i].id === id) {
          nodes.splice(i, 1);
          return true;
        }
        if (walk(nodes[i].children)) return true;
      }
      return false;
    }
    return walk(tree);
  }

  function findIndex(list, id) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return i;
    }
    return -1;
  }

  function channels() {
    return tree.filter(function (n) { return n.kind === 'channel'; });
  }

  function contentRoots() {
    return tree.filter(function (n) { return n.kind === 'content' || n.kind === 'holding'; });
  }

  function listAt(level) {
    if (level === 1) return channels();
    if (level === 2) return contentRoots();
    var parent = contentRoots().filter(function (n) { return n.id === selected.l1; })[0];
    if (!parent || parent.kind !== 'content') return null;
    return parent.children || [];
  }

  function slugify(name, level) {
    var ascii = String(name || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (ascii) return ascii;
    return 'cat-l' + level + '-' + Date.now().toString(36).slice(-5);
  }

  function idExists(id) {
    return !!TX.getPath(id) || !!collectIds()[id];
  }

  function collectIds() {
    var map = {};
    tree.forEach(function (a) {
      map[a.id] = 1;
      (a.children || []).forEach(function (b) {
        map[b.id] = 1;
        (b.children || []).forEach(function (c) { map[c.id] = 1; });
      });
    });
    return map;
  }

  function uniqueId(base) {
    var id = base;
    var n = 2;
    while (idExists(id)) {
      id = base + '-' + n;
      n++;
    }
    return id;
  }

  function matches(node) {
    if (!keyword) return true;
    var kw = keyword.toLowerCase();
    return node.name.toLowerCase().indexOf(kw) >= 0 || node.id.toLowerCase().indexOf(kw) >= 0;
  }

  /** 搜索时保留“自身或任一后代命中”的分支 */
  function branchMatches(node) {
    if (matches(node)) return true;
    return (node.children || []).some(branchMatches);
  }

  function switchHtml(node, level) {
    var on = node.enabled !== false;
    return (
      '<button type="button" role="switch" class="ant-switch ant-switch-small' + (on ? ' ant-switch-checked' : '') + '"' +
      ' data-cc-toggle="' + esc(node.id) + '" data-level="' + level + '" aria-checked="' + on + '"' +
      ' title="' + (on ? '点击停用' : '点击启用') + '"><div class="ant-switch-handle"></div></button>'
    );
  }

  function itemHtml(node, level, index, total) {
    var activeId = level === 1 ? selected.channel : level === 2 ? selected.l1 : selected.l2;
    var cls = 'cc-item' + (node.id === activeId ? ' is-active' : '') + (node.enabled === false ? ' is-off' : '');
    var html = '<div class="' + cls + '" data-cc-item="' + esc(node.id) + '" data-level="' + level + '">';
    if (level === 1) html += '<span class="cc-item-icon">' + esc(node.icon || '📁') + '</span>';
    html +=
      '<span class="cc-item-main"><span class="cc-item-name">' + esc(node.name) + '</span>' +
      '<br><span class="cc-item-id">' + esc(node.id) + '</span></span>';
    if (node.system) html += '<span class="cc-item-lock">系统</span>';
    html +=
      '<span class="cc-item-ops">' +
      '<button type="button" class="cc-op-btn" data-cc-move="-1" title="上移"' + (index === 0 ? ' disabled' : '') + '><i class="fa-solid fa-arrow-up"></i></button>' +
      '<button type="button" class="cc-op-btn" data-cc-move="1" title="下移"' + (index === total - 1 ? ' disabled' : '') + '><i class="fa-solid fa-arrow-down"></i></button>' +
      '<button type="button" class="cc-op-btn" data-cc-edit="1" title="编辑"><i class="fa-solid fa-pen"></i></button>' +
      '<button type="button" class="cc-op-btn is-danger" data-cc-del="1" title="删除"' + (node.system ? ' disabled' : '') + '><i class="fa-solid fa-trash-can"></i></button>' +
      '</span>';
    html += switchHtml(node, level);
    if (level < 3) html += '<i class="fa-solid fa-chevron-right cc-arrow"></i>';
    return html + '</div>';
  }

  function emptyHtml(icon, text) {
    return '<div class="cc-empty"><i class="' + icon + '"></i>' + text + '</div>';
  }

  function renderColumn(elId, level) {
    var el = document.getElementById(elId);
    if (!el) return;
    var list = listAt(level);
    if (!list) {
      el.innerHTML = emptyHtml('fa-regular fa-hand-point-left', level === 3 ? '请先选择内容一级' : '请先选择左侧');
      return;
    }
    var visible = list.filter(level === 3 ? matches : branchMatches);
    if (!visible.length) {
      el.innerHTML = emptyHtml('fa-regular fa-folder-open', keyword ? '没有匹配的类目' : '暂无类目，点击右上角「新增」');
      return;
    }
    el.innerHTML = visible
      .map(function (node) {
        return itemHtml(node, level, findIndex(list, node.id), list.length);
      })
      .join('');
  }

  function renderCrumb() {
    var el = document.getElementById('ccCrumb');
    if (!el) return;
    var parts = [];
    var l1 = selected.l1 && tree[findIndex(tree, selected.l1)];
    if (l1) parts.push('<b>' + esc(l1.icon || '') + ' ' + esc(l1.name) + '</b>');
    if (l1 && selected.l2) {
      var i2 = findIndex(l1.children || [], selected.l2);
      if (i2 >= 0) parts.push('<b>' + esc(l1.children[i2].name) + '</b>');
    }
    if (!parts.length) {
      el.innerHTML = '<i class="fa-solid fa-sitemap"></i> 当前位置：未选择，点击一级类目逐级展开';
      return;
    }
    var note = l1 && l1.system
      ? '<span class="cc-crumb-note"><i class="fa-solid fa-wand-magic-sparkles"></i> 该频道下的类目为推荐算法投放位，由算法按热度与新鲜度填充，创作者发布时不可选择</span>'
      : '';
    el.innerHTML = '<i class="fa-solid fa-sitemap"></i> 当前位置：' + parts.join(' <span>/</span> ') + note;
  }

  function normalizeSelection() {
    var i1 = selected.l1 ? findIndex(tree, selected.l1) : -1;
    if (i1 < 0) {
      selected.l1 = null;
      selected.l2 = null;
      selected.l3 = null;
      return;
    }
    var children = tree[i1].children || [];
    if (selected.l2 && findIndex(children, selected.l2) < 0) {
      selected.l2 = null;
      selected.l3 = null;
      return;
    }
    if (!selected.l2) {
      selected.l3 = null;
      return;
    }
    var grand = children[findIndex(children, selected.l2)].children || [];
    if (selected.l3 && findIndex(grand, selected.l3) < 0) selected.l3 = null;
  }

  function render() {
    normalizeSelection();
    renderCrumb();
    renderColumn('ccColL1', 1);
    renderColumn('ccColL2', 2);
    renderColumn('ccColL3', 3);
  }

  function openEditor(level, node) {
    var isNew = !node;
    var role = (node && node.kind === 'channel') ? 'channel'
      : ((node && node.level === 1) || (!node && level === 1)) ? 'l1' : 'l2';
    var current = node || { name: '', id: '', icon: ICON_CHOICES[1], enabled: true };
    var levelName = role === 'channel' ? '频道' : role === 'l1' ? '一级' : '二级';
    var body =
      '<div class="cc-form-row"><label>类目名称 <span style="color:#ff4d4f">*</span></label>' +
      '<input class="ant-input" id="ccFormName" maxlength="12" placeholder="如：舞蹈" value="' + esc(current.name) + '"></div>' +
      '<div class="cc-form-row"><label>英文名</label>' +
      '<input class="ant-input" id="ccFormEn" maxlength="40" value="' + esc((current.name_i18n && current.name_i18n.en) || '') + '"></div>' +
      '<div class="cc-form-row"><label>繁体名（选填）</label>' +
      '<input class="ant-input" id="ccFormTw" maxlength="12" placeholder="不填时繁体界面显示简体名" value="' + esc((current.name_i18n && current.name_i18n['zh-TW']) || '') + '"></div>' +
      '<div class="cc-form-row"><label>类目标识（英文 id）</label>' +
      '<input class="ant-input" id="ccFormId" placeholder="留空则按名称自动生成" value="' + esc(current.id) + '"' + (isNew ? '' : ' disabled') + '>' +
      '<p class="cc-form-tip">' + (isNew ? '创建后不可修改，内容归类以此为准。' : '已被内容引用，创建后不可修改。') + '</p></div>';
    if (role === 'l1' || role === 'channel') {
      body +=
        '<div class="cc-form-row"><label>展示图标（用户端 Tab）</label><div class="cc-icon-grid" id="ccFormIcons">' +
        ICON_CHOICES.map(function (ic) {
          return '<button type="button" data-icon="' + ic + '"' + (ic === current.icon ? ' class="is-active"' : '') + '>' + ic + '</button>';
        }).join('') +
        '</div></div>';
    }
    if (role === 'l1') {
      body +=
        '<div class="cc-form-row"><label>默认分级</label><select class="ant-input" id="ccFormRating">' +
        ['all', 'sensitive', 'adult'].map(function (v) {
          var label = v === 'all' ? '全年龄' : v === 'sensitive' ? '敏感' : '18+';
          return '<option value="' + v + '"' + ((current.default_rating || 'all') === v ? ' selected' : '') + '>' + label + '</option>';
        }).join('') + '</select></div>';
    }
    body +=
      '<div class="cc-form-row"><label>状态</label>' +
      '<label style="font-size:13px"><input type="checkbox" id="ccFormEnabled"' + (current.enabled !== false ? ' checked' : '') + '> 启用' +
      (role === 'channel'
        ? '（停用后发现页不再显示该频道）'
        : '（停用后发现页和发布页不再有这个入口，已发布帖子仍出现在推荐、热门和搜索里）') +
      '</label></div>';

    var pickedIcon = current.icon;
    M.open({
      title: (isNew ? '新增' : '编辑') + levelName + '类目',
      body: body,
      width: 460,
      onMount: function (root) {
        var grid = root.querySelector('#ccFormIcons');
        if (grid) {
          grid.addEventListener('click', function (e) {
            var btn = e.target.closest('button[data-icon]');
            if (!btn) return;
            pickedIcon = btn.getAttribute('data-icon');
            grid.querySelectorAll('button').forEach(function (b) {
              b.classList.toggle('is-active', b === btn);
            });
          });
        }
        var nameInput = root.querySelector('#ccFormName');
        if (nameInput) nameInput.focus();
      },
      footer: [
        { text: '取消', onClick: M.close },
        {
          text: '保存',
          primary: true,
          onClick: function () {
            var name = String(document.getElementById('ccFormName').value || '').trim();
            if (!name) {
              M.toast('请填写类目名称', 'warning');
              return;
            }
            var enabled = document.getElementById('ccFormEnabled').checked;
            if (isNew) {
              var rawId = String(document.getElementById('ccFormId').value || '').trim();
              var id = uniqueId(rawId ? slugify(rawId, level) : slugify(name, level));
              var created = { id: id, name: name, enabled: enabled, name_i18n: formI18n() };
              if (role === 'l1') {
                created.icon = pickedIcon;
                created.kind = 'content';
                created.children = [];
                created.default_rating = (document.getElementById('ccFormRating') || {}).value || 'all';
                tree.push(created);
                selected.l1 = id;
                selected.l2 = null;
              } else if (role === 'l2') {
                var bucket = listAt(3);
                if (!bucket) {
                  M.toast('请先选择内容一级', 'warning');
                  return;
                }
                bucket.push(created);
                selected.l2 = id;
              }
            } else {
            node.name = name;
            node.enabled = enabled;
            node.name_i18n = Object.assign(node.name_i18n || {}, formI18n());
            if (!node.name_i18n['zh-TW']) delete node.name_i18n['zh-TW'];
            if (role === 'l1' || role === 'channel') node.icon = pickedIcon;
            if (role === 'l1' && document.getElementById('ccFormRating')) {
              node.default_rating = document.getElementById('ccFormRating').value;
            }
            }
            M.close();
            persist((isNew ? '已新增' : '已保存') + levelName + '类目「' + name + '」');
          }
        }
      ]
    });
  }

  function formI18n() {
    var out = { en: String((document.getElementById('ccFormEn') || {}).value || '').trim() };
    var tw = String((document.getElementById('ccFormTw') || {}).value || '').trim();
    if (tw) out['zh-TW'] = tw;
    return out;
  }

  /** 挂在该节点（一级或其下二级）上的演示帖数 */
  function postsUsing(node) {
    var posts = (window.FL_DISCOVER_TAXONOMY && window.FL_DISCOVER_TAXONOMY.posts) || [];
    return posts.filter(function (p) {
      return p.categoryId === node.id || p.primaryCategory === node.id;
    }).length;
  }

  function confirmDelete(level, node, list) {
    var posts = (window.FL_DISCOVER_TAXONOMY && window.FL_DISCOVER_TAXONOMY.posts) || [];
    var used = posts.filter(function (p) {
      return p.categoryId === node.id || p.primaryCategory === node.id;
    });
    // 迁移目标：启用中的内容一级（落到该一级的「全部」）和启用中的二级，外加未归类。
    // 删一级时排除它自己和它下面的二级；删二级时排除它自己，同一一级下的兄弟二级和父一级都可选。
    var deletingL1 = level === 2;
    var targetOpts = [];
    (TX.getContentL1 ? TX.getContentL1() : []).forEach(function (l1) {
      if (deletingL1 && l1.id === node.id) return;
      targetOpts.push({ id: l1.id, label: l1.name + ' / 全部' });
      (TX.getL2 ? TX.getL2(l1.id) : []).forEach(function (l2) {
        if (l2.id === node.id || l2.enabled === false) return;
        targetOpts.push({ id: l2.id, label: l1.name + ' / ' + l2.name });
      });
    });
    var targetHtml = used.length
      ? '<div class="cc-form-row"><label>迁移到</label><select class="ant-input" id="ccMoveTarget">' +
        targetOpts.map(function (item) {
          return '<option value="' + esc(item.id) + '">' + esc(item.label) + '</option>';
        }).join('') +
        '<option value="uncategorized">未归类</option></select></div>'
      : '';
    M.open({
      title: '删除类目',
      width: 440,
      body:
        '<p style="margin:0 0 8px;font-size:14px">确认删除「<b>' + esc(node.name) + '</b>」？</p>' +
        (used.length
          ? '<p style="margin:0 0 8px;font-size:13px">有 ' + used.length + ' 条演示内容正在使用该类目，请先选择迁移目标。</p>' + targetHtml
          : '<p style="margin:0;color:rgba(0,0,0,.45);font-size:12px">当前没有演示内容挂在这个类目上。</p>'),
      footer: [
        { text: '取消', onClick: M.close },
        {
          text: '确认删除',
          danger: true,
          onClick: function () {
            if (used.length && window.FL_DISCOVER_TAXONOMY && window.FL_DISCOVER_TAXONOMY.reassignCategory) {
              var target = document.getElementById('ccMoveTarget');
              if (!target || !target.value) {
                M.toast('请选择迁移目标', 'warning');
                return;
              }
              window.FL_DISCOVER_TAXONOMY.reassignCategory(node.id, target.value);
            }
            if (!removeFromTree(node.id)) {
              M.toast('删除失败', 'warning');
              return;
            }
            if (level === 1) selected.channel = null;
            if (level === 2) selected.l1 = null;
            if (level === 3) selected.l2 = null;
            M.close();
            persist('已删除类目「' + node.name + '」');
          }
        }
      ]
    });
  }

  function onColumnClick(e) {
    var itemEl = e.target.closest('[data-cc-item]');
    if (!itemEl) return;
    var level = parseInt(itemEl.getAttribute('data-level'), 10);
    var list = listAt(level);
    if (!list) return;
    var node = list[findIndex(list, itemEl.getAttribute('data-cc-item'))];
    if (!node) return;

    var toggle = e.target.closest('[data-cc-toggle]');
    if (toggle) {
    if (node.id === TX.HOT_ID || node.locked) {
        M.toast('热门为系统频道，不可停用', 'warning');
        return;
      }
      if (node.enabled !== false && node.kind !== 'channel') {
        // 规格 §3.1 / §12.1：停用只关入口，已发布帖子照常出现在频道和搜索里
        M.confirm('停用后发现页和发布页不再有「' + node.name + '」这个入口，已有 ' + postsUsing(node) +
          ' 条帖子仍会出现在推荐、热门和搜索里。确认停用？', function () {
          node.enabled = false;
          persist('「' + node.name + '」已停用');
        });
        return;
      }
      node.enabled = node.enabled === false;
      persist('「' + node.name + '」已' + (node.enabled ? '启用' : '停用'));
      return;
    }

    var moveBtn = e.target.closest('[data-cc-move]');
    if (moveBtn) {
      if (moveBtn.disabled) return;
      var from = findIndex(list, node.id);
      var to = from + parseInt(moveBtn.getAttribute('data-cc-move'), 10);
      if (to < 0 || to >= list.length) return;
      if (level === 3) {
        list.splice(to, 0, list.splice(from, 1)[0]);
      } else {
        // 频道和一级的列表是从 tree 过滤出来的副本：在 tree 里交换两个节点的位置
        var a = findIndex(tree, node.id);
        var b = findIndex(tree, list[to].id);
        var tmp = tree[a];
        tree[a] = tree[b];
        tree[b] = tmp;
      }
      persist('排序已更新');
      return;
    }

    if (e.target.closest('[data-cc-edit]')) {
      openEditor(level, node);
      return;
    }

    var delBtn = e.target.closest('[data-cc-del]');
    if (delBtn) {
      if (delBtn.disabled) {
        M.toast('系统类目不可删除', 'warning');
        return;
      }
      confirmDelete(level, node, list);
      return;
    }

    if (level === 1) {
      selected.channel = node.id;
    } else if (level === 2) {
      selected.l1 = node.id;
      selected.l2 = null;
    } else {
      selected.l2 = node.id;
    }
    render();
  }

  ['ccColL1', 'ccColL2', 'ccColL3'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('click', onColumnClick);
  });

  document.querySelectorAll('[data-cc-add]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var level = parseInt(btn.getAttribute('data-cc-add'), 10);
      if (level === 2 && !selected.l1) {
        M.toast('请先选择内容一级', 'warning');
        return;
      }
      if (level === 1 && tree.filter(function (n) { return n.kind === 'content'; }).length >= (TX.MAX_CONTENT_L1 || 12)) {
        M.toast('一级分类最多 12 个', 'warning');
        return;
      }
      openEditor(level, null);
    });
  });

  document.getElementById('btnCcAddL1')?.addEventListener('click', function () {
    if (tree.filter(function (n) { return n.kind === 'content'; }).length >= (TX.MAX_CONTENT_L1 || 12)) {
      M.toast('一级分类最多 12 个', 'warning');
      return;
    }
    openEditor(1, null);
  });

  document.getElementById('btnCcReset')?.addEventListener('click', function () {
    M.open({
      title: '恢复默认类目树',
      width: 420,
      body: '<p style="margin:0;font-size:14px">将丢弃全部自定义类目，恢复平台默认类目树（频道、内容一级、二级），确认继续？</p>',
      footer: [
        { text: '取消', onClick: M.close },
        {
          text: '确认恢复',
          danger: true,
          onClick: function () {
            tree = TX.reset();
            selected = { l1: null, l2: null, l3: null };
            M.close();
            M.toast('已恢复默认类目树');
            render();
          }
        }
      ]
    });
  });

  var searchEl = document.getElementById('ccSearch');
  if (searchEl) {
    searchEl.addEventListener('input', function () {
      keyword = String(searchEl.value || '').trim();
      render();
    });
  }

  var roots = contentRoots().filter(function (n) { return n.kind === 'content'; });
  selected.l1 = roots[0] && roots[0].id;
  selected.channel = null;
  var legacyBody = document.getElementById('ccLegacyBody');
  if (legacyBody && TX.listLegacy) {
    legacyBody.innerHTML = '<table class="ant-table" style="width:100%;font-size:12px"><tbody>' +
      TX.listLegacy().map(function (row) {
        return '<tr><td>' + esc(row.id) + '</td><td>' + esc(row.l1) + (row.l2 ? ' / ' + esc(row.l2) : '') + '</td><td>' +
          (row.needsReview ? '待复核' : '') + '</td></tr>';
      }).join('') + '</tbody></table>';
  }
  render();
})();
