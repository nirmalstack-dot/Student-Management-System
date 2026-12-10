import { runEnterpriseSeed } from '../database/seeds/index.js';

export async function seedDatabase(options = {}) {
  return runEnterpriseSeed(options);
}

// Execute when run directly via `node src/scripts/seed.js`
if (process.argv[1]?.endsWith('seed.js')) {
  const args = process.argv.slice(2);
  const reset = args.includes('--reset');
  const confirmReset = args.includes('--confirm-reset');

  seedDatabase({ reset, confirmReset }).catch((err) => {
    console.error('[Seed] Failed:', err);
    process.exit(1);
  });
}
