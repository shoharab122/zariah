'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => '৳' + Number(n || 0).toLocaleString('en-US');
const TZ = 'Asia/Dhaka';
const fmtDate = (d) => new Date(d).toLocaleString('en-GB', { timeZone: TZ, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const fmtDay = (d) => new Date(d).toLocaleDateString('en-GB', { timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric' });
const dhakaDate = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: TZ });
const icon = (p, st = '') => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"${st ? ` style="${st}"` : ''}>${p}</svg>`;

const STATUS = ['new', 'confirmed', 'shipped', 'delivered', 'cancelled'];
const FLOW = ['new', 'confirmed', 'shipped', 'delivered'];
const LABEL = { new: 'New', confirmed: 'Confirmed', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' };
const SCOLOR = { new: '#D97706', confirmed: '#2563EB', shipped: '#7C3AED', delivered: '#0F7B43', cancelled: '#B8A99A' };
const NEXT = { new: ['confirmed', 'Confirm order'], confirmed: ['shipped', 'Mark shipped'], shipped: ['delivered', 'Mark delivered'] };

/* same bag styles as the shop */
const SHAPES = {
  tote: ['Tote', '<path d="M7 9V7a5 5 0 0 1 10 0v2"/><path d="M4 9h16l-1.5 11h-13Z"/>'],
  shoulder: ['Shoulder', '<path d="M6 11C6 3 18 3 18 11"/><path d="M4 11h16v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z"/>'],
  crossbody: ['Crossbody', '<path d="m6 13 6-11 6 11"/><rect x="4" y="13" width="16" height="8" rx="2"/><path d="M4 16h16"/>'],
  satchel: ['Satchel', '<path d="M9 8V6a3 3 0 0 1 6 0v2"/><rect x="3" y="8" width="18" height="12" rx="2"/><path d="M3 12h18M12 12v2"/>'],
  tophandle: ['Top handle', '<path d="M9 9V7.5a3 3 0 0 1 6 0V9"/><path d="M4 11a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2l-1 9H5Z"/>'],
  hobo: ['Hobo', '<path d="M4 10c2-7 14-7 16 0"/><path d="M4 10c0 6 3 10 8 10s8-4 8-10"/>'],
  bucket: ['Bucket', '<path d="M8 7c0-4 8-4 8 0"/><path d="M6 8h12l-1 12H7Z"/><path d="M6 8c2 1.5 10 1.5 12 0"/>'],
  clutch: ['Clutch', '<rect x="3" y="8" width="18" height="10" rx="2"/><path d="m3 9 9 5 9-5"/>'],
  baguette: ['Baguette', '<path d="M7 11c0-5 10-5 10 0"/><rect x="3" y="11" width="18" height="7" rx="3"/>'],
  backpack: ['Backpack', '<path d="M10 4h4"/><path d="M6 10a6 6 0 0 1 12 0v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2Z"/><path d="M9 14h6v4H9z"/>'],
  belt: ['Belt bag', '<path d="M2 13h3M19 13h3"/><path d="M8 10h8a3 3 0 0 1 0 6H8a3 3 0 0 1 0-6Z"/><path d="M9 13h6"/>'],
  mini: ['Mini', '<path d="m8 12 4-8 4 8"/><rect x="7" y="12" width="10" height="8" rx="2"/>'],
  messenger: ['Messenger', '<path d="m4 9 3-6M20 9l-3-6"/><rect x="3" y="9" width="18" height="11" rx="2"/><path d="M3 9h18v5H3z"/>'],
  wallet: ['Wallet', '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M15 11h6v4h-6a2 2 0 0 1 0-4Z"/>'],
  travel: ['Travel / duffle', '<path d="M9 8V6h6v2"/><path d="M3 11a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M3 13h18"/>'],
  laptop: ['Laptop bag', '<path d="M9 7V5h6v2"/><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M3 12h18"/>'],
};
const shapeOf = (k) => SHAPES[k] || SHAPES.tote;
const COLORS = ['#1F1A17', '#7B3F22', '#C68B59', '#D9BE94', '#8B1E2D', '#2F4A6D', '#4F6B4A', '#D98BA0', '#9C968F'];

const I = {
  dash: '<rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/>',
  orders: '<path d="M6 3h12l1 4H5Z"/><path d="M5 7h14v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2Z"/><path d="M9 11h6M9 15h4"/>',
  bags: SHAPES.tote[1],
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  cash: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  chart: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>', check: '<path d="m5 12 5 5 9-10"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  phone: '<path d="M5 4h3.5l1.5 4-2 1.3a11 11 0 0 0 5.7 5.7L15 13l4 1.5V18a2 2 0 0 1-2 2A13 13 0 0 1 3 6a2 2 0 0 1 2-2Z"/>',
  wa: '<path d="M4 20l1.3-4A8 8 0 1 1 8 18.7Z"/><path d="M9 9.5c.5 2 2 3.5 5 5"/>',
  pin: '<path d="M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  doc: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8Z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16Z"/><path d="m13 7 4 4"/>',
  dup: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  box: '<path d="M3 7l9-4 9 4-9 4Z"/><path d="M3 7v10l9 4 9-4V7M12 11v10"/>',
  hist: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  note: '<path d="M4 4h16v12H8l-4 4Z"/>', star: '<path d="m12 3 2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7L12 3Z"/>',
};
const VIEWS = [
  ['dash', 'Dashboard', I.dash, '#vDash'], ['orders', 'Orders', I.orders, '#vOrders'], ['products', 'Bags', I.bags, '#vProducts'], ['stock', 'Stock', I.box, '#vStock'],
  ['customers', 'Customers', I.users, '#vCust'], ['settings', 'Settings', I.gear, '#vSet'],
];

let token = sessionStorage.getItem('zs_token') || '';
let products = [], orders = [], stats = null, settings = null;
let view = 'dash', oFilter = 'all', oQuery = '', oRange = 'all', pQuery = '', pFilter = 'all', pShape = 'all', cQuery = '', cSort = 'spent', chartDays = 7;
let stTab = 'list', stFilter = 'all', stQuery = '', stSort = 'low', moves = null, movesFor = null, sId = null, sMode = 'add';
let poll = null, lastNew = null, curOrder = null, photos = [], uploading = 0, fShape = 'tote', fColor = '#7B3F22';

/* ---------- helpers ---------- */
let tt;
function toast(msg, bad) {
  const t = $('#toast');
  t.textContent = msg; t.className = 'toast on' + (bad ? ' bad' : '');
  clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2600);
}
async function api(path, opt = {}) {
  const r = await fetch('/api/admin' + path, { ...opt, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token } });
  if (r.status === 401) { logout(); throw new Error('Please log in again'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Something went wrong');
  return d;
}
const src = (u) => { u = String(u || '').trim(); if (!u) return ''; return /^(https?:)?\/\//.test(u) || u.startsWith('/') ? u : '/' + u; };
const thumb = (u) => { u = src(u); return /^\/api\/images\/\d+$/.test(u) ? u + '/t' : u; };
const digits = (s) => String(s || '').replace(/\D/g, '');
function waNumber(phone) {
  let d = digits(phone);
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = '88' + d;
  return d;
}
const invNo = (id) => 'ZS-' + String(id).padStart(5, '0');
const imgOrIcon = (img, shape, color) => (img ? `<img src="${esc(thumb(img))}" alt="" loading="lazy" onerror="this.remove()">`
  : `<div class="fb" style="--c:${esc(color || '#7B3F22')}">${icon(shapeOf(shape)[1])}</div>`);
function itemImg(i) { const p = products.find((x) => x.id === i.id); return i.img || (p && p.img) || ''; }
const PAY = { cod: 'Cash on delivery', cash: 'Cash', bkash: 'bKash', nagad: 'Nagad', bank: 'Bank transfer', card: 'Card' };
const payOf = (o) => PAY[o.payment] || PAY.cod;
const isPaid = (o) => o.status !== 'cancelled' && ((o.payment && o.payment !== 'cod') || o.status === 'delivered');
const areaLabel = (a) => a === 'shop' ? 'Sold in shop' : (a === 'outside' ? (settings && settings.outsideLabel) || 'Outside Chattogram' : a === 'inside' ? (settings && settings.insideLabel) || 'Inside Chattogram' : '');

/* ---------- login / session ---------- */
function show(loggedIn) {
  $('#login').hidden = loggedIn;
  $('#app').hidden = !loggedIn;
  clearInterval(poll);
  if (loggedIn) {
    restoreCache(); renderMenu(); setView(view); loadAll();
    poll = setInterval(() => { if (document.visibilityState === 'visible') { loadOrders(); loadStats(); } }, 60000);
  }
}
function logout() { token = ''; sessionStorage.removeItem('zs_token'); sessionStorage.removeItem('zs_cache'); lastNew = null; closeAll(); show(false); }

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('#loginMsg').textContent = '';
  try {
    const r = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: $('#pw').value }) });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || 'Login failed');
    token = d.token; sessionStorage.setItem('zs_token', token); $('#pw').value = '';
    show(true);
  } catch (err) { $('#loginMsg').textContent = err.message; }
});
$('#refresh').addEventListener('click', async () => { await loadAll(); toast('Up to date'); });

/* ---------- loading ---------- */
async function loadProducts() {
  try { products = await api('/products'); renderProducts(); renderDash(); renderStock(); }
  catch (e) { $('#pList').innerHTML = `<p class="empty">${esc(e.message)}</p>`; }
}
async function loadOrders() {
  try {
    orders = await api('/orders');
    const n = orders.filter((o) => o.status === 'new').length;
    if (lastNew !== null && n > lastNew) toast('New order received');
    lastNew = n;
    document.title = (n ? `(${n}) ` : '') + 'Zariah Studio Admin';
    renderOrders(); renderCustomers(); renderMenu(); renderDash();
    if (curOrder && $('#oDrawer').classList.contains('on')) renderOrderDrawer();
  } catch (e) { $('#oList').innerHTML = `<p class="empty">${esc(e.message)}</p>`; }
}
async function loadStats() {
  try { stats = await api('/stats'); renderDash(); }
  catch (e) { $('#vDash').innerHTML = `<p class="empty">${esc(e.message)}</p>`; }
}
async function loadSettings() {
  try { settings = await api('/settings'); fillSettings(); renderStock(); } catch { /* shown on the settings page */ }
}
function loadAll() { return Promise.all([loadProducts(), loadOrders(), loadStats(), loadSettings()]).then(saveCache); }
/* instant start: show the last data at once, then refresh from the server */
function saveCache() { try { sessionStorage.setItem('zs_cache', JSON.stringify({ products, orders, stats, settings })); } catch { /* full */ } }
function restoreCache() {
  try {
    const c = JSON.parse(sessionStorage.getItem('zs_cache') || 'null'); if (!c) return;
    products = c.products || []; orders = c.orders || []; stats = c.stats || null; settings = c.settings || null;
    renderProducts(); renderOrders(); renderCustomers(); renderMenu(); renderDash(); renderStock(); fillSettings();
  } catch { /* ignore */ }
}

