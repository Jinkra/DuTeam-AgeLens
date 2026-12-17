/**
 * AgeLens 适老化插件：任何网站加一行 <script> 即可获得“关怀模式”工具栏。
 * 功能：文字放大（三档）、高对比、点读朗读、大号鼠标、屏蔽浮窗、一键还原；设置记忆在本地。
 * 使用 Shadow DOM，不污染宿主页面样式；不收集任何数据。
 */
export const carePluginSource = String.raw`(function () {
  if (window.__agelensCare) return; window.__agelensCare = true;
  var KEY = 'agelens-care', doc = document, root = doc.documentElement;
  var state = { open: false, zoom: 0, contrast: false, read: false, cursor: false, calm: false };
  try { Object.assign(state, JSON.parse(localStorage.getItem(KEY) || '{}'), { open: false }); } catch (e) {}
  var ZOOMS = [1, 1.2, 1.4, 1.6];
  var style = doc.createElement('style'); style.id = 'agelens-care-style'; doc.head.appendChild(style);
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function apply() {
    var css = '';
    if (state.zoom) css += 'html{zoom:' + ZOOMS[state.zoom] + '}';
    if (state.contrast) css += 'html body *:not(#agelens-care-host){color:#000 !important;background-color:#fff !important;border-color:#000 !important;text-shadow:none !important}html body a:not(#agelens-care-entry){color:#0b3fbf !important;text-decoration:underline !important}';
    if (state.cursor) css += 'html,html *{cursor:url("data:image/svg+xml;utf8,<svg xmlns=%27http://www.w3.org/2000/svg%27 width=%2748%27 height=%2748%27><path d=%27M4 2l0 38 10-10 7 16 7-3-7-16 14 0z%27 fill=%27black%27 stroke=%27white%27 stroke-width=%272%27/></svg>") 4 2,auto !important}';
    if (state.calm) css += '[class*=popup],[class*=modal],[class*=float],[class*=advert],[class*=ad-banner],[class*=mask]{display:none !important}*{animation:none !important;transition:none !important}';
    style.textContent = css;
    host.style.zoom = String(1 / ZOOMS[state.zoom]);
    render(); save();
  }
  function speak(text) {
    if (!window.speechSynthesis || !text) return;
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(String(text).slice(0, 400)); u.lang = 'zh-CN'; u.rate = 0.85; speechSynthesis.speak(u);
  }
  var lastRead = null;
  doc.addEventListener('click', function (e) {
    if (!state.read || host.contains(e.target)) return;
    var el = e.target.closest('p,li,h1,h2,h3,h4,td,a,button,label,span,div');
    if (!el) return;
    var text = (el.innerText || el.getAttribute('aria-label') || el.alt || '').trim();
    if (!text) return;
    if (lastRead) lastRead.style.outline = '';
    el.style.outline = '3px solid #b45309'; lastRead = el;
    speak(text);
  }, true);

  var host = doc.createElement('div'); host.id = 'agelens-care-host';
  host.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483001';
  var shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = '<style>' +
    '*{box-sizing:border-box;font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif}' +
    '.fab{min-height:56px;padding:0 22px;border:0;border-radius:999px;background:#0b7360;color:#fff;font-size:19px;font-weight:700;box-shadow:0 8px 24px rgba(0,0,0,.25);cursor:pointer}' +
    '.panel{position:absolute;right:0;bottom:68px;width:300px;padding:18px;border-radius:18px;background:#fff;color:#1c1917;box-shadow:0 16px 48px rgba(0,0,0,.28)}' +
    'h2{margin:0 0 12px;font-size:20px}.row{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:12px}' +
    'button.opt{min-height:52px;border:2px solid #d6cdbf;border-radius:12px;background:#faf7f2;color:#1c1917;font-size:17px;font-weight:700;cursor:pointer}' +
    'button.opt[aria-pressed=true]{border-color:#0b7360;background:#0b7360;color:#fff}' +
    '.grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}.reset{width:100%;margin-top:10px;min-height:46px;border:0;border-radius:12px;background:#f1ece4;font-size:16px;cursor:pointer}' +
    'small{display:block;margin-top:10px;color:#57534e;font-size:13px}' +
    '</style><div class="panel" hidden role="dialog" aria-label="关怀模式设置"></div><button class="fab" aria-expanded="false">关怀模式</button>';
  var panel = shadow.querySelector('.panel'), fab = shadow.querySelector('.fab');
  function btn(label, pressed, action) { return '<button class="opt" aria-pressed="' + pressed + '" data-a="' + action + '">' + label + '</button>'; }
  function render() {
    fab.setAttribute('aria-expanded', state.open); panel.hidden = !state.open;
    fab.textContent = state.open ? '收起' : '关怀模式';
    panel.innerHTML = '<h2>关怀模式</h2><div>文字大小</div><div class="row">' +
      ['标准', '大', '更大', '特大'].map(function (t, i) { return btn(t, state.zoom === i, 'z' + i); }).join('') + '</div>' +
      '<div class="grid">' + btn('高对比', state.contrast, 'contrast') + btn('点读朗读', state.read, 'read') + btn('大号鼠标', state.cursor, 'cursor') + btn('屏蔽浮窗', state.calm, 'calm') + '</div>' +
      '<button class="reset" data-a="reset">恢复默认</button><small>开启“点读朗读”后，点击页面上的文字即可听到朗读。由 AgeLens 适老镜提供</small>';
  }
  panel.addEventListener('click', function (e) {
    var a = e.target.getAttribute && e.target.getAttribute('data-a'); if (!a) return;
    if (a[0] === 'z' && a.length === 2) state.zoom = Number(a[1]);
    else if (a === 'reset') { state = { open: true, zoom: 0, contrast: false, read: false, cursor: false, calm: false }; }
    else { state[a] = !state[a]; if (a === 'read') speak(state.read ? '已开启点读，请点击要听的文字' : '已关闭点读'); }
    apply();
  });
  fab.addEventListener('click', function () { state.open = !state.open; render(); });
  function mount() {
    doc.body.appendChild(host);
    var entry = doc.getElementById('agelens-care-entry');
    if (entry) { entry.style.display = 'none'; }
    apply();
  }
  if (doc.body) mount(); else doc.addEventListener('DOMContentLoaded', mount);
})();`
