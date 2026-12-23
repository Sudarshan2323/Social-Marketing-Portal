import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  CLIENT_ORIGIN: z.string().default('http://localhost:3000,http://localhost:5175,http://localhost:5173'),
  DATA_STORE_MODE: z.enum(['memory']).default('memory'),

  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default('dev-only-access-secret-change-before-production-001'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default('dev-only-refresh-secret-change-before-production-002'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),

  AI_IMAGE_PROVIDER: z.enum(['nano_banana_3', 'mock', 'openai', 'gemini']).default('nano_banana_3'),
  AI_TEXT_PROVIDER: z.enum(['nano_banana_3', 'mock', 'openai', 'gemini']).default('nano_banana_3'),
  AI_VIDEO_PROVIDER: z.enum(['nano_banana_3', 'none', 'mock']).default('nano_banana_3'),
  NANO_BANANA_API_KEY: z.string().optional().default(''),
  OPENAI_API_KEY: z.string().optional().default(''),
  GEMINI_API_KEY: z.string().optional().default(''),

  MEDIA_STORAGE_PROVIDER: z.enum(['local', 'cloudinary', 's3']).default('local'),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default(''),

  PAYMENT_PROVIDER: z.enum(['youpi_pg', 'sandbox', 'razorpay']).default('youpi_pg'),
  RAZORPAY_KEY_ID: z.string().optional().default(''),
  RAZORPAY_KEY_SECRET: z.string().optional().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional().default(''),
  YOUPI_API_URL: z.string().optional().default(''),
  YOUPI_MERCHANT_ID: z.string().optional().default(''),
  YOUPI_MERCHANT_API_KEY: z.string().optional().default(''),
  YOUPI_WEBHOOK_SECRET: z.string().optional().default(''),
  UPI_MERCHANT_VPA: z.string().optional().default('sid08022022@okaxis'),
  UPI_MERCHANT_NAME: z.string().optional().default('PracharSetu'),

  OTP_PROVIDER: z.enum(['mock', 'none']).default('mock'),
  NOTIFICATION_EMAIL_PROVIDER: z.enum(['none', 'mock']).default('none'),
  NOTIFICATION_SMS_PROVIDER: z.enum(['none', 'mock']).default('none'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid server environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid server environment configuration');
}

export const env = parsed.data;

if (
  env.NODE_ENV === 'production' &&
  (env.JWT_ACCESS_SECRET.startsWith('dev-only-') || env.JWT_REFRESH_SECRET.startsWith('dev-only-'))
) {
  throw new Error('Production JWT secrets must be configured via environment variables.');
}
