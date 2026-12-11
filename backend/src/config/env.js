require('dotenv').config();

/**
 * Fail fast on boot if the server is misconfigured, instead of failing
 * mysteriously later (e.g. a silently undefined JWT_SECRET signing
 * tokens as "undefined", which anyone could then forge).
 */
const REQUIRED = ['MONGO_URI', 'JWT_SECRET'];

const missing = REQUIRED.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`❌ Missing required environment variable(s): ${missing.join(', ')}`);
  console.error('   Copy .env.example to .env and fill these in before starting the server.');
  process.exit(1);
}

if (process.env.NODE_ENV === 'production' && process.env.JWT_SECRET.length < 32) {
  console.error('❌ JWT_SECRET is too short for production use (need 32+ random characters).');
  process.exit(1);
}

module.exports = {
  env: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI,
  clientUrl: process.env.CLIENT_URL || '*',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpires: process.env.JWT_EXPIRES || '7d',
  platformCommission: Number(process.env.PLATFORM_COMMISSION) || 5,
};
