// routes/cartRoutes.js
// Shopping cart page: view, add, update quantity, remove items.
// Every route here is protected: only logged-in users can use the cart.
const express = require('express');
const { query } = require('../config/db');
const { isLoggedIn } = require('../middleware/authMiddleware');

const router = express.Router();

// Protect all cart routes (Add to Cart only works when logged in)
router.use(isLoggedIn);

// Helper: get the cart items of a user with product info and line totals
async function getCart(userId) {
  const items = await query(
    `SELECT ci.id, ci.quantity, p.id AS product_id, p.name, p.brand, p.price, p.stock, p.image,
            (ci.quantity * p.price) AS line_total
     FROM cart_items ci JOIN products p ON p.id = ci.product_id
     WHERE ci.user_id = ? ORDER BY ci.added_at DESC`,
    [userId]
  );
  const subtotal = items.reduce((sum, i) => sum + Number(i.line_total), 0);
  return { items, subtotal };
}

// Show the cart page
router.get('/', async (req, res, next) => {
  try {
    const { items, subtotal } = await getCart(req.session.user.id);
    res.render('cart', { title: 'Your cart', items, subtotal });
  } catch (err) { next(err); }
});

// Add a product to the cart (or increase its quantity if already there)
router.post('/add/:productId', async (req, res, next) => {
  try {
    const productId = Number(req.params.productId);
    const qty = Math.max(1, Math.min(10, parseInt(req.body.quantity, 10) || 1));

    // Make sure the product exists and has stock
    const [product] = await query('SELECT id, name, stock FROM products WHERE id = ?', [productId]);
    if (!product) { req.flash('error', 'Product not found.'); return res.redirect('/'); }
    if (product.stock < 1) { req.flash('error', 'Sorry, this product is out of stock.'); return res.redirect(`/product/${productId}`); }

    // Do not allow more than the available stock
    const [existing] = await query('SELECT quantity FROM cart_items WHERE user_id = ? AND product_id = ?', [req.session.user.id, productId]);
    const newQty = Math.min(product.stock, (existing ? existing.quantity : 0) + qty);

    await query(
      `INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?,?,?)
       ON DUPLICATE KEY UPDATE quantity = ?`,
      [req.session.user.id, productId, newQty, newQty]
    );
    req.flash('success', `${product.name} was added to your cart.`);
    res.redirect(req.body.redirect === 'cart' ? '/cart' : `/product/${productId}`);
  } catch (err) { next(err); }
});

// Change the quantity of one cart item
router.post('/update/:itemId', async (req, res, next) => {
  try {
    const qty = parseInt(req.body.quantity, 10);
    const [item] = await query(
      `SELECT ci.id, p.stock FROM cart_items ci JOIN products p ON p.id = ci.product_id
       WHERE ci.id = ? AND ci.user_id = ?`, [req.params.itemId, req.session.user.id]); // user can only edit their own cart
    if (!item) return res.redirect('/cart');

    if (!qty || qty < 1) {
      await query('DELETE FROM cart_items WHERE id = ? AND user_id = ?', [item.id, req.session.user.id]);
    } else {
      await query('UPDATE cart_items SET quantity = ? WHERE id = ? AND user_id = ?',
        [Math.min(qty, item.stock), item.id, req.session.user.id]);
      if (qty > item.stock) req.flash('error', `Only ${item.stock} left in stock.`);
    }
    res.redirect(req.body.back === 'checkout' ? '/checkout' : '/cart');
  } catch (err) { next(err); }
});

// Remove one item from the cart
router.post('/remove/:itemId', async (req, res, next) => {
  try {
    await query('DELETE FROM cart_items WHERE id = ? AND user_id = ?', [req.params.itemId, req.session.user.id]);
    req.flash('success', 'Item removed from your cart.');
    res.redirect('/cart');
  } catch (err) { next(err); }
});

module.exports = router;
module.exports.getCart = getCart;
