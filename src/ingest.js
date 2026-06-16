import express from 'express';
import { recordUsage } from './redis.js';

const router = express.Router();

/*
  POST /ingest
  Body: {
    usage: [
      { customerId, customerName, tokens, timestamp }
    ]
  }
*/

router.post('/ingest', async (req, res) => {
  const { usage } = req.body;

  // Validate
  if (!usage || !Array.isArray(usage) || usage.length === 0) {
    return res.status(400).json({ error: 'usage must be a non-empty array' });
  }

  const errors = [];
  const processed = [];

  for (const entry of usage) {
    const { customerId, customerName, tokens, timestamp } = entry;

    // Validate each entry
    if (!customerId || typeof customerId !== 'string') {
      errors.push({ entry, reason: 'missing or invalid customerId' });
      continue;
    }
    if (typeof tokens !== 'number' || tokens < 0) {
      errors.push({ entry, reason: 'tokens must be a non-negative number' });
      continue;
    }

    try {
      await recordUsage(customerId, tokens);
      processed.push(customerId);
    } catch (err) {
      errors.push({ entry, reason: err.message });
    }
  }

  return res.status(207).json({
    processed: processed.length,
    failed: errors.length,
    errors: errors.length > 0 ? errors : undefined,
  });
});

export default router;