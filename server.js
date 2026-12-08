// server.js - GearZone (PC & Gaming Accessories Store)
// Entry point: sets up Express, security middleware, sessions, and routes.
require('dotenv').config({ quiet: true });
const path = require('path');
const express = require('express');
const session = require('express-session');
const flash = require('connect-flash');
const csrf = require('csurf');
const { query } = require('./config/db');
const { sanitizeBody } = require('./middleware/securityMiddleware');
const { isLoggedIn } = require('./middleware/authMiddleware');

const app = express();
const PORT = process.env.PORT || 3000;

if (!process.env.SESSION_SECRET) {
  console.error('SESSION_SECRET is missing in .env');
  process.exit(1);
}

// ---------- View engine ----------
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// ---------- Body parsing + static files ----------
app.use(express.urlencoded({ extended: false, limit: '100kb' }));
app.use(express.json({ limit: '100kb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ---------- SECURITY: secure session management ----------
app.use(session({
  name: 'gearzone.sid',
  secret: process.env.SESSION_SECRET,       // secret comes from .env
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,                          // JS in the browser cannot read the cookie
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production', // HTTPS only in production
    maxAge: 1000 * 60 * 60 * 2               // session expires after 2 hours
  }
}));
app.use(flash());

// ---------- SECURITY: XSS sanitizing of all form input ----------
app.use(sanitizeBody);

// ---------- SECURITY: CSRF protection on all POST forms ----------
// (multipart forms send the token in the URL: ?_csrf=...)
const csrfProtection = csrf();
app.use((req, res, next) => {
  // multer must parse multipart bodies first; those routes call csrfProtection themselves
  if (req.is('multipart/form-data')) return next();
  return csrfProtection(req, res, next);
});

// ---------- Global template variables ----------
app.use(async (req, res, next) => {
  res.locals.currentUser = req.session.user || null;
  res.locals.csrfToken = typeof req.csrfToken === 'function' ? req.csrfToken() : '';
  res.locals.success = req.flash('success');
  res.locals.error = req.flash('error');
  res.locals.currentPath = req.path;
  res.locals.searchQuery = '';
  try {
    res.locals.navCategories = await query('SELECT name, slug, icon FROM categories ORDER BY id');
    if (req.session.user) {
      const [c] = await query('SELECT COALESCE(SUM(quantity),0) AS n FROM cart_items WHERE user_id = ?', [req.session.user.id]);
      res.locals.cartCount = Number(c.n);
    } else {
      res.locals.cartCount = 0;
    }
  } catch (err) {
    return next(err);
  }
  next();
});

// ---------- Routes ----------
app.use('/', require('./routes/shopRoutes'));
app.use('/', require('./routes/authRoutes'));
app.use('/cart', require('./routes/cartRoutes'));
app.use('/checkout', require('./routes/checkoutRoutes'));
app.get('/order-success/:id', isLoggedIn, require('./routes/checkoutRoutes').showOrderSuccess);
app.use('/orders', require('./routes/ordersRoutes'));
app.use('/account', require('./routes/accountRoutes'));
app.use('/admin', require('./routes/adminRoutes'));

// ---------- 404 ----------
app.use((req, res) => {
  res.status(404).render('error', { title: 'Page not found', code: 404, message: 'The page you are looking for does not exist.' });
});

// ---------- Error handler ----------
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.code === 'EBADCSRFTOKEN') {
    req.flash('error', 'Your form expired or is invalid. Please try again.');
    return res.redirect(req.get('Referrer') || '/');
  }
  console.error(err);
  const dbDown = ['ECONNREFUSED', 'ER_BAD_DB_ERROR', 'ER_ACCESS_DENIED_ERROR'].includes(err.code);
  res.status(500);
  try {
    res.locals.navCategories = res.locals.navCategories || [];
    res.locals.currentUser = res.locals.currentUser || null;
    res.locals.cartCount = res.locals.cartCount || 0;
    res.locals.success = res.locals.success || [];
    res.locals.error = res.locals.error || [];
    res.locals.csrfToken = res.locals.csrfToken || '';
    res.locals.searchQuery = '';
    return res.render('error', {
      title: 'Server error',
      code: 500,
      message: dbDown
        ? 'Cannot connect to the database. Make sure MySQL is running and you ran "npm run setup-db".'
        : 'Something went wrong on our side. Please try again later.'
    });
  } catch (e) {
    return res.send('Server error');
  }
});

app.listen(PORT, () => {
  console.log(`GearZone running at http://localhost:${PORT}`);
});
