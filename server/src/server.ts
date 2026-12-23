import { createApp } from './app.js';
import { env } from './config/env.js';
import { seedDatabase } from './scripts/seed.js';

async function bootstrap() {
  await seedDatabase();
  const app = createApp();

  app.listen(env.PORT, () => {
    console.log(
      `PracharSetu API server running on http://localhost:${env.PORT} [store=${env.DATA_STORE_MODE}, payment=${env.PAYMENT_PROVIDER}]`,
    );
  });
}

bootstrap().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
