import { createApp } from './app.js';
import { connectDB, disconnectDB, isUsingInMemoryDb } from './config/db.js';
import { env } from './config/env.js';
import { seedDatabase } from './scripts/seed.js';

async function bootstrap() {
  await connectDB();
  console.log('[DB] Connected to MongoDB');

  if (env.useInMemoryDb || isUsingInMemoryDb()) {
    await seedDatabase({ skipConnect: true });
  }

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`[API] EduNexus server running at http://localhost:${env.port}${env.apiPrefix}`);
    console.log(`[DOCS] Swagger UI available at http://localhost:${env.port}/api/docs`);
  });

  const shutdown = async (signal) => {
    console.log(`[API] Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('[API] Failed to start server:', err);
  process.exit(1);
});
