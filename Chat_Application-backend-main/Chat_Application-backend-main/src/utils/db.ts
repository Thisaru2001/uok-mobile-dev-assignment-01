// db.ts
import mysql from "mysql2";

// Use a pool instead of a single connection for better concurrency
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,         // adjust as needed
  queueLimit: 0,
});

const normalizeDatabase = async () => {
  pool.getConnection((err, connection) => {
    if (err) {
      console.error("Database normalization connection error:", err.message);
      return;
    }

    connection.query(`
      UPDATE users
      SET first_name = COALESCE(NULLIF(TRIM(first_name), ''), 'User')
      WHERE first_name IS NULL OR TRIM(first_name) = ''
    `, (err) => {
      if (err) console.error("Normalize users error:", err.message);
    });

    connection.query(`
      UPDATE chats
      SET name = CASE
        WHEN is_group = 1 THEN COALESCE(NULLIF(TRIM(name), ''), 'Group Chat')
        ELSE COALESCE(NULLIF(TRIM(name), ''), 'Private Chat')
      END
      WHERE name IS NULL OR TRIM(name) = ''
    `, (err) => {
      if (err) console.error("Normalize chats error:", err.message);
    });

    connection.query(`
      UPDATE messages
      SET message = COALESCE(NULLIF(TRIM(message), ''), 'Empty message')
      WHERE message IS NULL OR TRIM(message) = ''
    `, (err) => {
      if (err) console.error("Normalize messages error:", err.message);
    });

    connection.query(`
      UPDATE stories
      SET content = COALESCE(NULLIF(TRIM(content), ''), '')
      WHERE content IS NULL OR TRIM(content) = ''
    `, (err) => {
      if (err) console.error("Normalize stories error:", err.message);
    });

    connection.query(`
      ALTER TABLE users
      MODIFY first_name VARCHAR(100) NOT NULL DEFAULT 'User'
    `, (err) => {
      if (err) console.error("Alter users error:", err.message);
    });

    connection.query(`
      ALTER TABLE chats
      MODIFY name VARCHAR(100) NULL DEFAULT 'Private Chat'
    `, (err) => {
      if (err) console.error("Alter chats error:", err.message);
    });

    connection.query(`
      ALTER TABLE messages
      MODIFY message TEXT NOT NULL
    `, (err) => {
      if (err) console.error("Alter messages error:", err.message);
    });

    connection.query(`
      ALTER TABLE stories
      MODIFY content TEXT NOT NULL
    `, (err) => {
      if (err) console.error("Alter stories error:", err.message);
    });

    connection.release();
  });
};

// Optional: test connection on startup
pool.getConnection((err, connection) => {
  if (err) {
    console.error("❌ Database connection failed:", err.message);
  } else {
    console.log(`✅ Connected to MySQL database (${process.env.DB_NAME})`);
    connection.release();
    void normalizeDatabase();
  }
});

export default pool;