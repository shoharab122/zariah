const express = require('express');
const { Router } = express;
const { Pool } = require('pg');
const crypto = require('crypto');

const { DATABASE_URL, ADMIN_PASSWORD, ADMIN_SECRET } = process.env;
if (!DATABASE_URL || !ADMIN_PASSWORD || !ADMIN_SECRET) {
  throw new Error('Set DATABASE_URL, ADMIN_PASSWORD and ADMIN_SECRET in your .env file');
}

/* SSL is configured below, so drop sslmode from the URL (this removes the pg "SECURITY WARNING" in the log). */
function cleanUrl(u) {
  try {
    const url = new URL(u);
    ['sslmode', 'uselibpqcompat'].forEach((k) => url.searchParams.delete(k));
    return url.toString();
  } catch { return u; }
}
const isLocal = /localhost|127\.0\.0\.1/.test(DATABASE_URL);
const pool = new Pool({
  connectionString: cleanUrl(DATABASE_URL),
  ssl: isLocal ? false : { rejectUnauthorized: false },
  max: 5,
  idleTimeoutMillis: 30000,
});
const router = Router();
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

/* ---------- constants ---------- */
const TAGS = ['latest', 'trending', 'popular', 'bestseller'];
const SHAPES = ['tote', 'shoulder', 'crossbody', 'satchel', 'tophandle', 'hobo', 'bucket', 'clutch',
  'baguette', 'backpack', 'belt', 'mini', 'messenger', 'wallet', 'travel', 'laptop'];
const STATUSES = ['new', 'confirmed', 'shipped', 'delivered', 'cancelled'];
const DEFAULT_SETTINGS = {
  deliveryInside: 70,
  deliveryOutside: 130,
  insideLabel: 'Inside Chattogram',
  outsideLabel: 'Outside Chattogram',
  freeOver: 2500,
  whatsapp: '8801601299900',
  announcement: 'Cash on delivery all over Bangladesh',
  lowStock: 3,
};

