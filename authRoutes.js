// routes/authRoutes.js
// Register, Login, Logout
const express = require('express');
const bcrypt = require('bcryptjs');
const { query } = require('../config/db');
const { isGuest } = require('../middleware/authMiddleware');
const { loginLimiter } = require('../middleware/securityMiddleware');
const { registerRules, loginRules, getErrors } = require('../middleware/validationRules');

const router = express.Router();
const SALT_ROUNDS = 12; // SECURITY: bcrypt with 12 salt rounds (requirement: min 10)

// ---------- REGISTER ----------
router.get('/register', isGuest, (req, res) => {
  res.render('register', { title: 'Create account', form: {} });
});

router.post('/register', isGuest, registerRules, async (req, res, next) => {
  try {
    const errors = getErrors(req);
    const { name, email, password, phone, address } = req.body;

    // email uniqueness check (prepared statement)
    const existing = await query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length) errors.push('This email is already registered. Please log in.');

    if (errors.length) {
      return res.status(422).render('register', { title: 'Create account', form: req.body, error: errors });
    }

    const hash = await bcrypt.hash(password, SALT_ROUNDS); // never store plain text passwords
    const result = await query(
      'INSERT INTO users (name, email, password_hash, phone, address) VALUES (?,?,?,?,?)',
      [name, email, hash, phone, address]
    );

    // log the new user in (regenerate session id -> prevents session fixation)
    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.user = { id: result.insertId, name, email, role: 'user' };
      req.flash('success', `Welcome to GearZone, ${name}! Your account was created.`);
      req.session.save(() => res.redirect('/'));
    });
  } catch (err) { next(err); }
});

// ---------- LOGIN ----------
router.get('/login', isGuest, (req, res) => {
  res.render('login', { title: 'Login', form: {} });
});

router.post('/login', isGuest, loginLimiter, loginRules, async (req, res, next) => {
  try {
    const errors = getErrors(req);
    if (errors.length) {
      return res.status(422).render('login', { title: 'Login', form: req.body, error: errors });
    }
    const { email, password } = req.body;
    const [user] = await query('SELECT * FROM users WHERE email = ?', [email]);
    const ok = user && (await bcrypt.compare(password, user.password_hash));
    if (!ok) {
      // generic message: do not reveal whether the email exists
      return res.status(401).render('login', { title: 'Login', form: { email }, error: ['Invalid email or password.'] });
    }

    const returnTo = req.session.returnTo;
    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.user = { id: user.id, name: user.name, email: user.email, role: user.role };
      req.flash('success', `Welcome back, ${user.name}!`);
      const target = user.role === 'admin' && !returnTo ? '/admin' : (returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : '/');
      req.session.save(() => res.redirect(target));
    });
  } catch (err) { next(err); }
});

// ---------- LOGOUT ----------
router.post('/logout', (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('gearzone.sid');
    res.redirect('/');
  });
});

module.exports = router;
