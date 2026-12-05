const express = require('express');
const { Router } = express;
const { Pool } = require('pg');
const crypto = require('crypto');

const { DATABASE_URL, ADMIN_PASSWORD, ADMIN_SECRET } = process.env;
if (!DATABASE_URL || !ADMIN_PASSWORD || !ADMIN_SECRET) {
  throw new Error('Set DATABASE_URL, ADMIN_PASSWORD and ADMIN_SECRET in your .env file');
}

const isLocal = /localhost|127\.0\.0\.1/.test(DATABASE_URL);
const pool = new Pool({ connectionString: DATABASE_URL, ssl: isLocal ? false : { rejectUnauthorized: false } });
const router = Router();
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

/* ---------- database setup ---------- */
async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      price INTEGER NOT NULL CHECK (price >= 0),
      color TEXT NOT NULL DEFAULT '#2F6FA8',
      shape TEXT NOT NULL DEFAULT 'satchel',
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
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS note TEXT NOT NULL DEFAULT '';
    ALTER TABLE products ADD COLUMN IF NOT EXISTS brand TEXT NOT NULL DEFAULT '';
    CREATE TABLE IF NOT EXISTS images (
      id SERIAL PRIMARY KEY,
      mime TEXT NOT NULL,
      data BYTEA NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);
}

/* ---------- helpers ---------- */
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const TAGS = ['latest', 'trending', 'popular', 'editors'];
const SHAPES = ['satchel', 'tote'];
const STATUSES = ['new', 'confirmed', 'delivered', 'cancelled'];

const toApi = (r) => ({
  id: r.id, name: r.name, price: r.price, color: r.color, shape: r.shape, tags: r.tags,
  isNew: r.is_new, rating: r.rating, desc: r.description, img: r.img, active: r.active, brand: r.brand || '',
});
const orderToApi = (r) => ({
  id: r.id, name: r.customer_name, phone: r.phone, address: r.address,
  items: r.items, total: r.total, status: r.status, note: r.note || '', createdAt: r.created_at,
});

function cleanProduct(b = {}) {
  const name = str(b.name, 80);
  const price = Number(b.price);
  const color = /^#[0-9a-fA-F]{6}$/.test(b.color) ? b.color : '#2F6FA8';
  const shape = SHAPES.includes(b.shape) ? b.shape : 'satchel';
  const tags = (Array.isArray(b.tags) ? b.tags : []).filter((t) => TAGS.includes(t));
  const rating = /^\d(\.\d)?$/.test(String(b.rating)) ? String(b.rating) : '4.5';
  const img = str(b.img, 500);
  const brand = str(b.brand, 40);
  if (!name) return { error: 'Name is required' };
  if (!Number.isInteger(price) || price < 0 || price > 10000000) return { error: 'Price must be a whole number' };
  if (img && !/^(https?:\/\/|\/|[\w.-]+\.(jpe?g|png|webp|avif)$)/i.test(img)) return { error: 'Image must be a link or a file name' };
  return {
    value: [name, price, color, shape, tags.length ? tags : ['latest'], !!b.isNew, rating, str(b.desc, 300), img, b.active !== false, brand],
  };
}

/* ---------- rate limiting (in memory) ---------- */
function limit(max, windowMs) {
  const hits = new Map();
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
  next();
}

/* ---------- public routes ---------- */
router.get('/products', wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM products WHERE active ORDER BY created_at DESC, id DESC');
  res.json(rows.map((r) => { const p = toApi(r); delete p.active; return p; }));
}));

router.get('/images/:id', wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(404).end();
  const { rows } = await pool.query('SELECT mime,data FROM images WHERE id=$1', [id]);
  if (!rows.length) return res.status(404).end();
  res.set('Content-Type', rows[0].mime);
  res.set('Cache-Control', 'public, max-age=31536000, immutable');
  res.send(rows[0].data);
}));

router.post('/orders', limit(20, 60 * 60 * 1000), wrap(async (req, res) => {
  const b = req.body || {};
  const name = str(b.name, 80), phone = str(b.phone, 20), address = str(b.address, 250);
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
  // prices always come from the database, never from the browser
  const { rows } = await pool.query('SELECT id,name,price FROM products WHERE active AND id = ANY($1)', [[...want.keys()]]);
  if (rows.length !== want.size) return res.status(400).json({ error: 'Some bags are no longer available' });
  const lines = rows.map((r) => ({ id: r.id, name: r.name, price: r.price, qty: want.get(r.id) }));
  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const ins = await pool.query(
    'INSERT INTO orders(customer_name,phone,address,items,total) VALUES($1,$2,$3,$4,$5) RETURNING id',
    [name, phone, address, JSON.stringify(lines), total]
  );
  res.status(201).json({ id: ins.rows[0].id, total });
}));

