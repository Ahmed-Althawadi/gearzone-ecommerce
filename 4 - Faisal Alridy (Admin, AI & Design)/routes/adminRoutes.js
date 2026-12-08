// routes/adminRoutes.js
// Admin panel (admins only): products CRUD, users, orders, coupons (discounts).
const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const csrf = require('csurf');
const { query } = require('../config/db');
const { isLoggedIn, isAdmin } = require('../middleware/authMiddleware');
const { stripTags } = require('../middleware/securityMiddleware');
const { productRules, couponRules, getErrors } = require('../middleware/validationRules');

const router = express.Router();

// SECURITY: every admin route needs a logged-in user with role = 'admin'
router.use(isLoggedIn, isAdmin);

// ---------------------------------------------------------------------
// Image upload settings (multer): images only, max 2 MB each, random file names
// ---------------------------------------------------------------------
const UPLOAD_DIR = path.join(__dirname, '..', 'public', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, crypto.randomBytes(12).toString('hex') + path.extname(file.originalname).toLowerCase())
  }),
  limits: { fileSize: 2 * 1024 * 1024, files: 4 },
  fileFilter: (req, file, cb) => {
    const okType = /^image\/(jpeg|png|webp|gif)$/.test(file.mimetype);
    const okExt = /\.(jpe?g|png|webp|gif)$/i.test(file.originalname);
    cb(okType && okExt ? null : new Error('Only JPG, PNG, WEBP or GIF images are allowed.'), okType && okExt);
  }
});

// Multipart forms: multer reads the form first, then we sanitize the text and check the CSRF token
const csrfProtection = csrf();
function handleUpload(req, res, next) {
  upload.array('images', 4)(req, res, (err) => {
    if (err) { req.flash('error', err.message); return res.redirect(req.get('Referrer') || '/admin/products'); }
    for (const k of Object.keys(req.body)) if (typeof req.body[k] === 'string') req.body[k] = stripTags(req.body[k]).trim();
    csrfProtection(req, res, (csrfErr) => {
      if (csrfErr) return next(csrfErr);
      res.locals.csrfToken = req.csrfToken(); // fresh token in case the form is shown again
      next();
    });
  });
}

// The admin panel opens on the products page
router.get('/', (req, res) => res.redirect('/admin/products'));

// =====================================================================
// PRODUCTS - list, add, edit, delete
// =====================================================================

// List all products
router.get('/products', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    const products = await query(
      `SELECT p.id, p.name, p.brand, p.price, p.stock, p.image, c.name AS category
       FROM products p JOIN categories c ON c.id = p.category_id
       WHERE p.name LIKE ? OR p.brand LIKE ?
       ORDER BY p.id DESC`, [`%${q}%`, `%${q}%`]);
    res.render('admin/products', { title: 'Manage Products', products, q });
  } catch (err) { next(err); }
});

// Show the "add product" form
router.get('/products/new', async (req, res, next) => {
  try {
    const categories = await query('SELECT id, name FROM categories ORDER BY name');
    res.render('admin/product-form', { title: 'Add Product', product: {}, categories, images: [], isEdit: false });
  } catch (err) { next(err); }
});

// Save a new product
router.post('/products/new', handleUpload, productRules, async (req, res, next) => {
  try {
    const errors = getErrors(req);
    if (!req.files || !req.files.length) errors.push('Please upload at least one product image.');
    if (errors.length) {
      (req.files || []).forEach((f) => fs.unlink(f.path, () => {})); // delete uploaded files if the form is invalid
      const categories = await query('SELECT id, name FROM categories ORDER BY name');
      return res.status(422).render('admin/product-form', { title: 'Add Product', product: req.body, categories, images: [], isEdit: false, error: errors });
    }
    const b = req.body;
    const urls = req.files.map((f) => '/uploads/' + f.filename);
    const result = await query(
      'INSERT INTO products (category_id, name, brand, summary, description, price, stock, image) VALUES (?,?,?,?,?,?,?,?)',
      [Number(b.category_id), b.name, b.brand, b.summary, b.description, Number(b.price), Number(b.stock), urls[0]]);
    for (const url of urls) await query('INSERT INTO product_images (product_id, image_url) VALUES (?,?)', [result.insertId, url]);
    req.flash('success', `Product "${b.name}" was added.`);
    res.redirect('/admin/products');
  } catch (err) { next(err); }
});

// Show the "edit product" form
router.get('/products/:id/edit', async (req, res, next) => {
  try {
    const [product] = await query('SELECT * FROM products WHERE id = ?', [Number(req.params.id)]);
    if (!product) return next();
    const categories = await query('SELECT id, name FROM categories ORDER BY name');
    const images = await query('SELECT id, image_url FROM product_images WHERE product_id = ?', [product.id]);
    res.render('admin/product-form', { title: 'Edit Product', product, categories, images, isEdit: true });
  } catch (err) { next(err); }
});

// Save changes to a product (new images are added to the existing ones)
router.post('/products/:id/edit', handleUpload, productRules, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const [product] = await query('SELECT * FROM products WHERE id = ?', [id]);
    if (!product) return next();
    const errors = getErrors(req);
    if (errors.length) {
      (req.files || []).forEach((f) => fs.unlink(f.path, () => {}));
      const categories = await query('SELECT id, name FROM categories ORDER BY name');
      const images = await query('SELECT id, image_url FROM product_images WHERE product_id = ?', [id]);
      return res.status(422).render('admin/product-form', { title: 'Edit Product', product: { ...req.body, id }, categories, images, isEdit: true, error: errors });
    }
    const b = req.body;
    await query(
      'UPDATE products SET category_id=?, name=?, brand=?, summary=?, description=?, price=?, stock=? WHERE id=?',
      [Number(b.category_id), b.name, b.brand, b.summary, b.description, Number(b.price), Number(b.stock), id]);
    for (const f of req.files || []) {
      await query('INSERT INTO product_images (product_id, image_url) VALUES (?,?)', [id, '/uploads/' + f.filename]);
    }
    req.flash('success', `Product "${b.name}" was updated.`);
    res.redirect('/admin/products');
  } catch (err) { next(err); }
});