/* ---------- database setup ---------- */
async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      price INTEGER NOT NULL CHECK (price >= 0),
      color TEXT NOT NULL DEFAULT '#7B3F22',
      shape TEXT NOT NULL DEFAULT 'tote',
      tags TEXT[] NOT NULL DEFAULT '{latest}',
      is_new BOOLEAN NOT NULL DEFAULT FALSE,
      rating TEXT NOT NULL DEFAULT '4.5',
      description TEXT NOT NULL DEFAULT '',
      img TEXT NOT NULL DEFAULT '',
      active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY,
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      address TEXT NOT NULL,
      items JSONB NOT NULL,
      total INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS images (
      id SERIAL PRIMARY KEY,
      mime TEXT NOT NULL,
      data BYTEA NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value JSONB NOT NULL
    );
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS note TEXT NOT NULL DEFAULT '';
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_note TEXT NOT NULL DEFAULT '';
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS area TEXT NOT NULL DEFAULT '';
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS subtotal INTEGER;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment TEXT NOT NULL DEFAULT 'cod';
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'web';
    ALTER TABLE products ADD COLUMN IF NOT EXISTS brand TEXT NOT NULL DEFAULT '';
    ALTER TABLE products ADD COLUMN IF NOT EXISTS old_price INTEGER;
    ALTER TABLE products ADD COLUMN IF NOT EXISTS stock INTEGER;
    ALTER TABLE products ADD COLUMN IF NOT EXISTS images TEXT[] NOT NULL DEFAULT '{}';
    ALTER TABLE images ADD COLUMN IF NOT EXISTS thumb BYTEA;
    ALTER TABLE products ADD COLUMN IF NOT EXISTS sku TEXT NOT NULL DEFAULT '';
    ALTER TABLE products ADD COLUMN IF NOT EXISTS cost INTEGER;
    CREATE TABLE IF NOT EXISTS stock_moves (
      id SERIAL PRIMARY KEY,
      product_id INTEGER,
      product_name TEXT NOT NULL,
      change INTEGER NOT NULL,
      after INTEGER,
      reason TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      order_id INTEGER,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS stock_moves_created_idx ON stock_moves (created_at DESC);
    CREATE INDEX IF NOT EXISTS stock_moves_product_idx ON stock_moves (product_id);
    UPDATE products SET tags = array_replace(tags, 'editors', 'bestseller') WHERE 'editors' = ANY(tags);
    CREATE INDEX IF NOT EXISTS orders_created_idx ON orders (created_at DESC);
    UPDATE settings SET value = jsonb_set(value, '{whatsapp}', '"8801601299900"')
      WHERE key = 'shop' AND value->>'whatsapp' = '8801642779056';
  `);
}

/* ---------- helpers ---------- */
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const int = (v) => (v === '' || v === null || v === undefined ? null : Number(v));
const IMG_RE = /^(https?:\/\/|\/|[\w.-]+\.(jpe?g|png|webp|avif)$)/i;

const toApi = (r) => ({
  id: r.id, name: r.name, brand: r.brand || '', price: r.price, oldPrice: r.old_price, stock: r.stock,
  color: r.color, shape: r.shape, tags: r.tags, isNew: r.is_new, rating: r.rating, desc: r.description,
  img: r.img, images: r.images || [], active: r.active, sold: r.sold || 0, createdAt: r.created_at,
  sku: r.sku || '', cost: r.cost ?? null,
});
const orderToApi = (r) => ({
  id: r.id, name: r.customer_name, phone: r.phone, address: r.address, area: r.area,
  items: r.items, subtotal: r.subtotal ?? r.total - (r.delivery || 0), delivery: r.delivery || 0, total: r.total,
  discount: r.discount || 0, payment: r.payment || 'cod', source: r.source || 'web',
  status: r.status, note: r.note || '', customerNote: r.customer_note || '', createdAt: r.created_at,
});

function cleanProduct(b = {}) {
  const name = str(b.name, 80);
  const price = Number(b.price);
  const oldPrice = int(b.oldPrice);
  const stock = int(b.stock);
  const color = /^#[0-9a-fA-F]{6}$/.test(b.color) ? b.color : '#7B3F22';
  const shape = SHAPES.includes(b.shape) ? b.shape : 'tote';
  const tags = [...new Set((Array.isArray(b.tags) ? b.tags : []).filter((t) => TAGS.includes(t)))];
  const rating = /^\d(\.\d)?$/.test(String(b.rating)) && Number(b.rating) <= 5 ? String(b.rating) : '4.5';
  const img = str(b.img, 500);
  const images = (Array.isArray(b.images) ? b.images : []).map((x) => str(x, 500)).filter(Boolean).slice(0, 8);
  if (!name) return { error: 'Name is required' };
  if (!Number.isInteger(price) || price < 0 || price > 10000000) return { error: 'Price must be a whole number' };
  if (oldPrice !== null && (!Number.isInteger(oldPrice) || oldPrice <= price)) return { error: 'Old price must be a whole number higher than the price (or leave it empty)' };
  if (stock !== null && (!Number.isInteger(stock) || stock < 0 || stock > 100000)) return { error: 'Stock must be a whole number (or leave it empty)' };
  const cost = int(b.cost);
  if (cost !== null && (!Number.isInteger(cost) || cost < 0 || cost > 10000000)) return { error: 'Cost price must be a whole number (or leave it empty)' };
  if ([img, ...images].some((u) => u && !IMG_RE.test(u))) return { error: 'Photos must be links or file names' };
  return {
    value: [name, price, color, shape, tags.length ? tags : ['latest'], !!b.isNew, rating, str(b.desc, 600),
      img || images[0] || '', b.active !== false, str(b.brand, 40), oldPrice, stock, images.filter((u) => u !== img), str(b.sku, 40), cost],
  };
}

async function getSettings() {
  const { rows } = await pool.query("SELECT value FROM settings WHERE key='shop'");
  return { ...DEFAULT_SETTINGS, ...(rows[0] ? rows[0].value : {}) };
}

function logMove(db, pid, name, change, after, reason, note = '', orderId = null) {
  return db.query('INSERT INTO stock_moves(product_id,product_name,change,after,reason,note,order_id) VALUES($1,$2,$3,$4,$5,$6,$7)',
    [pid, name, change, after, reason, note, orderId]);
}

/* ---------- rate limiting (in memory) ---------- */
function limit(max, windowMs) {
  const hits = new Map();
  setInterval(() => { const now = Date.now(); for (const [k, h] of hits) if (h.reset < now) hits.delete(k); }, windowMs).unref();
  return (req, res, next) => {
    const now = Date.now();
    const h = hits.get(req.ip);
    if (!h || h.reset < now) hits.set(req.ip, { n: 1, reset: now + windowMs });
    else if (++h.n > max) return res.status(429).json({ error: 'Too many requests. Try again later.' });
    next();
  };
}

/* ---------- admin auth (signed token, no extra packages) ---------- */
const sign = (s) => crypto.createHmac('sha256', ADMIN_SECRET).update(s).digest('base64url');
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
const makeToken = () => {
  const p = Buffer.from(String(Date.now() + 12 * 3600 * 1000)).toString('base64url');
  return p + '.' + sign(p);
};
function validToken(t) {
  const [p, s] = String(t || '').split('.');
  if (!p || !s) return false;
  const a = Buffer.from(sign(p));
  const b = Buffer.from(s);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  return Number(Buffer.from(p, 'base64url').toString()) > Date.now();
}
function auth(req, res, next) {
  const t = (req.headers.authorization || '').replace(/^Bearer /, '');
  if (!validToken(t)) return res.status(401).json({ error: 'Please log in' });
  res.set('Cache-Control', 'no-store');
  next();
}

const SOLD_SQL = `LEFT JOIN (
    SELECT (i->>'id')::int AS pid, SUM((i->>'qty')::int)::int AS sold
    FROM orders o, jsonb_array_elements(o.items) i
    WHERE o.status <> 'cancelled' GROUP BY 1
  ) s ON s.pid = p.id`;

/* ---------- public routes ---------- */
router.get('/products', wrap(async (req, res) => {
  const { rows } = await pool.query(`SELECT p.*, COALESCE(s.sold,0) AS sold FROM products p ${SOLD_SQL}
    WHERE p.active ORDER BY p.created_at DESC, p.id DESC`);
  res.set('Cache-Control', 'public, max-age=20, stale-while-revalidate=120');
  res.json(rows.map((r) => { const p = toApi(r); delete p.active; delete p.cost; delete p.sku; return p; }));
}));

router.get('/settings', wrap(async (req, res) => {
  res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=600');
  res.json(await getSettings());
}));

async function sendImage(req, res, thumb) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(404).end();
  const { rows } = await pool.query(`SELECT mime, ${thumb ? 'COALESCE(thumb,data)' : 'data'} AS data FROM images WHERE id=$1`, [id]);
  if (!rows.length) return res.status(404).end();
  res.set('Content-Type', rows[0].mime);
  res.set('Cache-Control', 'public, max-age=31536000, immutable');
  res.send(rows[0].data);
}
router.get('/images/:id', wrap((req, res) => sendImage(req, res, false)));
router.get('/images/:id/t', wrap((req, res) => sendImage(req, res, true)));

router.post('/orders', limit(20, 60 * 60 * 1000), wrap(async (req, res) => {
  const b = req.body || {};
  const name = str(b.name, 80), phone = str(b.phone, 20), address = str(b.address, 250);
  const area = b.area === 'outside' ? 'outside' : 'inside';
  const customerNote = str(b.note, 300);
  const items = Array.isArray(b.items) ? b.items.slice(0, 20) : [];
  if (!name || !/^[+\d][\d\s-]{6,18}$/.test(phone) || !address || !items.length) {
    return res.status(400).json({ error: 'Name, phone, address and items are required' });
  }
  const want = new Map();
  for (const i of items) {
    const id = Number(i.id), q = Number(i.qty);
    if (!Number.isInteger(id) || !Number.isInteger(q) || q < 1 || q > 20) return res.status(400).json({ error: 'Bad item' });
    want.set(id, (want.get(id) || 0) + q);
  }
  const settings = await getSettings();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // prices always come from the database, never from the browser
    const { rows } = await client.query(
      'SELECT id,name,brand,price,cost,img,stock FROM products WHERE active AND id = ANY($1) FOR UPDATE', [[...want.keys()]]);
    if (rows.length !== want.size) { await client.query('ROLLBACK'); return res.status(400).json({ error: 'Some bags are no longer available' }); }
    const short = rows.find((r) => r.stock !== null && r.stock < want.get(r.id));
    if (short) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: short.stock ? `Only ${short.stock} left of ${short.name}` : `${short.name} is sold out` });
    }
    const lines = rows.map((r) => ({ id: r.id, name: r.name, brand: r.brand, img: r.img, price: r.price, cost: r.cost, qty: want.get(r.id) }));
    const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
    const delivery = subtotal >= settings.freeOver ? 0 : area === 'outside' ? settings.deliveryOutside : settings.deliveryInside;
    const ins = await client.query(
      `INSERT INTO orders(customer_name,phone,address,items,subtotal,delivery,total,area,customer_note)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
      [name, phone, address, JSON.stringify(lines), subtotal, delivery, subtotal + delivery, area, customerNote]);
    for (const l of lines) {
      const u = await client.query('UPDATE products SET stock = stock - $1 WHERE id=$2 AND stock IS NOT NULL RETURNING stock', [l.qty, l.id]);
      if (u.rows.length) await logMove(client, l.id, l.name, -l.qty, u.rows[0].stock, 'sale', 'Order #' + ins.rows[0].id, ins.rows[0].id);
    }
    await client.query('COMMIT');
    res.status(201).json({ id: ins.rows[0].id, subtotal, delivery, total: subtotal + delivery });
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally { client.release(); }
}));

