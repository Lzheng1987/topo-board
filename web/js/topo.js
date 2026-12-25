// 拓扑画布引擎：渲染 + 交互（拖拽/连线/平移缩放/编辑/导出）
// 数据结构：state.devices = [{id,type,label,ip,x,y}]，state.links = [{id,from,to,type,label}]

const svgNS = 'http://www.w3.org/2000/svg';

const state = {
  id: null,          // 当前拓扑 id（null = 未保存过）
  title: '未命名拓扑',
  color: '#546e7a',  // 统一设备颜色（默认石墨灰，随拓扑持久化）
  devices: [],
  links: [],
  selected: null,    // { kind:'device'|'link', id }
  linking: false,    // 连线中（由设备右键菜单发起）
  linkFrom: null,    // 连线源设备 id
  view: { scale: 1, tx: 0, ty: 0 },
  dirty: false,
};

// ---------- 工具 ----------
function uid(prefix) {
  return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function el(tag, attrs) {
  const e = document.createElementNS(svgNS, tag);
  if (attrs) {
    for (const k in attrs) {
      if (k === 'textContent') { e.textContent = attrs[k]; }
      else { e.setAttribute(k, attrs[k]); }
    }
  }
  return e;
}

function deviceById(id) {
  return state.devices.find(d => d.id === id) || null;
}

function markDirty() {
  state.dirty = true;
  document.getElementById('dirty-mark').classList.remove('hidden');
}

function clearDirty() {
  state.dirty = false;
  document.getElementById('dirty-mark').classList.add('hidden');
}

// ---------- 视图变换 ----------
function applyView() {
  const vp = document.getElementById('viewport');
  vp.setAttribute('transform', `translate(${state.view.tx},${state.view.ty}) scale(${state.view.scale})`);
}

function screenToWorld(sx, sy) {
  const rect = document.getElementById('canvas').getBoundingClientRect();
  return {
    x: (sx - rect.left - state.view.tx) / state.view.scale,
    y: (sy - rect.top - state.view.ty) / state.view.scale,
  };
}

function zoomAt(factor, sx, sy) {
  const old = state.view.scale;
  const next = Math.min(4, Math.max(0.2, old * factor));
  if (next === old) { return; }
  const rect = document.getElementById('canvas').getBoundingClientRect();
  const px = sx - rect.left, py = sy - rect.top;
  state.view.tx = px - (px - state.view.tx) * (next / old);
  state.view.ty = py - (py - state.view.ty) * (next / old);
  state.view.scale = next;
  applyView();
}

// 适应窗口：所有设备可见
function fitView() {
  if (state.devices.length === 0) {
    state.view = { scale: 1, tx: 0, ty: 0 };
    applyView();
    return;
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const d of state.devices) {
    minX = Math.min(minX, d.x - 60); minY = Math.min(minY, d.y - 60);
    maxX = Math.max(maxX, d.x + 60); maxY = Math.max(maxY, d.y + 60);
  }
  const rect = document.getElementById('canvas').getBoundingClientRect();
  const w = maxX - minX, h = maxY - minY;
  const scale = Math.min(4, Math.max(0.2, Math.min(rect.width / w, rect.height / h, 1.25)));
  state.view.scale = scale;
  state.view.tx = (rect.width - w * scale) / 2 - minX * scale;
  state.view.ty = (rect.height - h * scale) / 2 - minY * scale;
  applyView();
}

// ---------- 渲染 ----------
function renderAll() {
  renderLinks();
  renderDevices();
}

function renderLinks() {
  const layer = document.getElementById('links-layer');
  layer.textContent = '';
  for (const l of state.links) {
    layer.appendChild(buildLinkGroup(l));
  }
}

function buildLinkGroup(l) {
  const a = deviceById(l.from), b = deviceById(l.to);
  if (!a || !b) { return document.createComment('stale-link'); }
  const lt = LINK_TYPES[l.type] || LINK_TYPES.ethernet;
  const pts = trimPoints(a, b);

  const g = el('g', { 'data-link-id': l.id });
  const hit = el('line', {
    x1: pts.x1, y1: pts.y1, x2: pts.x2, y2: pts.y2,
    stroke: 'transparent', 'stroke-width': 14, class: 'link-hit',
  });
  const path = el('line', {
    x1: pts.x1, y1: pts.y1, x2: pts.x2, y2: pts.y2,
    stroke: lt.color, 'stroke-width': l.type === 'fiber' ? 3 : 2,
  });
  if (lt.dash) { path.setAttribute('stroke-dasharray', lt.dash); }

  // 选中高亮
  if (state.selected && state.selected.kind === 'link' && state.selected.id === l.id) {
    path.setAttribute('stroke', '#667eea');
    path.setAttribute('stroke-width', 3.5);
  }

  g.appendChild(hit);
  g.appendChild(path);

  // 链路标注（中点，白底）
  if (l.label) {
    const mx = (pts.x1 + pts.x2) / 2, my = (pts.y1 + pts.y2) / 2;
    const tw = l.label.length * 12 + 10;
    const bg = el('rect', {
      x: mx - tw / 2, y: my - 10, width: tw, height: 20, rx: 4,
      fill: '#ffffff', stroke: state.selected && state.selected.kind === 'link' && state.selected.id === l.id ? '#667eea' : '#e0e3e8',
      'stroke-width': 1,
    });
    const txt = el('text', {
      x: mx, y: my + 4, 'text-anchor': 'middle', 'font-size': 12,
      fill: '#555', 'font-family': 'inherit', 'pointer-events': 'none', textContent: l.label,
    });
    g.appendChild(bg);
    g.appendChild(txt);
    g._labelEls = [bg, txt];
  }

  g._line = path;
  g._hit = hit;
  return g;
}

// 计算两个设备边缘间的连线端点（按设备类型半径裁剪）
function trimPoints(a, b) {
  const ra = (DEVICE_TYPES[a.type] || DEVICE_TYPES.pc).r;
  const rb = (DEVICE_TYPES[b.type] || DEVICE_TYPES.pc).r;
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.sqrt(dx * dx + dy * dy) || 1;
  const ux = dx / dist, uy = dy / dist;
  return {
    x1: a.x + ux * (ra + 2), y1: a.y + uy * (ra + 2),
    x2: b.x - ux * (rb + 2), y2: b.y - uy * (rb + 2),
  };
}

// 设备位置变化后，仅更新相关链路（拖拽时用，避免整树重建）
function updateLinksFor(deviceId) {
  const layer = document.getElementById('links-layer');
  for (const g of layer.children) {
    const lid = g.getAttribute('data-link-id');
    const l = state.links.find(x => x.id === lid);
    if (!l || (l.from !== deviceId && l.to !== deviceId)) { continue; }
    const a = deviceById(l.from), b = deviceById(l.to);
    if (!a || !b) { continue; }
    const pts = trimPoints(a, b);
    for (const line of [g._line, g._hit]) {
      if (!line) { continue; }
      line.setAttribute('x1', pts.x1); line.setAttribute('y1', pts.y1);
      line.setAttribute('x2', pts.x2); line.setAttribute('y2', pts.y2);
    }
    if (g._labelEls) {
      const mx = (pts.x1 + pts.x2) / 2, my = (pts.y1 + pts.y2) / 2;
      g._labelEls[0].setAttribute('x', mx - g._labelEls[0].getAttribute('width') / 2);
      g._labelEls[0].setAttribute('y', my - 10);
      g._labelEls[1].setAttribute('x', mx);
      g._labelEls[1].setAttribute('y', my + 4);
    }
  }
}

function renderDevices() {
  const layer = document.getElementById('nodes-layer');
  layer.textContent = '';
  for (const d of state.devices) {
    layer.appendChild(buildDeviceGroup(d));
  }
}

function buildDeviceGroup(d) {
  const meta = DEVICE_TYPES[d.type] || DEVICE_TYPES.pc;
  const g = el('g', {
    class: 'device' + (isDragging() ? ' dragging' : ''),
    transform: `translate(${d.x},${d.y})`,
    'data-device-id': d.id,
  });

  // 图标（属性内联，导出无需样式表；统一颜色）
  const icon = el('g', {});
  icon.innerHTML = deviceIconMarkup(d.type, state.color);
  g.appendChild(icon);

  // 选中环
  if (state.selected && state.selected.kind === 'device' && state.selected.id === d.id) {
    g.appendChild(selRing(meta));
  }

  // 名称
  g.appendChild(el('text', {
    x: 0, y: meta.r + 16, 'text-anchor': 'middle', 'font-size': 13,
    'font-weight': 600, fill: '#2c3e50', 'font-family': 'inherit',
    'pointer-events': 'none', textContent: d.label || meta.name,
  }));
  // IP（可选）
  if (d.ip) {
    g.appendChild(el('text', {
      x: 0, y: meta.r + 30, 'text-anchor': 'middle', 'font-size': 11,
      fill: '#8a93a3', 'font-family': 'Consolas, monospace',
      'pointer-events': 'none', textContent: d.ip,
    }));
  }
  return g;
}

function isDragging() { return false; }

// 设备选中环元素（class 便于轻量选择时定位/移除）
function selRing(meta) {
  return el('rect', {
    x: -meta.r - 4, y: -meta.r - 4, width: (meta.r + 4) * 2, height: (meta.r + 4) * 2,
    rx: 8, fill: 'none', stroke: '#667eea', 'stroke-width': 1.5, 'stroke-dasharray': '5 3',
    class: 'sel-ring',
  });
}

// ---------- 选择 ----------
function select(kind, id) {
  state.selected = id ? { kind, id } : null;
  renderAll();
}

// 轻量选择：只改选中态的 DOM，不重建整棵树
// （pointerdown 里若调用 renderAll()，元素会被替换，浏览器会因此丢弃后续 click/dblclick，
//   表现为双击编辑失效、拖动被中断）
function selectLight(kind, id) {
  state.selected = id ? { kind, id } : null;
  applySelection();
}

function applySelection() {
  const nodes = document.getElementById('nodes-layer');
  for (const g of nodes.children) {
    const ring = g.querySelector('.sel-ring');
    const isSel = state.selected && state.selected.kind === 'device' &&
      state.selected.id === g.getAttribute('data-device-id');
    if (ring) { ring.remove(); }
    if (isSel) {
      const d = deviceById(g.getAttribute('data-device-id'));
      if (d) { g.appendChild(selRing(DEVICE_TYPES[d.type] || DEVICE_TYPES.pc)); }
    }
  }
  const links = document.getElementById('links-layer');
  for (const g of links.children) {
    const lid = g.getAttribute('data-link-id');
    const l = state.links.find(x => x.id === lid);
    if (!l || !g._line) { continue; }
    const lt = LINK_TYPES[l.type] || LINK_TYPES.ethernet;
    const sel = state.selected && state.selected.kind === 'link' && state.selected.id === lid;
    g._line.setAttribute('stroke', sel ? '#667eea' : lt.color);
    g._line.setAttribute('stroke-width', sel ? 3.5 : (l.type === 'fiber' ? 3 : 2));
    if (g._labelEls) { g._labelEls[0].setAttribute('stroke', sel ? '#667eea' : '#e0e3e8'); }
  }
}

function deleteSelected() {
  if (!state.selected) { return; }
  if (state.selected.kind === 'device') {
    const id = state.selected.id;
    state.devices = state.devices.filter(d => d.id !== id);
    state.links = state.links.filter(l => l.from !== id && l.to !== id);
  } else {
    const id = state.selected.id;
    state.links = state.links.filter(l => l.id !== id);
  }
  state.selected = null;
  markDirty();
  renderAll();
}

// ---------- 设备操作 ----------
function addDevice(type, x, y) {
  if (!DEVICE_TYPES[type]) { return null; }
  const meta = DEVICE_TYPES[type];
  const d = {
    id: uid('d'), type,
    label: meta.name, ip: '',
    x: Math.round(x), y: Math.round(y),
  };
  state.devices.push(d);
  markDirty();
  renderAll();
  return d;
}

function startLinking(deviceId) {
  state.linking = true;
  state.linkFrom = deviceId;
  document.getElementById('canvas').classList.add('linking');
  showToast('请点击目标设备完成连线（Esc 取消）');
}

function exitLinking() {
  state.linking = false;
  state.linkFrom = null;
  document.getElementById('canvas').classList.remove('linking');
  removeTempLink();
}

let tempLine = null;   // 复用临时线元素，避免每帧重建 DOM

function removeTempLink() {
  const layer = document.getElementById('temp-layer');
  layer.textContent = '';
  tempLine = null;
}

function showTempLink(fromDevice, wx, wy) {
  const layer = document.getElementById('temp-layer');
  // pointer-events:none：临时线不能遮挡目标设备的点击
  layer.setAttribute('pointer-events', 'none');
  if (!tempLine || tempLine.parentNode !== layer) {
    layer.textContent = '';
    tempLine = el('line', {
      stroke: '#667eea', 'stroke-width': 2, 'stroke-dasharray': '6 4',
    });
    layer.appendChild(tempLine);
  }
  tempLine.setAttribute('x1', fromDevice.x);
  tempLine.setAttribute('y1', fromDevice.y);
  tempLine.setAttribute('x2', wx);
  tempLine.setAttribute('y2', wy);
}

function createLink(fromId, toId) {
  if (fromId === toId) { return; }
  const dup = state.links.find(l =>
    (l.from === fromId && l.to === toId) || (l.from === toId && l.to === fromId));
  if (dup) {
    showToast('这两个设备之间已存在链路', 'error');
    return;
  }
  state.links.push({ id: uid('l'), from: fromId, to: toId, type: 'ethernet', label: '' });
  markDirty();
  renderAll();
}

// ---------- PNG 导出 ----------
function exportPNG() {
  if (state.devices.length === 0) {
    showToast('画布为空，无法导出', 'error');
    return;
  }
  const svg = document.getElementById('canvas');
  const clone = svg.cloneNode(true);
  clone.setAttribute('xmlns', svgNS);

  // 重置视口、按内容包围盒设置 viewBox
  const vp = clone.querySelector('#viewport');
  vp.setAttribute('transform', 'translate(0,0) scale(1)');

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const d of state.devices) {
    const r = (DEVICE_TYPES[d.type] || DEVICE_TYPES.pc).r;
    minX = Math.min(minX, d.x - r - 10); minY = Math.min(minY, d.y - r - 10);
    maxX = Math.max(maxX, d.x + r + 10); maxY = Math.max(maxY, d.y + r + 40);
  }
  const margin = 40;
  minX -= margin; minY -= margin; maxX += margin; maxY += margin;
  const w = maxX - minX, h = maxY - minY;
  clone.setAttribute('viewBox', `${minX} ${minY} ${w} ${h}`);
  clone.setAttribute('width', w); clone.setAttribute('height', h);

  // 白色背景
  const bg = el('rect', { x: minX, y: minY, width: w, height: h, fill: '#ffffff' });
  clone.insertBefore(bg, clone.firstChild);
  // 去掉点阵背景样式与临时元素
  clone.removeAttribute('class');
  const temp = clone.querySelector('#temp-layer');
  if (temp) { temp.textContent = ''; }

  const xml = new XMLSerializer().serializeToString(clone);
  const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = function () {
    const scale = 2;
    const cnv = document.createElement('canvas');
    cnv.width = Math.round(w * scale);
    cnv.height = Math.round(h * scale);
    const ctx = cnv.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, cnv.width, cnv.height);
    ctx.drawImage(img, 0, 0, cnv.width, cnv.height);
    URL.revokeObjectURL(url);
    cnv.toBlob(function (b) {
      downloadBlob(b, fileName() + '.png');
      showToast('已导出 PNG 图片', 'success');
    }, 'image/png');
  };
  img.onerror = function () {
    URL.revokeObjectURL(url);
    showToast('导出图片失败', 'error');
  };
  img.src = url;
}