/* ---------- admin routes ---------- */
router.post('/admin/login', limit(10, 15 * 60 * 1000), (req, res) => {
  const ok = crypto.timingSafeEqual(sha(req.body && req.body.password), sha(ADMIN_PASSWORD));
  if (!ok) return res.status(401).json({ error: 'Wrong password' });
  res.json({ token: makeToken() });
});

router.post('/admin/upload', auth, express.raw({ type: 'image/jpeg', limit: '3mb' }), wrap(async (req, res) => {
  const b = req.body;
  if (!Buffer.isBuffer(b) || b.length < 100 || b[0] !== 0xff || b[1] !== 0xd8) {
    return res.status(400).json({ error: 'Please choose a JPG or PNG photo' });
  }
  const { rows } = await pool.query('INSERT INTO images(mime,data) VALUES($1,$2) RETURNING id', ['image/jpeg', b]);
  res.status(201).json({ url: '/api/images/' + rows[0].id });
}));

/* dashboard numbers (days are counted in Bangladesh time) */
router.get('/admin/stats', auth, wrap(async (req, res) => {
  const day = "(created_at AT TIME ZONE 'Asia/Dhaka')";
  const [st, today, days, top, prod] = await Promise.all([
    pool.query('SELECT status, COUNT(*)::int AS c, COALESCE(SUM(total),0)::int AS s FROM orders GROUP BY status'),
    pool.query(`SELECT COUNT(*)::int AS c, COALESCE(SUM(total) FILTER (WHERE status <> 'cancelled'),0)::int AS s
                FROM orders WHERE ${day}::date = (now() AT TIME ZONE 'Asia/Dhaka')::date`),
    pool.query(`SELECT to_char(${day}, 'YYYY-MM-DD') AS d, COUNT(*)::int AS c,
                COALESCE(SUM(total) FILTER (WHERE status <> 'cancelled'),0)::int AS s
                FROM orders WHERE created_at > now() - interval '8 days' GROUP BY 1 ORDER BY 1`),
    pool.query(`SELECT i->>'name' AS name, SUM((i->>'qty')::int)::int AS qty
                FROM orders o, jsonb_array_elements(o.items) i
                WHERE o.status <> 'cancelled' GROUP BY 1 ORDER BY 2 DESC LIMIT 5`),
    pool.query('SELECT COUNT(*) FILTER (WHERE active)::int AS active, COUNT(*) FILTER (WHERE NOT active)::int AS hidden FROM products'),
  ]);
  const byStatus = {};
  st.rows.forEach((r) => { byStatus[r.status] = { c: r.c, s: r.s }; });
  res.json({ byStatus, today: today.rows[0], days: days.rows, top: top.rows, products: prod.rows[0] });
}));

router.get('/admin/products', auth, wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM products ORDER BY created_at DESC, id DESC');
  res.json(rows.map(toApi));
}));

const COLS = 'name=$1,price=$2,color=$3,shape=$4,tags=$5,is_new=$6,rating=$7,description=$8,img=$9,active=$10,brand=$11';

router.post('/admin/products', auth, wrap(async (req, res) => {
  const c = cleanProduct(req.body);
  if (c.error) return res.status(400).json({ error: c.error });
  const { rows } = await pool.query(
    'INSERT INTO products(name,price,color,shape,tags,is_new,rating,description,img,active,brand) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *',
    c.value
  );
  res.status(201).json(toApi(rows[0]));
}));

router.put('/admin/products/:id', auth, wrap(async (req, res) => {
  const id = Number(req.params.id);
  const c = cleanProduct(req.body);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Bad id' });
  if (c.error) return res.status(400).json({ error: c.error });
  const { rows } = await pool.query(`UPDATE products SET ${COLS} WHERE id=$12 RETURNING *`, [...c.value, id]);
  if (!rows.length) return res.status(404).json({ error: 'Product not found' });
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
  const { rows } = await pool.query('SELECT * FROM orders ORDER BY created_at DESC LIMIT 1000');
  res.json(rows.map(orderToApi));
}));

/* change status and/or note */
router.patch('/admin/orders/:id', auth, wrap(async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  const hasStatus = b.status !== undefined, hasNote = b.note !== undefined;
  if (!Number.isInteger(id) || (!hasStatus && !hasNote) || (hasStatus && !STATUSES.includes(b.status))) {
    return res.status(400).json({ error: 'Bad request' });
  }
  const r = await pool.query(
    'UPDATE orders SET status=COALESCE($1,status), note=COALESCE($2,note) WHERE id=$3',
    [hasStatus ? b.status : null, hasNote ? str(b.note, 500) : null, id]
  );
  if (!r.rowCount) return res.status(404).json({ error: 'Order not found' });
  res.json({ ok: true });
}));

router.delete('/admin/orders/:id', auth, wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Bad id' });
  const r = await pool.query('DELETE FROM orders WHERE id=$1', [id]);
  if (!r.rowCount) return res.status(404).json({ error: 'Order not found' });
  res.json({ ok: true });
}));

module.exports = { router, pool, initDb };
