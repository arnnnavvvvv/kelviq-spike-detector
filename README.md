# Kelviq Spike Detector

A real-time usage anomaly detection service for [Kelviq](https://kelviq.com) customers — alerts you when any of your end users' AI agent token usage spikes unusually, before they hit their billing limits.

---

## The Problem

Kelviq's soft caps tell you when a customer *has* overspent.  
This tells you when a customer *is about to* behave abnormally.

An AI agent running normally at 5,000 tokens/day that suddenly consumes 80,000 tokens by 9am won't trigger a hard cap for days — but something is clearly wrong right now. A looping agent, a billing abuse attempt, or an unexpected traffic surge. By the time the cap fires, the damage is done.

---

## How It Works

Every 5 minutes, the anomaly worker:

1. Pulls the last 30 days of hourly usage per customer from Redis
2. Computes a **Z-score** for the latest data point against that customer's personal baseline
3. If Z-score exceeds **3.0** (statistically: 0.1% chance of occurring naturally), fires an alert
4. Applies a **1-hour cooldown** per customer to prevent alert spam

Z-score is self-calibrating — a customer who normally uses 100k tokens/day and one who uses 1,000 tokens/day each get thresholds relative to their own history, not a global number.

```
Z = (currentUsage - historicalMean) / standardDeviation
```

| Z-Score | Meaning | Action |
|---|---|---|
| < 1.5 | Normal variance | Nothing |
| 1.5 – 3.0 | Elevated | Nothing |
| > 3.0 | Anomaly | Alert fires |

---

## Architecture

```
Mock Generator (every 60s)
        │
        ▼
POST /ingest ──► Express Server
                      │
                      ▼
                    Redis
                 (sorted sets,
                  per customer)
                      │
                      ▼
            Anomaly Worker (every 5 min)
                      │
               Z-score > 3.0?
                 /          \
               YES           NO
                │
        Check cooldown
                │
          Not on cooldown?
                │
        ┌───────┴───────┐
        ▼               ▼
  Slack Alert      Email Alert
        └───────┬───────┘
                ▼
        Set 1hr cooldown
```

---

## Stack

| Layer | Tech | Why |
|---|---|---|
| Backend | Node.js + Express | Lightweight HTTP server |
| Storage | Redis (sorted sets) | Time-series per customer, O(log n) range queries |
| Scheduler | node-cron | Zero-infra job scheduling |
| Alerts | Slack Webhooks + Nodemailer | Dual-channel, `Promise.allSettled` so one failure doesn't kill the other |
| Containerization | Docker + docker-compose | Server, worker, generator, and Redis as isolated services |

---

## Project Structure

```
kelviq-spike-detector/
├── src/
│   ├── server.js          # Express app — /ingest + /status endpoints
│   ├── ingest.js          # POST /ingest route handler
│   ├── worker.js          # Anomaly detection cron job
│   ├── anomaly.js         # Z-score logic (mean, stdDev, zScore)
│   ├── alerts.js          # Slack + Email alert dispatch
│   ├── redis.js           # Redis client, recordUsage, getUsageHistory, cooldown helpers
│   └── mockGenerator.js   # Simulates Kelviq's GET /entitlements API response
├── dashboard/
│   └── index.html         # Live status table, auto-refreshes every 30s
├── docker-compose.yml
├── Dockerfile
├── .env.example
└── README.md
```

---

## Getting Started

### 1. Clone and install

```bash
git clone https://github.com/arnnnavvvvv/kelviq-spike-detector
cd kelviq-spike-detector
npm install
```

### 2. Set up environment variables

```bash
cp .env.example .env
```

Fill in `.env`:

```env
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/xxx/yyy/zzz
EMAIL_FROM=you@gmail.com
EMAIL_TO=alerts@yourcompany.com
EMAIL_PASSWORD=your_gmail_app_password
```

> For Gmail, use an [App Password](https://support.google.com/accounts/answer/185833), not your account password.

### 3. Run with Docker

```bash
docker-compose up --build
```

This starts four containers: Redis, the Express server, the anomaly worker, and the mock data generator.

### 4. Open the dashboard

```
http://localhost:3000
```

You'll see all customers, their current usage, baseline mean, standard deviation, and Z-score — updating every 30 seconds. Anomalous customers pulse red.

---

## Connecting to Real Kelviq Data

This project ships with a mock generator that simulates Kelviq's usage metering API. To connect to real data, replace `mockGenerator.js` with a poller against Kelviq's actual endpoint:

```js
// Poll Kelviq's entitlements API per customer
const response = await kelviq.getEntitlements({ customerId });
const tokens = response.entitlements
  .find(e => e.featureId === 'ai-tokens')
  ?.currentUsage;

await axios.post(INGEST_URL, {
  usage: [{ customerId, customerName, tokens, timestamp: Date.now() }]
});
```

Swap in your Kelviq API key via environment variable and the rest of the system works unchanged.

---

## Alerting

When a spike is detected, both channels fire concurrently via `Promise.allSettled` — a Slack outage won't suppress your email and vice versa.

**Slack alert:**

```
🚨 Usage Anomaly Detected

Customer:        Acme Corp
Status:          Anomaly
Current Usage:   47,000 tokens
Normal Average:  5,005 tokens
Z-Score:         24.7
Details:         Usage is 24.7 standard deviations above normal
```

**Email:** Same data in a structured HTML table, sent to `EMAIL_TO`.

Alerts are suppressed for 1 hour per customer via a Redis TTL key to prevent spam.

---

## Why Z-Score Over a Fixed Multiplier

A fixed threshold like "alert if usage is 3x baseline" requires you to hardcode a baseline per customer. Z-score learns each customer's normal behavior from their actual history — including variance. A customer with naturally spiky usage gets a wider band; a customer with flat usage gets a tighter one. No configuration needed per customer.

---

## License

MIT