function fileName() {
  return (state.title || '拓扑图').replace(/[\\/:*?"<>|]/g, '_');
}

function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

// ---------- 指针交互 ----------
function initCanvasEvents() {
  const canvas = document.getElementById('canvas');

  let mode = null;      // 'pan' | 'drag-device' | null
  let dragDev = null;
  let panStart = null;
  let moved = false;
  let rafId = 0;        // requestAnimationFrame 句柄
  let pending = null;   // 最近一次指针位置（帧内合并多次 pointermove）

  // 实际的位置计算与 DOM 更新：每帧只执行一次，保证跟手且不重复写 DOM
  function applyMove(cx, cy) {
    const w = screenToWorld(cx, cy);
    if (state.linking && state.linkFrom) {
      const from = deviceById(state.linkFrom);
      if (from) { showTempLink(from, w.x, w.y); }
      return;
    }
    if (!mode) { return; }
    if (mode === 'pan') {
      state.view.tx = panStart.tx + (cx - panStart.x);
      state.view.ty = panStart.ty + (cy - panStart.y);
      applyView();
      return;
    }
    if (mode === 'drag-device' && dragDev) {
      // 拖动阈值：位移小于 3px 视为点击，不做任何 DOM 变更
      // （否则首帧就把设备 group 重排 DOM 置顶，会破坏浏览器的 click/dblclick 判定，双击编辑失效）
      const dx = cx - dragDev._sx, dy = cy - dragDev._sy;
      if (!dragDev._raised) {
        if (dx * dx + dy * dy < 9) { return; }
        dragDev._raised = true;
        const g0 = canvas.querySelector(`[data-device-id="${dragDev.id}"]`);
        if (g0) {
          if (g0.parentNode) { g0.parentNode.appendChild(g0); }   // 置顶，避免被其它设备遮挡
          g0.classList.add('dragging');
        }
        canvas.classList.add('dragging-device');
      }
      dragDev.x = w.x + dragDev._off.x;
      dragDev.y = w.y + dragDev._off.y;
      const g = canvas.querySelector(`[data-device-id="${dragDev.id}"]`);
      if (g) { g.setAttribute('transform', `translate(${dragDev.x},${dragDev.y})`); }
      updateLinksFor(dragDev.id);
    }
  }

  // 把高频 pointermove 合并到下一帧执行
  function scheduleMove(cx, cy) {
    pending = { cx: cx, cy: cy };
    if (rafId) { return; }
    rafId = requestAnimationFrame(function () {
      rafId = 0;
      const p = pending;
      pending = null;
      if (p) { applyMove(p.cx, p.cy); }
    });
  }

  function cancelScheduled() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    pending = null;
  }

  canvas.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) { return; }
    closeContextMenu();
    hideEditor();
    moved = false;

    const devG = e.target.closest('.device');
    const linkG = e.target.closest('[data-link-id]');

    if (state.linking && devG) {
      // 连线中：点击目标设备完成连线（源设备由右键菜单指定）
      const id = devG.getAttribute('data-device-id');
      if (state.linkFrom === id) {
        exitLinking();
      } else {
        createLink(state.linkFrom, id);
        exitLinking();
      }
      return;
    }

    if (devG) {
      const id = devG.getAttribute('data-device-id');
      const d = deviceById(id);
      if (!d) { return; }
      mode = 'drag-device';
      dragDev = d;
      dragDev._raised = false;   // 位移超过阈值才置顶/加拖动样式
      dragDev._sx = e.clientX;   // 拖动起点（屏幕坐标，用于阈值判断）
      dragDev._sy = e.clientY;
      const w = screenToWorld(e.clientX, e.clientY);
      dragDev._off = { x: d.x - w.x, y: d.y - w.y };
      selectLight('device', id);   // 轻量选中：不重建 DOM（否则双击编辑会失效）
      // 不能用 setPointerCapture：它会把 pointerup 重定向到 canvas，
      // 导致浏览器因 down/up 目标不一致而丢弃 click/dblclick（双击编辑就失效了）。
      // 拖拽的跟手改由 window 级 pointermove/pointerup 监听保证。
      return;
    }

    if (linkG) {
      selectLight('link', linkG.getAttribute('data-link-id'));
      return;
    }

    // 空白：平移
    mode = 'pan';
    panStart = { x: e.clientX, y: e.clientY, tx: state.view.tx, ty: state.view.ty };
    canvas.classList.add('panning');
    if (state.selected) { selectLight(null); }
  });

  // pointermove/up 挂在 window 上：指针移出画布仍能继续拖拽，
  // 且不改变事件原始 target（保证 click/dblclick 正常派发）
  window.addEventListener('pointermove', function (e) {
    if (state.linking && state.linkFrom) {
      scheduleMove(e.clientX, e.clientY);
      return;
    }
    if (!mode) { return; }
    moved = true;
    scheduleMove(e.clientX, e.clientY);
  });

  window.addEventListener('pointerup', function (e) {
    if (!mode) { return; }
    cancelScheduled();
    if (mode === 'drag-device' && dragDev) {
      applyMove(e.clientX, e.clientY);   // 落定最后一帧，避免丢最后一段位移
      const g = canvas.querySelector(`[data-device-id="${dragDev.id}"]`);
      if (g) { g.classList.remove('dragging'); }
      if (dragDev._raised) { markDirty(); }   // 仅真正拖动过才标记未保存
    } else if (mode === 'pan' && panStart) {
      applyMove(e.clientX, e.clientY);
    }
    mode = null; dragDev = null; panStart = null;
    canvas.classList.remove('panning');
    canvas.classList.remove('dragging-device');
  });

  window.addEventListener('pointercancel', function () {
    cancelScheduled();
    mode = null; dragDev = null; panStart = null;
    canvas.classList.remove('panning');
    canvas.classList.remove('dragging-device');
  });

  // 滚轮缩放
  canvas.addEventListener('wheel', function (e) {
    e.preventDefault();
    zoomAt(e.deltaY < 0 ? 1.1 : 1 / 1.1, e.clientX, e.clientY);
  }, { passive: false });

  // 双击编辑
  canvas.addEventListener('dblclick', function (e) {
    const devG = e.target.closest('.device');
    const linkG = e.target.closest('[data-link-id]');
    if (devG) {
      openDeviceEditor(devG.getAttribute('data-device-id'), e.clientX, e.clientY);
    } else if (linkG) {
      openLinkEditor(linkG.getAttribute('data-link-id'), e.clientX, e.clientY);
    }
  });

  // 右键菜单
  canvas.addEventListener('contextmenu', function (e) {
    e.preventDefault();
    const devG = e.target.closest('.device');
    const linkG = e.target.closest('[data-link-id]');
    if (devG) {
      const id = devG.getAttribute('data-device-id');
      selectLight('device', id);
      showDeviceContextMenu(id, e.clientX, e.clientY);
    } else if (linkG) {
      const id = linkG.getAttribute('data-link-id');
      selectLight('link', id);
      showLinkContextMenu(id, e.clientX, e.clientY);
    } else {
      showCanvasContextMenu(e.clientX, e.clientY);
    }
  });

  // 从设备库拖放
  canvas.addEventListener('dragover', function (e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  });
  canvas.addEventListener('drop', function (e) {
    e.preventDefault();
    const type = e.dataTransfer.getData('text/topo-device');
    if (type && DEVICE_TYPES[type]) {
      const w = screenToWorld(e.clientX, e.clientY);
      addDevice(type, w.x, w.y);
    }
  });
}

