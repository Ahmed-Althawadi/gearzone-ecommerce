// middleware/authMiddleware.js
// SECURITY: Authentication & Authorization (session-based + role-based access)

// Only logged-in users can continue. Otherwise redirect to /login with a flash message.
function isLoggedIn(req, res, next) {
  if (req.session.user) return next();
  if (req.xhr || (req.headers.accept || '').includes('application/json')) {
    return res.status(401).json({ error: 'Please log in first.' });
  }
  req.flash('error', 'Please log in first to continue.');
  // remember where to send the user back after login (for a POST like "Add to Cart", go back to the product page)
  if (req.method === 'GET') {
    req.session.returnTo = req.originalUrl;
  } else {
    try { req.session.returnTo = new URL(req.get('Referrer') || '/').pathname; } catch (e) { req.session.returnTo = '/'; }
  }
  return res.redirect('/login');
}

// Only admins can continue (role-based access control).
function isAdmin(req, res, next) {
  if (req.session.user && req.session.user.role === 'admin') return next();
  return res.status(403).render('error', {
    title: 'Access denied',
    code: 403,
    message: 'You do not have permission to view this page.'
  });
}

// Logged-in users should not see login/register pages again.
function isGuest(req, res, next) {
  if (!req.session.user) return next();
  return res.redirect('/');
}

module.exports = { isLoggedIn, isAdmin, isGuest };
