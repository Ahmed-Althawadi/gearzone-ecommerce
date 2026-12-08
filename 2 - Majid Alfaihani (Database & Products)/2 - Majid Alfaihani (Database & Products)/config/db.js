// config/db.js
// MySQL connection pool using mysql2/promise.
// SECURITY: every query in this project uses "?" placeholders (prepared statements)
// so user input is never concatenated into SQL -> prevents SQL injection.
const mysql = require('mysql2/promise');
require('dotenv').config({ quiet: true });

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'gearzone_db',
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true
});

// Small helper: run a prepared statement and return rows
async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

module.exports = { pool, query };
