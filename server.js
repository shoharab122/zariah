require('dotenv').config();
const path = require('path');
const express = require('express');
const { router, initDb } = require('./api');

const app = express();
app.set('trust proxy', 1); // correct client IP behind Render/Railway
app.disable('x-powered-by');

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});
app.use(express.json({ limit: '100kb' }));

app.use('/api', router);
app.use(express.static(path.join(__dirname, 'public')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, req, res, next) => {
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
