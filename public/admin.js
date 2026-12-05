const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => '৳' + Number(n || 0).toLocaleString('en-US');
const fmtDate = (d) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const STATUS = ['new', 'confirmed', 'delivered', 'cancelled'];
const LABEL = { new: 'New', confirmed: 'Confirmed', delivered: 'Delivered', cancelled: 'Cancelled' };

let token = sessionStorage.getItem('zs_token') || '';
let products = [], orders = [], stats = null;
let view = 'dash', oFilter = 'all', oQuery = '', pQuery = '', pFilter = 'all', cQuery = '';
let poll = null, lastNew = null;

/* ---------- helpers ---------- */
let tt;
function toast(msg, bad) {
  const t = $('#toast');
  t.textContent = msg; t.className = 'toast on' + (bad ? ' bad' : '');
  clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2600);
}
async function api(path, opt = {}) {
  const r = await fetch('/api/admin' + path, {
    ...opt,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
  });
  if (r.status === 401) { logout(); throw new Error('Please log in again'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Something went wrong');
  return d;
}
const imgUrl = (u) => {
  u = String(u || '').trim();
  if (!u) return '';
  return /^(https?:)?\/\//.test(u) || u.startsWith('/') ? u : '/' + u;
};
const digits = (s) => String(s || '').replace(/\D/g, '');
function waNumber(phone) {
  let d = digits(phone);
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = '88' + d;
  return d;
}

/* ---------- login / session ---------- */
function show(loggedIn) {
  $('#login').hidden = loggedIn;
  $('#app').hidden = !loggedIn;
  $('#links').hidden = !loggedIn;
  clearInterval(poll);
  if (loggedIn) {
    setView(view);
    loadAll();
    poll = setInterval(() => { if (document.visibilityState === 'visible') refreshQuiet(); }, 60000);
  }
}
function logout() { token = ''; sessionStorage.removeItem('zs_token'); lastNew = null; show(false); }

$('#login').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('#loginMsg').textContent = '';
  try {
    const r = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: $('#pw').value }),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || 'Login failed');
    token = d.token;
    sessionStorage.setItem('zs_token', token);
    $('#pw').value = '';
    show(true);
  } catch (err) { $('#loginMsg').textContent = err.message; }
});
$('#logout').addEventListener('click', logout);
$('#refresh').addEventListener('click', async () => { await loadAll(); toast('Refreshed'); });

/* ---------- loading ---------- */
async function loadProducts() {
  try { products = await api('/products'); renderProducts(); renderDash(); }
  catch (e) { $('#pList').innerHTML = `<p class="empty">${esc(e.message)}</p>`; }
}
async function loadOrders() {
  try {
    orders = await api('/orders');
    const n = orders.filter((o) => o.status === 'new').length;
    if (lastNew !== null && n > lastNew) toast('New order received');
    lastNew = n;
    renderOrders(); renderCustomers(); renderBadges(); renderDash();
  } catch (e) { $('#oList').innerHTML = `<p class="empty">${esc(e.message)}</p>`; }
}
async function loadStats() {
  try { stats = await api('/stats'); renderDash(); }
  catch (e) { $('#dash').innerHTML = `<p class="empty">${esc(e.message)}</p>`; }
}
function loadAll() { return Promise.all([loadProducts(), loadOrders(), loadStats()]); }
function refreshQuiet() { loadOrders(); loadStats(); }

/* ---------- tabs ---------- */
function setView(v) {
  view = v;
  const map = { dash: '#vDash', orders: '#vOrders', products: '#vProducts', customers: '#vCust' };
  Object.entries(map).forEach(([k, sel]) => { $(sel).hidden = k !== v; });
  $$('.tab').forEach((b) => {
    const on = b.dataset.view === v;
    b.setAttribute('aria-selected', on);
    b.classList.toggle('ghost', !on);
  });
  if (v === 'dash') loadStats();
  window.scrollTo({ top: 0 });
}
function renderBadges() {
  const n = orders.filter((o) => o.status === 'new').length;
  const p = $('#newPill'); p.textContent = n; p.hidden = !n;
}