/* ---------- admin routes ---------- */
router.post('/admin/login', limit(10, 15 * 60 * 1000), (req, res) => {
  const ok = crypto.timingSafeEqual(sha(req.body && req.body.password), sha(ADMIN_PASSWORD));
  if (!ok) return res.status(401).json({ error: 'Wrong password' });
  res.json({ token: makeToken() });
});

const jpeg = express.raw({ type: 'image/jpeg', limit: '4mb' });
const isJpeg = (b) => Buffer.isBuffer(b) && b.length > 100 && b[0] === 0xff && b[1] === 0xd8;
router.post('/admin/upload', auth, jpeg, wrap(async (req, res) => {
  if (!isJpeg(req.body)) return res.status(400).json({ error: 'Please choose a JPG, PNG or WebP photo' });
  const { rows } = await pool.query('INSERT INTO images(mime,data) VALUES($1,$2) RETURNING id', ['image/jpeg', req.body]);
  res.status(201).json({ id: rows[0].id, url: '/api/images/' + rows[0].id });
}));
router.post('/admin/upload/:id/thumb', auth, jpeg, wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || !isJpeg(req.body)) return res.status(400).json({ error: 'Bad thumbnail' });
  await pool.query('UPDATE images SET thumb=$1 WHERE id=$2', [req.body, id]);
  res.json({ ok: true });
}));

