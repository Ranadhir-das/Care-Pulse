const { Pool } = require('pg');
const env = require('./config/env');

const sslConfig = env.DB_SSL
  ? { rejectUnauthorized: env.DB_SSL_REJECT_UNAUTHORIZED }
  : false;

const poolConfig = env.DATABASE_URL
  ? {
      connectionString: env.DATABASE_URL,
      ssl: sslConfig,
    }
  : {
      user: env.DB_USER,
      host: env.DB_HOST,
      database: env.DB_NAME,
      password: env.DB_PASSWORD,
      port: env.DB_PORT,
      ssl: sslConfig,
    };

const pool = new Pool(poolConfig);

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

module.exports = pool;
