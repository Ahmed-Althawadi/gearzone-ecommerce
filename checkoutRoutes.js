// routes/checkoutRoutes.js
// Checkout page: shows cart items, coupon code, shipping form, Cash on Delivery,
// order summary, and places the order. Only logged-in users can check out.
const express = require('express');
const { pool, query } = require('../config/db');
const { isLoggedIn } = require('../middleware/authMiddleware');
const { checkoutRules, getErrors } = require('../middleware/validationRules');
const { getCart } = require('./cartRoutes');

const router = express.Router();
router.use(isLoggedIn);

// Check a coupon code and return the discount amount (or an error message)
async function applyCoupon(code, subtotal) {
  if (!code) return { coupon: null, discount: 0 };
  const [coupon] = await query('SELECT * FROM coupons WHERE code = ?', [code.toUpperCase()]);
  if (!coupon) return { error: 'This coupon code is not valid.' };
  const discount = Math.round(subtotal * Number(coupon.discount_percent)) / 100; // e.g. 10% of the subtotal
  return { coupon, discount };
}

// Calculate subtotal, discount and total for the order summary
async function calculateTotals(userId, couponCode) {
  const { items, subtotal } = await getCart(userId);
  const result = await applyCoupon(couponCode, subtotal);
  const discount = result.error ? 0 : result.discount;
  const total = Math.round((subtotal - discount) * 100) / 100;
  return { items, subtotal, discount, total, coupon: result.coupon || null, couponError: result.error || null };
}

// Show the checkout page
router.get('/', async (req, res, next) => {
  try {
    const totals = await calculateTotals(req.session.user.id, req.session.couponCode);
    if (!totals.items.length) { req.flash('error', 'Your cart is empty.'); return res.redirect('/cart'); }
    if (totals.couponError) { req.session.couponCode = null; }
    const [user] = await query('SELECT name, phone, address FROM users WHERE id = ?', [req.session.user.id]);
    res.render('checkout', { title: 'Checkout', ...totals, user, form: {} });
  } catch (err) { next(err); }
});

// Apply a coupon code
router.post('/coupon', async (req, res, next) => {
  try {
    const code = String(req.body.code || '').trim().toUpperCase();
    const { subtotal } = await getCart(req.session.user.id);
    const result = await applyCoupon(code, subtotal);
    if (result.error) {
      req.flash('error', result.error);
    } else {
      req.session.couponCode = code;
      req.flash('success', `Coupon ${code} applied! You saved ${result.discount.toFixed(2)} SAR.`);
    }
    res.redirect('/checkout');
  } catch (err) { next(err); }
});

// Remove the applied coupon
router.post('/coupon/remove', (req, res) => {
  req.session.couponCode = null;
  res.redirect('/checkout');
});

// Place the order
router.post('/', checkoutRules, async (req, res, next) => {
  const userId = req.session.user.id;
  try {
    const totals = await calculateTotals(userId, req.session.couponCode);
    if (!totals.items.length) { req.flash('error', 'Your cart is empty.'); return res.redirect('/cart'); }

    // Server-side validation of the shipping form
    const errors = getErrors(req);
    if (errors.length) {
      const [user] = await query('SELECT name, phone, address FROM users WHERE id = ?', [userId]);
      return res.status(422).render('checkout', { title: 'Checkout', ...totals, user, form: req.body, error: errors });
    }

    // Use a DB transaction so the order, items and stock update succeed or fail together
    const conn = await pool.getConnection();
    let orderId;
    try {
      await conn.beginTransaction();

      // Lock product rows and re-check stock (prevents overselling)
      for (const item of totals.items) {
        const [[p]] = await conn.execute('SELECT stock FROM products WHERE id = ? FOR UPDATE', [item.product_id]);
        if (!p || p.stock < item.quantity) throw Object.assign(new Error('stock'), { userMessage: `Not enough stock for ${item.name}.` });
      }

      const [order] = await conn.execute(
        `INSERT INTO orders (user_id, coupon_id, subtotal, discount, total, full_name, phone,
                             shipping_address, city, payment_method)
         VALUES (?,?,?,?,?,?,?,?,?,?)`,
        [userId, totals.coupon ? totals.coupon.id : null, totals.subtotal, totals.discount, totals.total,
          req.body.full_name, req.body.phone, req.body.shipping_address, req.body.city, 'cod']
      );
      orderId = order.insertId;

      // Save each item with its price at the time of purchase, and reduce stock
      for (const item of totals.items) {
        await conn.execute('INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES (?,?,?,?)',
          [orderId, item.product_id, item.quantity, item.price]);
        await conn.execute('UPDATE products SET stock = stock - ? WHERE id = ?', [item.quantity, item.product_id]);
      }

      // Empty the cart
      await conn.execute('DELETE FROM cart_items WHERE user_id = ?', [userId]);
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      // Not enough stock -> go back to the cart with an error message
      if (err.userMessage) { req.flash('error', err.userMessage); return res.redirect('/cart'); }
      throw err;
    } finally {
      conn.release();
    }

    req.session.couponCode = null;
    res.redirect(`/order-success/${orderId}`);
  } catch (err) { next(err); }
});

// Order success page (payment success for Cash on Delivery). URL: /order-success/:id
// It is connected in server.js because its URL does not start with /checkout.
async function showOrderSuccess(req, res, next) {
  try {
    const [order] = await query('SELECT * FROM orders WHERE id = ? AND user_id = ?', [req.params.id, req.session.user.id]);
    if (!order) return next();
    res.render('order-success', { title: 'Order placed', order });
  } catch (err) { next(err); }
}

module.exports = router;
module.exports.showOrderSuccess = showOrderSuccess;
