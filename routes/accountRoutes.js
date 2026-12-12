// routes/accountRoutes.js
// My Account dashboard: edit profile, change password, see recent orders.
const express = require('express');
const bcrypt = require('bcryptjs');
const { query } = require('../config/db');
const { isLoggedIn } = require('../middleware/authMiddleware');
const { profileRules, changePasswordRules, getErrors } = require('../middleware/validationRules');

const router = express.Router();
router.use(isLoggedIn);

// Helper: load the data the account page shows
async function loadAccount(userId) {
  const [user] = await query('SELECT id, name, email, phone, address FROM users WHERE id = ?', [userId]);
  const orders = await query('SELECT id, total, status, created_at FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 5', [userId]);
  return { user, orders };
}

// Show the account page
router.get('/', async (req, res, next) => {
  try {
    res.render('account', { title: 'My Account', ...(await loadAccount(req.session.user.id)) });
  } catch (err) { next(err); }
});

// Update name, phone and address
router.post('/profile', profileRules, async (req, res, next) => {
  try {
    const errors = getErrors(req);
    if (errors.length) { req.flash('error', errors.join(' ')); return res.redirect('/account'); }
    await query('UPDATE users SET name = ?, phone = ?, address = ? WHERE id = ?',
      [req.body.name, req.body.phone, req.body.address, req.session.user.id]);
    req.session.user.name = req.body.name; // keep the name in the header up to date
    req.flash('success', 'Your profile was updated.');
    res.redirect('/account');
  } catch (err) { next(err); }
});

// Change password (must know the current password first)
router.post('/password', changePasswordRules, async (req, res, next) => {
  try {
    const errors = getErrors(req);
    if (errors.length) { req.flash('error', errors.join(' ')); return res.redirect('/account#password'); }
    const [user] = await query('SELECT password_hash FROM users WHERE id = ?', [req.session.user.id]);
    const ok = await bcrypt.compare(req.body.currentPassword, user.password_hash);
    if (!ok) { req.flash('error', 'Your current password is wrong.'); return res.redirect('/account#password'); }
    const hash = await bcrypt.hash(req.body.newPassword, 12);
    await query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, req.session.user.id]);
    req.flash('success', 'Your password was changed.');
    res.redirect('/account');
  } catch (err) { next(err); }
});

module.exports = router;
