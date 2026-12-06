require('dotenv').config({ quiet: true });
const path = require('path');
const express = require('express');
const compression = require('compression');
const { router, initDb } = require('./api');

const app = express();
app.set('trust proxy', 1); // correct client IP behind Render/Railway
app.disable('x-powered-by');

app.use(compression()); // gzip HTML, JS, CSS and JSON — pages load much faster on mobile data
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});
app.use(express.json({ limit: '100kb' }));

app.get('/healthz', (req, res) => res.send('ok'));
app.use('/api', router);

const pub = path.join(__dirname, 'public');
app.use(express.static(pub, {
  maxAge: '7d',
  setHeaders(res, file) {
    // pages always re-check so new versions show at once; logos and icons stay cached
    if (/\.(html|js|css)$/.test(file)) res.setHeader('Cache-Control', 'no-cache');
  },
}));
app.get('/admin', (req, res) => res.sendFile(path.join(pub, 'admin.html')));

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'File is too large' });
  console.error(err);
  res.status(500).json({ error: 'Server error' });
});

const PORT = process.env.PORT || 3000;
initDb()
  .then(() => app.listen(PORT, () => console.log(`Zariah Studio running on http://localhost:${PORT}`)))
  .catch((e) => {
    console.error('Database setup failed:', e.message);
    process.exit(1);
  });
