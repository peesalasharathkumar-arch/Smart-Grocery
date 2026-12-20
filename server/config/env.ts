import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

const ephemeralJwtSecret = crypto.randomBytes(32).toString('hex');

export const env = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  mongodbUri: (process.env.MONGODB_URI || '').trim(),
  jwtSecret: (process.env.JWT_SECRET || '').trim() || ephemeralJwtSecret,
  jwtExpiresIn: '7d' as const,
  appUrl: (process.env.APP_URL || 'http://localhost:3000').trim(),
  webOrigin: (process.env.WEB_ORIGIN || '').trim(),
  razorpayKeyId: (process.env.RAZORPAY_KEY_ID || '').trim(),
  razorpayKeySecret: (process.env.RAZORPAY_KEY_SECRET || '').trim(),
  razorpayWebhookSecret: (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim(),
  adminPassword: (process.env.ADMIN_PASSWORD || '').trim(),
  allowDemoMode: process.env.ALLOW_DEMO_MODE !== 'false',
};

export function hasRealRazorpayKeys(): boolean {
  return Boolean(env.razorpayKeyId && env.razorpayKeySecret);
}