/* ---------- dashboard ---------- */
function renderDash() {
  const box = $('#dash');
  if (!stats) { box.innerHTML = '<p class="empty">Loading…</p>'; return; }
  const b = stats.byStatus || {};
  const c = (k) => (b[k] ? b[k].c : 0), s = (k) => (b[k] ? b[k].s : 0);
  const revenue = s('new') + s('confirmed') + s('delivered');
  const total = STATUS.reduce((n, k) => n + c(k), 0);
  const pr = stats.products || { active: 0, hidden: 0 };

  const keys = [];
  for (let i = 6; i >= 0; i--) keys.push(new Date(Date.now() - i * 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' }));
  const byDay = Object.fromEntries((stats.days || []).map((d) => [d.d, d]));
  const vals = keys.map((k) => (byDay[k] ? byDay[k].s : 0));
  const max = Math.max(1, ...vals);
  const bars = keys.map((k, i) => {
    const d = byDay[k] || { c: 0, s: 0 };
    const h = d.s ? Math.max(6, Math.round((d.s / max) * 100)) : 0;
    const lab = new Date(k + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short' });
    return `<div class="col" title="${esc(k)}: ${d.c} orders, ${money(d.s)}">
      <i>${d.c || ''}</i><div class="bar ${d.s ? '' : 'zero'}" style="height:${h || 3}%"></div><small>${lab}</small></div>`;
  }).join('');

  const topMax = Math.max(1, ...(stats.top || []).map((t) => t.qty));
  const top = (stats.top || []).length
    ? `<div class="rank">${stats.top.map((t) => `
        <div class="rk"><span>${esc(t.name)}</span><b>${t.qty} sold</b><div class="tr"><i style="width:${Math.round((t.qty / topMax) * 100)}%"></i></div></div>`).join('')}</div>`
    : '<p class="empty">Sales will show up here after your first order.</p>';

  const recent = orders.slice(0, 5).map((o) => `
    <div class="item" style="padding:9px 0">
      <div class="nm"><b>#${o.id} ${esc(o.name)}</b><small>${fmtDate(o.createdAt)} &middot; ${money(o.total)}</small></div>
      <span class="bd ${o.status}">${LABEL[o.status]}</span>
      <button class="ghost sm" data-openorder="${o.id}">Open</button>
    </div>`).join('') || '<p class="empty">No orders yet.</p>';

  box.innerHTML = `
    <div class="stats">
      <button class="stat ${c('new') ? 'alert' : ''}" data-gofilter="new"><small>New orders</small><b>${c('new')}</b><span>${c('new') ? 'Waiting for you to confirm' : 'Nothing waiting'}</span></button>
      <div class="stat"><small>Today</small><b>${stats.today.c}</b><span>${money(stats.today.s)} in orders</span></div>
      <div class="stat"><small>Revenue</small><b>${money(revenue)}</b><span>${total - c('cancelled')} orders, cancelled excluded</span></div>
      <div class="stat"><small>Delivered</small><b>${money(s('delivered'))}</b><span>${c('delivered')} orders</span></div>
    </div>
    <div class="stats">
      <button class="stat" data-gofilter="confirmed"><small>Confirmed</small><b>${c('confirmed')}</b><span>Ready to deliver</span></button>
      <button class="stat" data-gofilter="cancelled"><small>Cancelled</small><b>${c('cancelled')}</b><span>${money(s('cancelled'))}</span></button>
      <button class="stat" data-goview="products"><small>Bags in shop</small><b>${pr.active}</b><span>${pr.hidden} hidden</span></button>
      <button class="stat" data-goview="customers"><small>Customers</small><b>${customerList().length}</b><span>Unique phone numbers</span></button>
    </div>
    <div class="two">
      <div class="box"><h3>Last 7 days (revenue)</h3><div class="chart">${bars}</div></div>
      <div class="box"><h3>Best sellers</h3>${top}</div>
    </div>
    <div class="box"><h3>Recent orders</h3>${recent}</div>`;
}

/* ---------- orders ---------- */
function orderHay(o) {
  return ('#' + o.id + ' ' + o.name + ' ' + o.phone + ' ' + digits(o.phone) + ' ' + o.address + ' ' + o.note + ' ' +
    o.items.map((i) => i.name).join(' ')).toLowerCase();
}
function renderOrders() {
  const q = oQuery.trim().toLowerCase();
  const counts = { all: orders.length };
  STATUS.forEach((k) => { counts[k] = orders.filter((o) => o.status === k).length; });
  $('#oChips').innerHTML = ['all', ...STATUS].map((k) =>
    `<button class="chip ${oFilter === k ? 'on' : ''}" data-ofilter="${k}">${k === 'all' ? 'All' : LABEL[k]}<em>${counts[k]}</em></button>`).join('');

  const list = orders.filter((o) => (oFilter === 'all' || o.status === oFilter) && (!q || orderHay(o).includes(q)));
  if (!list.length) {
    $('#oList').innerHTML = `<div class="box empty">${orders.length ? 'No orders match your search.' : 'No orders yet. They will appear here when customers check out.'}</div>`;
    return;
  }
  $('#oList').innerHTML = list.map((o) => {
    const next = o.status === 'new' ? ['confirmed', 'Confirm order'] : o.status === 'confirmed' ? ['delivered', 'Mark delivered'] : null;
    return `
    <article class="ord ${o.status}" id="ord${o.id}">
      <div class="oh">
        <div><b>#${o.id} &middot; ${esc(o.name)}</b><small>${fmtDate(o.createdAt)}</small></div>
        <div><div class="tot">${money(o.total)}</div><span class="bd ${o.status}">${LABEL[o.status]}</span></div>
      </div>
      <div class="ct">
        <a class="btn" href="tel:${esc(o.phone)}">Call ${esc(o.phone)}</a>
        <a class="btn" href="https://wa.me/${waNumber(o.phone)}" target="_blank" rel="noopener">WhatsApp</a>
      </div>
      <div class="addr">${esc(o.address)}</div>
      <ul>${o.items.map((i) => `<li>${esc(i.qty)} &times; ${esc(i.name)} <span class="muted">(${money(i.price)})</span></li>`).join('')}</ul>
      <div class="of">
        ${next ? `<button class="sm" data-next="${o.id}" data-to="${next[0]}">${next[1]}</button>` : ''}
        <select data-status="${o.id}" aria-label="Status of order ${o.id}">${STATUS.map((s) => `<option value="${s}" ${s === o.status ? 'selected' : ''}>${LABEL[s]}</option>`).join('')}</select>
        <span class="sp"></span>
        <button class="ghost sm" data-print="${o.id}">Print slip</button>
        <button class="del sm" data-delorder="${o.id}">Delete</button>
      </div>
      <div class="note"><textarea data-note="${o.id}" placeholder="Private note (courier, payment, delivery time…)" aria-label="Note for order ${o.id}" maxlength="500">${esc(o.note)}</textarea></div>
    </article>`;
  }).join('');
}

async function setStatus(id, status) {
  try {
    await api('/orders/' + id, { method: 'PATCH', body: JSON.stringify({ status }) });
    const o = orders.find((x) => x.id === id); if (o) o.status = status;
    lastNew = orders.filter((x) => x.status === 'new').length;
    renderOrders(); renderBadges(); renderCustomers(); loadStats();
    toast('Order #' + id + ' is now ' + LABEL[status].toLowerCase());
  } catch (err) { toast(err.message, true); loadOrders(); }
}
async function saveNote(id, note) {
  try {
    await api('/orders/' + id, { method: 'PATCH', body: JSON.stringify({ note }) });
    const o = orders.find((x) => x.id === id); if (o) o.note = note;
    toast('Note saved');
  } catch (err) { toast(err.message, true); }
}
async function deleteOrder(id) {
  if (!confirm('Delete order #' + id + ' permanently? This cannot be undone. To keep a record, set it to Cancelled instead.')) return;
  try {
    await api('/orders/' + id, { method: 'DELETE' });
    orders = orders.filter((o) => o.id !== id);
    lastNew = orders.filter((x) => x.status === 'new').length;
    renderOrders(); renderBadges(); renderCustomers(); loadStats();
    toast('Order #' + id + ' deleted');
  } catch (err) { toast(err.message, true); }
}
function printSlip(o) {
  const w = window.open('', '_blank', 'width=460,height=680');
  if (!w) { toast('Allow pop-ups to print the slip', true); return; }
  w.document.write(`<!doctype html><meta charset="utf-8"><title>Order #${o.id}</title>
  <style>body{font:14px/1.5 system-ui,sans-serif;padding:22px;color:#111}h1{font-size:18px;margin:0 0 4px}hr{border:0;border-top:1px dashed #888;margin:12px 0}li{margin:4px 0}.t{font-size:18px;font-weight:700;text-align:right}</style>
  <h1>Zariah Studio</h1><div>Order #${o.id} &middot; ${esc(fmtDate(o.createdAt))}</div><hr>
  <div><b>${esc(o.name)}</b><br>${esc(o.phone)}<br>${esc(o.address)}</div><hr>
  <ul>${o.items.map((i) => `<li>${esc(i.qty)} &times; ${esc(i.name)} &mdash; ${money(i.price * i.qty)}</li>`).join('')}</ul><hr>
  <div class="t">Total ${money(o.total)}</div>${o.note ? `<hr><div>Note: ${esc(o.note)}</div>` : ''}`);
  w.document.close(); w.focus(); setTimeout(() => w.print(), 250);
}
function exportCsv() {
  const q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const rows = [['Order', 'Date', 'Name', 'Phone', 'Address', 'Items', 'Total', 'Status', 'Note']];
  const search = oQuery.trim().toLowerCase();
  orders.filter((o) => (oFilter === 'all' || o.status === oFilter) && (!search || orderHay(o).includes(search)))
    .forEach((o) => rows.push([o.id, new Date(o.createdAt).toISOString(), o.name, o.phone, o.address,
      o.items.map((i) => i.qty + ' x ' + i.name).join('; '), o.total, o.status, o.note]));
  if (rows.length === 1) { toast('No orders to export', true); return; }
  const csv = '\ufeff' + rows.map((r) => r.map(q).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'zariah-orders-' + new Date().toISOString().slice(0, 10) + '.csv';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast(rows.length - 1 + ' orders exported');
}
$('#csv').addEventListener('click', exportCsv);
$('#oSearch').addEventListener('input', (e) => { oQuery = e.target.value; renderOrders(); });

/* ---------- bags ---------- */
function renderProducts() {
  const q = pQuery.trim().toLowerCase();
  const list = products.filter((p) =>
    (pFilter === 'all' || (pFilter === 'visible' ? p.active : !p.active)) &&
    (!q || (p.name + ' ' + (p.brand || '') + ' ' + p.desc + ' ' + p.tags.join(' ')).toLowerCase().includes(q)));
  if (!list.length) {
    $('#pList').innerHTML = `<p class="empty">${products.length ? 'No bags match.' : 'No bags yet. Click "Add a bag" to create your first one.'}</p>`;
    return;
  }
  $('#pList').innerHTML = list.map((p) => {
    const src = imgUrl(p.img);
    return `
    <div class="item ${p.active ? '' : 'off'}">
      <div class="th" style="background:${esc(p.color)}">${src ? `<img src="${esc(src)}" alt="" loading="lazy" onerror="this.remove()">` : ''}</div>
      <div class="nm"><b>${esc(p.name)}</b>
        <small>${p.brand ? esc(p.brand) + ' &middot; ' : ''}${money(p.price)} &middot; ${esc(p.shape)} &middot; ${esc(p.tags.join(', '))}${p.isNew ? ' &middot; New' : ''}${p.active ? '' : ' &middot; Hidden'}</small></div>
      <div class="acts">
        <label class="sw" title="${p.active ? 'Visible in shop' : 'Hidden from shop'}"><input type="checkbox" data-toggle="${p.id}" ${p.active ? 'checked' : ''} aria-label="Visible in shop: ${esc(p.name)}"><i></i></label>
        <button class="ghost sm" data-edit="${p.id}">Edit</button>
        <button class="ghost sm" data-dup="${p.id}">Duplicate</button>
        <button class="del sm" data-del="${p.id}" aria-label="Delete ${esc(p.name)}">Delete</button>
      </div>
    </div>`;
  }).join('');
}
$('#pSearch').addEventListener('input', (e) => { pQuery = e.target.value; renderProducts(); });
$('#pFilter').addEventListener('change', (e) => { pFilter = e.target.value; renderProducts(); });

function preview(u) {
  const i = $('#prev');
  const ok = /^(https?:|\/)/.test(u || '');
  i.hidden = !ok;
  if (ok) i.src = u;
}
function openForm(p, title) {
  $('#pForm').hidden = false;
  $('#pid').value = p ? p.id : '';
  $('#name').value = p ? p.name : '';
  $('#brand').value = p ? (p.brand || '') : '';
  $('#brandList').innerHTML = [...new Set(products.map((x) => x.brand).filter(Boolean))].map((b) => `<option value="${esc(b)}">`).join('');
  $('#price').value = p ? p.price : '';
  $('#rating').value = p ? p.rating : '4.5';
  $('#shape').value = p ? p.shape : 'satchel';
  $('#color').value = p ? p.color : '#2F6FA8';
  $('#img').value = p ? p.img : '';
  $('#desc').value = p ? p.desc : '';
  $('#isNew').checked = p ? p.isNew : false;
  $('#active').checked = p ? p.active : true;
  $$('input[name=tag]').forEach((c) => (c.checked = p ? p.tags.includes(c.value) : c.value === 'latest'));
  $('#formTitle').textContent = title || (p ? 'Edit: ' + p.name : 'Add a bag');
  $('#pMsg').textContent = '';
  preview(p ? p.img : '');
  $('#pForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
  $('#name').focus({ preventScroll: true });
}
function closeForm() { $('#pForm').hidden = true; $('#pid').value = ''; preview(''); }
$('#addBag').addEventListener('click', () => openForm(null));
$('#cancel').addEventListener('click', closeForm);
$('#img').addEventListener('input', (e) => preview(e.target.value));

async function toJpeg(file, max = 1200) {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s);
  c.height = Math.round(bmp.height * s);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok, no) =>
    c.toBlob((b) => (b ? ok(b) : no(new Error('Could not read that photo'))), 'image/jpeg', 0.85));
}
$('#file').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  const msg = $('#pMsg');
  msg.className = 'msg'; msg.textContent = 'Uploading…';
  try {
    const blob = await toJpeg(f);
    const r = await fetch('/api/admin/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'image/jpeg', Authorization: 'Bearer ' + token },
      body: blob,
    });
    if (r.status === 401) { logout(); throw new Error('Please log in again'); }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || 'Upload failed');
    $('#img').value = d.url; preview(d.url);
    msg.className = 'msg ok'; msg.textContent = 'Photo uploaded. Now click Save bag.';
  } catch (err) { msg.textContent = err.message; }
  e.target.value = '';
});

