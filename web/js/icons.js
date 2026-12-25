// 设备图标库：扁平化风格的 SVG 图标（属性内联，便于导出图片）
// 所有图标以 (0,0) 为中心绘制；扁平化原则：纯色几何 + 白色细节，无渐变、无透明度
// 全部设备使用统一颜色（默认石墨灰），由 state.color 控制，通过 deviceIconMarkup(type, color) 传入
// 图标可视范围控制在 x∈[-30,30]、y∈[-24,24] 内（设备库预览 viewBox 为 -32 -26 64 52）

// 设备分类（设备库面板按此分组展示）
const DEVICE_CATEGORIES = [
  { id: 'network',  name: '网络设备' },
  { id: 'security', name: '安全设备' },
  { id: 'server',   name: '计算存储' },
  { id: 'terminal', name: '终端大屏' },
  { id: 'surveil',  name: '安防设备' },
  { id: 'idc',      name: '机房弱电' },
];

// 设备类型：name 显示名，cat 所属分类，r 半径（连线裁剪 / 选中框 / 适应视图用）
const DEVICE_TYPES = {
  // ---------- 网络设备 ----------
  router:       { name: '路由器',       cat: 'network', r: 26 },
  switch:       { name: '交换机',       cat: 'network', r: 30 },
  'switch-core':{ name: '核心交换机',   cat: 'network', r: 30 },
  'switch-agg': { name: '汇聚交换机',   cat: 'network', r: 30 },
  'switch-acc': { name: '接入交换机',   cat: 'network', r: 30 },
  ap:           { name: '无线AP',       cat: 'network', r: 24 },
  ac:           { name: '无线控制器',   cat: 'network', r: 30 },
  modem:        { name: '光猫',         cat: 'network', r: 26 },
  lb:           { name: '负载均衡',     cat: 'network', r: 24 },
  cloud:        { name: '云平台',       cat: 'network', r: 28 },
  internet:     { name: '互联网',       cat: 'network', r: 24 },

  // ---------- 安全设备 ----------
  firewall:     { name: '防火墙',       cat: 'security', r: 30 },
  ids:          { name: '入侵检测',     cat: 'security', r: 26 },
  ips:          { name: '入侵防御',     cat: 'security', r: 26 },
  waf:          { name: 'Web应用防火墙', cat: 'security', r: 26 },
  vpn:          { name: 'VPN网关',      cat: 'security', r: 28 },
  'audit-db':   { name: '数据库审计',   cat: 'security', r: 26 },
  'audit-log':  { name: '日志审计',     cat: 'security', r: 26 },
  'audit-ops':  { name: '运维审计',     cat: 'security', r: 26 },
  'audit-sec':  { name: '安全审计',     cat: 'security', r: 26 },
  behavior:     { name: '上网行为管理', cat: 'security', r: 30 },

  // ---------- 计算存储 ----------
  server:        { name: '服务器',      cat: 'server', r: 28 },
  'server-storage': { name: '存储服务器', cat: 'server', r: 28 },
  'server-web':  { name: 'Web服务器',   cat: 'server', r: 28 },
  'server-mail': { name: '邮件服务器',  cat: 'server', r: 28 },
  'server-log':  { name: '日志服务器',  cat: 'server', r: 28 },
  'server-file': { name: '文件服务器',  cat: 'server', r: 28 },
  database:      { name: '数据库',      cat: 'server', r: 26 },
  storage:       { name: '存储设备',    cat: 'server', r: 26 },

  // ---------- 终端大屏 ----------
  pc:       { name: 'PC',       cat: 'terminal', r: 26 },
  laptop:   { name: '笔记本',   cat: 'terminal', r: 26 },
  phone:    { name: 'IP电话',   cat: 'terminal', r: 20 },
  printer:  { name: '打印机',   cat: 'terminal', r: 24 },
  tv:       { name: '电视',     cat: 'terminal', r: 26 },
  'video-wall': { name: '拼接屏',     cat: 'terminal', r: 30 },
  'touch-panel':{ name: '触控一体屏', cat: 'terminal', r: 28 },
  'led-fine':   { name: '小间距',     cat: 'terminal', r: 28 },

  // ---------- 安防设备 ----------
  camera:      { name: '摄像机',      cat: 'surveil', r: 26 },
  'cam-bullet':{ name: '枪型摄像机',  cat: 'surveil', r: 26 },
  'cam-dome':  { name: '球型摄像机',  cat: 'surveil', r: 26 },
  nvr:         { name: '硬盘录像机',  cat: 'surveil', r: 30 },
  'alarm-ir':  { name: '红外报警器',  cat: 'surveil', r: 26 },
  'alarm-smoke':{ name: '烟感报警器', cat: 'surveil', r: 26 },
  'alarm-sound':{ name: '声光报警器', cat: 'surveil', r: 26 },
  'door-ctrl': { name: '门禁控制器',  cat: 'surveil', r: 26 },
  'card-reader':{ name: '刷卡器',     cat: 'surveil', r: 26 },
  barrier:     { name: '道闸',        cat: 'surveil', r: 28 },

  // ---------- 机房弱电 ----------
  rack:         { name: '机柜',       cat: 'idc', r: 30 },
  'patch-panel':{ name: '配线架',     cat: 'idc', r: 30 },
  odf:          { name: '光纤配线架', cat: 'idc', r: 30 },
  'cable-tray': { name: '桥架',       cat: 'idc', r: 30 },
  ups:          { name: 'UPS',        cat: 'idc', r: 30 },
  pdu:          { name: 'PDU电源',    cat: 'idc', r: 28 },
  kvm:          { name: 'KVM',        cat: 'idc', r: 30 },
  'precision-ac':{ name: '精密空调',  cat: 'idc', r: 30 },
  'env-monitor':{ name: '动环监控',   cat: 'idc', r: 30 },
  'water-detect':{ name: '漏水检测',  cat: 'idc', r: 26 },
  'fire-host':  { name: '消防主机',   cat: 'idc', r: 30 },
  'air-vent':   { name: '新风系统',   cat: 'idc', r: 28 },
  sensor:       { name: '传感器',     cat: 'idc', r: 24 },
};

