import nodemailer from 'nodemailer';
import axios from 'axios';

// --- Config ---
// In production these come from environment variables, never hardcoded
const SLACK_WEBHOOK_URL = process.env.SLACK_WEBHOOK_URL;
const EMAIL_FROM = process.env.EMAIL_FROM;
const EMAIL_TO = process.env.EMAIL_TO;
const EMAIL_PASSWORD = process.env.EMAIL_PASSWORD;

// --- Email Transport ---
/*const transporter = nodemailer.createTransport({
 host: 'smtp-mail.outlook.com',
  port: 587,
  secure: false,
  auth: {
    user: EMAIL_FROM,
    pass: EMAIL_PASSWORD,
  },
});*/

// --- Slack Alert ---
async function sendSlackAlert({ customer, result }) {
  if (!SLACK_WEBHOOK_URL) {
    console.warn('[Alerts] SLACK_WEBHOOK_URL not set, skipping Slack');
    return;
  }

  const message = {
    text: `🚨 *Usage Anomaly Detected*`,
    blocks: [
      {
        type: 'header',
        text: {
          type: 'plain_text',
          text: '🚨 Usage Anomaly Detected',
        },
      },
      {
        type: 'section',
        fields: [
          { type: 'mrkdwn', text: `*Customer:*\n${customer.name}` },
          { type: 'mrkdwn', text: `*Status:*\nAnomaly` },
          { type: 'mrkdwn', text: `*Current Usage:*\n${result.currentUsage.toLocaleString()} tokens` },
          { type: 'mrkdwn', text: `*Normal Average:*\n${result.mean.toLocaleString()} tokens` },
          { type: 'mrkdwn', text: `*Z-Score:*\n${result.zScore}` },
          { type: 'mrkdwn', text: `*Data Points:*\n${result.dataPoints}` },
        ],
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*Details:* ${result.message}`,
        },
      },
      {
        type: 'context',
        elements: [
          {
            type: 'mrkdwn',
            text: `Detected at ${new Date().toUTCString()} · Cooldown active for 1 hour`,
          },
        ],
      },
    ],
  };

  await axios.post(SLACK_WEBHOOK_URL, message);
  console.log(`[Alerts] Slack alert sent for ${customer.name}`);
}

// --- Email Alert ---
async function sendEmailAlert({ customer, result }) {
  if (!EMAIL_FROM || !EMAIL_TO || !EMAIL_PASSWORD) {
    console.warn('[Alerts] Email env vars not set, skipping email');
    return;
}

  const subject = `🚨 Usage Anomaly — ${customer.name}`;

  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #e53e3e;">🚨 Usage Anomaly Detected</h2>
      
      <table style="width: 100%; border-collapse: collapse; margin-top: 16px;">
        <tr style="background: #f7fafc;">
          <td style="padding: 12px; border: 1px solid #e2e8f0; font-weight: bold;">Customer</td>
          <td style="padding: 12px; border: 1px solid #e2e8f0;">${customer.name}</td>
        </tr>
        <tr>
          <td style="padding: 12px; border: 1px solid #e2e8f0; font-weight: bold;">Current Usage</td>
          <td style="padding: 12px; border: 1px solid #e2e8f0;">${result.currentUsage.toLocaleString()} tokens</td>
        </tr>
        <tr style="background: #f7fafc;">
          <td style="padding: 12px; border: 1px solid #e2e8f0; font-weight: bold;">Normal Average</td>
          <td style="padding: 12px; border: 1px solid #e2e8f0;">${result.mean.toLocaleString()} tokens</td>
        </tr>
        <tr>
          <td style="padding: 12px; border: 1px solid #e2e8f0; font-weight: bold;">Standard Deviation</td>
          <td style="padding: 12px; border: 1px solid #e2e8f0;">${result.stdDev.toLocaleString()} tokens</td>
        </tr>
        <tr style="background: #f7fafc;">
          <td style="padding: 12px; border: 1px solid #e2e8f0; font-weight: bold;">Z-Score</td>
          <td style="padding: 12px; border: 1px solid #e2e8f0;">${result.zScore}</td>
        </tr>
        <tr>
          <td style="padding: 12px; border: 1px solid #e2e8f0; font-weight: bold;">Data Points</td>
          <td style="padding: 12px; border: 1px solid #e2e8f0;">${result.dataPoints}</td>
        </tr>
      </table>

      <p style="margin-top: 24px; color: #4a5568;">${result.message}</p>

      <p style="margin-top: 24px; font-size: 12px; color: #a0aec0;">
        Detected at ${new Date().toUTCString()}<br/>
        Alert cooldown active for 1 hour — you won't receive duplicate alerts for this customer.
      </p>
    </div>
  `;

  await transporter.sendMail({
    from: EMAIL_FROM,
    to: EMAIL_TO,
    subject,
    html,
  });

  console.log(`[Alerts] Email alert sent for ${customer.name}`);
}

// --- Main export ---
// Fires both alerts concurrently
export async function sendAlerts({ customer, result }) {
  await Promise.allSettled([
    sendSlackAlert({ customer, result }),
    sendEmailAlert({ customer, result }),
  ]);
}