/* dashboard numbers (days are counted in Bangladesh time) */
router.get('/admin/stats', auth, wrap(async (req, res) => {
  const day = "(created_at AT TIME ZONE 'Asia/Dhaka')";
  const [st, today, days, top, prod, low, month] = await Promise.all([
    pool.query('SELECT status, COUNT(*)::int AS c, COALESCE(SUM(total),0)::int AS s FROM orders GROUP BY status'),
    pool.query(`SELECT COUNT(*)::int AS c, COALESCE(SUM(total) FILTER (WHERE status <> 'cancelled'),0)::int AS s
                FROM orders WHERE ${day}::date = (now() AT TIME ZONE 'Asia/Dhaka')::date`),
    pool.query(`SELECT to_char(${day}, 'YYYY-MM-DD') AS d, COUNT(*)::int AS c,
                COALESCE(SUM(total) FILTER (WHERE status <> 'cancelled'),0)::int AS s
                FROM orders WHERE created_at > now() - interval '15 days' GROUP BY 1 ORDER BY 1`),
    pool.query(`SELECT i->>'name' AS name, MAX(i->>'img') AS img, SUM((i->>'qty')::int)::int AS qty,
                SUM((i->>'qty')::int * (i->>'price')::int)::int AS s
                FROM orders o, jsonb_array_elements(o.items) i
                WHERE o.status <> 'cancelled' GROUP BY 1 ORDER BY 3 DESC LIMIT 5`),
    pool.query('SELECT COUNT(*) FILTER (WHERE active)::int AS active, COUNT(*) FILTER (WHERE NOT active)::int AS hidden FROM products'),
    getSettings().then((st) => pool.query('SELECT id,name,stock,img FROM products WHERE stock IS NOT NULL AND stock <= $1 ORDER BY stock, name LIMIT 6', [st.lowStock])),
    pool.query(`SELECT COUNT(*)::int AS c, COALESCE(SUM(total) FILTER (WHERE status <> 'cancelled'),0)::int AS s
                FROM orders WHERE date_trunc('month', ${day}) = date_trunc('month', now() AT TIME ZONE 'Asia/Dhaka')`),
  ]);
  const byStatus = {};
  st.rows.forEach((r) => { byStatus[r.status] = { c: r.c, s: r.s }; });
  res.json({ byStatus, today: today.rows[0], month: month.rows[0], days: days.rows, top: top.rows, products: prod.rows[0], low: low.rows });
}));