// ---------- 右键菜单 ----------
const ctxMenu = document.getElementById('context-menu');

function openContextMenu(items, x, y) {
  ctxMenu.textContent = '';
  for (const it of items) {
    if (it === '-') {
      const sep = document.createElement('div');
      sep.className = 'cm-sep';
      ctxMenu.appendChild(sep);
      continue;
    }
    const btn = document.createElement('button');
    btn.textContent = it.text;
    if (it.danger) { btn.className = 'danger'; }
    btn.addEventListener('click', function () {
      closeContextMenu();
      it.action();
    });
    ctxMenu.appendChild(btn);
  }
  ctxMenu.classList.remove('hidden');
  const rect = ctxMenu.getBoundingClientRect();
  ctxMenu.style.left = Math.min(x, window.innerWidth - rect.width - 8) + 'px';
  ctxMenu.style.top = Math.min(y, window.innerHeight - rect.height - 8) + 'px';
}

function closeContextMenu() {
  ctxMenu.classList.add('hidden');
}

document.addEventListener('pointerdown', function (e) {
  if (!ctxMenu.contains(e.target)) { closeContextMenu(); }
}, true);

function showDeviceContextMenu(id, x, y) {
  openContextMenu([
    { text: '✏️ 编辑设备', action: () => openDeviceEditor(id, x, y) },
    { text: '🔗 从此设备连线', action: () => startLinking(id) },
    '-',
    { text: '🗑 删除设备', danger: true, action: deleteSelected },
  ], x, y);
}