$('#pForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = $('#pMsg'); msg.className = 'msg'; msg.textContent = '';
  const id = $('#pid').value;
  const body = {
    name: $('#name').value, brand: $('#brand').value, price: Number($('#price').value), rating: $('#rating').value,
    shape: $('#shape').value, color: $('#color').value, img: $('#img').value, desc: $('#desc').value,
    isNew: $('#isNew').checked, active: $('#active').checked,
    tags: $$('input[name=tag]:checked').map((c) => c.value),
  };
  const btn = $('#save'); btn.disabled = true;
  try {
    await api(id ? '/products/' + id : '/products', { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) });
    closeForm();
    toast(id ? 'Bag updated' : 'Bag added');
    loadProducts(); loadStats();
  } catch (err) { msg.textContent = err.message; }
  btn.disabled = false;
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
  if (!confirm('Delete "' + p.name + '" permanently? Old orders keep their own copy. To hide it instead, turn off the switch.')) return;
  try {
    await api('/products/' + id, { method: 'DELETE' });
    products = products.filter((x) => x.id !== id);
    renderProducts(); loadStats();
    toast('Bag deleted');
  } catch (err) { toast(err.message, true); }
}

/* ---------- customers ---------- */
function customerList() {
  const map = new Map();
  orders.forEach((o) => {
    const key = digits(o.phone) || o.phone;
    let c = map.get(key);
    if (!c) { c = { key, name: o.name, phone: o.phone, n: 0, spent: 0, last: o.createdAt }; map.set(key, c); }
    c.n += 1;
    if (o.status !== 'cancelled') c.spent += o.total;
    if (new Date(o.createdAt) > new Date(c.last)) { c.last = o.createdAt; c.name = o.name; }
  });
  return [...map.values()].sort((a, b) => b.spent - a.spent);
}
function renderCustomers() {
  const q = cQuery.trim().toLowerCase();
  const list = customerList().filter((c) => !q || (c.name + ' ' + c.phone + ' ' + digits(c.phone)).toLowerCase().includes(q));
  $('#cList').innerHTML = list.length ? list.map((c) => `
    <div class="cust">
      <div class="av">${esc((c.name || '?').trim().charAt(0).toUpperCase())}</div>
      <div class="nm"><b>${esc(c.name)}</b><small>${esc(c.phone)} &middot; ${c.n} order${c.n > 1 ? 's' : ''} &middot; last ${fmtDate(c.last)}</small></div>
      <b>${money(c.spent)}</b>
      <button class="ghost sm" data-cust="${esc(c.phone)}">Orders</button>
    </div>`).join('') : '<p class="empty">No customers yet. They appear after their first order.</p>';
}
$('#cSearch').addEventListener('input', (e) => { cQuery = e.target.value; renderCustomers(); });

