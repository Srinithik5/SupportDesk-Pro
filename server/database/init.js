require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { pool, testConnection } = require('../config/db');

const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

/**
 * Connects to the database, runs schema.sql, and logs the result.
 * Run with: npm run db:init
 */
const runInit = async () => {
  try {
    await testConnection();
    console.log('Database connection established.');

    const schema = fs.readFileSync(SCHEMA_PATH, 'utf-8');
    await pool.query(schema);

    console.log('Database schema initialized successfully.');
  } catch (err) {
    console.error('Database initialization failed:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
};

runInit();