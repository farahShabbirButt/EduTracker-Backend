import { env } from './lib/env.js';
import app from './app.js';
import { logger } from './lib/logger.js';
import prisma from './lib/prisma.js';
import { resetDemo, DEMO_RESET_EVERY_MS } from './demo/resetDemo.js';

const PORT = env.port || 5000;

async function startServer() {
  try {
    await prisma.$connect();

    logger.info('Database connected');

    // The public demo starts from the sample school every time it wakes, and again every few
    // hours while it stays awake, so one visitor's changes never last.
    if (env.demoMode) {
      await resetDemo();
      logger.info('Demo data reset');
      setInterval(() => {
        resetDemo().then(
          () => logger.info('Demo data reset'),
          (err) => logger.error({ err }, 'Demo reset failed'),
        );
      }, DEMO_RESET_EVERY_MS).unref();
    }

    app.listen(PORT, () => {
      logger.info(`Server running on port ${PORT}`);
    });
  } catch (error) {
    logger.error({ err: error }, 'Failed to start server');
    process.exit(1);
  }
}

startServer();
