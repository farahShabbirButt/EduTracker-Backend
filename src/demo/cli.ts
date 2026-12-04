// npm run demo:reset: puts the sample school back by hand. Refuses unless DEMO_MODE=true and the
// database holds nothing but the sample school (see resetDemo).
import prisma from '../lib/prisma.js';
import { logger } from '../lib/logger.js';
import { resetDemo } from './resetDemo.js';

resetDemo()
  .then(() => logger.info('Demo data reset'))
  .catch((error) => {
    logger.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