// Delete a product
router.post('/products/:id/delete', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const [used] = await query('SELECT COUNT(*) AS n FROM order_items WHERE product_id = ?', [id]);
    if (used.n > 0) {
      // keep order history correct: products that were ordered are set to 0 stock instead of deleted
      await query('UPDATE products SET stock = 0 WHERE id = ?', [id]);
      req.flash('success', 'This product has orders, so it was hidden from sale (stock set to 0) instead of deleted.');
    } else {
      await query('DELETE FROM products WHERE id = ?', [id]);
      req.flash('success', 'Product deleted.');
    }
    res.redirect('/admin/products');
  } catch (err) { next(err); }
});

// =====================================================================
// USERS - view all users
// =====================================================================
router.get('/users', async (req, res, next) => {
  try {
    const users = await query(
      `SELECT u.id, u.name, u.email, u.phone, u.role, u.created_at, COUNT(o.id) AS orders
       FROM users u LEFT JOIN orders o ON o.user_id = u.id
       GROUP BY u.id, u.name, u.email, u.phone, u.role, u.created_at ORDER BY u.created_at DESC`);
    res.render('admin/users', { title: 'Users', users });
  } catch (err) { next(err); }
});

// =====================================================================
// ORDERS - list, details, change status
// =====================================================================
const STATUSES = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];

router.get('/orders', async (req, res, next) => {
  try {
    const orders = await query(
      `SELECT o.id, o.total, o.status, o.created_at, u.name AS customer, u.email
       FROM orders o JOIN users u ON u.id = o.user_id ORDER BY o.created_at DESC`);
    res.render('admin/orders', { title: 'Manage Orders', orders });
  } catch (err) { next(err); }
});

router.get('/orders/:id', async (req, res, next) => {
  try {
    const [order] = await query(
      `SELECT o.*, u.name AS customer, u.email, c.code AS coupon_code FROM orders o
       JOIN users u ON u.id = o.user_id LEFT JOIN coupons c ON c.id = o.coupon_id WHERE o.id = ?`, [Number(req.params.id)]);
    if (!order) return next();
    const items = await query(
      `SELECT oi.quantity, oi.unit_price, p.id AS product_id, p.name, p.brand, p.image
       FROM order_items oi JOIN products p ON p.id = oi.product_id WHERE oi.order_id = ?`, [order.id]);
    res.render('order-details', { title: `Order #${order.id}`, order, items, adminView: true, STATUSES });
  } catch (err) { next(err); }
});

// Change the status of an order (cancelling puts the stock back)
router.post('/orders/:id/status', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const status = req.body.status;
    if (!STATUSES.includes(status)) { req.flash('error', 'Invalid status.'); return res.redirect(`/admin/orders/${id}`); }
    const [order] = await query('SELECT status FROM orders WHERE id = ?', [id]);
    if (!order) return next();
    if (status === 'cancelled' && order.status !== 'cancelled') {
      const items = await query('SELECT product_id, quantity FROM order_items WHERE order_id = ?', [id]);
      for (const it of items) await query('UPDATE products SET stock = stock + ? WHERE id = ?', [it.quantity, it.product_id]);
    }
    await query('UPDATE orders SET status = ? WHERE id = ?', [status, id]);
    req.flash('success', `Order #${id} is now "${status}".`);
    res.redirect(`/admin/orders/${id}`);
  } catch (err) { next(err); }
});

// =====================================================================
// COUPONS / DISCOUNTS - list, add, delete
// =====================================================================
router.get('/coupons', async (req, res, next) => {
  try {
    const coupons = await query(
      `SELECT c.*, COUNT(o.id) AS times_used FROM coupons c LEFT JOIN orders o ON o.coupon_id = c.id
       GROUP BY c.id ORDER BY c.created_at DESC`);
    res.render('admin/coupons', { title: 'Coupons & Discounts', coupons, form: {} });
  } catch (err) { next(err); }
});

router.post('/coupons', couponRules, async (req, res, next) => {
  try {
    const errors = getErrors(req);
    const b = req.body;
    const exists = await query('SELECT id FROM coupons WHERE code = ?', [b.code]);
    if (exists.length) errors.push('This coupon code already exists.');
    if (errors.length) {
      const coupons = await query(
        `SELECT c.*, COUNT(o.id) AS times_used FROM coupons c LEFT JOIN orders o ON o.coupon_id = c.id
         GROUP BY c.id ORDER BY c.created_at DESC`);
      return res.status(422).render('admin/coupons', { title: 'Coupons & Discounts', coupons, form: b, error: errors });
    }
    await query('INSERT INTO coupons (code, discount_percent) VALUES (?,?)', [b.code, Number(b.discount_percent)]);
    req.flash('success', `Coupon ${b.code} created.`);
    res.redirect('/admin/coupons');
  } catch (err) { next(err); }
});

router.post('/coupons/:id/delete', async (req, res, next) => {
  try {
    await query('DELETE FROM coupons WHERE id = ?', [Number(req.params.id)]);
    req.flash('success', 'Coupon deleted.');
    res.redirect('/admin/coupons');
  } catch (err) { next(err); }
});

module.exports = router;
