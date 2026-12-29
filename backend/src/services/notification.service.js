import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { query } from '../config/db.js';

let smtpTransporter = null;

function getTransporter() {
  if (env.notifications.mode !== 'smtp') return null;
  if (!env.notifications.smtpHost || !env.notifications.smtpUser) return null;

  if (!smtpTransporter) {
    smtpTransporter = nodemailer.createTransport({
      host: env.notifications.smtpHost,
      port: env.notifications.smtpPort,
      secure: env.notifications.smtpSecure,
      auth: {
        user: env.notifications.smtpUser,
        pass: env.notifications.smtpPass,
      },
    });
  }
  return smtpTransporter;
}

function formatMessage({ eventType, fullName, amperePlan, billingMonth, amountDue, kwhConsumed }) {
  const formattedAmount = `$${Number(amountDue).toFixed(2)}`;
  const usageNote =
    kwhConsumed !== null && kwhConsumed !== undefined
      ? ` — ${Number(kwhConsumed).toFixed(2)} kWh`
      : '';
  if (eventType === 'bill_paid') {
    return {
      subject: `Payment Confirmed — ${billingMonth} (${amperePlan})`,
      text: `Hello ${fullName}, your generator electricity bill for ${billingMonth} (${amperePlan}${usageNote}) totaling ${formattedAmount} has been marked as PAID. Thank you.`,
    };
  }
  return {
    subject: `New Monthly Bill — ${billingMonth} (${amperePlan})`,
    text: `Hello ${fullName}, a new generator electricity bill for ${billingMonth} (${amperePlan}${usageNote}) is ready. Amount due: ${formattedAmount}.`,
  };
}

async function logNotification({ userId, billId, channel, eventType, recipient, status, payload }) {
  try {
    await query(
      `INSERT INTO notification_logs (user_id, bill_id, channel, event_type, recipient, status, payload)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
      [userId, billId, channel, eventType, recipient, status, JSON.stringify(payload)]
    );
  } catch (err) {
    console.error('[notify] Failed to record notification log:', err.message);
  }
}

/**
 * Dispatches an email (via Nodemailer when NOTIFICATION_MODE=smtp, otherwise mocked)
 * or SMS (mocked) notification and writes an audit entry to notification_logs.
 * Never throws so callers do not roll back billing mutations on SMTP errors.
 */
export async function sendBillNotification({
  userId,
  billId,
  fullName,
  email,
  phoneNumber,
  amperePlan,
  billingMonth,
  amountDue,
  kwhConsumed = null,
  eventType,
}) {
  const { subject, text } = formatMessage({
    eventType,
    fullName,
    amperePlan,
    billingMonth,
    amountDue,
    kwhConsumed,
  });

  const channel = email ? 'email' : 'sms';
  const recipient = email || phoneNumber;
  const payload = { billing_month: billingMonth, ampere_plan: amperePlan, amount_due: Number(amountDue), subject, text };

  if (channel === 'email') {
    const transporter = getTransporter();
    if (transporter) {
      try {
        await transporter.sendMail({
          from: env.notifications.smtpFrom,
          to: recipient,
          subject,
          text,
        });
        await logNotification({ userId, billId, channel, eventType, recipient, status: 'sent', payload });
        return { channel, status: 'sent' };
      } catch (err) {
        console.error('[notify] SMTP send failed:', err.message);
        await logNotification({
          userId,
          billId,
          channel,
          eventType,
          recipient,
          status: 'failed',
          payload: { ...payload, error: err.message },
        });
        return { channel, status: 'failed' };
      }
    }
  }

  console.log(`[notify:mock][${channel.toUpperCase()}][${eventType}] To ${recipient}: ${text}`);
  await logNotification({ userId, billId, channel, eventType, recipient, status: 'mocked', payload });
  return { channel, status: 'mocked' };
}
