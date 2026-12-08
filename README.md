# 🎮 GearZone - PC & Gaming Accessories Store

E-Commerce website for the **ITAP 4371 E-Commerce** course project (Fall 2026).
Built with **Node.js, Express.js, MySQL, EJS, HTML/CSS/JS**.

GearZone sells PC and gaming accessories (keyboards, mice, headsets, monitors, controllers, mousepads,
microphones, gaming chairs). Gamers can browse, search, filter and buy products online.

## 👥 Team

| Name | Student ID |
|------|-----------|
| Ahmed Althawadi | 202101585 |
| Majid Alfaihani | 201902380 |
| Jamal Albazee | 202101707 |
| Faisal Alridy | 202101094 |

See [docs/TEAM-SPLIT.md](docs/TEAM-SPLIT.md) for who built what.

---

## ✅ How to run the project

### 1. Install the requirements
- [Node.js](https://nodejs.org) 18 or newer
- MySQL 8 (or XAMPP's MySQL/MariaDB) running on port 3306

### 2. Install the packages
```bash
npm install
```

### 3. Create the `.env` file
Copy `.env.example` to `.env` and set your MySQL user and password:
```
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=gearzone_db
SESSION_SECRET=put_a_long_random_string_here
```

### 4. Create the database (tables + sample data)
```bash
npm run setup-db
```
This runs `database/schema.sql`, creates the product images, and inserts sample users, 23 products,
orders, coupons and reviews.

### 5. Start the website
```bash
npm start
```
Open **http://localhost:3000**

### 🔑 Demo accounts
| Role | Email | Password |
|------|-------|----------|
| Admin | admin@gmail.com | Admin123 |
| Customer | ahmed@gmail.com | User@1234 |

Coupons to try: `WELCOME10` (10% off), `GAMER20` (20% off).

---

## 📁 Project structure

```
ecommerce-project/
├── server.js                  # App entry: security middleware, sessions, routes
├── config/db.js               # MySQL connection pool (prepared statements)
├── .env / .env.example        # Secrets and DB settings
├── routes/
│   ├── shopRoutes.js          # Home (search + category filter), product details, reviews
│   ├── authRoutes.js          # Register, login, logout
│   ├── cartRoutes.js          # Shopping cart
│   ├── checkoutRoutes.js      # Checkout, coupon, place order, order success page
│   ├── ordersRoutes.js        # Order history + order details
│   ├── accountRoutes.js       # My account: profile + change password
│   └── adminRoutes.js         # Admin panel (products, users, orders, coupons)
├── middleware/
│   ├── authMiddleware.js      # isLoggedIn, isAdmin, isGuest (role-based access)
│   ├── securityMiddleware.js  # XSS input sanitizing + login rate limiting
│   └── validationRules.js     # express-validator rules for every form
├── utils/aiFeatures.js        # AI: review sentiment analysis
├── views/                     # EJS pages
│   ├── partials/              # head, header, footer, flash, product-card
│   └── admin/                 # admin pages
├── public/                    # css, js, images, uploads
├── database/
│   ├── schema.sql             # Database schema (9 tables)
│   └── setupDatabase.js       # Creates DB + sample data
└── docs/                      # ER diagram, team split, guidelines
```

---

## 📄 Pages

**Mandatory:** Home `/` · Product details `/product/:id` · Checkout `/checkout` · Register `/register` + Login `/login`

**Additional (from the guidelines list):** Shopping cart `/cart` · My Account `/account` ·
Order history & details `/orders`, `/orders/:id` · Admin panel `/admin` · Coupon management `/admin/coupons` ·
Product reviews & ratings section · Order success page `/order-success/:id`

## 🔒 Security features (all 8)
1. **Password hashing** - bcryptjs, 12 salt rounds
2. **SQL injection prevention** - mysql2 prepared statements (`?`) everywhere
3. **XSS prevention** - EJS `<%= %>` escaping + input tag stripping
4. **Authentication & authorization** - sessions, middleware on /cart /checkout /admin, user/admin roles
5. **CSRF protection** - csurf on every POST form
6. **Input validation** - client-side (HTML5 + JS) and server-side (express-validator)
7. **Secure sessions** - HttpOnly, SameSite, 2h expiry, session regenerated on login, secrets in `.env`
8. **Rate limiting** - 5 failed logins per 15 min (express-rate-limit)

## 🤖 AI feature
**Sentiment analysis on product reviews** (Moderate level) - when a user posts a review, the `sentiment` npm library
scores the words and labels the review positive / neutral / negative. The labels are shown on the product page.

## 🗄 Database
9 normalized tables: `users`, `categories`, `products`, `product_images`, `cart_items`,
`coupons`, `orders`, `order_items`, `reviews`.
See [database/schema.sql](database/schema.sql) and the [ER diagram](docs/ER-diagram.md).
