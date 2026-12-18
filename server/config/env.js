const path = require('path');
const dotenv = require('dotenv');
const { z } = require('zod');

dotenv.config({ path: path.resolve(__dirname, '../.env'), quiet: true });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  DATABASE_URL: z.string().min(1).optional(),
  DB_USER: z.string().min(1).default('postgres'),
  DB_HOST: z.string().min(1).default('localhost'),
  DB_NAME: z.string().min(1).default('Medical'),
  DB_PASSWORD: z.string().default(''),
  DB_PORT: z.coerce.number().int().positive().default(5432),
  DB_SSL: z
    .enum(['true', 'false', '1', '0'])
    .optional()
    .transform((val) => val === 'true' || val === '1'),
  DB_SSL_REJECT_UNAUTHORIZED: z
    .enum(['true', 'false', '1', '0'])
    .optional()
    .transform((val) => val !== 'false' && val !== '0'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  JWT_EXPIRES_IN: z.string().min(1).default('4h'),
  CLIENT_URL: z.string().default('http://localhost:5173,http://localhost:3000'),
  RAZORPAY_KEY_ID: z.string().optional().default(''),
  RAZORPAY_KEY_SECRET: z.string().optional().default(''),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.issues);
  throw new Error('Server environment configuration is invalid. Check server/.env against server/.env.example.');
}

const allowedOrigins = parsed.data.CLIENT_URL.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

module.exports = {
  ...parsed.data,
  allowedOrigins,
};