/* ---------- one click handler for everything ---------- */
document.addEventListener('click', (e) => {
  const t = e.target;
  let el;
  if ((el = t.closest('[data-view]'))) { setView(el.dataset.view); return; }
  if ((el = t.closest('[data-goview]'))) { setView(el.dataset.goview); return; }
  if ((el = t.closest('[data-gofilter]'))) { oFilter = el.dataset.gofilter; oQuery = ''; $('#oSearch').value = ''; setView('orders'); renderOrders(); return; }
  if ((el = t.closest('[data-ofilter]'))) { oFilter = el.dataset.ofilter; renderOrders(); return; }
  if ((el = t.closest('[data-openorder]'))) {
    oFilter = 'all'; oQuery = '#' + el.dataset.openorder; $('#oSearch').value = oQuery; setView('orders'); renderOrders(); return;
  }
  if ((el = t.closest('[data-next]'))) { setStatus(Number(el.dataset.next), el.dataset.to); return; }
  if ((el = t.closest('[data-print]'))) { const o = orders.find((x) => x.id === Number(el.dataset.print)); if (o) printSlip(o); return; }
  if ((el = t.closest('[data-delorder]'))) { deleteOrder(Number(el.dataset.delorder)); return; }
  if ((el = t.closest('[data-cust]'))) {
    oFilter = 'all'; oQuery = digits(el.dataset.cust); $('#oSearch').value = el.dataset.cust; setView('orders'); renderOrders(); return;
  }
  if ((el = t.closest('[data-edit]'))) { const p = products.find((x) => x.id === Number(el.dataset.edit)); if (p) openForm(p); return; }
  if ((el = t.closest('[data-dup]'))) {
    const p = products.find((x) => x.id === Number(el.dataset.dup));
    if (p) openForm({ ...p, id: '', name: p.name + ' (copy)' }, 'Add a bag (copy of ' + p.name + ')');
    return;
  }
  if ((el = t.closest('[data-del]'))) { deleteBag(Number(el.dataset.del)); return; }
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.status) setStatus(Number(t.dataset.status), t.value);
  else if (t.dataset.note) saveNote(Number(t.dataset.note), t.value);
  else if (t.dataset.toggle) toggleBag(Number(t.dataset.toggle), t.checked, t);
});

show(!!token);
