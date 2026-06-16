import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import ingestRouter from './ingest.js';
import { getUsageHistory } from './redis.js';
import { analyzeCustomer } from './anomaly.js';

const app = express();
app.use(express.json());
app.use('/', ingestRouter);

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Serve dashboard HTML
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../dashboard/index.html'));
});

// Customer list — in production from Kelviq's GET /customers
const CUSTOMERS = [
  { id: 'acme_corp',      name: 'Acme Corp'      },
  { id: 'skynet_ai',      name: 'Skynet AI'      },
  { id: 'neural_labs',    name: 'Neural Labs'    },
  { id: 'prompt_factory', name: 'Prompt Factory' },
  { id: 'agentflow_io',   name: 'Agentflow IO'   },
];

// GET /status — returns current analysis for all customers
app.get('/status', async (req, res) => {
  const results = [];

  for (const customer of CUSTOMERS) {
    const history = await getUsageHistory(customer.id);
    const current = history[history.length - 1];

    if (current === undefined) {
      results.push({
        customerId: customer.id,
        customerName: customer.name,
        status: 'no_data',
        currentUsage: 0,
        mean: 0,
        zScore: null,
        dataPoints: 0,
      });
      continue;
    }

    const baseline = history.slice(0, -1);
    const result = analyzeCustomer(customer.id, baseline, current);

    results.push({
      customerId: customer.id,
      customerName: customer.name,
      ...result,
    });
  }

  res.json({ customers: results, lastUpdated: new Date().toUTCString() });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`[Server] Running on port ${PORT}`));