function showLinkContextMenu(id, x, y) {
  openContextMenu([
    { text: '✏️ 编辑链路', action: () => openLinkEditor(id, x, y) },
    '-',
    { text: '🗑 删除链路', danger: true, action: deleteSelected },
  ], x, y);
}

function showCanvasContextMenu(x, y) {
  const w = screenToWorld(x, y);
  openContextMenu([
    { text: '🔍 适应窗口', action: fitView },
    { text: '🎯 居中到此点添加路由器', action: () => addDevice('router', w.x, w.y) },
  ], x, y);
}

// ---------- 编辑表单 ----------
const editor = document.getElementById('node-editor');

function hideEditor() {
  editor.classList.add('hidden');
  editor.innerHTML = '';
}

function placeEditor(sx, sy) {
  editor.classList.remove('hidden');
  const wrap = editor.parentElement.getBoundingClientRect();
  const r = editor.getBoundingClientRect();
  let left = sx - wrap.left + 12, top = sy - wrap.top + 12;
  left = Math.min(left, wrap.width - r.width - 8);
  top = Math.min(top, wrap.height - r.height - 8);
  editor.style.left = Math.max(8, left) + 'px';
  editor.style.top = Math.max(8, top) + 'px';
}

function openDeviceEditor(id, sx, sy) {
  const d = deviceById(id);
  if (!d) { return; }
  editor.innerHTML = `
    <h4>编辑设备</h4>
    <label>设备名称</label>
    <input id="ed-label" maxlength="30" value="" />
    <label>管理 IP（可选）</label>
    <input id="ed-ip" maxlength="60" value="" />
    <div class="editor-btns">
      <button class="btn-danger-plain" id="ed-del">删除</button>
      <button class="btn-plain" id="ed-cancel">取消</button>
      <button class="btn-primary" id="ed-ok">确定</button>
    </div>`;
  editor.querySelector('#ed-label').value = d.label;
  editor.querySelector('#ed-ip').value = d.ip || '';

  const save = function () {
    d.label = editor.querySelector('#ed-label').value.trim() || DEVICE_TYPES[d.type].name;
    d.ip = editor.querySelector('#ed-ip').value.trim();
    markDirty();
    renderAll();
    hideEditor();
  };
  editor.querySelector('#ed-ok').addEventListener('click', save);
  editor.querySelector('#ed-cancel').addEventListener('click', hideEditor);
  editor.querySelector('#ed-del').addEventListener('click', function () { hideEditor(); deleteSelected(); });
  editor.querySelector('#ed-label').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { save(); }
    if (e.key === 'Escape') { hideEditor(); }
  });
  placeEditor(sx, sy);
  editor.querySelector('#ed-label').focus();
  editor.querySelector('#ed-label').select();
}