router.get('/admin/products', auth, wrap(async (req, res) => {
  const { rows } = await pool.query(`SELECT p.*, COALESCE(s.sold,0) AS sold FROM products p ${SOLD_SQL}
    ORDER BY p.created_at DESC, p.id DESC`);
  res.json(rows.map(toApi));
}));

const COLS = 'name=$1,price=$2,color=$3,shape=$4,tags=$5,is_new=$6,rating=$7,description=$8,img=$9,active=$10,brand=$11,old_price=$12,stock=$13,images=$14,sku=$15,cost=$16';

router.post('/admin/products', auth, wrap(async (req, res) => {
  const c = cleanProduct(req.body);
  if (c.error) return res.status(400).json({ error: c.error });
  const { rows } = await pool.query(
    `INSERT INTO products(name,price,color,shape,tags,is_new,rating,description,img,active,brand,old_price,stock,images,sku,cost)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING *`, c.value);
  const p = rows[0];
  if (p.stock !== null) await logMove(pool, p.id, p.name, p.stock, p.stock, 'initial', 'Bag added');
  res.status(201).json(toApi(p));
}));

router.put('/admin/products/:id', auth, wrap(async (req, res) => {
  const id = Number(req.params.id);
  const c = cleanProduct(req.body);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Bad id' });
  if (c.error) return res.status(400).json({ error: c.error });
  const old = await pool.query('SELECT stock FROM products WHERE id=$1', [id]);
  if (!old.rows.length) return res.status(404).json({ error: 'Product not found' });
  const { rows } = await pool.query(`UPDATE products SET ${COLS} WHERE id=$17 RETURNING *`, [...c.value, id]);
  if (!rows.length) return res.status(404).json({ error: 'Product not found' });
  const before = old.rows[0].stock, after = rows[0].stock;
  if (before !== after) {
    await logMove(pool, id, rows[0].name, (after || 0) - (before || 0), after,
      after === null ? 'untracked' : before === null ? 'initial' : 'adjust', 'Changed in bag form');
  }
  res.json(toApi(rows[0]));
}));

/* quick show / hide */
router.patch('/admin/products/:id', auth, wrap(async (req, res) => {
  const id = Number(req.params.id);
  const active = req.body && req.body.active;
  if (!Number.isInteger(id) || typeof active !== 'boolean') return res.status(400).json({ error: 'Bad request' });
  const { rows } = await pool.query('UPDATE products SET active=$1 WHERE id=$2 RETURNING *', [active, id]);
  if (!rows.length) return res.status(404).json({ error: 'Product not found' });
  res.json(toApi(rows[0]));
}));

router.delete('/admin/products/:id', auth, wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Bad id' });
  await pool.query('DELETE FROM products WHERE id=$1', [id]); // old orders keep their own copy of items
  res.json({ ok: true });
}));

router.get('/admin/orders', auth, wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM orders ORDER BY created_at DESC LIMIT 2000');
  res.json(rows.map(orderToApi));
}));

