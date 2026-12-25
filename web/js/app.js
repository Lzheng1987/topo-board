// 应用层：设备库面板、工具栏、拓扑列表、保存/加载、导入导出、快捷键

// 未存储颜色时的默认样式（石墨灰）
const DEFAULT_TOPO_COLOR = '#546e7a';

// ---------- 设备库面板 ----------
let paletteFilter = '';              // 设备库搜索关键字
const paletteCollapsed = {};         // 分类折叠状态（默认展开）

// 按分类分组渲染设备库；搜索时跨分类过滤并强制展开
function buildPalette() {
  const grid = document.getElementById('palette-grid');
  grid.textContent = '';
  const kw = paletteFilter.trim().toLowerCase();

  const byCat = {};
  for (const type in DEVICE_TYPES) {
    const cat = DEVICE_TYPES[type].cat || 'network';
    (byCat[cat] || (byCat[cat] = [])).push(type);
  }

  let total = 0;
  for (const cat of DEVICE_CATEGORIES) {
    const types = (byCat[cat.id] || []).filter(t => {
      if (!kw) { return true; }
      return DEVICE_TYPES[t].name.toLowerCase().includes(kw) || t.toLowerCase().includes(kw);
    });
    if (!types.length) { continue; }

    const section = document.createElement('div');
    section.className = 'palette-section';
    if (!kw && paletteCollapsed[cat.id]) { section.classList.add('collapsed'); }

    const head = document.createElement('div');
    head.className = 'palette-cat';
    head.innerHTML = '<svg class="palette-cat-arrow" viewBox="0 0 24 24">' +
      '<path d="M6 9l6 6 6-6"/></svg><span class="palette-cat-name">' + cat.name + '</span>' +
      '<span class="palette-cat-count">' + types.length + '</span>';
    head.addEventListener('click', function () {
      if (kw) { return; }                      // 搜索态不折叠
      paletteCollapsed[cat.id] = !paletteCollapsed[cat.id];
      section.classList.toggle('collapsed', paletteCollapsed[cat.id]);
    });
    section.appendChild(head);

    const row = document.createElement('div');
    row.className = 'palette-grid';
    for (const type of types) {
      row.appendChild(buildPaletteItem(type, DEVICE_TYPES[type]));
    }
    section.appendChild(row);
    grid.appendChild(section);
    total += types.length;
  }

  if (!total) {
    const empty = document.createElement('p');
    empty.className = 'palette-empty';
    empty.textContent = '没有匹配的设备';
    grid.appendChild(empty);
  }
}

function buildPaletteItem(type, meta) {
  const item = document.createElement('div');
  item.className = 'palette-item';
  item.draggable = true;
  item.dataset.type = type;
  item.title = meta.name + '（拖到画布或点击添加）';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '-32 -26 64 52');
  const g = document.createElementNS(svgNS, 'g');
  g.innerHTML = deviceIconMarkup(type, state.color);
  svg.appendChild(g);
  const label = document.createElement('span');
  label.textContent = meta.name;
  item.appendChild(svg);
  item.appendChild(label);

  item.addEventListener('dragstart', function (e) {
    e.dataTransfer.setData('text/topo-device', this.dataset.type);
    e.dataTransfer.effectAllowed = 'copy';
  });
  item.addEventListener('click', function () {
    const rect = document.getElementById('canvas').getBoundingClientRect();
    const cx = (rect.width / 2 - state.view.tx) / state.view.scale;
    const cy = (rect.height / 2 - state.view.ty) / state.view.scale;
    const d = addDevice(this.dataset.type, cx + (Math.random() * 60 - 30), cy + (Math.random() * 60 - 30));
    if (d) { select('device', d.id); }
  });
  return item;
}

// ---------- 样式库下拉面板 ----------
const stylePanel = document.getElementById('style-panel');

function toggleStylePanel() {
  if (stylePanel.classList.contains('hidden')) {
    buildStylePanel();
    stylePanel.classList.remove('hidden');
    const btn = document.getElementById('btn-style');
    const r = btn.getBoundingClientRect();
    stylePanel.style.left = Math.min(r.left, window.innerWidth - stylePanel.offsetWidth - 8) + 'px';
    stylePanel.style.top = (r.bottom + 6) + 'px';
  } else {
    stylePanel.classList.add('hidden');
  }
}

function closeStylePanel() {
  stylePanel.classList.add('hidden');
}

