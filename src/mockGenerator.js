import axios from 'axios';

const INGEST_URL = process.env.INGEST_URL || 'http://localhost:3000/ingest';

// Fixed customers with their "normal" daily token baseline
const CUSTOMERS = [
  { id: 'acme_corp',      name: 'Acme Corp',       baseline: 5000  },
  { id: 'skynet_ai',      name: 'Skynet AI',        baseline: 12000 },
  { id: 'neural_labs',    name: 'Neural Labs',      baseline: 3000  },
  { id: 'prompt_factory', name: 'Prompt Factory',   baseline: 8000  },
  { id: 'agentflow_io',   name: 'Agentflow IO',     baseline: 15000 },
];

// Generate a realistic token count for a customer
// Most of the time: normal usage (gaussian-ish around baseline)
// 10% of the time for one random customer: spike (8-12x baseline)
function generateUsage(baseline, isSpike) {
  if (isSpike) {
    const multiplier = 8 + Math.random() * 4; // 8x to 12x
    return Math.floor(baseline * multiplier);
  }
  // Normal: baseline ± 30% random variance
  const variance = 0.3;
  const factor = 1 - variance + Math.random() * variance * 2;
  return Math.floor(baseline * factor);
}

let runCount = 0;

async function generateAndSend() {
  runCount++;

  // First 10 runs: all normal (builds history)
  // After that: always spike acme_corp
  const shouldSpike = runCount > 10;
  const spikeTarget = 'acme_corp';

  const payload = CUSTOMERS.map(customer => ({
    customerId: customer.id,
    customerName: customer.name,
    tokens: generateUsage(customer.baseline, shouldSpike && customer.id === spikeTarget),
    timestamp: Date.now(),
  }));

  try {
    await axios.post(INGEST_URL, { usage: payload });
    const spiked = shouldSpike ? `⚡ SPIKE on ${spikeTarget}` : 'normal';
    console.log(`[MockGenerator] Sent usage data — ${spiked}`);
  } catch (err) {
    console.error('[MockGenerator] Failed to send:', err.message);
  }
}

// Run immediately, then every 10 seconds
generateAndSend();
setInterval(generateAndSend, 10000);

console.log('[MockGenerator] Running — sending usage every 10s');