/* a sale made in the shop, on WhatsApp or Facebook: saved like an order so it gets an invoice and takes stock */
const PAYMENTS = ['cod', 'cash', 'bkash', 'nagad', 'bank', 'card'];
router.post('/admin/orders', auth, wrap(async (req, res) => {
  const b = req.body || {};
  const area = ['inside', 'outside', 'shop'].includes(b.area) ? b.area : 'shop';
  const name = str(b.name, 80) || (area === 'shop' ? 'Walk-in customer' : '');
  const phone = str(b.phone, 20), address = str(b.address, 250);
  const payment = PAYMENTS.includes(b.payment) ? b.payment : area === 'shop' ? 'cash' : 'cod';
  const status = ['new', 'confirmed', 'shipped', 'delivered'].includes(b.status) ? b.status : area === 'shop' ? 'delivered' : 'confirmed';
  const delivery = area === 'shop' ? 0 : int(b.delivery) ?? 0;
  const discount = int(b.discount) ?? 0;
  const items = Array.isArray(b.items) ? b.items.slice(0, 30) : [];
  const bad = (msg) => res.status(400).json({ error: msg });
  if (!name) return bad('Enter the customer name');
  if (phone && !/^[+\d][\d\s-]{6,18}$/.test(phone)) return bad('The phone number looks wrong');
  if (area !== 'shop' && (!phone || !address)) return bad('Phone and address are needed for delivery');
  if (!Number.isInteger(delivery) || delivery < 0 || delivery > 100000) return bad('Delivery charge must be a whole number');
  if (!Number.isInteger(discount) || discount < 0) return bad('Discount must be a whole number');
  if (!items.length) return bad('Add at least one bag');
  const want = new Map();
  for (const i of items) {
    const id = Number(i.id), q = Number(i.qty), price = int(i.price);
    if (!Number.isInteger(id) || !Number.isInteger(q) || q < 1 || q > 1000) return bad('Check the quantities');
    if (price !== null && (!Number.isInteger(price) || price < 0 || price > 10000000)) return bad('Prices must be whole numbers');
    const w = want.get(id) || { qty: 0, price: null };
    w.qty += q; if (price !== null) w.price = price;
    want.set(id, w);
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query('SELECT id,name,brand,price,cost,img,stock FROM products WHERE id = ANY($1) FOR UPDATE', [[...want.keys()]]);
    if (rows.length !== want.size) { await client.query('ROLLBACK'); return bad('A bag in this sale was deleted. Refresh and try again.'); }
    const short = rows.find((r) => r.stock !== null && r.stock < want.get(r.id).qty);
    if (short) { await client.query('ROLLBACK'); return bad(short.stock ? `Only ${short.stock} left of ${short.name}` : `${short.name} is sold out`); }
    const lines = rows.map((r) => {
      const w = want.get(r.id);
      return { id: r.id, name: r.name, brand: r.brand, img: r.img, price: w.price ?? r.price, cost: r.cost, qty: w.qty };
    });
    const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
    if (discount > subtotal) { await client.query('ROLLBACK'); return bad('Discount is bigger than the bags total'); }
    const ins = await client.query(
      `INSERT INTO orders(customer_name,phone,address,items,subtotal,delivery,discount,total,area,status,payment,source,note)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'admin',$12) RETURNING *`,
      [name, phone, address, JSON.stringify(lines), subtotal, delivery, discount, subtotal - discount + delivery, area, status, payment, str(b.note, 500)]);
    const oid = ins.rows[0].id;
    for (const l of lines) {
      const u = await client.query('UPDATE products SET stock = stock - $1 WHERE id=$2 AND stock IS NOT NULL RETURNING stock', [l.qty, l.id]);
      if (u.rows.length) await logMove(client, l.id, l.name, -l.qty, u.rows[0].stock, 'sale', 'Sale #' + oid, oid);
    }
    await client.query('COMMIT');
    res.status(201).json(orderToApi(ins.rows[0]));
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally { client.release(); }
}));

/* change status and/or note. Cancelling puts tracked stock back; un-cancelling takes it again. */
router.patch('/admin/orders/:id', auth, wrap(async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  const hasStatus = b.status !== undefined, hasNote = b.note !== undefined;
  if (!Number.isInteger(id) || (!hasStatus && !hasNote) || (hasStatus && !STATUSES.includes(b.status))) {
    return res.status(400).json({ error: 'Bad request' });
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const cur = await client.query('SELECT status, items FROM orders WHERE id=$1 FOR UPDATE', [id]);
    if (!cur.rows.length) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Order not found' }); }
    const was = cur.rows[0].status;
    if (hasStatus && (was === 'cancelled') !== (b.status === 'cancelled')) {
      const sign = b.status === 'cancelled' ? 1 : -1;
      for (const i of cur.rows[0].items) {
        const u = await client.query('UPDATE products SET stock = GREATEST(0, stock + $1) WHERE id=$2 AND stock IS NOT NULL RETURNING stock', [sign * i.qty, i.id]);
        if (u.rows.length) await logMove(client, i.id, i.name, sign * i.qty, u.rows[0].stock, sign > 0 ? 'cancel' : 'reorder', 'Order #' + id, id);
      }
    }
    await client.query('UPDATE orders SET status=COALESCE($1,status), note=COALESCE($2,note) WHERE id=$3',
      [hasStatus ? b.status : null, hasNote ? str(b.note, 500) : null, id]);
    await client.query('COMMIT');
    res.json({ ok: true });
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally { client.release(); }
}));

router.delete('/admin/orders/:id', auth, wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Bad id' });
  const r = await pool.query('DELETE FROM orders WHERE id=$1', [id]);
  if (!r.rowCount) return res.status(404).json({ error: 'Order not found' });
  res.json({ ok: true });
}));

