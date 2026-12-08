// middleware/validationRules.js
// SECURITY: Server-side input validation with express-validator
// (client-side validation is done with HTML5 attributes + /public/js/main.js)
const { body, validationResult } = require('express-validator');

const passwordRule = (field) =>
  body(field)
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters.')
    .matches(/[A-Z]/).withMessage('Password must contain an uppercase letter.')
    .matches(/[a-z]/).withMessage('Password must contain a lowercase letter.')
    .matches(/[0-9]/).withMessage('Password must contain a number.');

const registerRules = [
  body('name').trim().isLength({ min: 3, max: 100 }).withMessage('Name must be 3-100 characters.'),
  body('email').trim().isEmail().withMessage('Enter a valid email address.').normalizeEmail({ gmail_remove_dots: false }),
  passwordRule('password'),
  body('confirmPassword').custom((v, { req }) => v === req.body.password).withMessage('Passwords do not match.'),
  body('phone').trim().matches(/^(05\d{8}|\+9665\d{8})$/).withMessage('Phone must be a valid Saudi number (05XXXXXXXX).'),
  body('address').trim().isLength({ min: 5, max: 255 }).withMessage('Address must be 5-255 characters.')
];

const loginRules = [
  body('email').trim().isEmail().withMessage('Enter a valid email address.').normalizeEmail({ gmail_remove_dots: false }),
  body('password').notEmpty().withMessage('Password is required.')
];

const profileRules = [
  body('name').trim().isLength({ min: 3, max: 100 }).withMessage('Name must be 3-100 characters.'),
  body('phone').trim().matches(/^(05\d{8}|\+9665\d{8})$/).withMessage('Phone must be a valid Saudi number (05XXXXXXXX).'),
  body('address').trim().isLength({ min: 5, max: 255 }).withMessage('Address must be 5-255 characters.')
];

const changePasswordRules = [
  body('currentPassword').notEmpty().withMessage('Current password is required.'),
  passwordRule('newPassword'),
  body('confirmPassword').custom((v, { req }) => v === req.body.newPassword).withMessage('Passwords do not match.')
];

const checkoutRules = [
  body('full_name').trim().isLength({ min: 3, max: 100 }).withMessage('Full name is required (3-100 characters).'),
  body('phone').trim().matches(/^(05\d{8}|\+9665\d{8})$/).withMessage('Phone must be a valid Saudi number (05XXXXXXXX).'),
  body('shipping_address').trim().isLength({ min: 5, max: 255 }).withMessage('Shipping address is required (5-255 characters).'),
  body('city').trim().isLength({ min: 2, max: 60 }).withMessage('City is required.'),
  body('payment_method').equals('cod').withMessage('Only Cash on Delivery is available.')
];

const reviewRules = [
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5.'),
  body('comment').trim().isLength({ min: 5, max: 1000 }).withMessage('Review must be 5-1000 characters.')
];

const productRules = [
  body('name').trim().isLength({ min: 3, max: 150 }).withMessage('Product name must be 3-150 characters.'),
  body('brand').trim().isLength({ min: 2, max: 60 }).withMessage('Brand is required.'),
  body('summary').trim().isLength({ min: 5, max: 255 }).withMessage('Summary must be 5-255 characters.'),
  body('description').trim().isLength({ min: 10 }).withMessage('Description must be at least 10 characters.'),
  body('price').isFloat({ min: 0.01, max: 1000000 }).withMessage('Price must be a positive number.'),
  body('stock').isInt({ min: 0, max: 100000 }).withMessage('Stock must be 0 or more.'),
  body('category_id').isInt({ min: 1 }).withMessage('Choose a category.')
];

const couponRules = [
  body('code').trim().isLength({ min: 3, max: 30 }).isAlphanumeric().withMessage('Code must be 3-30 letters/numbers.').toUpperCase(),
  body('discount_percent').isInt({ min: 1, max: 100 }).withMessage('Discount must be between 1 and 100 percent.')
];

// Returns the list of error messages (or empty array)
function getErrors(req) {
  return validationResult(req).array().map((e) => e.msg);
}

module.exports = {
  registerRules, loginRules, profileRules, changePasswordRules,
  checkoutRules, reviewRules, productRules, couponRules, getErrors
};
