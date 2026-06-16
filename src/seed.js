import { recordUsage } from './redis.js';

const CUSTOMERS = [
  { id: 'acme_corp',      baseline: 5000  },
  { id: 'skynet_ai',      baseline: 12000 },
  { id: 'neural_labs',    baseline: 3000  },
  { id: 'prompt_factory', baseline: 8000  },
  { id: 'agentflow_io',   baseline: 15000 },
];

const DAYS = 30;
const POINTS_PER_DAY = 24; // one per hour

console.log('[Seed] Seeding 30 days of usage history...');

for (const customer of CUSTOMERS) {
  for (let d = DAYS; d >= 1; d--) {
    for (let h = 0; h < POINTS_PER_DAY; h++) {
      const timestamp = Date.now() - (d * 24 * 60 * 60 * 1000) - (h * 60 * 60 * 1000);
      const variance = 0.3;
      const factor = 1 - variance + Math.random() * variance * 2;
      const tokens = Math.floor(customer.baseline * factor);
      await recordUsage(customer.id, tokens, timestamp);
    }
  }
  console.log(`[Seed] ✓ ${customer.id} — ${DAYS * POINTS_PER_DAY} data points`);
}

console.log('[Seed] Done. Run the worker now.');
process.exit(0);