function openLinkEditor(id, sx, sy) {
  const l = state.links.find(x => x.id === id);
  if (!l) { return; }
  editor.innerHTML = `
    <h4>编辑链路</h4>
    <label>标注</label>
    <input id="ed-label" maxlength="40" value="" />
    <label>链路类型</label>
    <select id="ed-type">${Object.keys(LINK_TYPES).map(k =>
      `<option value="${k}">${LINK_TYPES[k].name}</option>`).join('')}</select>
    <div class="editor-btns">
      <button class="btn-danger-plain" id="ed-del">删除</button>
      <button class="btn-plain" id="ed-cancel">取消</button>
      <button class="btn-primary" id="ed-ok">确定</button>
    </div>`;
  editor.querySelector('#ed-label').value = l.label || '';
  editor.querySelector('#ed-type').value = l.type || 'ethernet';

  const save = function () {
    l.label = editor.querySelector('#ed-label').value.trim();
    l.type = editor.querySelector('#ed-type').value;
    markDirty();
    renderAll();
    hideEditor();
  };
  editor.querySelector('#ed-ok').addEventListener('click', save);
  editor.querySelector('#ed-cancel').addEventListener('click', hideEditor);
  editor.querySelector('#ed-del').addEventListener('click', function () { hideEditor(); deleteSelected(); });
  editor.querySelector('#ed-label').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { save(); }
    if (e.key === 'Escape') { hideEditor(); }
  });
  placeEditor(sx, sy);
  editor.querySelector('#ed-label').focus();
}

// ---------- Toast ----------
let toastTimer = null;
function showToast(msg, type) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'toast' + (type ? ' ' + type : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { t.classList.add('hidden'); }, 2200);
}

// ---------- 初始化 ----------
function initTopoCanvas() {
  initCanvasEvents();
  applyView();
}