// 样式库预设：统一设备颜色方案（默认石墨灰）
const STYLE_PRESETS = [
  { name: '石墨灰',   color: '#546e7a' },
  { name: '科技蓝',   color: '#1976d2' },
  { name: '青碧',     color: '#00897b' },
  { name: '优雅紫',   color: '#7e57c2' },
  { name: '品红',     color: '#d81b60' },
  { name: '活力橙',   color: '#f57c00' },
  { name: '森林绿',   color: '#388e3c' },
  { name: '咖啡',     color: '#795548' },
];

// 图标默认色（未存储颜色时的缺省 = 石墨灰）
const ICON_DEFAULT_COLOR = '#546e7a';

// 连线类型（颜色统一为深灰色，仅以线型/粗细区分）
const LINK_COLOR = '#555555';
const LINK_TYPES = {
  ethernet: { name: '网线',   color: LINK_COLOR, dash: '' },
  fiber:    { name: '光纤',   color: LINK_COLOR, dash: '' },
  wireless: { name: '无线',   color: LINK_COLOR, dash: '6 4' },
  serial:   { name: '串口',   color: LINK_COLOR, dash: '10 3 2 3' },
};

// 生成设备图标 SVG 内部标记（居中于原点，白色细节画在纯色主体上）
function deviceIconMarkup(type, color) {
  const c = color || ICON_DEFAULT_COLOR;
  switch (type) {
    // ==================== 网络设备 ====================
    case 'router':
      return `
        <circle cx="0" cy="0" r="20" fill="${c}"/>
        <path d="M-11,-7 L-3,-7 M-5,-10 L-2,-7 L-5,-4" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M11,7 L3,7 M5,4 L2,7 L5,10" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M-7,11 L-7,3 M-10,5 L-7,2 L-4,5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M7,-11 L7,-3 M4,-5 L7,-2 L10,-5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'switch':
      return `
        <rect x="-27" y="-15" width="54" height="30" rx="4" fill="${c}"/>
        <path d="M-18,-7 L12,-7 M9,-10 L13,-7 L9,-4" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M18,7 L-12,7 M-9,4 L-13,7 L-9,10" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'switch-core':
      return `
        <rect x="-27" y="-15" width="54" height="30" rx="4" fill="${c}"/>
        <line x1="-22" y1="0" x2="22" y2="0" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
        <path d="M0,-10 L10,0 L0,10 L-10,0 Z" fill="#fff"/>
        <circle cx="0" cy="0" r="3.4" fill="${c}"/>`;
    case 'switch-agg':
      return `
        <rect x="-27" y="-15" width="54" height="30" rx="4" fill="${c}"/>
        <path d="M-19,-9 L-5,0 L-19,9" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        <line x1="-5" y1="0" x2="18" y2="0" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M12,-4.5 L18,0 L12,4.5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'switch-acc':
      return `
        <rect x="-27" y="-15" width="54" height="30" rx="4" fill="${c}"/>
        <circle cx="-18" cy="6" r="3.2" fill="#fff"/>
        <circle cx="-9" cy="6" r="3.2" fill="#fff"/>
        <circle cx="0" cy="6" r="3.2" fill="#fff"/>
        <circle cx="9" cy="6" r="3.2" fill="#fff"/>
        <circle cx="18" cy="6" r="3.2" fill="#fff"/>
        <line x1="-18" y1="-6" x2="18" y2="-6" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>`;
    case 'ap':
      return `
        <rect x="-18" y="6" width="36" height="9" rx="4.5" fill="${c}"/>
        <circle cx="0" cy="10.5" r="2.5" fill="#fff"/>
        <path d="M-9,-1 a12.5,12.5 0 0 1 18,0" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round"/>
        <path d="M-15,-8 a20,20 0 0 1 30,0" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`;
    case 'ac':
      return `
        <rect x="-26" y="-15" width="52" height="30" rx="4" fill="${c}"/>
        <circle cx="0" cy="8" r="2.6" fill="#fff"/>
        <path d="M-7,3 a10,10 0 0 1 14,0" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M-13,-4 a19,19 0 0 1 26,0" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>`;
    case 'modem':
      return `
        <line x1="14" y1="-12" x2="14" y2="-20" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>
        <circle cx="14" cy="-22" r="2.5" fill="${c}"/>
        <rect x="-20" y="-12" width="40" height="24" rx="4" fill="${c}"/>
        <circle cx="-11" cy="4" r="2.5" fill="#fff"/>
        <circle cx="-2" cy="4" r="2.5" fill="#fff"/>
        <circle cx="7" cy="4" r="2.5" fill="#fff"/>
        <line x1="-14" y1="-5" x2="4" y2="-5" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`;
    case 'lb':
      return `
        <circle cx="0" cy="0" r="20" fill="${c}"/>
        <path d="M-12,0 L-3,0 M-7,-3.5 L-3,0 L-7,3.5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M2,-2 L9,-9 M9,-9 L4.5,-9 M9,-9 L9,-4.5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M2,2 L9,9 M9,9 L4.5,9 M9,9 L9,4.5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'cloud':
      return `
        <path d="M-16,10 a10,10 0 0 1 -1,-20 a13,13 0 0 1 25,-4 a10,10 0 0 1 8,16 a8,8 0 0 1 -4,8 Z" fill="${c}"/>`;
    case 'internet':
      return `
        <circle cx="0" cy="0" r="19" fill="${c}"/>
        <ellipse cx="0" cy="0" rx="8" ry="19" fill="none" stroke="#fff" stroke-width="2"/>
        <line x1="-19" y1="0" x2="19" y2="0" stroke="#fff" stroke-width="2"/>
        <path d="M-16,-9 a24,24 0 0 1 32,0 M-16,9 a24,24 0 0 0 32,0" fill="none" stroke="#fff" stroke-width="2"/>`;

    // ==================== 安全设备 ====================
    case 'firewall':
      return `
        <rect x="-26" y="-17" width="52" height="34" rx="3" fill="${c}"/>
        <path d="M-26,-6 L26,-6 M-26,6 L26,6" stroke="#fff" stroke-width="2"/>
        <path d="M-13,-17 L-13,-6 M0,-17 L0,-6 M13,-17 L13,-6" stroke="#fff" stroke-width="2"/>
        <path d="M-6,-6 L-6,6 M7,-6 L7,6 M-19,-6 L-19,6 M19,-6 L19,6" stroke="#fff" stroke-width="2"/>`;
    case 'ids':
      return `
        <path d="M0,-22 L-16,-15 L-16,0 C-16,10 -8,17 0,20 C8,17 16,10 16,0 L16,-15 Z" fill="${c}"/>
        <circle cx="-2" cy="-4" r="6" fill="none" stroke="#fff" stroke-width="2.2"/>
        <line x1="2.5" y1="0.5" x2="8" y2="6" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>`;
    case 'ips':
      return `
        <path d="M0,-22 L-16,-15 L-16,0 C-16,10 -8,17 0,20 C8,17 16,10 16,0 L16,-15 Z" fill="${c}"/>
        <circle cx="0" cy="-2" r="8" fill="none" stroke="#fff" stroke-width="2.4"/>
        <line x1="-5.7" y1="3.7" x2="5.7" y2="-7.7" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`;
    case 'waf':
      return `
        <path d="M0,-22 L-16,-15 L-16,0 C-16,10 -8,17 0,20 C8,17 16,10 16,0 L16,-15 Z" fill="${c}"/>
        <circle cx="0" cy="-2" r="8" fill="none" stroke="#fff" stroke-width="2"/>
        <ellipse cx="0" cy="-2" rx="3.6" ry="8" fill="none" stroke="#fff" stroke-width="1.5"/>
        <line x1="-8" y1="-2" x2="8" y2="-2" stroke="#fff" stroke-width="1.5"/>`;
    case 'vpn':
      return `
        <rect x="-24" y="-15" width="48" height="30" rx="4" fill="${c}"/>
        <path d="M-6,-3 L-6,-7 a6,6 0 0 1 12,0 L6,-3" fill="none" stroke="#fff" stroke-width="2.2"/>
        <rect x="-8" y="-3" width="16" height="13" rx="2" fill="#fff"/>
        <circle cx="0" cy="3.5" r="2" fill="${c}"/>`;
    case 'audit-db':
      return `
        <path d="M-14,-19 L5,-19 L14,-10 L14,19 L-14,19 Z" fill="${c}"/>
        <path d="M5,-19 L5,-10 L14,-10" fill="#fff"/>
        <ellipse cx="0" cy="2" rx="7" ry="3.2" fill="none" stroke="#fff" stroke-width="2"/>
        <path d="M-7,2 L-7,8 a7,3.2 0 0 0 14,0 L7,2" fill="none" stroke="#fff" stroke-width="2"/>`;
    case 'audit-log':
      return `
        <path d="M-14,-19 L5,-19 L14,-10 L14,19 L-14,19 Z" fill="${c}"/>
        <path d="M5,-19 L5,-10 L14,-10" fill="#fff"/>
        <line x1="-8" y1="-5" x2="8" y2="-5" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
        <line x1="-8" y1="1" x2="8" y2="1" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
        <line x1="-8" y1="7" x2="2" y2="7" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`;
    case 'audit-ops':
      return `
        <path d="M-14,-19 L5,-19 L14,-10 L14,19 L-14,19 Z" fill="${c}"/>
        <path d="M5,-19 L5,-10 L14,-10" fill="#fff"/>
        <circle cx="0" cy="-4" r="4.6" fill="#fff"/>
        <path d="M-8,11 a8,8 0 0 1 16,0 Z" fill="#fff"/>`;
    case 'audit-sec':
      return `
        <path d="M-14,-19 L5,-19 L14,-10 L14,19 L-14,19 Z" fill="${c}"/>
        <path d="M5,-19 L5,-10 L14,-10" fill="#fff"/>
        <path d="M0,-8 L9,-4 L9,3 C9,9 4,13 0,15 C-4,13 -9,9 -9,3 L-9,-4 Z" fill="#fff"/>`;
    case 'behavior':
      return `
        <rect x="-26" y="-15" width="52" height="30" rx="4" fill="${c}"/>
        <circle cx="-9" cy="0" r="8" fill="none" stroke="#fff" stroke-width="2"/>
        <ellipse cx="-9" cy="0" rx="3.6" ry="8" fill="none" stroke="#fff" stroke-width="1.5"/>
        <line x1="-17" y1="0" x2="-1" y2="0" stroke="#fff" stroke-width="1.5"/>
        <line x1="6" y1="7" x2="6" y2="1" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>
        <line x1="12" y1="7" x2="12" y2="-6" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>
        <line x1="18" y1="7" x2="18" y2="-2" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`;

    // ==================== 服务器 ====================
    case 'server':
      return `
        <rect x="-17" y="-22" width="34" height="44" rx="4" fill="${c}"/>
        <circle cx="-7" cy="-12" r="2.4" fill="#fff"/>
        <circle cx="-7" cy="0" r="2.4" fill="#fff"/>
        <circle cx="-7" cy="12" r="2.4" fill="#fff"/>
        <line x1="1" y1="-12" x2="10" y2="-12" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="1" y1="0" x2="10" y2="0" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="1" y1="12" x2="10" y2="12" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>`;
    case 'server-storage':
      return `
        <rect x="-17" y="-22" width="34" height="44" rx="4" fill="${c}"/>
        <circle cx="-4" cy="-8" r="6" fill="none" stroke="#fff" stroke-width="2.2"/>
        <circle cx="10" cy="-8" r="6" fill="none" stroke="#fff" stroke-width="2.2"/>
        <circle cx="-4" cy="6" r="6" fill="none" stroke="#fff" stroke-width="2.2"/>
        <circle cx="10" cy="6" r="6" fill="none" stroke="#fff" stroke-width="2.2"/>
        <line x1="-13" y1="17" x2="13" y2="17" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>`;
    case 'server-web':
      return `
        <rect x="-17" y="-22" width="34" height="44" rx="4" fill="${c}"/>
        <circle cx="0" cy="-1" r="9" fill="none" stroke="#fff" stroke-width="2.2"/>
        <ellipse cx="0" cy="-1" rx="4" ry="9" fill="none" stroke="#fff" stroke-width="1.6"/>
        <line x1="-9" y1="-1" x2="9" y2="-1" stroke="#fff" stroke-width="1.6"/>`;
    case 'server-mail':
      return `
        <rect x="-17" y="-22" width="34" height="44" rx="4" fill="${c}"/>
        <rect x="-10" y="-8" width="20" height="15" rx="2" fill="none" stroke="#fff" stroke-width="2.2"/>
        <path d="M-10,-8 L0,1 L10,-8" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/>`;
    case 'server-log':
      return `
        <rect x="-17" y="-22" width="34" height="44" rx="4" fill="${c}"/>
        <circle cx="-7" cy="-10" r="2" fill="#fff"/>
        <circle cx="-7" cy="0" r="2" fill="#fff"/>
        <circle cx="-7" cy="10" r="2" fill="#fff"/>
        <line x1="0" y1="-10" x2="11" y2="-10" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="0" y1="0" x2="11" y2="0" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="0" y1="10" x2="6" y2="10" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>`;
    case 'server-file':
      return `
        <rect x="-17" y="-22" width="34" height="44" rx="4" fill="${c}"/>
        <path d="M-10,-7 L-3,-7 L-1,-4 L10,-4 L10,8 L-10,8 Z" fill="#fff"/>
        <line x1="-6" y1="1" x2="6" y2="1" stroke="${c}" stroke-width="1.8" stroke-linecap="round"/>`;
    case 'database':
      return `
        <path d="M-16,-11 a16,6.5 0 0 1 32,0 L16,11 a16,6.5 0 0 1 -32,0 Z" fill="${c}"/>
        <ellipse cx="0" cy="-11" rx="16" ry="6.5" fill="none" stroke="#fff" stroke-width="2"/>
        <path d="M-16,0 a16,6.5 0 0 0 32,0" fill="none" stroke="#fff" stroke-width="2"/>`;
    case 'storage':
      return `
        <rect x="-17" y="-16" width="34" height="32" rx="4" fill="${c}"/>
        <circle cx="-7" cy="-6" r="4.5" fill="#fff"/>
        <circle cx="7" cy="-6" r="4.5" fill="#fff"/>
        <circle cx="-7" cy="8" r="4.5" fill="#fff"/>
        <circle cx="7" cy="8" r="4.5" fill="#fff"/>`;

    // ==================== 终端设备 ====================
    case 'pc':
      return `
        <rect x="-18" y="-21" width="36" height="26" rx="3" fill="${c}"/>
        <rect x="-13" y="-16" width="26" height="16" rx="1" fill="#fff"/>
        <rect x="-3.5" y="5" width="7" height="7" fill="${c}"/>
        <rect x="-11" y="12" width="22" height="4" rx="2" fill="${c}"/>`;
    case 'laptop':
      return `
        <rect x="-16" y="-18" width="32" height="24" rx="3" fill="${c}"/>
        <rect x="-11.5" y="-13.5" width="23" height="14" rx="1" fill="#fff"/>
        <path d="M-22,12 L-16,6 L16,6 L22,12 Z" fill="${c}"/>`;
    case 'phone':
      return `
        <rect x="-9" y="-15" width="18" height="30" rx="3.5" fill="${c}"/>
        <rect x="-6" y="-10" width="12" height="15" rx="1" fill="#fff"/>
        <circle cx="0" cy="10" r="1.8" fill="#fff"/>`;
    case 'printer':
      return `
        <rect x="-11" y="-17" width="22" height="8" fill="${c}"/>
        <rect x="-18" y="-9" width="36" height="16" rx="3" fill="${c}"/>
        <circle cx="12" cy="-3" r="2" fill="#fff"/>
        <rect x="-11" y="3" width="22" height="11" rx="1" fill="#fff" stroke="${c}" stroke-width="1.5"/>
        <line x1="-7" y1="7" x2="7" y2="7" stroke="${c}" stroke-width="1.5" stroke-linecap="round"/>`;
    case 'tv':
      return `
        <rect x="-20" y="-15" width="40" height="26" rx="3" fill="${c}"/>
        <rect x="-15" y="-10" width="30" height="16" rx="1" fill="#fff"/>
        <rect x="-3.5" y="11" width="7" height="5" fill="${c}"/>
        <line x1="-9" y1="18" x2="9" y2="18" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`;
    case 'video-wall':
      return `
        <rect x="-24" y="-15" width="22" height="13" rx="1.5" fill="${c}"/>
        <rect x="2" y="-15" width="22" height="13" rx="1.5" fill="${c}"/>
        <rect x="-24" y="2" width="22" height="13" rx="1.5" fill="${c}"/>
        <rect x="2" y="2" width="22" height="13" rx="1.5" fill="${c}"/>
        <rect x="-21" y="-12.5" width="16" height="8" fill="#fff"/>
        <rect x="5" y="-12.5" width="16" height="8" fill="#fff"/>
        <rect x="-21" y="4.5" width="16" height="8" fill="#fff"/>
        <rect x="5" y="4.5" width="16" height="8" fill="#fff"/>`;
    case 'touch-panel':
      return `
        <rect x="-21" y="-19" width="42" height="29" rx="3" fill="${c}"/>
        <rect x="-17" y="-15" width="34" height="21" rx="1.5" fill="#fff"/>
        <circle cx="4" cy="-2" r="5" fill="${c}"/>
        <circle cx="4" cy="-2" r="2" fill="#fff"/>
        <path d="M-4,10 L4,10 L7,20 L-7,20 Z" fill="${c}"/>
        <line x1="-13" y1="20" x2="13" y2="20" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`;
    case 'led-fine':
      return `
        <rect x="-23" y="-15" width="46" height="30" rx="2" fill="${c}"/>
        <circle cx="-15" cy="-7.5" r="2.4" fill="#fff"/>
        <circle cx="-5" cy="-7.5" r="2.4" fill="#fff"/>
        <circle cx="5" cy="-7.5" r="2.4" fill="#fff"/>
        <circle cx="15" cy="-7.5" r="2.4" fill="#fff"/>
        <circle cx="-15" cy="0" r="2.4" fill="#fff"/>
        <circle cx="-5" cy="0" r="2.4" fill="#fff"/>
        <circle cx="5" cy="0" r="2.4" fill="#fff"/>
        <circle cx="15" cy="0" r="2.4" fill="#fff"/>
        <circle cx="-15" cy="7.5" r="2.4" fill="#fff"/>
        <circle cx="-5" cy="7.5" r="2.4" fill="#fff"/>
        <circle cx="5" cy="7.5" r="2.4" fill="#fff"/>
        <circle cx="15" cy="7.5" r="2.4" fill="#fff"/>`;

    // ==================== 安防设备 ====================
    case 'camera':
      return `
        <rect x="-18" y="-13" width="36" height="6" rx="3" fill="${c}"/>
        <path d="M-16,-7 a16,16 0 0 1 32,0 Z" fill="${c}"/>
        <circle cx="0" cy="0" r="5.5" fill="#fff"/>
        <circle cx="0" cy="0" r="2.2" fill="${c}"/>`;
    case 'cam-bullet':
      return `
        <rect x="-18" y="-8" width="32" height="15" rx="7.5" fill="${c}"/>
        <circle cx="13" cy="-0.5" r="7.5" fill="${c}"/>
        <circle cx="13" cy="-0.5" r="3.6" fill="#fff"/>
        <line x1="-13" y1="-0.5" x2="-5" y2="-0.5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
        <rect x="-8" y="6" width="4.5" height="10" fill="${c}"/>
        <rect x="-15" y="15" width="18" height="4.5" rx="2.2" fill="${c}"/>`;
    case 'cam-dome':
      return `
        <rect x="-16" y="-20" width="32" height="6" rx="3" fill="${c}"/>
        <path d="M-14,-14 L14,-14 A14,14 0 0 1 -14,-14 Z" fill="${c}"/>
        <circle cx="0" cy="-3" r="5.5" fill="#fff"/>
        <circle cx="0" cy="-3" r="2.4" fill="${c}"/>`;
    case 'nvr':
      return `
        <rect x="-25" y="-14" width="50" height="28" rx="4" fill="${c}"/>
        <circle cx="-9" cy="0" r="7" fill="none" stroke="#fff" stroke-width="2"/>
        <circle cx="-9" cy="0" r="2" fill="#fff"/>
        <path d="M6,-6 L16,0 L6,6 Z" fill="#fff"/>`;
    case 'alarm-ir':
      return `
        <rect x="-18" y="-12" width="36" height="24" rx="4" fill="${c}"/>
        <path d="M-10,-5 L10,-5 A10,10 0 0 1 -10,-5 Z" fill="#fff"/>
        <circle cx="-14" cy="7" r="2" fill="#fff"/>
        <circle cx="14" cy="7" r="2" fill="#fff"/>`;
    case 'alarm-smoke':
      return `
        <circle cx="0" cy="8" r="13" fill="${c}"/>
        <circle cx="0" cy="8" r="4.5" fill="none" stroke="#fff" stroke-width="2"/>
        <path d="M-8,-7 C-4,-11 0,-7 4,-11 C6,-13 7,-13 8,-14" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M-4,-15 C-1,-18 2,-15 5,-18" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/>`;
    case 'alarm-sound':
      return `
        <path d="M-14,7 L-14,-1 A14,14 0 0 1 14,-1 L14,7 Z" fill="${c}"/>
        <rect x="-17" y="7" width="34" height="4.5" rx="2.2" fill="${c}"/>
        <circle cx="0" cy="-7" r="3" fill="#fff"/>
        <line x1="-6" y1="12" x2="6" y2="12" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`;
    case 'door-ctrl':
      return `
        <rect x="-15" y="-20" width="30" height="40" rx="4" fill="${c}"/>
        <rect x="-10" y="-15" width="20" height="12" rx="2" fill="#fff"/>
        <circle cx="-6" cy="4" r="2.6" fill="#fff"/>
        <circle cx="0" cy="4" r="2.6" fill="#fff"/>
        <circle cx="6" cy="4" r="2.6" fill="#fff"/>
        <circle cx="-6" cy="11" r="2.6" fill="#fff"/>
        <circle cx="0" cy="11" r="2.6" fill="#fff"/>
        <circle cx="6" cy="11" r="2.6" fill="#fff"/>`;
    case 'card-reader':
      return `
        <rect x="-21" y="-13" width="26" height="26" rx="3" fill="${c}"/>
        <rect x="-21" y="-7" width="26" height="4.5" fill="#fff"/>
        <path d="M10,-7 a9,9 0 0 1 0,14" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M15,-12 a15,15 0 0 1 0,24" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/>`;
    case 'barrier':
      return `
        <rect x="-20" y="-2" width="13" height="24" rx="3" fill="${c}"/>
        <line x1="-13.5" y1="6" x2="-13.5" y2="16" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
        <rect x="-9" y="-7" width="30" height="5" rx="2.5" fill="${c}" transform="rotate(-22 -9 -2)"/>
        <line x1="2" y1="-7.4" x2="6" y2="-9.2" stroke="#fff" stroke-width="1.6" stroke-linecap="round" transform="rotate(-22 -9 -2)"/>
        <line x1="12" y1="-7.4" x2="16" y2="-9.2" stroke="#fff" stroke-width="1.6" stroke-linecap="round" transform="rotate(-22 -9 -2)"/>`;

    // ==================== 机房弱电 ====================
    case 'rack':
      return `
        <rect x="-18" y="-22" width="36" height="44" rx="3" fill="${c}"/>
        <line x1="-9" y1="-22" x2="-9" y2="22" stroke="#fff" stroke-width="1.6"/>
        <line x1="9" y1="-22" x2="9" y2="22" stroke="#fff" stroke-width="1.6"/>
        <line x1="-18" y1="-10" x2="18" y2="-10" stroke="#fff" stroke-width="1.6"/>
        <line x1="-18" y1="2" x2="18" y2="2" stroke="#fff" stroke-width="1.6"/>
        <line x1="-18" y1="14" x2="18" y2="14" stroke="#fff" stroke-width="1.6"/>`;
    case 'patch-panel':
      return `
        <rect x="-28" y="-9" width="56" height="18" rx="2" fill="${c}"/>
        <rect x="-24" y="-3.5" width="6" height="7" rx="1" fill="#fff"/>
        <rect x="-15" y="-3.5" width="6" height="7" rx="1" fill="#fff"/>
        <rect x="-6" y="-3.5" width="6" height="7" rx="1" fill="#fff"/>
        <rect x="3" y="-3.5" width="6" height="7" rx="1" fill="#fff"/>
        <rect x="12" y="-3.5" width="6" height="7" rx="1" fill="#fff"/>
        <rect x="21" y="-3.5" width="6" height="7" rx="1" fill="#fff"/>`;
    case 'odf':
      return `
        <rect x="-28" y="-9" width="56" height="18" rx="2" fill="${c}"/>
        <circle cx="-20" cy="0" r="3.5" fill="#fff"/>
        <circle cx="-10" cy="0" r="3.5" fill="#fff"/>
        <circle cx="0" cy="0" r="3.5" fill="#fff"/>
        <circle cx="10" cy="0" r="3.5" fill="#fff"/>
        <circle cx="20" cy="0" r="3.5" fill="#fff"/>`;
    case 'cable-tray':
      return `
        <rect x="-28" y="-9" width="56" height="4.5" fill="${c}"/>
        <rect x="-28" y="4.5" width="56" height="4.5" fill="${c}"/>
        <rect x="-23" y="-9" width="4" height="18" fill="${c}"/>
        <rect x="-11" y="-9" width="4" height="18" fill="${c}"/>
        <rect x="1" y="-9" width="4" height="18" fill="${c}"/>
        <rect x="13" y="-9" width="4" height="18" fill="${c}"/>`;
    case 'ups':
      return `
        <rect x="-24" y="-14" width="44" height="28" rx="4" fill="${c}"/>
        <rect x="20" y="-6" width="5" height="12" rx="2" fill="${c}"/>
        <rect x="-19" y="-7" width="32" height="14" rx="2" fill="#fff"/>
        <path d="M-2,-4 L-8,1 L-3,1 L-7,5" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'pdu':
      return `
        <rect x="-11" y="-24" width="22" height="48" rx="3" fill="${c}"/>
        <rect x="-5.5" y="-18" width="11" height="6" rx="1.5" fill="#fff"/>
        <rect x="-5.5" y="-8" width="11" height="6" rx="1.5" fill="#fff"/>
        <rect x="-5.5" y="2" width="11" height="6" rx="1.5" fill="#fff"/>
        <rect x="-5.5" y="12" width="11" height="6" rx="1.5" fill="#fff"/>`;
    case 'kvm':
      return `
        <rect x="-26" y="-14" width="52" height="28" rx="4" fill="${c}"/>
        <path d="M-6,-8 L7,0 L1,1.5 L4,8 L0.5,9.5 L-2.5,3 L-6,7 Z" fill="#fff"/>`;
    case 'precision-ac':
      return `
        <rect x="-20" y="-22" width="40" height="44" rx="3" fill="${c}"/>
        <line x1="-13" y1="-17" x2="13" y2="-17" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="-13" y1="-11" x2="13" y2="-11" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="0" y1="1" x2="0" y2="17" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="-7" y1="5" x2="7" y2="13" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="7" y1="5" x2="-7" y2="13" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>`;
    case 'env-monitor':
      return `
        <rect x="-24" y="-15" width="48" height="30" rx="4" fill="${c}"/>
        <path d="M-17,0 L-11,0 L-7,-8 L-2,8 L3,-5 L7,0 L17,0" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`;
    case 'water-detect':
      return `
        <path d="M0,-19 C6,-10 12,-4 12,2 a12,12 0 0 1 -24,0 C-12,-4 -6,-10 0,-19 Z" fill="${c}"/>
        <path d="M-5,2 a5,5 0 0 0 5,5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>`;
    case 'fire-host':
      return `
        <rect x="-24" y="-15" width="48" height="30" rx="4" fill="${c}"/>
        <path d="M0,-9 C4,-4 7,-1 7,3 a7,7 0 0 1 -14,0 C-7,-1 -4,-4 0,-9 Z" fill="#fff"/>
        <circle cx="-17" cy="-8" r="2" fill="#fff"/>`;
    case 'air-vent':
      return `
        <circle cx="0" cy="0" r="17" fill="${c}"/>
        <path d="M0,-12 C6,-12 9,-7 8,-3 C4,-5 0,-8 0,-12 Z" fill="#fff"/>
        <path d="M12,0 C12,6 7,9 3,8 C5,4 8,0 12,0 Z" fill="#fff"/>
        <path d="M0,12 C-6,12 -9,7 -8,3 C-4,5 0,8 0,12 Z" fill="#fff"/>
        <path d="M-12,0 C-12,-6 -7,-9 -3,-8 C-5,-4 -8,0 -12,0 Z" fill="#fff"/>
        <circle cx="0" cy="0" r="2.5" fill="#fff"/>`;
    case 'sensor':
      return `
        <line x1="0" y1="14" x2="0" y2="-4" stroke="${c}" stroke-width="3" stroke-linecap="round"/>
        <line x1="-7" y1="14" x2="7" y2="14" stroke="${c}" stroke-width="3" stroke-linecap="round"/>
        <circle cx="0" cy="-8" r="4" fill="${c}"/>
        <path d="M-8,-14 a11,11 0 0 1 16,0" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M-13,-19 a18,18 0 0 1 26,0" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>`;

    default:
      return `<rect x="-14" y="-14" width="28" height="28" rx="4" fill="${c}"/>`;
  }
}
