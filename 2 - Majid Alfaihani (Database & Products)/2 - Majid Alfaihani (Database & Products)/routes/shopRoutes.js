// routes/shopRoutes.js
// Public pages: Home (search + category filter), Product details, Reviews
const express = require('express');
const { query } = require('../config/db');
const { isLoggedIn } = require('../middleware/authMiddleware');
const { reviewRules, getErrors } = require('../middleware/validationRules');
const ai = require('../utils/aiFeatures');

const router = express.Router();

// ---------- HOME: product grid + search bar + category filter ----------
// Examples: /?q=razer   /?category=mice   /?q=wireless&category=mice
router.get('/', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 100);
    const category = String(req.query.category || '');

    // build the WHERE part safely: user input only goes into the ? placeholders
    const where = [];
    const params = [];
    if (q) { where.push('(p.name LIKE ? OR p.brand LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }
    if (category) { where.push('c.slug = ?'); params.push(category); }

    const products = await query(
      `SELECT p.id, p.name, p.brand, p.summary, p.price, p.stock, p.image
       FROM products p JOIN categories c ON c.id = p.category_id
       ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
       ORDER BY p.id`,
      params
    );
    res.locals.searchQuery = q;
    res.render('home', { title: 'GearZone - PC & Gaming Accessories', products, q, category });
  } catch (err) { next(err); }
});

// ---------- PRODUCT DETAILS ----------
router.get('/product/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return next();
    const [product] = await query(
      `SELECT p.*, c.name AS category, c.slug AS category_slug
       FROM products p JOIN categories c ON c.id = p.category_id WHERE p.id = ?`, [id]);
    if (!product) return next();

    const images = await query('SELECT image_url FROM product_images WHERE product_id = ? ORDER BY id', [id]);
    const reviews = await query(
      `SELECT r.*, u.name AS user_name FROM reviews r JOIN users u ON u.id = r.user_id
       WHERE r.product_id = ? ORDER BY r.created_at DESC`, [id]);
    const avg = reviews.length ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1) : 0;
    const sentimentSummary = {
      positive: reviews.filter((r) => r.sentiment_label === 'positive').length,
      neutral: reviews.filter((r) => r.sentiment_label === 'neutral').length,
      negative: reviews.filter((r) => r.sentiment_label === 'negative').length
    };

    // a logged-in user can write one review per product
    const canReview = !!req.session.user && !reviews.some((r) => r.user_id === req.session.user.id);

    res.render('product', { title: product.name, product, images, reviews, avg, sentimentSummary, canReview });
  } catch (err) { next(err); }
});

// ---------- ADD REVIEW (logged in only) ----------
router.post('/product/:id/review', isLoggedIn, reviewRules, async (req, res, next) => {
  const id = Number(req.params.id);
  try {
    const errors = getErrors(req);
    if (errors.length) { req.flash('error', errors.join(' ')); return res.redirect(`/product/${id}#reviews`); }
    const [p] = await query('SELECT id FROM products WHERE id = ?', [id]);
    if (!p) return next();
    const exists = await query('SELECT id FROM reviews WHERE user_id = ? AND product_id = ?', [req.session.user.id, id]);
    if (exists.length) { req.flash('error', 'You already reviewed this product.'); return res.redirect(`/product/${id}#reviews`); }

    const s = ai.analyzeSentiment(req.body.comment); // AI: sentiment analysis
    await query(
      'INSERT INTO reviews (user_id, product_id, rating, comment, sentiment_score, sentiment_label) VALUES (?,?,?,?,?,?)',
      [req.session.user.id, id, Number(req.body.rating), req.body.comment, s.score, s.label]
    );
    req.flash('success', `Thanks for your review! Our AI detected a ${s.label} sentiment.`);
    res.redirect(`/product/${id}#reviews`);
  } catch (err) { next(err); }
});

module.exports = router;