router.get('/admin/settings', auth, wrap(async (req, res) => res.json(await getSettings())));
router.put('/admin/settings', auth, wrap(async (req, res) => {
  const b = req.body || {};
  const n = (v, d) => (Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= 1000000 ? Number(v) : d);
  const D = DEFAULT_SETTINGS;
  const value = {
    deliveryInside: n(b.deliveryInside, D.deliveryInside),
    deliveryOutside: n(b.deliveryOutside, D.deliveryOutside),
    freeOver: n(b.freeOver, D.freeOver),
    insideLabel: str(b.insideLabel, 40) || D.insideLabel,
    outsideLabel: str(b.outsideLabel, 40) || D.outsideLabel,
    whatsapp: String(b.whatsapp || '').replace(/\D/g, '').slice(0, 15) || D.whatsapp,
    announcement: str(b.announcement, 120),
    lowStock: n(b.lowStock, D.lowStock),
  };
  await pool.query(`INSERT INTO settings(key,value) VALUES('shop',$1)
    ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`, [value]);
  res.json(value);
}));

/* ---------- stock management ---------- */
const MOVE_REASONS = ['restock', 'return', 'damaged', 'count', 'gift', 'other', 'adjust'];
router.post('/admin/stock/:id', auth, wrap(async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  const qty = Number(b.qty);
  const mode = ['add', 'remove', 'set', 'untrack'].includes(b.mode) ? b.mode : null;
  if (!Number.isInteger(id) || !mode || (mode !== 'untrack' && (!Number.isInteger(qty) || qty < 0 || qty > 100000))) {
    return res.status(400).json({ error: 'Enter a whole number' });
  }
  const reason = MOVE_REASONS.includes(b.reason) ? b.reason : 'adjust';
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const cur = await client.query('SELECT name, stock FROM products WHERE id=$1 FOR UPDATE', [id]);
    if (!cur.rows.length) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Bag not found' }); }
    const before = cur.rows[0].stock;
    const now = mode === 'untrack' ? null : mode === 'set' ? qty : mode === 'add' ? (before || 0) + qty : Math.max(0, (before || 0) - qty);
    const cost = b.cost === undefined || b.cost === '' || b.cost === null ? null : Number(b.cost);
    const { rows } = await client.query(
      `UPDATE products SET stock=$1${Number.isInteger(cost) && cost >= 0 ? ', cost=$3' : ''} WHERE id=$2 RETURNING *`,
      Number.isInteger(cost) && cost >= 0 ? [now, id, cost] : [now, id]);
    if (now !== before) await logMove(client, id, cur.rows[0].name, (now || 0) - (before || 0), now, mode === 'untrack' ? 'untracked' : before === null ? 'initial' : reason, str(b.note, 200));
    await client.query('COMMIT');
    res.json(toApi(rows[0]));
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally { client.release(); }
}));

router.get('/admin/stock/moves', auth, wrap(async (req, res) => {
  const pid = Number(req.query.product);
  const lim = Math.min(1000, Math.max(1, Number(req.query.limit) || 300));
  const { rows } = Number.isInteger(pid) && pid > 0
    ? await pool.query('SELECT * FROM stock_moves WHERE product_id=$1 ORDER BY created_at DESC, id DESC LIMIT $2', [pid, lim])
    : await pool.query('SELECT * FROM stock_moves ORDER BY created_at DESC, id DESC LIMIT $1', [lim]);
  res.json(rows.map((r) => ({ id: r.id, productId: r.product_id, name: r.product_name, change: r.change, after: r.after,
    reason: r.reason, note: r.note, orderId: r.order_id, createdAt: r.created_at })));
}));

module.exports = { router, pool, initDb, SHAPES };
