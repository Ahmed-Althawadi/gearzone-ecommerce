// routes/ordersRoutes.js
// Order history (/orders) and order details (/orders/:id) for the logged-in user.
const express = require('express');
const { query } = require('../config/db');
const { isLoggedIn } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(isLoggedIn);

// Show all orders of the logged-in user (newest first)
router.get('/', async (req, res, next) => {
  try {
    const orders = await query(
      `SELECT o.id, o.total, o.status, o.created_at, COUNT(oi.id) AS item_count
       FROM orders o LEFT JOIN order_items oi ON oi.order_id = o.id
       WHERE o.user_id = ?
       GROUP BY o.id, o.total, o.status, o.created_at
       ORDER BY o.created_at DESC`,
      [req.session.user.id]
    );
    res.render('orders', { title: 'My Orders', orders });
  } catch (err) { next(err); }
});

// Show one order with its items. Users can only open their OWN orders.
router.get('/:id', async (req, res, next) => {
  try {
    const [order] = await query(
      `SELECT o.*, c.code AS coupon_code FROM orders o LEFT JOIN coupons c ON c.id = o.coupon_id
       WHERE o.id = ? AND o.user_id = ?`,
      [Number(req.params.id), req.session.user.id]
    );
    if (!order) return next(); // -> 404 page
    const items = await query(
      `SELECT oi.quantity, oi.unit_price, p.id AS product_id, p.name, p.brand, p.image
       FROM order_items oi JOIN products p ON p.id = oi.product_id WHERE oi.order_id = ?`,
      [order.id]
    );
    res.render('order-details', { title: `Order #${order.id}`, order, items, adminView: false });
  } catch (err) { next(err); }
});

module.exports = router;