/* ---------- navigation ---------- */
function renderMenu() {
  const n = orders.filter((o) => o.status === 'new').length;
  const pill = (k) => (k === 'orders' && n ? `<span class="pill">${n}</span>` : '');
  $('#menu').innerHTML = VIEWS.map(([k, l, ic]) => `<button class="mi ${view === k ? 'on' : ''}" type="button" data-view="${k}">${icon(ic)}${l}${pill(k)}</button>`).join('');
  $('#tabbar').innerHTML = VIEWS.map(([k, l, ic]) => `<button class="${view === k ? 'on' : ''}" type="button" data-view="${k}" aria-label="${l}">${icon(ic)}${l}${pill(k)}</button>`).join('');
}
function setView(v) {
  view = v;
  VIEWS.forEach(([k, l, , sel]) => { $(sel).hidden = k !== v; if (k === v) $('#title').textContent = k === 'dash' ? 'Dashboard' : l; });
  const h = Number(new Date().toLocaleString('en-US', { timeZone: TZ, hour: 'numeric', hour12: false }));
  $('#hi').textContent = v === 'dash' ? (h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening') + ' · ' + fmtDay(Date.now()) : 'Zariah Studio';
  renderMenu();
  if (v === 'dash') loadStats();
  if (v === 'stock' && stTab === 'history') loadMoves(movesFor);
  window.scrollTo({ top: 0 });
}

/* ---------- dashboard ---------- */
function renderDash() {
  const box = $('#vDash');
  if (!stats) { box.innerHTML = '<p class="empty">Loading…</p>'; return; }
  const b = stats.byStatus || {};
  const c = (k) => (b[k] ? b[k].c : 0), s = (k) => (b[k] ? b[k].s : 0);
  const revenue = STATUS.filter((k) => k !== 'cancelled').reduce((n, k) => n + s(k), 0);
  const total = STATUS.reduce((n, k) => n + c(k), 0);
  const pr = stats.products || { active: 0, hidden: 0 };

  const keys = [];
  for (let i = chartDays - 1; i >= 0; i--) keys.push(dhakaDate(Date.now() - i * 864e5));
  const byDay = Object.fromEntries((stats.days || []).map((d) => [d.d, d]));
  const max = Math.max(1, ...keys.map((k) => (byDay[k] ? byDay[k].s : 0)));
  const sum = keys.reduce((n, k) => n + (byDay[k] ? byDay[k].s : 0), 0);
  const bars = keys.map((k, i) => {
    const d = byDay[k] || { c: 0, s: 0 };
    const h = d.s ? Math.max(6, Math.round((d.s / max) * 100)) : 0;
    const dt = new Date(k + 'T12:00:00');
    const lab = chartDays === 7 ? dt.toLocaleDateString('en-GB', { weekday: 'short' }) : dt.getDate();
    return `<div class="col" title="${esc(k)}: ${d.c} orders, ${money(d.s)}"><i>${d.c || ''}</i>
      <div class="bar ${d.s ? '' : 'zero'} ${i === keys.length - 1 ? 'today' : ''}" style="height:${h || 3}%"></div><small>${lab}</small></div>`;
  }).join('');

  const seg = STATUS.filter((k) => c(k)).map((k) => `<i style="width:${(c(k) / Math.max(1, total)) * 100}%;background:${SCOLOR[k]}"></i>`).join('');
  const slist = STATUS.map((k) => `<div><span class="dot" style="background:${SCOLOR[k]}"></span>${LABEL[k]}<b>${c(k)}</b></div>`).join('');

  const topMax = Math.max(1, ...(stats.top || []).map((t) => t.qty));
  const top = (stats.top || []).length ? `<div class="rank">${stats.top.map((t) => `
      <div class="rk"><div class="th">${t.img ? `<img src="${esc(thumb(t.img))}" alt="" loading="lazy">` : icon(I.bags)}</div>
      <div style="min-width:0"><b>${esc(t.name)}</b><small>${t.qty} sold · ${money(t.s)}</small><div class="tr"><i style="width:${Math.round((t.qty / topMax) * 100)}%"></i></div></div></div>`).join('')}</div>`
    : '<p class="empty" style="padding:16px 0">Best sellers show up after your first order.</p>';

  const low = (stats.low || []).length ? `<div class="card"><div class="ch"><h2>Low stock</h2><button class="lnk" type="button" data-gostock="low">Manage stock</button></div><div class="rank">${stats.low.map((p) => `
      <div class="rk" data-stockedit="${p.id}" style="cursor:pointer"><div class="th">${p.img ? `<img src="${esc(thumb(p.img))}" alt="" loading="lazy">` : icon(I.bags)}</div>
      <div style="min-width:0"><b>${esc(p.name)}</b><small>${p.stock ? p.stock + ' left' : 'Sold out'}</small></div><span class="tg ${p.stock ? 'l' : 's'}">${p.stock || 'Out'}</span></div>`).join('')}</div></div>` : '';

  const recent = orders.slice(0, 6).map(orderRow).join('') || '<p class="empty">No orders yet. They appear here when customers check out.</p>';

  box.innerHTML = `
    <div class="stats">
      <button class="card stat ${c('new') ? 'alert' : ''}" type="button" data-gofilter="new"><span class="ic a">${icon(I.bell)}</span><div><small>New orders</small><b>${c('new')}</b><span>${c('new') ? 'Waiting for you to confirm' : 'All caught up'}</span></div></button>
      <div class="card stat"><span class="ic b">${icon(I.cal)}</span><div><small>Today</small><b>${money(stats.today.s)}</b><span>${stats.today.c} order${stats.today.c === 1 ? '' : 's'}</span></div></div>
      <div class="card stat"><span class="ic d">${icon(I.chart)}</span><div><small>This month</small><b>${money(stats.month ? stats.month.s : 0)}</b><span>${stats.month ? stats.month.c : 0} orders</span></div></div>
      <div class="card stat"><span class="ic c">${icon(I.cash)}</span><div><small>Total revenue</small><b>${money(revenue)}</b><span>${money(s('delivered'))} delivered</span></div></div>
    </div>
    <div class="dgrid">
      <div class="stack">
        <div class="card"><div class="ch"><div><h2>Sales</h2><span class="muted" style="font-size:12.5px">${money(sum)} in the last ${chartDays} days</span></div>
          <div class="seg"><button type="button" data-days="7" class="${chartDays === 7 ? 'on' : ''}">7 days</button><button type="button" data-days="14" class="${chartDays === 14 ? 'on' : ''}">14 days</button></div></div>
          <div class="chart">${bars}</div></div>
        <div class="card"><div class="ch"><h2>Recent orders</h2><div class="btns"><button class="lnk" type="button" data-newsale>+ New sale</button><button class="lnk" type="button" data-view="orders">View all</button></div></div><div class="olist">${recent}</div></div>
      </div>
      <div class="stack">
        <div class="card promo"><small>Grow your shop</small><h3>Add a new bag</h3><p>Upload photos, set a price and it shows in the shop right away.</p><button class="btn" type="button" data-addbag>${icon(I.plus)}Add bag</button></div>
        <div class="card"><div class="ch"><h2>Orders by status</h2><span class="muted" style="font-size:12.5px">${total} total</span></div><div class="sbar">${seg}</div><div class="slist">${slist}</div></div>
        <div class="card"><div class="ch"><h2>Best sellers</h2></div>${top}</div>
        ${low}
        <div class="card"><div class="ch"><h2>Shop</h2></div><div class="slist">
          <div>${icon(I.bags, 'color:var(--muted)')}Bags in shop<b>${pr.active}</b></div>
          <div>${icon(I.x, 'color:var(--muted)')}Hidden bags<b>${pr.hidden}</b></div>
          <div>${icon(I.box, 'color:var(--muted)')}Units in stock<b>${products.reduce((n, p) => n + (p.stock || 0), 0)}</b></div>
          <div>${icon(I.users, 'color:var(--muted)')}Customers<b>${customerList().length}</b></div></div></div>
      </div>
    </div>`;
}

/* ---------- orders ---------- */
function orderHay(o) {
  return ('#' + o.id + ' ' + invNo(o.id) + ' ' + o.name + ' ' + o.phone + ' ' + digits(o.phone) + ' ' + o.address + ' ' + o.note + ' ' +
    o.items.map((i) => i.name).join(' ')).toLowerCase();
}
function inRange(o) {
  if (oRange === 'all') return true;
  const days = Number(oRange);
  const from = dhakaDate(Date.now() - (days - 1) * 864e5);
  return dhakaDate(o.createdAt) >= from;
}
function filteredOrders() {
  const q = oQuery.trim().toLowerCase();
  return orders.filter((o) => (oFilter === 'all' || o.status === oFilter) && inRange(o) && (!q || orderHay(o).includes(q)));
}
function orderRow(o) {
  const n = o.items.reduce((s, i) => s + i.qty, 0);
  return `<button class="orow ${o.status}" type="button" data-openorder="${o.id}">
    <span class="num">#${o.id}</span>
    <span class="who"><b>${esc(o.name)}</b><small>#${o.id} · ${esc(o.phone || (o.area === 'shop' ? 'In shop' : 'No phone'))}</small></span>
    <span class="it">${n} item${n > 1 ? 's' : ''} · ${esc(o.items.map((i) => i.name).join(', '))}</span>
    <span class="tot">${money(o.total)}</span>
    <span><span class="bd ${o.status}">${LABEL[o.status] || o.status}</span></span>
    <span class="dt">${fmtDate(o.createdAt)}</span></button>`;
}
function renderOrders() {
  const counts = { all: orders.length };
  STATUS.forEach((k) => { counts[k] = orders.filter((o) => o.status === k).length; });
  $('#oChips').innerHTML = ['all', ...STATUS].map((k) =>
    `<button class="chip ${oFilter === k ? 'on' : ''}" type="button" data-ofilter="${k}">${k === 'all' ? 'All' : LABEL[k]}<em>${counts[k]}</em></button>`).join('');
  const list = filteredOrders();
  $('#oList').innerHTML = list.length ? list.map(orderRow).join('')
    : `<div class="card empty">${orders.length ? 'No orders match.' : 'No orders yet. They will appear here when customers check out.'}</div>`;
}

function waMessage(o) {
  const first = o.name.split(' ')[0];
  const t = {
    new: `Assalamu Alaikum ${first}, thank you for your order #${o.id} from Zariah Studio. Total ${money(o.total)} (cash on delivery). Please confirm your address: ${o.address}`,
    confirmed: `Assalamu Alaikum ${first}, your Zariah Studio order #${o.id} is confirmed and will be sent soon. Total ${money(o.total)}, cash on delivery.`,
    shipped: `Hello ${first}, your Zariah Studio order #${o.id} is on the way! Please keep ${money(o.total)} ready for the delivery person.`,
    delivered: `Hello ${first}, thank you for shopping with Zariah Studio! We hope you love your bag. Order #${o.id}.`,
    cancelled: `Hello ${first}, your Zariah Studio order #${o.id} has been cancelled. Message us if you have any questions.`,
  };
  return t[o.status] || t.new;
}
function openOrder(id) { curOrder = id; renderOrderDrawer(); openDrawer('#oDrawer'); }
function renderOrderDrawer() {
  const o = orders.find((x) => x.id === curOrder);
  const d = $('#oDrawer');
  if (!o) { d.innerHTML = '<div class="db"><p class="empty">Order not found.</p></div>'; return; }
  const cx = o.status === 'cancelled';
  const at = FLOW.indexOf(o.status);
  const flow = `<div class="flow ${cx ? 'cx' : ''}">${FLOW.map((k, i) => `<div class="${!cx && i <= at ? 'done' : ''}"><i>${!cx && i <= at ? icon(I.check) : i + 1}</i>${LABEL[k]}</div>`).join('')}</div>`;
  const next = NEXT[o.status];
  d.innerHTML = `
    <div class="dh"><h2 id="odT">Order #${o.id}<small>${fmtDate(o.createdAt)} · ${invNo(o.id)}</small></h2>
      <span class="bd ${o.status}">${LABEL[o.status]}</span>
      <button class="btn ln icon sm" type="button" data-close aria-label="Close">${icon(I.x)}</button></div>
    <div class="db">
      <div class="sect"><h3>Progress</h3>${cx ? '<div class="cx-note">This order is cancelled. Stock was put back.</div>' : ''}${flow}
        <div class="btns">${next ? `<button class="btn" type="button" data-setstatus="${next[0]}">${icon(I.check)}${next[1]}</button>` : ''}
          <select class="inp" data-status="${o.id}" aria-label="Change status" style="width:auto;flex:1;min-width:140px">${STATUS.map((s) => `<option value="${s}" ${s === o.status ? 'selected' : ''}>${LABEL[s]}</option>`).join('')}</select></div></div>
      <div class="sect"><h3>Customer</h3>
        <div class="kv"><div>${icon(I.users)}<b>${esc(o.name)}</b></div>${o.phone ? `<div>${icon(I.phone)}<span>${esc(o.phone)}</span></div>` : ''}
          ${o.address || o.area ? `<div>${icon(I.pin)}<span>${esc(o.address)}${o.area ? `${o.address ? '<br>' : ''}<small class="muted">${esc(areaLabel(o.area))}</small>` : ''}</span></div>` : ''}</div>
        ${o.customerNote ? `<div class="cnote"><b>Customer note:</b> ${esc(o.customerNote)}</div>` : ''}
        ${o.phone || o.address ? `<div class="btns" style="margin-top:12px">${o.phone ? `<a class="btn gh sm" href="tel:${esc(o.phone)}">${icon(I.phone)}Call</a>
          <a class="btn wa sm" href="https://wa.me/${waNumber(o.phone)}?text=${encodeURIComponent(waMessage(o))}" target="_blank" rel="noopener">${icon(I.wa)}WhatsApp</a>` : ''}
          ${o.address ? `<button class="btn gh sm" type="button" data-copy="${esc([o.name, o.phone, o.address].filter(Boolean).join('\n'))}">${icon(I.copy)}Copy address</button>` : ''}</div>` : ''}</div>
      <div class="sect"><h3>Items</h3>
        ${o.items.map((i) => `<div class="oitem"><div class="th">${itemImg(i) ? `<img src="${esc(thumb(itemImg(i)))}" alt="" loading="lazy">` : icon(I.bags)}</div>
          <div><b>${esc(i.name)}</b><small>${i.brand ? esc(i.brand) + ' · ' : ''}${i.qty} × ${money(i.price)}</small></div><b>${money(i.qty * i.price)}</b></div>`).join('')}
        <div class="tots"><div><span>Subtotal</span><span>${money(o.subtotal)}</span></div>${o.discount ? `<div class="disc"><span>Discount</span><span>−${money(o.discount)}</span></div>` : ''}
          <div><span>Delivery</span><span>${o.area === 'shop' ? '—' : o.delivery ? money(o.delivery) : 'Free'}</span></div>
          <div><span>Payment</span><span>${esc(payOf(o))}${isPaid(o) ? ' · paid' : ''}</span></div>
          <div class="t"><span>Total</span><span>${money(o.total)}</span></div></div></div>
      <div class="sect"><h3>Private note</h3><textarea class="inp" id="oNote" maxlength="500" placeholder="Courier, tracking number, delivery time…">${esc(o.note)}</textarea>
        <div class="btns" style="margin-top:8px"><button class="btn gh sm" type="button" data-savenote>${icon(I.note)}Save note</button></div></div>
    </div>
    <div class="df"><button class="btn del icon" type="button" data-delorder aria-label="Delete order">${icon(I.trash)}</button>
      <button class="btn" type="button" data-invoice="${o.id}">${icon(I.doc)}Invoice</button></div>`;
}
async function setStatus(id, status) {
  try {
    await api('/orders/' + id, { method: 'PATCH', body: JSON.stringify({ status }) });
    const o = orders.find((x) => x.id === id); if (o) o.status = status;
    lastNew = orders.filter((x) => x.status === 'new').length;
    renderOrders(); renderMenu(); renderCustomers(); loadStats();
    if (curOrder === id) renderOrderDrawer();
    if (status === 'cancelled' || products.some((p) => p.stock !== null)) { loadProducts(); moves = null; }
    toast('Order #' + id + ' is now ' + LABEL[status].toLowerCase());
  } catch (err) { toast(err.message, true); loadOrders(); }
}
async function saveNote() {
  const id = curOrder, note = $('#oNote').value;
  try {
    await api('/orders/' + id, { method: 'PATCH', body: JSON.stringify({ note }) });
    const o = orders.find((x) => x.id === id); if (o) o.note = note;
    toast('Note saved');
  } catch (err) { toast(err.message, true); }
}
async function deleteOrder(id) {
  if (!confirm('Delete order #' + id + ' permanently? This cannot be undone.\n\nTip: set it to Cancelled instead to keep a record and put the stock back.')) return;
  try {
    await api('/orders/' + id, { method: 'DELETE' });
    orders = orders.filter((o) => o.id !== id);
    lastNew = orders.filter((x) => x.status === 'new').length;
    closeAll(); renderOrders(); renderMenu(); renderCustomers(); loadStats();
    toast('Order #' + id + ' deleted');
  } catch (err) { toast(err.message, true); }
}

/* ---------- invoice ---------- */
function openInvoice(id) {
  const o = orders.find((x) => x.id === id); if (!o) return;
  const logo = location.origin + '/logo.jpg';
  $('#inv').innerHTML = `<div class="band"></div><div class="ib">
    <div class="inv-h"><div class="inv-b"><img src="${logo}" alt=""><div><b>ZARIAH</b><small>STUDIO</small></div></div>
      <div class="inv-t"><h2>INVOICE</h2><div><strong>${invNo(o.id)}</strong></div><div>${fmtDay(o.createdAt)}</div><span class="stamp ${o.status === 'cancelled' ? 'cancelled' : isPaid(o) ? 'delivered' : o.status}">${o.status === 'cancelled' ? 'Cancelled' : isPaid(o) ? 'Paid' : LABEL[o.status]}</span></div></div>
    <div class="inv-p"><div><h4>From</h4><p><b>Zariah Studio</b><br>9R5Q+7F, Chattogram, Bangladesh<br>+880 1601-299900<br>studioo.zariah@gmail.com</p></div>
      <div><h4>Bill to</h4><p><b>${esc(o.name)}</b>${[o.phone, o.address, areaLabel(o.area)].filter(Boolean).map((x) => '<br>' + esc(x)).join('')}</p></div></div>
    <table><thead><tr><th class="hide-s">#</th><th>Item</th><th class="r">Qty</th><th class="r hide-s">Price</th><th class="r">Amount</th></tr></thead><tbody>
      ${o.items.map((i, n) => `<tr><td class="hide-s">${n + 1}</td><td><b>${esc(i.name)}</b>${i.brand ? `<br><small>${esc(i.brand)}</small>` : ''}</td><td class="r">${i.qty}</td><td class="r hide-s">${money(i.price)}</td><td class="r"><b>${money(i.qty * i.price)}</b></td></tr>`).join('')}
    </tbody></table>
    <div class="inv-s"><div class="inv-pay">${o.status === 'cancelled' ? '<b>Order cancelled</b>No payment is due.'
        : isPaid(o) ? `<b>Paid: ${esc(payOf(o))}</b>Payment received. Thank you!`
        : o.payment && o.payment !== 'cod' ? `<b>Payment: ${esc(payOf(o))}</b>Please send the total to complete your order.`
        : '<b>Payment: Cash on delivery</b>Please pay the total to the delivery person when your order arrives.'}</div>
      <div class="inv-tot"><div><span>Subtotal</span><span>${money(o.subtotal)}</span></div>${o.discount ? `<div><span>Discount</span><span>−${money(o.discount)}</span></div>` : ''}
        ${o.area === 'shop' && !o.delivery ? '' : `<div><span>Delivery</span><span>${o.delivery ? money(o.delivery) : 'Free'}</span></div>`}
        <div class="g"><span>${o.status === 'cancelled' ? 'Total' : isPaid(o) ? 'Total paid' : 'Amount due'}</span><span>${money(o.total)}</span></div></div></div>
    <div class="inv-f"><div><b>Thank you for shopping with us!</b>7-day exchange if something is not right — message us on WhatsApp.<br>facebook.com/zariah.studioo · instagram.com/zariah.studioo</div>
      <div class="inv-sig"><div>Authorised signature</div></div></div></div>`;
  $('#invWa').hidden = !o.phone;
  $('#invWa').onclick = () => {
    const t = `Assalamu Alaikum ${o.name.split(' ')[0]}, here is your Zariah Studio invoice ${invNo(o.id)}:\n` +
      o.items.map((i) => `• ${i.qty} × ${i.name} — ${money(i.qty * i.price)}`).join('\n') +
      (o.discount ? `\nDiscount: −${money(o.discount)}` : '') +
      (o.area === 'shop' && !o.delivery ? '' : `\nDelivery: ${o.delivery ? money(o.delivery) : 'Free'}`) +
      `\nTotal: ${money(o.total)} (${isPaid(o) ? 'paid, ' + payOf(o) : payOf(o)})\nThank you!`;
    window.open(`https://wa.me/${waNumber(o.phone)}?text=${encodeURIComponent(t)}`, '_blank', 'noopener');
  };
  $('#invModal').classList.add('on'); $('#scrim').classList.add('on'); $('#scrim').style.zIndex = 65;
}
$('#invPrint').addEventListener('click', () => { document.body.classList.add('printing'); window.print(); });
window.addEventListener('afterprint', () => document.body.classList.remove('printing'));

function exportCsv() {
  const q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const rows = [['Order', 'Invoice', 'Date', 'Name', 'Phone', 'Address', 'Area', 'Items', 'Subtotal', 'Discount', 'Delivery', 'Total', 'Payment', 'Status', 'Customer note', 'Private note']];
  filteredOrders().forEach((o) => rows.push([o.id, invNo(o.id), new Date(o.createdAt).toISOString(), o.name, o.phone, o.address, areaLabel(o.area),
    o.items.map((i) => i.qty + ' x ' + i.name).join('; '), o.subtotal, o.discount || 0, o.delivery, o.total, payOf(o), o.status, o.customerNote, o.note]));
  if (rows.length === 1) { toast('No orders to export', true); return; }
  const csv = '﻿' + rows.map((r) => r.map(q).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'zariah-orders-' + dhakaDate(Date.now()) + '.csv';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast(rows.length - 1 + ' orders exported');
}
$('#csv').addEventListener('click', exportCsv);
$('#oSearch').addEventListener('input', (e) => { oQuery = e.target.value; renderOrders(); });
$('#oRange').addEventListener('change', (e) => { oRange = e.target.value; renderOrders(); });

/* ---------- bags ---------- */
const P_FILTERS = [
  ['all', 'All', () => true], ['visible', 'In shop', (p) => p.active], ['hidden', 'Hidden', (p) => !p.active],
  ['sale', 'On sale', (p) => p.oldPrice > p.price], ['low', 'Low stock', (p) => p.stock !== null && p.stock > 0 && p.stock <= lowAt()],
  ['out', 'Sold out', (p) => p.stock === 0],
];
function renderProducts() {
  const used = [...new Set(products.map((p) => p.shape))];
  $('#pShape').innerHTML = '<option value="all">All styles</option>' + Object.keys(SHAPES).filter((k) => used.includes(k))
    .map((k) => `<option value="${k}" ${pShape === k ? 'selected' : ''}>${SHAPES[k][0]}</option>`).join('');
  $('#pChips').innerHTML = P_FILTERS.map(([k, l, f]) => `<button class="chip ${pFilter === k ? 'on' : ''}" type="button" data-pfilter="${k}">${l}<em>${products.filter(f).length}</em></button>`).join('');
  const fn = (P_FILTERS.find((x) => x[0] === pFilter) || P_FILTERS[0])[2];
  const q = pQuery.trim().toLowerCase();
  const list = products.filter((p) => fn(p) && (pShape === 'all' || p.shape === pShape) &&
    (!q || (p.name + ' ' + p.brand + ' ' + p.desc + ' ' + shapeOf(p.shape)[0]).toLowerCase().includes(q)));
  if (!list.length) {
    $('#pList').innerHTML = `<div class="card empty" style="grid-column:1/-1">${products.length ? 'No bags match.' : 'No bags yet.<br><br><button class="btn" type="button" data-addbag>' + icon(I.plus) + 'Add your first bag</button>'}</div>`;
    return;
  }
  $('#pList').innerHTML = list.map((p) => {
    const off = p.oldPrice > p.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
    const stock = p.stock === null ? '' : p.stock === 0 ? '<span class="tg s">Sold out</span>' : p.stock <= lowAt() ? `<span class="tg l">${p.stock} left</span>` : '';
    return `<article class="pc ${p.active ? '' : 'off'}">
      <div class="im" data-editbag="${p.id}">${imgOrIcon(p.img, p.shape, p.color)}
        <span class="bdg">${p.active ? '' : '<span class="tg h">Hidden</span>'}${off ? `<span class="tg o">-${off}%</span>` : ''}${stock}${p.isNew ? '<span class="tg">New</span>' : ''}</span>
        <label class="sw" title="Visible in shop" onclick="event.stopPropagation()"><input type="checkbox" data-toggle="${p.id}" ${p.active ? 'checked' : ''} aria-label="Visible in shop: ${esc(p.name)}"><i></i></label></div>
      <div class="pb"><span class="bn">${esc(p.brand || 'No brand')}</span><span class="nm">${esc(p.name)}</span>
        <span class="meta">${esc(shapeOf(p.shape)[0])} · ${p.sold} sold${p.stock !== null ? ' · ' + p.stock + ' in stock' : ''}${p.images.length ? ' · ' + (p.images.length + 1) + ' photos' : ''}</span>
        <span class="pr"><b>${money(p.price)}</b>${off ? `<s>${money(p.oldPrice)}</s>` : ''}</span>
        <div class="pa"><button class="btn gh sm" type="button" data-editbag="${p.id}">${icon(I.edit, 'width:16px;height:16px')}Edit</button>
          <button class="btn gh sm icon" type="button" data-dup="${p.id}" aria-label="Duplicate ${esc(p.name)}" title="Duplicate">${icon(I.dup, 'width:16px;height:16px')}</button>
          <button class="btn del sm icon" type="button" data-del="${p.id}" aria-label="Delete ${esc(p.name)}" title="Delete">${icon(I.trash, 'width:16px;height:16px')}</button></div></div></article>`;
  }).join('');
}
$('#pSearch').addEventListener('input', (e) => { pQuery = e.target.value; renderProducts(); });
$('#pShape').addEventListener('change', (e) => { pShape = e.target.value; renderProducts(); });

/* bag form */
$('#rating').innerHTML = Array.from({ length: 21 }, (_, i) => (5 - i / 10).toFixed(1)).map((r) => `<option value="${r === '5.0' ? '5' : r}">★ ${r}</option>`).join('');
function renderShapes() {
  $('#shapes').innerHTML = Object.entries(SHAPES).map(([k, [l, ic]]) =>
    `<label><input type="radio" name="shape" value="${k}" ${fShape === k ? 'checked' : ''}><span>${icon(ic)}${l}</span></label>`).join('');
}
function renderSwatches() {
  $('#swatches').innerHTML = COLORS.map((c) => `<button type="button" data-color="${c}" class="${fColor.toLowerCase() === c.toLowerCase() ? 'on' : ''}" style="background:${c}" aria-label="Colour ${c}"></button>`).join('') +
    `<input type="color" id="color" value="${fColor}" aria-label="Custom colour">`;
}
function renderPhotos() {
  $('#photos').innerHTML = photos.map((u, i) => `<div class="ph ${i === 0 ? 'main' : ''}"><img src="${esc(thumb(u))}" alt="Photo ${i + 1}">
      <button class="x" type="button" data-rmphoto="${i}" aria-label="Remove photo">${icon(I.x)}</button>
      <button class="mk" type="button" data-mainphoto="${i}">${i === 0 ? 'Main' : 'Make main'}</button></div>`).join('') +
    Array.from({ length: uploading }, () => '<div class="ph up">Uploading…</div>').join('');
}
function updateDisc() {
  const p = Number($('#price').value), o = Number($('#oldPrice').value), c = $('#cost').value === '' ? null : Number($('#cost').value);
  $('#margin').textContent = c !== null && p > 0 ? (p >= c ? `Profit ${money(p - c)} per bag (${Math.round(((p - c) / p) * 100)}%)` : `Selling ${money(c - p)} below cost`) : '';
  $('#margin').style.color = c !== null && p < c ? 'var(--bad)' : '';
  $('#disc').textContent = o > p && p > 0 ? `Customers see ${Math.round((1 - p / o) * 100)}% off (was ${money(o)})` : '';
}
['#price', '#oldPrice', '#cost'].forEach((s) => $(s).addEventListener('input', updateDisc));
function openForm(p, title) {
  $('#pForm').reset();
  $('#pid').value = p && p.id ? p.id : '';
  $('#name').value = p ? p.name : '';
  $('#brand').value = p ? p.brand || '' : '';
  $('#brandList').innerHTML = [...new Set(products.map((x) => x.brand).filter(Boolean))].map((b) => `<option value="${esc(b)}">`).join('');
  $('#price').value = p ? p.price : '';
  $('#oldPrice').value = p && p.oldPrice ? p.oldPrice : '';
  $('#stock').value = p && p.stock !== null && p.stock !== undefined ? p.stock : '';
  $('#cost').value = p && p.cost !== null && p.cost !== undefined ? p.cost : '';
  $('#sku').value = p ? p.sku || '' : '';
  $('#rating').value = p ? p.rating : '4.5';
  $('#desc').value = p ? p.desc : '';
  $('#isNew').checked = p ? p.isNew : true;
  $('#active').checked = p ? p.active : true;
  $$('input[name=tag]').forEach((c) => (c.checked = p ? p.tags.includes(c.value) : c.value === 'latest'));
  fShape = p && SHAPES[p.shape] ? p.shape : 'tote';
  fColor = p ? p.color : '#7B3F22';
  photos = p ? [p.img, ...(p.images || [])].filter(Boolean) : [];
  $('#formTitle').textContent = title || (p ? 'Edit bag' : 'Add a bag');
  $('#pMsg').textContent = ''; $('#imgLink').value = '';
  renderShapes(); renderSwatches(); renderPhotos(); updateDisc();
  openDrawer('#pDrawer');
  $('#pForm').scrollTop = 0;
}

function toJpeg(bmp, max, q) {
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Could not read that photo'))), 'image/jpeg', q));
}
async function postJpeg(path, blob) {
  const r = await fetch('/api/admin' + path, { method: 'POST', headers: { 'Content-Type': 'image/jpeg', Authorization: 'Bearer ' + token }, body: blob });
  if (r.status === 401) { logout(); throw new Error('Please log in again'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Upload failed');
  return d;
}
async function uploadFiles(files) {
  files = [...files].filter((f) => f.type.startsWith('image/')).slice(0, Math.max(0, 8 - photos.length - uploading));
  if (!files.length) { if (photos.length >= 8) toast('Up to 8 photos per bag', true); return; }
  uploading += files.length; renderPhotos();
  for (const f of files) {
    try {
      const bmp = await createImageBitmap(f);
      const [full, small] = await Promise.all([toJpeg(bmp, 1400, 0.85), toJpeg(bmp, 480, 0.8)]);
      const d = await postJpeg('/upload', full);
      await postJpeg('/upload/' + d.id + '/thumb', small).catch(() => {});
      photos.push(d.url);
    } catch (err) { toast(err.message || 'Could not upload that photo', true); }
    uploading--; renderPhotos();
  }
}
$('#file').addEventListener('change', (e) => { uploadFiles(e.target.files); e.target.value = ''; });
const drop = $('#drop');
['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop', (e) => uploadFiles(e.dataTransfer.files));
$('#addLink').addEventListener('click', () => {
  const u = $('#imgLink').value.trim();
  if (!/^(https?:\/\/|\/)/.test(u)) { toast('Paste a full link starting with https://', true); return; }
  if (photos.length >= 8) { toast('Up to 8 photos per bag', true); return; }
  photos.push(u); $('#imgLink').value = ''; renderPhotos();
});

$('#pForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = $('#pMsg'); msg.className = 'msg'; msg.textContent = '';
  if (uploading) { msg.textContent = 'Please wait — photos are still uploading.'; return; }
  if (!$('#name').value.trim()) { msg.textContent = 'Give the bag a name.'; $('#name').focus(); return; }
  if ($('#price').value === '') { msg.textContent = 'Enter a price.'; $('#price').focus(); return; }
  const id = $('#pid').value;
  const body = {
    name: $('#name').value, brand: $('#brand').value, price: Number($('#price').value),
    oldPrice: $('#oldPrice').value === '' ? null : Number($('#oldPrice').value),
    stock: $('#stock').value === '' ? null : Number($('#stock').value),
    cost: $('#cost').value === '' ? null : Number($('#cost').value), sku: $('#sku').value,
    rating: $('#rating').value, shape: fShape, color: fColor, img: photos[0] || '', images: photos.slice(1), desc: $('#desc').value,
    isNew: $('#isNew').checked, active: $('#active').checked, tags: $$('input[name=tag]:checked').map((c) => c.value),
  };
  const btn = $('#save'); btn.disabled = true; btn.textContent = 'Saving…';
  try {
    await api(id ? '/products/' + id : '/products', { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) });
    closeAll(); toast(id ? 'Bag updated' : 'Bag added to the shop');
    loadProducts(); loadStats(); moves = null;
  } catch (err) { msg.textContent = err.message; }
  btn.disabled = false; btn.textContent = 'Save bag';
});
async function toggleBag(id, active, box) {
  try {
    await api('/products/' + id, { method: 'PATCH', body: JSON.stringify({ active }) });
    const p = products.find((x) => x.id === id); if (p) p.active = active;
    renderProducts(); loadStats();
    toast(active ? 'Bag is now visible in the shop' : 'Bag hidden from the shop');
  } catch (err) { toast(err.message, true); if (box) box.checked = !active; }
}
async function deleteBag(id) {
  const p = products.find((x) => x.id === id); if (!p) return;
  if (!confirm('Delete "' + p.name + '" permanently?\n\nOld orders keep their own copy. To hide it instead, turn off its switch.')) return;
  try {
    await api('/products/' + id, { method: 'DELETE' });
    products = products.filter((x) => x.id !== id);
    renderProducts(); loadStats(); toast('Bag deleted');
  } catch (err) { toast(err.message, true); }
}

/* ---------- customers ---------- */
function customerList() {
  const map = new Map();
  orders.forEach((o) => {
    const key = digits(o.phone) || 'n:' + o.name.trim().toLowerCase();
    let c = map.get(key);
    if (!c) { c = { key, name: o.name, phone: o.phone, address: o.address, n: 0, spent: 0, last: o.createdAt }; map.set(key, c); }
    c.n += 1;
    if (o.status !== 'cancelled') c.spent += o.total;
    if (new Date(o.createdAt) > new Date(c.last)) { c.last = o.createdAt; c.name = o.name; c.address = o.address; }
  });
  const sorters = { spent: (a, b) => b.spent - a.spent, recent: (a, b) => new Date(b.last) - new Date(a.last), orders: (a, b) => b.n - a.n };
  return [...map.values()].sort(sorters[cSort] || sorters.spent);
}
function renderCustomers() {
  const q = cQuery.trim().toLowerCase();
  const list = customerList().filter((c) => !q || (c.name + ' ' + c.phone + ' ' + digits(c.phone)).toLowerCase().includes(q));
  $('#cList').innerHTML = list.length ? `<table class="table"><thead><tr><th>Customer</th><th class="c-o">Orders</th><th>Spent</th><th class="c-l">Last order</th><th></th></tr></thead><tbody>
    ${list.map((c) => `<tr><td><div class="cu"><span class="ava">${esc((c.name || '?').trim().charAt(0).toUpperCase())}</span>
        <div style="min-width:0"><b>${esc(c.name)}${c.n >= 3 ? '<span class="vip">Loyal</span>' : ''}</b><small>${esc(c.phone)}</small></div></div></td>
      <td class="c-o">${c.n}</td><td><b>${money(c.spent)}</b></td><td class="c-l muted">${fmtDate(c.last)}</td>
      <td class="c-a"><div class="btns" style="justify-content:flex-end"><button class="btn gh sm" type="button" data-cust="${esc(c.phone || c.name)}">${c.n} order${c.n > 1 ? 's' : ''}</button>
        ${c.phone ? `<a class="btn wa sm icon" href="https://wa.me/${waNumber(c.phone)}" target="_blank" rel="noopener" aria-label="WhatsApp ${esc(c.name)}">${icon(I.wa, 'width:16px;height:16px')}</a>` : ''}</div></td></tr>`).join('')}</tbody></table>`
    : '<p class="empty">No customers yet. They appear after their first order.</p>';
}
$('#cSearch').addEventListener('input', (e) => { cQuery = e.target.value; renderCustomers(); });
$('#cSort').addEventListener('change', (e) => { cSort = e.target.value; renderCustomers(); });

/* ---------- settings ---------- */
function fillSettings() {
  if (!settings) return;
  $('#sIn').value = settings.deliveryInside; $('#sOut').value = settings.deliveryOutside;
  $('#sInL').value = settings.insideLabel; $('#sOutL').value = settings.outsideLabel;
  $('#sFree').value = settings.freeOver; $('#sWa').value = settings.whatsapp; $('#sAnn').value = settings.announcement || ''; $('#sLow').value = settings.lowStock ?? 3;
}
$('#setForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const m = $('#setMsg'); m.className = 'msg'; m.textContent = '';
  try {
    settings = await api('/settings', { method: 'PUT', body: JSON.stringify({
      deliveryInside: $('#sIn').value, deliveryOutside: $('#sOut').value, insideLabel: $('#sInL').value, outsideLabel: $('#sOutL').value,
      freeOver: $('#sFree').value, whatsapp: $('#sWa').value, announcement: $('#sAnn').value, lowStock: $('#sLow').value }) });
    renderStock(); renderProducts(); loadStats();
    fillSettings(); m.className = 'msg ok'; m.textContent = 'Saved. The shop uses the new settings within a minute.';
  } catch (err) { m.textContent = err.message; }
});

/* ---------- drawers ---------- */
let lastFocus = null;
function openDrawer(sel) {
  lastFocus = document.activeElement;
  $(sel).classList.add('on'); $('#scrim').classList.add('on'); $('#scrim').style.zIndex = '';
  document.body.style.overflow = 'hidden';
  setTimeout(() => { const f = $(sel).querySelector('[data-close]'); if (f) f.focus({ preventScroll: true }); }, 50);
}
function closeAll() {
  if ($('#invModal').classList.contains('on') && $('#oDrawer').classList.contains('on')) {
    $('#invModal').classList.remove('on'); $('#scrim').style.zIndex = ''; return; // back to the order
  }
  $$('.drawer.on,.modal.on').forEach((d) => d.classList.remove('on'));
  $('#scrim').classList.remove('on'); $('#scrim').style.zIndex = '';
  document.body.style.overflow = '';
  if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
}
$('#scrim').addEventListener('click', closeAll);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#scrim').classList.contains('on')) closeAll(); });

/* ---------- one click handler for everything ---------- */
document.addEventListener('click', (e) => {
  const t = e.target;
  let el;
  if (t.closest('[data-logout]')) { logout(); return; }
  if (t.closest('[data-close]')) { closeAll(); return; }
  if ((el = t.closest('[data-view]'))) { setView(el.dataset.view); return; }
  if ((el = t.closest('[data-goview]'))) { if (el.dataset.pf) pFilter = el.dataset.pf; setView(el.dataset.goview); renderProducts(); return; }
  if ((el = t.closest('[data-gofilter]'))) { oFilter = el.dataset.gofilter; oQuery = ''; $('#oSearch').value = ''; setView('orders'); renderOrders(); return; }
  if ((el = t.closest('[data-ofilter]'))) { oFilter = el.dataset.ofilter; renderOrders(); return; }
  if ((el = t.closest('[data-pfilter]'))) { pFilter = el.dataset.pfilter; renderProducts(); return; }
  if ((el = t.closest('[data-days]'))) { chartDays = Number(el.dataset.days); renderDash(); return; }
  if ((el = t.closest('[data-openorder]'))) { openOrder(Number(el.dataset.openorder)); return; }
  if ((el = t.closest('[data-setstatus]'))) { setStatus(curOrder, el.dataset.setstatus); return; }
  if (t.closest('[data-savenote]')) { saveNote(); return; }
  if (t.closest('[data-delorder]')) { deleteOrder(curOrder); return; }
  if ((el = t.closest('[data-invoice]'))) { openInvoice(Number(el.dataset.invoice)); return; }
  if ((el = t.closest('[data-copy]'))) { navigator.clipboard.writeText(el.dataset.copy).then(() => toast('Address copied'), () => toast('Could not copy', true)); return; }
  if ((el = t.closest('[data-cust]'))) {
    oFilter = 'all'; oRange = 'all'; $('#oRange').value = 'all'; oQuery = digits(el.dataset.cust) || el.dataset.cust; $('#oSearch').value = el.dataset.cust; setView('orders'); renderOrders(); return;
  }
  if (t.closest('[data-newsale]')) { openSale(); return; }
  if ((el = t.closest('[data-narea]'))) { setSaleArea(el.dataset.narea, true); return; }
  if ((el = t.closest('[data-nadd]'))) { addSaleItem(Number(el.dataset.nadd)); return; }
  if ((el = t.closest('[data-nq]'))) { saleQty(Number(el.dataset.nq), Number(el.dataset.d)); return; }
  if ((el = t.closest('[data-nrm]'))) { sale.items = sale.items.filter((i) => i.id !== Number(el.dataset.nrm)); renderSale(); return; }
  if (t.closest('[data-addbag]')) { openForm(null); return; }
  if ((el = t.closest('[data-editbag]'))) { const p = products.find((x) => x.id === Number(el.dataset.editbag)); if (p) openForm(p); return; }
  if ((el = t.closest('[data-dup]'))) {
    const p = products.find((x) => x.id === Number(el.dataset.dup));
    if (p) openForm({ ...p, id: '', name: p.name + ' (copy)', active: false }, 'Copy of ' + p.name);
    return;
  }
  if ((el = t.closest('[data-del]'))) { deleteBag(Number(el.dataset.del)); return; }
  if ((el = t.closest('[data-sttab]'))) { stTab = el.dataset.sttab; if (stTab === 'list') movesFor = null; renderStock(); if (stTab === 'history') loadMoves(movesFor); return; }
  if ((el = t.closest('[data-stfilter]'))) { stFilter = el.dataset.stfilter; stTab = 'list'; renderStock(); return; }
  if ((el = t.closest('[data-gostock]'))) { stFilter = el.dataset.gostock; stTab = 'list'; setView('stock'); renderStock(); return; }
  if ((el = t.closest('[data-qs]'))) { quickStock(Number(el.dataset.qs), Number(el.dataset.d), el); return; }
  if ((el = t.closest('[data-stockedit]'))) { openStock(Number(el.dataset.stockedit), el.dataset.mode || 'add'); return; }
  if ((el = t.closest('[data-sthist]'))) { movesFor = Number(el.dataset.sthist) || null; stTab = 'history'; closeAll(); setView('stock'); renderStock(); loadMoves(movesFor); return; }
  if ((el = t.closest('[data-smode]'))) { sMode = el.dataset.smode; renderStockDrawer(); return; }
  if ((el = t.closest('[data-sq]'))) { const q = $('#sQty'); q.value = (Number(q.value) || 0) + Number(el.dataset.sq); updateStockPrev(); return; }
  if (t.closest('[data-untrack]')) { saveStock(true); return; }
  if ((el = t.closest('[data-rmphoto]'))) { photos.splice(Number(el.dataset.rmphoto), 1); renderPhotos(); return; }
  if ((el = t.closest('[data-mainphoto]'))) { const i = Number(el.dataset.mainphoto); photos.unshift(photos.splice(i, 1)[0]); renderPhotos(); return; }
  if ((el = t.closest('[data-color]'))) { fColor = el.dataset.color; renderSwatches(); return; }
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.status) setStatus(Number(t.dataset.status), t.value);
  else if (t.dataset.toggle) toggleBag(Number(t.dataset.toggle), t.checked, t);
  else if (t.name === 'shape') fShape = t.value;
  else if (t.id === 'color') { fColor = t.value; renderSwatches(); }
});


