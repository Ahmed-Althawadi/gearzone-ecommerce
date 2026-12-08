// database/setupDatabase.js
// Run with:  npm run setup-db
// 1) Creates the database + tables from schema.sql
// 2) Generates product images (SVG) into /public/images/products
// 3) Inserts sample data (users with bcrypt-hashed passwords, products, orders, reviews)
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const Sentiment = require('sentiment');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const sentiment = new Sentiment();
const IMG_DIR = path.join(__dirname, '..', 'public', 'images', 'products');

const categories = [
  ['Keyboards', 'keyboards', '⌨️'],
  ['Mice', 'mice', '🖱️'],
  ['Headsets', 'headsets', '🎧'],
  ['Monitors', 'monitors', '🖥️'],
  ['Controllers', 'controllers', '🎮'],
  ['Mousepads', 'mousepads', '🟫'],
  ['Microphones', 'microphones', '🎙️'],
  ['Gaming Chairs', 'gaming-chairs', '💺']
];

// [category slug, name, brand, price, stock, summary]
const products = [
  ['keyboards', 'BlackWidow V4 Mechanical Keyboard', 'Razer', 649, 25, 'Full-size mechanical keyboard with green switches and Chroma RGB.'],
  ['keyboards', 'G915 TKL Wireless Keyboard', 'Logitech', 899, 12, 'Low-profile tenkeyless wireless keyboard with LIGHTSPEED.'],
  ['keyboards', 'Alloy Origins 60 Keyboard', 'HyperX', 349, 40, 'Compact 60% keyboard with HyperX Red linear switches.'],
  ['keyboards', 'K70 RGB PRO Keyboard', 'Corsair', 599, 3, 'Tournament-grade keyboard with 8,000Hz polling.'],
  ['mice', 'G502 HERO Gaming Mouse', 'Logitech', 199, 60, 'Iconic wired gaming mouse with HERO 25K sensor and 11 buttons.'],
  ['mice', 'DeathAdder V3 Pro', 'Razer', 549, 18, 'Ultra-light 63g wireless esports mouse.'],
  ['mice', 'Pulsefire Haste 2', 'HyperX', 189, 35, 'Lightweight 53g wired mouse with honeycomb-free shell.'],
  ['mice', 'Rival 3 Wireless', 'SteelSeries', 179, 2, 'Dual wireless (2.4GHz + Bluetooth) mouse with 400h battery.'],
  ['headsets', 'Cloud II Gaming Headset', 'HyperX', 349, 50, 'Legendary comfort with virtual 7.1 surround sound.'],
  ['headsets', 'Arctis Nova Pro Wireless', 'SteelSeries', 1399, 8, 'Premium wireless headset with active noise cancellation and hot-swap battery.'],
  ['headsets', 'BlackShark V2 X', 'Razer', 229, 30, 'Lightweight esports headset with TriForce 50mm drivers.'],
  ['monitors', 'Odyssey G5 27" Curved Monitor', 'Samsung', 1199, 10, '27-inch 1440p 165Hz curved gaming monitor.'],
  ['monitors', 'UltraGear 24" 144Hz Monitor', 'LG', 749, 22, 'Fast IPS 1080p monitor with 1ms response for esports.'],
  ['monitors', 'ROG Swift 27" 240Hz OLED', 'ASUS', 3299, 4, 'Top-tier QHD OLED monitor with 240Hz and 0.03ms response.'],
  ['controllers', 'Xbox Wireless Controller', 'Microsoft', 249, 45, 'Official Xbox controller, works with PC via Bluetooth.'],
  ['controllers', 'DualSense Wireless Controller', 'Sony', 299, 28, 'PS5 controller with haptic feedback and adaptive triggers.'],
  ['controllers', 'Wolverine V2 Pro', 'Razer', 999, 6, 'Pro wireless controller with mecha-tactile buttons and remappable paddles.'],
  ['mousepads', 'QcK Heavy XXL Mousepad', 'SteelSeries', 149, 70, 'Extra-large thick cloth mousepad covering the whole desk.'],
  ['mousepads', 'Gigantus V2 XXL', 'Razer', 119, 55, 'Soft gaming mouse mat optimized for all sensors.'],
  ['microphones', 'QuadCast S USB Microphone', 'HyperX', 599, 15, 'RGB USB condenser mic with 4 polar patterns for streaming.'],
  ['microphones', 'Yeti GX Dynamic Mic', 'Logitech', 549, 9, 'Dynamic supercardioid mic built for gaming voice.'],
  ['gaming-chairs', 'T3 Rush Gaming Chair', 'Corsair', 1299, 7, 'Breathable fabric gaming chair with 4D armrests.'],
  ['gaming-chairs', 'Iskur Ergonomic Chair', 'Razer', 2199, 5, 'Ergonomic gaming chair with built-in adjustable lumbar support.', 'Material: Synthetic leather\nLumbar: Built-in adjustable curve\nArmrests: 4D\nRecline: 139 degrees\nMax load: 136 kg']
];

