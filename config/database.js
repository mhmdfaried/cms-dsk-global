// config/database.js
const mysql = require("mysql2/promise");

const pool = mysql.createPool({
  host: "nc136.idcloudhosting.cloud",
  user: "dskgloba_admin",
  password: "DSKGlobal2024",
  database: "dskgloba_cms",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

module.exports = pool;