/* ---------- stock management ---------- */
const lowAt = () => (settings && Number.isInteger(Number(settings.lowStock)) ? Number(settings.lowStock) : 3);
const level = (p) => (p.stock === null || p.stock === undefined ? 'nt' : p.stock === 0 ? 'out' : p.stock <= lowAt() ? 'low' : 'ok');
const LV = { ok: 'In stock', low: 'Low stock', out: 'Sold out', nt: 'Not tracked' };
const REASON = {
  sale: 'Sold', cancel: 'Order cancelled', reorder: 'Order restored', restock: 'Restocked', return: 'Customer return',
  damaged: 'Damaged / lost', count: 'Stock count', gift: 'Gift / sample', other: 'Other', adjust: 'Adjusted',
  initial: 'Starting stock', untracked: 'Stopped counting',
};
const MODE_REASONS = { add: ['restock', 'return', 'count', 'other'], remove: ['damaged', 'gift', 'count', 'other'], set: ['count', 'other'] };
const thumbHtml = (p) => imgOrIcon(p.img, p.shape, p.color);

function renderStock() {
  if (!$('#vStock')) return;
  const tracked = products.filter((p) => p.stock !== null && p.stock !== undefined);
  const units = tracked.reduce((n, p) => n + p.stock, 0);
  const value = tracked.reduce((n, p) => n + p.stock * p.price, 0);
  const withCost = tracked.filter((p) => p.cost !== null && p.cost !== undefined);
  const costVal = withCost.reduce((n, p) => n + p.stock * p.cost, 0);
  const profit = withCost.reduce((n, p) => n + p.stock * (p.price - p.cost), 0);
  const attn = products.filter((p) => ['low', 'out'].includes(level(p))).length;
  $('#stStats').innerHTML = `
    <div class="card stat"><span class="ic b">${icon(I.box)}</span><div><small>Units in stock</small><b>${units}</b><span>${tracked.length} of ${products.length} bags counted</span></div></div>
    <div class="card stat"><span class="ic c">${icon(I.cash)}</span><div><small>Stock value</small><b>${money(value)}</b><span>At selling price</span></div></div>
    <div class="card stat"><span class="ic d">${icon(I.chart)}</span><div><small>Cost of stock</small><b>${withCost.length ? money(costVal) : '—'}</b><span>${withCost.length ? 'Profit if all sold: ' + money(profit) : 'Add cost prices to see profit'}</span></div></div>
    <button class="card stat ${attn ? 'alert' : ''}" type="button" data-stfilter="attn"><span class="ic a">${icon(I.bell)}</span><div><small>Needs attention</small><b>${attn}</b><span>Low (≤ ${lowAt()}) or sold out</span></div></button>`;
  $$('#stTabs button').forEach((b) => b.classList.toggle('on', b.dataset.sttab === stTab));
  $('#stSort').hidden = stTab !== 'list'; $('#stCsv').hidden = stTab !== 'list'; $('#stChips').hidden = stTab !== 'list';
  if (stTab === 'history') { renderMoves(); return; }

  const F = [['all', 'All'], ['attn', 'Needs attention'], ['ok', 'In stock'], ['low', 'Low'], ['out', 'Sold out'], ['nt', 'Not tracked']];
  const match = (k, p) => k === 'all' || (k === 'attn' ? ['low', 'out'].includes(level(p)) : level(p) === k);
  $('#stChips').innerHTML = F.map(([k, l]) => `<button class="chip ${stFilter === k ? 'on' : ''}" type="button" data-stfilter="${k}">${l}<em>${products.filter((p) => match(k, p)).length}</em></button>`).join('');
  const q = stQuery.trim().toLowerCase();
  const list = products.filter((p) => match(stFilter, p) && (!q || (p.name + ' ' + p.brand + ' ' + (p.sku || '')).toLowerCase().includes(q)));
  const sv = (p) => (p.stock === null || p.stock === undefined ? Infinity : p.stock);
  const sorters = {
    low: (a, b) => sv(a) - sv(b), high: (a, b) => (b.stock || 0) - (a.stock || 0), value: (a, b) => (b.stock || 0) * b.price - (a.stock || 0) * a.price,
    sold: (a, b) => b.sold - a.sold, name: (a, b) => a.name.localeCompare(b.name),
  };
  list.sort(sorters[stSort] || sorters.low);
  if (!list.length) { $('#stList').innerHTML = `<div class="card empty">${products.length ? 'Nothing here.' : 'Add bags first, then count their stock here.'}</div>`; return; }
  $('#stList').innerHTML = `<div class="shead"><span></span><span>Bag</span><span>Stock</span><span>Quick change</span><span style="text-align:right">Value</span><span></span></div><div class="srows">` +
    list.map((p) => {
      const lv = level(p), t = lv !== 'nt';
      return `<div class="srow">
        <div class="th" data-editbag="${p.id}" title="Edit bag">${thumbHtml(p)}</div>
        <div class="nm"><b>${esc(p.name)}</b><small>${esc([p.brand, p.sku, shapeOf(p.shape)[0]].filter(Boolean).join(' · '))}</small><small>${money(p.price)}${p.cost !== null && p.cost !== undefined ? ' · cost ' + money(p.cost) : ''} · ${p.sold} sold${p.active ? '' : ' · hidden'}</small></div>
        <div class="bottom">
          <div class="lv"><span class="lvl ${lv}">${t ? p.stock + ' · ' : ''}${LV[lv]}</span></div>
          <div>${t ? `<span class="qs"><button type="button" data-qs="${p.id}" data-d="-1" aria-label="One less" ${p.stock ? '' : 'disabled'}>−</button><b>${p.stock}</b><button type="button" data-qs="${p.id}" data-d="1" aria-label="One more">+</button></span>`
            : `<button class="btn gh sm" type="button" data-stockedit="${p.id}" data-mode="set">Start counting</button>`}</div>
          <div class="val">${t ? `<b>${money(p.stock * p.price)}</b>value` : '—'}</div>
          <div class="ra"><button class="btn sm" type="button" data-stockedit="${p.id}" data-mode="add">${icon(I.plus, 'width:16px;height:16px')}Restock</button>
            <button class="btn gh sm icon" type="button" data-sthist="${p.id}" aria-label="Stock history for ${esc(p.name)}" title="History">${icon(I.hist, 'width:16px;height:16px')}</button></div>
        </div></div>`;
    }).join('') + '</div>';
}
async function loadMoves(pid) {
  $('#stList').innerHTML = '<div class="card empty">Loading history…</div>';
  try { moves = await api('/stock/moves' + (pid ? '?product=' + pid : '')); movesFor = pid || null; renderStock(); }
  catch (e) { $('#stList').innerHTML = `<div class="card empty">${esc(e.message)}</div>`; }
}
function renderMoves() {
  if (!moves) { loadMoves(movesFor); return; }
  const q = stQuery.trim().toLowerCase();
  const list = moves.filter((m) => !q || (m.name + ' ' + (REASON[m.reason] || '') + ' ' + m.note).toLowerCase().includes(q));
  const p = movesFor && products.find((x) => x.id === movesFor);
  $('#stList').innerHTML = (movesFor ? `<button class="filterpill" type="button" data-sthist="0">${esc(p ? p.name : 'Bag #' + movesFor)}<span>${icon(I.x)}</span></button>` : '') +
    `<div class="card">${list.length ? `<div class="mvs">${list.map((m) => `<div class="mv">
      <span class="chg ${m.change > 0 ? 'pos' : m.change < 0 ? 'neg' : 'z'}">${m.change > 0 ? '+' : ''}${m.change}</span>
      <div style="min-width:0"><b>${esc(m.name)}</b><small><span class="rs">${esc(REASON[m.reason] || m.reason)}</span>${m.orderId ? `<button type="button" class="lnk" style="color:var(--brown);font-weight:600" data-openorder="${m.orderId}">Order #${m.orderId}</button>` : esc(m.note)}</small></div>
      <div class="af">${m.after === null ? 'not counted' : `<b>${m.after}</b> left`}<br>${fmtDate(m.createdAt)}</div></div>`).join('')}</div>`
    : '<p class="empty">No stock changes yet. Restocks, sales and corrections will be listed here.</p>'}</div>`;
}
async function quickStock(id, d, btn) {
  const p = products.find((x) => x.id === id); if (!p) return;
  if (btn) btn.disabled = true;
  try {
    const np = await api('/stock/' + id, { method: 'POST', body: JSON.stringify({ mode: d > 0 ? 'add' : 'remove', qty: 1, reason: 'count', note: 'Quick change' }) });
    Object.assign(p, np); moves = null; renderStock(); renderProducts(); saveCache();
  } catch (err) { toast(err.message, true); if (btn) btn.disabled = false; }
}
function openStock(id, mode) {
  sId = id; sMode = ['add', 'remove', 'set'].includes(mode) ? mode : 'add';
  $('#sDrawer').innerHTML = '';
  renderStockDrawer(); openDrawer('#sDrawer');
  setTimeout(() => { const q = $('#sQty'); if (q) q.focus({ preventScroll: true }); }, 80);
}
function renderStockDrawer() {
  const p = products.find((x) => x.id === sId); if (!p) return;
  const keep = $('#sQty') ? { q: $('#sQty').value, n: $('#sNote').value, c: $('#sCost') ? $('#sCost').value : '' } : { q: '', n: '', c: '' };
  const tracked = p.stock !== null && p.stock !== undefined;
  const reasons = MODE_REASONS[sMode];
  $('#sDrawer').innerHTML = `
    <div class="dh"><h2 id="sdT">Update stock</h2><button class="btn ln icon sm" type="button" data-close aria-label="Close">${icon(I.x)}</button></div>
    <form class="db" id="sForm" novalidate>
      <div class="phead"><div class="th">${thumbHtml(p)}</div><div style="min-width:0"><b>${esc(p.name)}</b><small>${esc([p.brand, p.sku].filter(Boolean).join(' · ') || shapeOf(p.shape)[0])} · <span class="lvl ${level(p)}">${tracked ? p.stock + ' in stock' : 'not counted yet'}</span></small></div></div>
      <div class="modes">${[['add', 'Add'], ['remove', 'Remove'], ['set', 'Set exact']].map(([k, l]) => `<button type="button" class="${sMode === k ? 'on' : ''}" data-smode="${k}">${l}</button>`).join('')}</div>
      <div class="fld"><label class="lb" for="sQty">${sMode === 'set' ? 'Exact number on the shelf' : sMode === 'add' ? 'How many to add' : 'How many to remove'}</label>
        <input class="inp" id="sQty" type="number" min="0" step="1" inputmode="numeric" value="${esc(keep.q)}" placeholder="0" style="font-size:20px;font-weight:700;height:52px">
        ${sMode !== 'set' ? `<div class="qchips">${[1, 5, 10, 20].map((n) => `<button type="button" data-sq="${n}">+${n}</button>`).join('')}</div>` : ''}</div>
      <div class="prev"><div><small>Now</small><b>${tracked ? p.stock : '—'}</b></div>${icon(I.arrow)}<div><small>After</small><b id="sAfter">—</b></div></div>
      <div class="fld"><label class="lb" for="sReason">Reason</label><select class="inp" id="sReason">${reasons.map((r) => `<option value="${r}">${REASON[r]}</option>`).join('')}</select></div>
      ${sMode === 'add' ? `<div class="fld"><label class="lb" for="sCost">Cost price per bag <small>(optional, updates the bag)</small></label><input class="inp" id="sCost" type="number" min="0" step="1" inputmode="numeric" value="${esc(keep.c || (p.cost ?? ''))}" placeholder="e.g. 1200"></div>` : ''}
      <div class="fld"><label class="lb" for="sNote">Note <small>(optional)</small></label><input class="inp" id="sNote" maxlength="200" value="${esc(keep.n)}" placeholder="Supplier, invoice no., reason…"></div>
      <p class="msg" id="sMsg" role="status"></p>
      <div class="btns">${tracked ? '<button class="btn ln sm" type="button" data-untrack>Stop counting this bag</button>' : ''}
        <button class="btn ln sm" type="button" data-sthist="${p.id}">${icon(I.hist, 'width:16px;height:16px')}History</button></div>
    </form>
    <div class="df"><button class="btn ln" type="button" data-close>Cancel</button><button class="btn" type="submit" form="sForm" id="sSave">Save</button></div>`;
  $('#sQty').addEventListener('input', updateStockPrev);
  updateStockPrev();
}
function updateStockPrev() {
  const p = products.find((x) => x.id === sId); if (!p || !$('#sAfter')) return;
  const q = $('#sQty').value === '' ? null : Number($('#sQty').value), cur = p.stock || 0;
  $('#sAfter').textContent = q === null || !Number.isInteger(q) || q < 0 ? '—' : sMode === 'set' ? q : sMode === 'add' ? cur + q : Math.max(0, cur - q);
}
async function saveStock(untrack) {
  const p = products.find((x) => x.id === sId); if (!p) return;
  const m = $('#sMsg'); m.textContent = '';
  if (untrack && !confirm(`Stop counting stock for "${p.name}"? It will always show as available.`)) return;
  const qty = Number($('#sQty').value);
  if (!untrack && ($('#sQty').value === '' || !Number.isInteger(qty) || qty < 0)) { m.textContent = 'Enter a whole number.'; $('#sQty').focus(); return; }
  if (!untrack && qty === 0 && sMode !== 'set') { m.textContent = 'Enter how many.'; $('#sQty').focus(); return; }
  const btn = $('#sSave'); btn.disabled = true;
  try {
    const np = await api('/stock/' + p.id, { method: 'POST', body: JSON.stringify({ mode: untrack ? 'untrack' : sMode, qty, reason: $('#sReason').value, note: $('#sNote').value, cost: $('#sCost') ? $('#sCost').value : undefined }) });
    Object.assign(p, np); moves = null;
    closeAll(); renderStock(); renderProducts(); loadStats(); saveCache();
    toast(untrack ? 'Stopped counting ' + p.name : `${p.name}: ${np.stock} in stock`);
  } catch (err) { m.textContent = err.message; }
  btn.disabled = false;
}
document.addEventListener('submit', (e) => {
  if (e.target.id === 'sForm') { e.preventDefault(); saveStock(false); }
  if (e.target.id === 'nForm') { e.preventDefault(); saveSale(); }
});
$('#stSearch').addEventListener('input', (e) => { stQuery = e.target.value; renderStock(); });
$('#stSort').addEventListener('change', (e) => { stSort = e.target.value; renderStock(); });
$('#stCsv').addEventListener('click', () => {
  const q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const rows = [['Bag', 'Brand', 'SKU', 'Style', 'Price', 'Cost', 'Stock', 'Value', 'Sold', 'Status', 'Visible']];
  products.forEach((p) => rows.push([p.name, p.brand, p.sku, shapeOf(p.shape)[0], p.price, p.cost ?? '', p.stock ?? '', p.stock != null ? p.stock * p.price : '', p.sold, LV[level(p)], p.active ? 'yes' : 'no']));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + rows.map((r) => r.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  a.download = 'zariah-stock-' + dhakaDate(Date.now()) + '.csv';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast(products.length + ' bags exported');
});

/* ---------- new sale (shop, WhatsApp, Facebook) ---------- */
let sale = null;
const saleSub = () => sale.items.reduce((n, i) => n + i.qty * i.price, 0);
const saleMax = (p) => (p.stock === null || p.stock === undefined ? 1000 : p.stock);
function saleFee() {
  if (sale.area === 'shop') return 0;
  const st = settings || { freeOver: 2500, deliveryInside: 70, deliveryOutside: 130 };
  return saleSub() >= st.freeOver ? 0 : sale.area === 'outside' ? st.deliveryOutside : st.deliveryInside;
}
function openSale() {
  sale = { items: [], area: 'shop', delTouched: false };
  const areas = [['shop', 'In shop'], ['inside', areaLabel('inside')], ['outside', areaLabel('outside')]];
  $('#nDrawer').innerHTML = `
    <div class="dh"><h2 id="ndT">New sale<small>Saves the sale, takes the stock and makes the invoice</small></h2>
      <button class="btn ln icon sm" type="button" data-close aria-label="Close">${icon(I.x)}</button></div>
    <form class="db" id="nForm" novalidate>
      <div class="sect"><h3>Where</h3>
        <div class="modes" id="nArea" style="margin:0">${areas.map(([k, l]) => `<button type="button" data-narea="${k}">${esc(l)}</button>`).join('')}</div></div>
      <div class="sect"><h3>Bags</h3>
        <label class="search" style="display:block"><span class="sr">Find a bag</span>${icon(I.search)}
          <input class="inp" id="nFind" type="search" placeholder="Search bag name, brand or SKU" autocomplete="off"></label>
        <div class="nres" id="nRes"></div>
        <div class="nlines" id="nItems"></div></div>
      <div class="sect"><h3>Customer</h3>
        <div class="row2">
          <div class="fld"><label class="lb" for="nPhone">Phone <small id="nPhoneHint">(optional)</small></label><input class="inp" id="nPhone" type="tel" inputmode="tel" maxlength="20" placeholder="01XXXXXXXXX" autocomplete="off"></div>
          <div class="fld"><label class="lb" for="nName">Name</label><input class="inp" id="nName" maxlength="80" placeholder="Walk-in customer" autocomplete="off"></div>
        </div>
        <div class="fld" style="margin:0"><label class="lb" for="nAddr">Address <small id="nAddrHint">(optional)</small></label><textarea class="inp" id="nAddr" rows="2" maxlength="250" placeholder="House, road, area, district" style="min-height:64px"></textarea></div>
        <div class="hint" id="nKnown"></div></div>
      <div class="sect"><h3>Payment</h3>
        <div class="row2">
          <div class="fld"><label class="lb" for="nPay">Paid by</label><select class="inp" id="nPay">${Object.entries(PAY).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></div>
          <div class="fld"><label class="lb" for="nStatus">Status</label><select class="inp" id="nStatus">${FLOW.map((k) => `<option value="${k}">${LABEL[k]}</option>`).join('')}</select></div>
          <div class="fld"><label class="lb" for="nDisc">Discount (৳)</label><input class="inp" id="nDisc" type="number" min="0" step="1" inputmode="numeric" placeholder="0"></div>
          <div class="fld" id="nDelF"><label class="lb" for="nDel">Delivery (৳)</label><input class="inp" id="nDel" type="number" min="0" step="1" inputmode="numeric"></div>
        </div>
        <div class="fld" style="margin:0"><label class="lb" for="nNote">Private note <small>(optional)</small></label><input class="inp" id="nNote" maxlength="500" placeholder="Courier, bKash TrxID, Facebook name…"></div>
        <div class="tots" id="nSum"></div></div>
      <p class="msg" id="nMsg" role="status"></p>
    </form>
    <div class="df"><button class="btn ln" type="button" data-close>Cancel</button>
      <button class="btn" type="submit" form="nForm" id="nSave">${icon(I.doc)}Save &amp; make invoice</button></div>`;
  setSaleArea('shop', true);
  renderSale();
  openDrawer('#nDrawer');
  setTimeout(() => { const f = $('#nFind'); if (f && matchMedia('(hover:hover)').matches) f.focus({ preventScroll: true }); }, 80);
}
function setSaleArea(k, resetPay) {
  sale.area = k;
  $$('#nArea button').forEach((b) => b.classList.toggle('on', b.dataset.narea === k));
  const ship = k !== 'shop';
  $('#nDelF').hidden = !ship;
  $('#nPhoneHint').textContent = ship ? '' : '(optional)';
  $('#nAddrHint').textContent = ship ? '' : '(optional)';
  $('#nName').placeholder = ship ? 'Customer name' : 'Walk-in customer';
  if (resetPay) { $('#nPay').value = ship ? 'cod' : 'cash'; $('#nStatus').value = ship ? 'confirmed' : 'delivered'; }
  if (!sale.delTouched) $('#nDel').value = saleFee();
  renderSaleSum();
}
function renderSaleRes() {
  const q = ($('#nFind').value || '').trim().toLowerCase();
  const inSale = new Set(sale.items.map((i) => i.id));
  const list = products.filter((p) => !inSale.has(p.id) && (q ? (p.name + ' ' + p.brand + ' ' + (p.sku || '')).toLowerCase().includes(q) : p.active && p.stock !== 0)).slice(0, q ? 8 : 5);
  $('#nRes').innerHTML = list.length ? list.map((p) => `<button type="button" data-nadd="${p.id}" ${p.stock === 0 ? 'disabled' : ''}>
      <span class="th">${thumbHtml(p)}</span><span style="min-width:0"><b>${esc(p.name)}</b><small>${esc([p.brand, p.sku].filter(Boolean).join(' · ') || shapeOf(p.shape)[0])}</small></span>
      <span class="p">${money(p.price)}<small class="muted">${p.stock === null || p.stock === undefined ? '' : p.stock ? p.stock + ' left' : 'Sold out'}</small></span></button>`).join('')
    : `<p class="hint" style="margin:4px 0 0">${q ? 'No bag matches “' + esc(q) + '”.' : products.length ? '' : 'Add bags first on the Bags page.'}</p>`;
}
function renderSale() {
  $('#nItems').innerHTML = sale.items.length ? sale.items.map((i) => {
    const p = products.find((x) => x.id === i.id) || { name: 'Bag', shape: 'tote' };
    return `<div class="nline"><span class="th">${thumbHtml(p)}</span>
      <div style="min-width:0"><b>${esc(p.name)}</b><small>${p.price !== i.price ? 'Shop price ' + money(p.price) : esc(p.brand || shapeOf(p.shape)[0])}</small></div>
      <button class="btn del sm icon" type="button" data-nrm="${i.id}" aria-label="Remove ${esc(p.name)}">${icon(I.trash, 'width:16px;height:16px')}</button>
      <div class="ctl"><span class="qs"><button type="button" data-nq="${i.id}" data-d="-1" aria-label="One less" ${i.qty > 1 ? '' : 'disabled'}>−</button><b>${i.qty}</b><button type="button" data-nq="${i.id}" data-d="1" aria-label="One more" ${i.qty < saleMax(p) ? '' : 'disabled'}>+</button></span>
        <span>×</span><input class="inp" type="number" min="0" step="1" inputmode="numeric" value="${i.price}" data-nprice="${i.id}" aria-label="Price for ${esc(p.name)}">
        <span class="lt" data-nlt="${i.id}">${money(i.qty * i.price)}</span></div></div>`;
  }).join('') : '<div class="nempty">Tap a bag above to add it to this sale.</div>';
  renderSaleRes(); renderSaleSum();
}
function addSaleItem(id) {
  const p = products.find((x) => x.id === id); if (!p || p.stock === 0) return;
  sale.items.push({ id, qty: 1, price: p.price });
  $('#nFind').value = '';
  renderSale();
}
function saleQty(id, d) {
  const i = sale.items.find((x) => x.id === id), p = products.find((x) => x.id === id); if (!i || !p) return;
  i.qty = Math.max(1, Math.min(saleMax(p), i.qty + d));
  renderSale();
}
function renderSaleSum() {
  if (!sale || !$('#nSum')) return;
  if (!sale.delTouched) $('#nDel').value = saleFee();
  const sub = saleSub(), disc = Number($('#nDisc').value) || 0, del = sale.area === 'shop' ? 0 : Number($('#nDel').value) || 0;
  $('#nSum').innerHTML = `<div><span>Subtotal (${sale.items.reduce((n, i) => n + i.qty, 0)} items)</span><span>${money(sub)}</span></div>
    ${disc ? `<div class="disc"><span>Discount</span><span>−${money(disc)}</span></div>` : ''}
    ${sale.area === 'shop' ? '' : `<div><span>Delivery</span><span>${del ? money(del) : 'Free'}</span></div>`}
    <div class="t"><span>Total</span><span>${money(sub - disc + del)}</span></div>`;
}
function fillKnown() {
  const d = digits($('#nPhone').value);
  const c = d.length >= 10 ? customerList().find((x) => digits(x.phone).slice(-10) === d.slice(-10)) : null;
  $('#nKnown').textContent = c ? `Returning customer · ${c.n} order${c.n > 1 ? 's' : ''} before` : '';
  if (c) { if (!$('#nName').value) $('#nName').value = c.name; if (!$('#nAddr').value) $('#nAddr').value = c.address || ''; }
}
async function saveSale() {
  const m = $('#nMsg'); m.textContent = '';
  const ship = sale.area !== 'shop';
  const v = (s) => $(s).value.trim();
  const fail = (msg, sel) => { m.textContent = msg; if (sel) $(sel).focus(); };
  if (!sale.items.length) return fail('Add at least one bag.', '#nFind');
  if (sale.items.some((i) => !Number.isInteger(i.price) || i.price < 0)) return fail('Every price must be a whole number.');
  if (ship && !v('#nName')) return fail('Enter the customer name.', '#nName');
  if (ship && !v('#nPhone')) return fail('Enter a phone number for delivery.', '#nPhone');
  if (ship && !v('#nAddr')) return fail('Enter the delivery address.', '#nAddr');
  const disc = $('#nDisc').value === '' ? 0 : Number($('#nDisc').value);
  if (!Number.isInteger(disc) || disc < 0) return fail('Discount must be a whole number.', '#nDisc');
  if (disc > saleSub()) return fail('Discount is bigger than the bags total.', '#nDisc');
  const btn = $('#nSave'); btn.disabled = true;
  try {
    const o = await api('/orders', { method: 'POST', body: JSON.stringify({
      area: sale.area, name: v('#nName'), phone: v('#nPhone'), address: v('#nAddr'), payment: $('#nPay').value, status: $('#nStatus').value,
      discount: disc, delivery: ship ? $('#nDel').value : 0, note: v('#nNote'), items: sale.items.map((i) => ({ id: i.id, qty: i.qty, price: i.price })) }) });
    orders.unshift(o);
    lastNew = orders.filter((x) => x.status === 'new').length;
    renderOrders(); renderMenu(); renderCustomers(); renderDash(); loadStats(); loadProducts(); moves = null; saveCache();
    sale = null; closeAll();
    openOrder(o.id); openInvoice(o.id);
    toast('Sale #' + o.id + ' saved');
  } catch (err) { m.textContent = err.message; btn.disabled = false; }
}
document.addEventListener('input', (e) => {
  const t = e.target;
  if (!sale) return;
  if (t.id === 'nFind') renderSaleRes();
  else if (t.id === 'nPhone') fillKnown();
  else if (t.id === 'nDisc') renderSaleSum();
  else if (t.id === 'nDel') { sale.delTouched = true; renderSaleSum(); }
  else if (t.dataset.nprice) {
    const i = sale.items.find((x) => x.id === Number(t.dataset.nprice)); if (!i) return;
    i.price = t.value === '' ? NaN : Number(t.value);
    const lt = $(`[data-nlt="${i.id}"]`); if (lt) lt.textContent = Number.isFinite(i.price) ? money(i.qty * i.price) : '—';
    renderSaleSum();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'nFind') { e.preventDefault(); const b = $('#nRes button:not([disabled])'); if (b) addSaleItem(Number(b.dataset.nadd)); }
});

show(!!token);