const brandColors = {
  Razer: ['#00c853', '#0b3d1c'], Logitech: ['#00b8fc', '#0a2a4a'], HyperX: ['#e31837', '#3a0a12'],
  Corsair: ['#ffd400', '#3a3200'], SteelSeries: ['#ff5200', '#3a1500'], Samsung: ['#1428a0', '#0a1030'],
  LG: ['#a50034', '#2a0010'], ASUS: ['#7b2ff7', '#1e0a40'], Microsoft: ['#107c10', '#062a06'], Sony: ['#2f6fdf', '#0a1a3a']
};

function escXml(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

function makeSvg(name, brand, icon, variant) {
  const [c1, c2] = brandColors[brand] || ['#6c5ce7', '#1a1a2e'];
  const angles = [[0, 0, 1, 1], [1, 0, 0, 1], [0, 1, 1, 0]];
  const [x1, y1, x2, y2] = angles[variant];
  const labels = ['', 'Side view', 'Detail view'];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">
  <defs><linearGradient id="g" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">
    <stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
  <rect width="600" height="600" fill="url(#g)"/>
  <circle cx="300" cy="260" r="${150 - variant * 20}" fill="rgba(255,255,255,0.10)"/>
  <text x="300" y="${310 - variant * 10}" font-size="${170 - variant * 25}" text-anchor="middle" font-family="Segoe UI Emoji, Apple Color Emoji, sans-serif">${icon}</text>
  <text x="300" y="480" font-size="30" font-weight="700" fill="#fff" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif">${escXml(brand.toUpperCase())}</text>
  <text x="300" y="520" font-size="22" fill="rgba(255,255,255,0.85)" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif">${escXml(name.length > 34 ? name.slice(0, 33) + '…' : name)}</text>
  ${labels[variant] ? `<text x="300" y="60" font-size="20" fill="rgba(255,255,255,0.7)" text-anchor="middle" font-family="Segoe UI, Arial">${labels[variant]}</text>` : ''}
</svg>`;
}

const reviewTexts = [
  [5, 'Amazing quality, I love it! Best purchase for my setup, highly recommend.'],
  [5, 'Excellent product, super comfortable and works perfectly. Great value.'],
  [4, 'Very good, nice build and fast delivery. Happy with it.'],
  [3, 'It is okay. Does the job but nothing special for the price.'],
  [2, 'Disappointed, the software is buggy and annoying to set up.'],
  [1, 'Terrible, it broke after one week. Waste of money, very bad.'],
  [4, 'Great performance in games, the RGB looks awesome.'],
  [5, 'Perfect! Smooth, responsive and beautiful design.']
];

async function main() {
  console.log('Connecting to MySQL...');
  const root = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true
  });

  console.log('Creating database and tables from schema.sql...');
  await root.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  await root.end();

  const db = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'gearzone_db'
  });

  // ---- Users (bcrypt, 12 salt rounds) ----
  console.log('Inserting users...');
  const adminHash = await bcrypt.hash('Admin123', 12);
  const userHash = await bcrypt.hash('User@1234', 12);
  const users = [
    ['Admin', 'admin@gmail.com', adminHash, '0500000000', 'Al Khobar, Saudi Arabia', 'admin'],
    ['Ahmed Althawadi', 'ahmed@gmail.com', userHash, '0501111111', 'Dammam, Saudi Arabia', 'user'],
    ['Majid Alfaihani', 'majid@gmail.com', userHash, '0502222222', 'Al Khobar, Saudi Arabia', 'user'],
    ['Jamal Albazee', 'jamal@gmail.com', userHash, '0503333333', 'Dhahran, Saudi Arabia', 'user'],
    ['Faisal Alridy', 'faisal@gmail.com', userHash, '0504444444', 'Riyadh, Saudi Arabia', 'user'],
    ['Sara Gamer', 'sara@gmail.com', userHash, '0505555555', 'Jeddah, Saudi Arabia', 'user']
  ];
  for (const u of users) {
    await db.execute('INSERT INTO users (name,email,password_hash,phone,address,role) VALUES (?,?,?,?,?,?)', u);
  }

  // ---- Categories ----
  console.log('Inserting categories...');
  const catIds = {};
  const catIcons = {};
  for (const [name, slug, icon] of categories) {
    const [r] = await db.execute('INSERT INTO categories (name,slug,icon) VALUES (?,?,?)', [name, slug, icon]);
    catIds[slug] = r.insertId;
    catIcons[slug] = icon;
  }

  // ---- Products + images ----
  console.log('Generating images and inserting products...');
  fs.mkdirSync(IMG_DIR, { recursive: true });
  const productIds = [];
  for (let i = 0; i < products.length; i++) {
    const [slug, name, brand, price, stock, summary] = products[i];
    const base = `p${i + 1}`;
    for (let v = 0; v < 3; v++) {
      fs.writeFileSync(path.join(IMG_DIR, `${base}_${v}.svg`), makeSvg(name, brand, catIcons[slug], v));
    }
    const description = `The ${name} by ${brand} is built for gamers who want reliable performance and comfort. ${summary} ` +
      `It is a great choice for competitive play, streaming and everyday use, and it fits perfectly into any PC gaming setup.`;
    const [r] = await db.execute(
      'INSERT INTO products (category_id,name,brand,summary,description,price,stock,image) VALUES (?,?,?,?,?,?,?,?)',
      [catIds[slug], name, brand, summary, description, price, stock, `/images/products/${base}_0.svg`]
    );
    productIds.push(r.insertId);
    for (let v = 0; v < 3; v++) {
      await db.execute('INSERT INTO product_images (product_id,image_url) VALUES (?,?)', [r.insertId, `/images/products/${base}_${v}.svg`]);
    }
  }

  // ---- Coupons ----
  console.log('Inserting coupons...');
  await db.execute("INSERT INTO coupons (code, discount_percent) VALUES ('WELCOME10', 10)");
  await db.execute("INSERT INTO coupons (code, discount_percent) VALUES ('GAMER20', 20)");

  // ---- Sample orders (so order history and the admin dashboard have data) ----
  console.log('Inserting sample orders...');
  // each list = the products (by index) in one sample order
  const bundles = [
    [0, 4, 17], [0, 4, 17], [1, 5, 18], [4, 17], [4, 17, 8], [8, 19], [8, 19, 4],
    [11, 4], [12, 6, 18], [14, 8], [15, 10], [2, 6], [3, 4, 17], [21, 11], [13, 9], [5, 18, 1], [7, 17]
  ];
  for (let i = 0; i < bundles.length; i++) {
    const userId = 2 + (i % 5);
    const daysAgo = Math.floor((i * 29) / bundles.length) + 1;
    let subtotal = 0;
    const items = bundles[i].map((idx) => {
      const qty = 1 + (i % 2);
      subtotal += products[idx][3] * qty;
      return [productIds[idx], qty, products[idx][3]];
    });
    const [o] = await db.execute(
      `INSERT INTO orders (user_id,subtotal,discount,total,full_name,phone,shipping_address,city,status,created_at)
       VALUES (?,?,0,?,?,?,?,?,?, DATE_SUB(NOW(), INTERVAL ? DAY))`,
      [userId, subtotal, subtotal, users[userId - 1][0], users[userId - 1][3], users[userId - 1][4], 'Dammam',
        ['delivered', 'shipped', 'processing', 'pending'][i % 4], daysAgo]
    );
    for (const [pid, qty, price] of items) {
      await db.execute('INSERT INTO order_items (order_id,product_id,quantity,unit_price) VALUES (?,?,?,?)', [o.insertId, pid, qty, price]);
    }
  }

  // ---- Reviews with sentiment analysis ----
  console.log('Inserting reviews (with sentiment analysis)...');
  let k = 0;
  for (let p = 0; p < productIds.length; p++) {
    const count = 1 + (p % 3);
    for (let j = 0; j < count; j++) {
      const [rating, text] = reviewTexts[k % reviewTexts.length];
      k++;
      const s = sentiment.analyze(text).score;
      const label = s > 1 ? 'positive' : s < -1 ? 'negative' : 'neutral';
      await db.execute(
        'INSERT INTO reviews (user_id,product_id,rating,comment,sentiment_score,sentiment_label) VALUES (?,?,?,?,?,?)',
        [2 + ((p + j) % 5), productIds[p], rating, text, s, label]
      );
    }
  }

  await db.end();
  console.log('\nDone! Database "gearzone_db" is ready.');
  console.log('Admin login: admin@gmail.com / Admin123');
  console.log('User login : ahmed@gmail.com / User@1234');
}

main().catch((err) => {
  console.error('\nSetup failed:', err.message);
  if (err.code === 'ECONNREFUSED') console.error('-> MySQL is not running. Start MySQL (e.g. from the XAMPP Control Panel) and try again.');
  if (err.code === 'ER_ACCESS_DENIED_ERROR') console.error('-> Wrong DB_USER / DB_PASSWORD in your .env file.');
  process.exit(1);
});
