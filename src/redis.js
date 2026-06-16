import { createClient } from "redis";

const client = createClient({
  url: process.env.REDIS_URL || "redis://localhost:6379",
});

client.on("error", (err) => console.error("Redis error:", err));

await client.connect();

// Store one usage datapoint for a customer
// score = unix timestamp, value = "timestamp:tokens"
export async function recordUsage(customerId, tokens, timestamp = Date.now()) {
  const key = `usage:${customerId}`;
  await client.zAdd(key, {
    score: timestamp,
    value: `${timestamp}:${tokens}`
  });
  const cutoff = timestamp - 30 * 24 * 60 * 60 * 1000;
  await client.zRemRangeByScore(key, '-inf', cutoff);
}

// Get all usage datapoints for a customer (last 30 days)
export async function getUsageHistory(customerId) {
  const key = `usage:${customerId}`;
  const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const raw = await client.zRangeByScore(key, cutoff, "+inf");
  // Parse into array of token counts
  return raw.map((entry) => parseInt(entry.split(":")[1]));
}

// Check if alert cooldown is active for a customer
export async function isOnCooldown(customerId) {
  const key = `alert_cooldown:${customerId}`;
  const val = await client.get(key);
  return val !== null;
}

// Set alert cooldown for 1 hour
export async function setCooldown(customerId) {
  const key = `alert_cooldown:${customerId}`;
  await client.set(key, "1", { EX: 3600 });
}

export default client;
