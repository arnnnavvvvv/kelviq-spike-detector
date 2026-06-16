import cron from "node-cron";
import { getUsageHistory, isOnCooldown, setCooldown } from "./redis.js";
import { analyzeCustomer } from "./anomaly.js";
import { sendAlerts } from "./alerts.js";

//customer list - in production, fetch this from Kelviq's GET /customers endpoint
const CUSTOMERS = [
  { id: "acme_corp", name: "Acme Corp" },
  { id: "skynet_ai", name: "Skynet AI" },
  { id: "neural_labs", name: "Neural Labs" },
  { id: "prompt_factory", name: "Prompt Factory" },
  { id: "agentflow_io", name: "Agentflow IO" },
];

async function runDetection() {
  console.log("[Worker] Running anomaly detection...");

  for (const customer of CUSTOMERS) {
    try {
      // 1. Get full usage history from Redis
      const history = await getUsageHistory(customer.id);

      // 2. Current usage = most recent data point
      // history is ordered oldest → newest by timestamp in Redis
      const current = history[history.length - 1];

      // No data yet, skip
      if (current === undefined) {
        console.log(`[Worker] No data for ${customer.id}, skipping`);
        continue;
      }

      // 3. Run Z-score analysis
      // Pass history minus the last point as baseline
      // Last point IS the current value we're evaluating
      const baseline = history.slice(0, -1);
      const result = analyzeCustomer(customer.id, baseline, current);

      console.log(
        `[Worker] ${customer.name} — Z: ${result.zScore ?? "N/A"} — ${result.status}`,
      );

      // 4. If anomaly detected and not on cooldown → alert
      if (result.status === "anomaly") {
        const onCooldown = await isOnCooldown(customer.id);

        if (onCooldown) {
          console.log(
            `[Worker] ${customer.name} anomaly detected but on cooldown, skipping`,
          );
          continue;
        }

        // Fire alerts
        await sendAlerts({ customer, result });

        // Set cooldown so we don't re-alert for 1 hour
        await setCooldown(customer.id);

        console.log(`[Worker] 🚨 Alert fired for ${customer.name}`);
      }
    } catch (err) {
      // Don't let one customer failure crash the whole run
      console.error(`[Worker] Error processing ${customer.id}:`, err.message);
    }
  }

  console.log("[Worker] Detection run complete");
}

// Run every 1 minute
cron.schedule("* * * * *", runDetection);

// Also run immediately on startup so you don't wait 5 mins to test
runDetection();

console.log("[Worker] Scheduled — runs every 1 minute");
