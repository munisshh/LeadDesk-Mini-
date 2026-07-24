require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');

const db = require('./db');
const { seedAdmin } = require('./seed');
const { validateLead } = require('./lib/validateLead');

const app = express();
const PORT = process.env.PORT || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

seedAdmin();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(
  session({
    name: 'leaddesk.sid',
    secret: process.env.SESSION_SECRET || 'dev-only-secret-change-me',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: IS_PROD, // requires HTTPS in production (set NODE_ENV=production behind TLS)
      maxAge: 1000 * 60 * 60 * 8, // 8 hours
    },
  })
);

// ---------- Public routes ----------

app.get('/', (req, res) => {
  res.render('landing', { budgets: db.VALID_BUDGETS, submitted: false, errors: {}, values: {} });
});

app.post('/api/leads', (req, res) => {
  const { errors, values } = validateLead(req.body);

  if (Object.keys(errors).length > 0) {
    // Browser (form) submit vs fetch (JSON) submit get different responses.
    if (req.accepts('html') && !req.xhr && req.headers['content-type']?.includes('urlencoded')) {
      return res.status(400).render('landing', {
        budgets: db.VALID_BUDGETS,
        submitted: false,
        errors,
        values,
      });
    }
    return res.status(400).json({ ok: false, errors });
  }

  const lead = db.createLead(values);

  if (req.accepts('html') && !req.xhr && req.headers['content-type']?.includes('urlencoded')) {
    return res.render('landing', { budgets: db.VALID_BUDGETS, submitted: true, errors: {}, values: {} });
  }
  return res.status(201).json({ ok: true, lead });
});

// ---------- Admin auth ----------

function requireAuth(req, res, next) {
  if (req.session && req.session.adminUsername) return next();
  return res.redirect('/admin/login');
}

app.get('/admin/login', (req, res) => {
  if (req.session && req.session.adminUsername) return res.redirect('/admin');
  res.render('admin/login', { error: null });
});

app.post('/admin/login', (req, res) => {
  const { username, password } = req.body;
  const admin = username ? db.findAdminByUsername(username.trim()) : null;

  const valid = admin && bcrypt.compareSync(password || '', admin.passwordHash);
  if (!valid) {
    return res.status(401).render('admin/login', { error: 'Incorrect username or password.' });
  }

  req.session.regenerate((err) => {
    if (err) return res.status(500).render('admin/login', { error: 'Login failed. Try again.' });
    req.session.adminUsername = admin.username;
    res.redirect('/admin');
  });
});

app.post('/admin/logout', requireAuth, (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('leaddesk.sid');
    res.redirect('/admin/login');
  });
});

// ---------- Admin dashboard ----------

app.get('/admin', requireAuth, (req, res) => {
  const search = (req.query.q || '').toString();
  const status = (req.query.status || '').toString();
  const leads = db.listLeads({ search, status });

  res.render('admin/dashboard', {
    leads,
    search,
    status,
    statuses: db.VALID_STATUSES,
    adminUsername: req.session.adminUsername,
  });
});

app.post('/admin/leads/:id/status', requireAuth, (req, res) => {
  const { id } = req.params;
  const { status, q, statusFilter } = req.body;

  if (!db.VALID_STATUSES.includes(status)) {
    return res.status(400).send('Invalid status');
  }
  const updated = db.updateLeadStatus(id, status);
  if (!updated) return res.status(404).send('Lead not found');

  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (statusFilter) params.set('status', statusFilter);
  const qs = params.toString();
  res.redirect(`/admin${qs ? `?${qs}` : ''}`);
});

// ---------- 404 ----------
app.use((req, res) => {
  res.status(404).send('Not found');
});

app.listen(PORT, () => {
  console.log(`[leaddesk] listening on http://localhost:${PORT}`);
});