function buildStylePanel() {
  stylePanel.textContent = '';
  const title = document.createElement('div');
  title.className = 'style-panel-title';
  title.textContent = '样式库 · 设备颜色';
  stylePanel.appendChild(title);

  const grid = document.createElement('div');
  grid.className = 'style-grid';
  for (const p of STYLE_PRESETS) {
    const item = document.createElement('div');
    item.className = 'style-item';
    const swatch = document.createElement('span');
    swatch.className = 'style-swatch';
    swatch.style.background = p.color;
    const name = document.createElement('span');
    name.className = 'style-name';
    name.textContent = p.name;
    item.appendChild(swatch);
    item.appendChild(name);
    item.dataset.color = p.color;
    if ((state.color || '') === p.color) { item.classList.add('active'); }
    item.addEventListener('click', function () {
      applyStyle(p);
      closeStylePanel();
    });
    grid.appendChild(item);
  }
  stylePanel.appendChild(grid);
}

function applyStyle(p) {
  if ((state.color || '') === p.color) { return; }
  state.color = p.color;
  markDirty();
  renderAll();
  buildPalette(); // 设备库预览同步换色
  showToast('已应用样式：' + p.name, 'success');
}

// ---------- 加载 / 保存 ----------
function loadTopology(t) {
  state.id = t.id;
  state.title = t.title || '未命名拓扑';
  state.color = (t.content && t.content.color) ? t.content.color : DEFAULT_TOPO_COLOR;
  state.devices = (t.content && t.content.devices) ? t.content.devices : [];
  state.links = (t.content && t.content.links) ? t.content.links : [];
  state.selected = null;
  document.getElementById('topo-title').value = state.title;
  clearDirty();
  renderAll();
  buildPalette();
  fitView();
}

function blankTopology() {
  state.id = null;
  state.title = '未命名拓扑';
  state.color = DEFAULT_TOPO_COLOR;
  state.devices = [];
  state.links = [];
  state.selected = null;
  document.getElementById('topo-title').value = state.title;
  clearDirty();
  renderAll();
  buildPalette();
}

async function saveTopology() {
  const title = document.getElementById('topo-title').value.trim() || '未命名拓扑';
  state.title = title;
  const content = {
    color: state.color,
    devices: state.devices,
    links: state.links,
  };
  try {
    if (state.id) {
      await API.update(state.id, title, content);
    } else {
      const t = await API.create(title);
      state.id = t.id;
      await API.update(state.id, title, content);
    }
    clearDirty();
    showToast('已保存：' + title, 'success');
    refreshList();
  } catch (err) {
    showToast('保存失败：' + err.message, 'error');
  }
}

// ---------- 拓扑列表 ----------
async function refreshList() {
  const ul = document.getElementById('topo-list');
  try {
    const list = await API.list();
    ul.textContent = '';
    for (const t of list) {
      const li = document.createElement('li');
      if (t.id === state.id) { li.className = 'active'; }
      const name = document.createElement('span');
      name.className = 'topo-name';
      name.textContent = t.title;
      name.title = '更新于 ' + (t.updated_at || '').replace('T', ' ').slice(0, 16);
      const del = document.createElement('button');
      del.className = 'topo-del';
      del.title = '删除';
      del.innerHTML = '<svg class="ico ico-sm" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>';
      del.addEventListener('click', async function (e) {
        e.stopPropagation();
        if (!confirm('确定删除拓扑图《' + t.title + '》？')) { return; }
        try {
          await API.remove(t.id);
          if (t.id === state.id) { blankTopology(); }
          refreshList();
          showToast('已删除', 'success');
        } catch (err) {
          showToast('删除失败：' + err.message, 'error');
        }
      });
      li.appendChild(name);
      li.appendChild(del);
      li.addEventListener('click', async function () {
        try {
          const full = await API.get(t.id);
          loadTopology(full);
          toggleSidebar(false);
        } catch (err) {
          showToast('加载失败：' + err.message, 'error');
        }
      });
      ul.appendChild(li);
    }
  } catch (err) {
    showToast('列表加载失败：' + err.message, 'error');
  }
}

function setSidebar(show) {
  document.getElementById('sidebar').classList.toggle('hidden', !show);
  if (show) { refreshList(); }
}

function setPalette(show) {
  document.getElementById('palette').classList.toggle('hidden', !show);
  document.getElementById('btn-palette').classList.toggle('active', show);
}

// 侧边栏与设备库同位置，互斥显示
function toggleSidebar() {
  const sb = document.getElementById('sidebar');
  const show = sb.classList.contains('hidden');
  setSidebar(show);
  if (show) { setPalette(false); }
}

function togglePalette() {
  const p = document.getElementById('palette');
  const show = p.classList.contains('hidden');
  setPalette(show);
  if (show) { setSidebar(false); }
}

