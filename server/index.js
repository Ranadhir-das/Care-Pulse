const os = require('os');
const env = require('./config/env');
const app = require('./app');
const pool = require('./db');

const getLanAddresses = () => {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const list of Object.values(nets)) {
    for (const net of list || []) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
};

if (require.main === module) {
  const HOST = process.env.HOST || '0.0.0.0';
  const server = app.listen(env.PORT, HOST, () => {
    console.log(`CarePulse API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
    const lanIps = getLanAddresses();
    if (lanIps.length > 0) {
      lanIps.forEach((ip) => {
        console.log(`  ↳ LAN (Expo Go / Mobile): http://${ip}:${env.PORT}/api`);
      });
    }
  });

  const shutdown = (signal) => {
    console.log(`${signal} received. Shutting down gracefully...`);
    server.close(async () => {
      try {
        await pool.end();
      } catch (err) {
        console.error('Error closing PostgreSQL pool:', err.message);
      }
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

module.exports = app;
