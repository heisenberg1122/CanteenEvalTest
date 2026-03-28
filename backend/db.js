const { Pool } = require('pg');

// Supports both DATABASE_URL and discrete PG* env vars.
const hasDatabaseUrl = Boolean(process.env.DATABASE_URL);
const isLocalHost = /localhost|127\.0\.0\.1/i.test(process.env.PGHOST || '') ||
    /localhost|127\.0\.0\.1/i.test(process.env.DATABASE_URL || '');

const poolConfig = hasDatabaseUrl
    ? { connectionString: process.env.DATABASE_URL }
    : {
        user: process.env.PGUSER,
        password: process.env.PGPASSWORD,
        host: process.env.PGHOST,
        port: Number(process.env.PGPORT || 5432),
        database: process.env.PGDATABASE
    };

// Most local PostgreSQL setups do not use SSL. Hosted DBs usually require it.
if (!isLocalHost) {
    poolConfig.ssl = { rejectUnauthorized: false };
}

const pool = new Pool(poolConfig);

// 🛠️ THE FIX: Auto-initialize the table on startup.
// This guarantees the table exists in the exact database Node is connected to.
async function initDB() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS feedbacks (
                id SERIAL PRIMARY KEY,
                customer_name VARCHAR(100),
                rating INTEGER CHECK (rating >= 1 AND rating <= 5),
                comment TEXT,
                signature TEXT NOT NULL,
                public_key TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);
        console.log("✅ Database initialized: 'feedbacks' table is ready.");
    } catch (err) {
        console.error("❌ Failed to create table. Check your PostgreSQL config:", err.message);
    }
}

// Run the initialization immediately
initDB();

async function addFeedback({ customer_name, rating, comment, signature, public_key }) {
    const result = await pool.query(
        `INSERT INTO feedbacks (customer_name, rating, comment, signature, public_key)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [customer_name, rating, comment, signature, public_key]
    );
    return result.rows[0];
}

async function getAllFeedback() {
    const result = await pool.query(
        `SELECT * FROM feedbacks ORDER BY created_at DESC`
    );
    return result.rows;
}

module.exports = { addFeedback, getAllFeedback };