// ---------- JSON 导入导出 ----------
function exportJSON() {
  const data = {
    title: document.getElementById('topo-title').value.trim() || state.title,
    color: state.color,
    devices: state.devices,
    links: state.links,
    exported_at: new Date().toISOString(),
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  downloadBlob(blob, fileName() + '.json');
  showToast('已导出 JSON', 'success');
}

function importJSON(file) {
  const reader = new FileReader();
  reader.onload = function () {
    try {
      const data = JSON.parse(reader.result);
      if (!Array.isArray(data.devices)) { throw new Error('缺少 devices 字段'); }
      state.id = null;
      state.title = data.title || '导入的拓扑';
      state.color = data.color || DEFAULT_TOPO_COLOR;
      state.devices = data.devices;
      state.links = Array.isArray(data.links) ? data.links : [];
      document.getElementById('topo-title').value = state.title;
      markDirty();
      renderAll();
      buildPalette();
      fitView();
      showToast('导入成功，保存后将创建新拓扑图', 'success');
    } catch (err) {
      showToast('导入失败：' + err.message, 'error');
    }
  };
  reader.readAsText(file);
}

// ---------- 快捷键 ----------
function initKeyboard() {
  document.addEventListener('keydown', function (e) {
    const tag = (e.target.tagName || '').toLowerCase();
    const inInput = tag === 'input' || tag === 'select' || tag === 'textarea';

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      saveTopology();
      return;
    }
    if (inInput) { return; }

    if (e.key === 'Escape') {
      if (state.linking) { exitLinking(); }
      else if (!editor.classList.contains('hidden')) { hideEditor(); }
      else if (state.selected) { select(null); }
      return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (state.selected) {
        e.preventDefault();
        deleteSelected();
      }
    }
  });
}

// ---------- 初始化 ----------
async function initApp() {
  buildPalette();
  initTopoCanvas();
  initKeyboard();

  document.getElementById('topo-title').addEventListener('input', markDirty);

  const paletteSearch = document.getElementById('palette-search');
  paletteSearch.addEventListener('input', function () {
    paletteFilter = this.value;
    buildPalette();
  });
  paletteSearch.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { this.value = ''; paletteFilter = ''; buildPalette(); this.blur(); }
  });

  document.getElementById('btn-new').addEventListener('click', function () {
    if (state.dirty && !confirm('当前有未保存的修改，确定新建？')) { return; }
    blankTopology();
    showToast('已新建空白拓扑');
  });
  document.getElementById('btn-save').addEventListener('click', saveTopology);
  document.getElementById('btn-list').addEventListener('click', function () { toggleSidebar(); });
  document.getElementById('btn-palette').addEventListener('click', function () { togglePalette(); });
  document.getElementById('btn-style').addEventListener('click', function (e) {
    e.stopPropagation();
    toggleStylePanel();
  });
  document.addEventListener('pointerdown', function (e) {
    if (!stylePanel.classList.contains('hidden') &&
        !stylePanel.contains(e.target) && e.target.closest('#btn-style') === null) {
      closeStylePanel();
    }
  }, true);
  document.getElementById('btn-export-image').addEventListener('click', exportPNG);
  document.getElementById('btn-export').addEventListener('click', exportJSON);
  document.getElementById('btn-import').addEventListener('click', function () {
    document.getElementById('file-input').click();
  });
  document.getElementById('file-input').addEventListener('change', function () {
    if (this.files && this.files[0]) { importJSON(this.files[0]); }
    this.value = '';
  });
  document.getElementById('btn-fit').addEventListener('click', fitView);
  document.getElementById('btn-zoom-in').addEventListener('click', function () {
    const r = document.getElementById('canvas').getBoundingClientRect();
    zoomAt(1.2, r.left + r.width / 2, r.top + r.height / 2);
  });
  document.getElementById('btn-zoom-out').addEventListener('click', function () {
    const r = document.getElementById('canvas').getBoundingClientRect();
    zoomAt(1 / 1.2, r.left + r.width / 2, r.top + r.height / 2);
  });
  document.getElementById('btn-help').addEventListener('click', function () {
    document.getElementById('help-modal').classList.remove('hidden');
  });
  document.getElementById('btn-help-close').addEventListener('click', function () {
    document.getElementById('help-modal').classList.add('hidden');
  });
  document.getElementById('help-modal').addEventListener('click', function (e) {
    if (e.target === this) { this.classList.add('hidden'); }
  });
  document.getElementById('btn-mcp').addEventListener('click', function () {
    document.getElementById('mcp-modal').classList.remove('hidden');
  });
  document.getElementById('btn-mcp-close').addEventListener('click', function () {
    document.getElementById('mcp-modal').classList.add('hidden');
  });
  document.getElementById('mcp-modal').addEventListener('click', function (e) {
    if (e.target === this) { this.classList.add('hidden'); }
  });

  // 启动：加载最近一张拓扑，没有则新建
  try {
    const list = await API.list();
    if (list && list.length > 0) {
      const t = await API.get(list[0].id);
      loadTopology(t);
    } else {
      blankTopology();
    }
  } catch (err) {
    blankTopology();
    showToast('服务连接失败：' + err.message, 'error');
  }
}

document.addEventListener('DOMContentLoaded', initApp);
