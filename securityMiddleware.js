// middleware/securityMiddleware.js
// SECURITY helpers: XSS input sanitizing + login rate limiting
const { rateLimit } = require('express-rate-limit');

// Fields that must never be modified (passwords can contain < > etc.)
const SKIP = ['password', 'confirmPassword', 'currentPassword', 'newPassword', '_csrf'];

// XSS prevention (layer 1): strip HTML tags from every text field in the request body.
// Layer 2 is EJS output escaping: all user data is printed with <%= %> (never <%- %>).
function stripTags(value) {
  return value.replace(/<[^>]*>?/g, '').replace(/javascript:/gi, '');
}

function sanitizeBody(req, res, next) {
  if (req.body && typeof req.body === 'object') {
    for (const key of Object.keys(req.body)) {
      if (!SKIP.includes(key) && typeof req.body[key] === 'string') {
        req.body[key] = stripTags(req.body[key]).trim();
      }
    }
  }
  next();
}

// Brute-force protection: max 5 login attempts per 15 minutes per IP
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler: (req, res) => {
    req.flash('error', 'Too many login attempts. Please try again after 15 minutes.');
    res.redirect('/login');
  }
});

module.exports = { sanitizeBody, loginLimiter, stripTags };
