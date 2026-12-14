import { Resend } from 'resend';
import { config } from './config.js';
import { formatVnd } from './money.js';

let client = null;

function getClient() {
  if (!config.email.resendApiKey) return null;
  if (!client) client = new Resend(config.email.resendApiKey);
  return client;
}

const money = (value) => formatVnd(value);

/**
 * Send one email. Never throws: failures are logged so transactional flows
 * (orders, wallet credits) are never broken by email problems.
 * Without RESEND_API_KEY this runs in dev mode: logs the message and
 * reports delivered=false.
 */
export async function sendMail({ to, subject, text, html }) {
  const resend = getClient();
  if (!to) return { delivered: false, devMode: !resend };
  if (!resend) {
    console.log(`[mail:dev] to=${to} subject="${subject}"\n${text}`);
    return { delivered: false, devMode: true };
  }
  try {
    const { error } = await resend.emails.send({
      from: config.email.mailFrom,
      to,
      subject,
      text,
      html: html || `<pre style="font-family:inherit">${text}</pre>`,
    });
    if (error) {
      console.error('[mail] Resend error:', error.message || error);
      return { delivered: false, error };
    }
    return { delivered: true };
  } catch (error) {
    console.error('[mail] send failed:', error?.message || error);
    return { delivered: false, error };
  }
}

export function sendVerificationEmail(to, code) {
  return sendMail({
    to,
    subject: 'Your WebShop3D confirmation code',
    text: `Welcome to WebShop3D.\n\nYour email confirmation code is: ${code}\n\nIt expires in 15 minutes. Enter it on the checkout or account page to confirm your email.\n\nIf you did not request this, ignore this email.`,
  });
}

export function sendOrderPlacedEmail(to, order) {
  const lines = (order.items ?? []).map((item) => `- ${item.name} x${item.quantity}: ${money(item.line_total)}`).join('\n');
  return sendMail({
    to,
    subject: `Order ${order.code} confirmed — WebShop3D`,
    text: `Thanks! Your order ${order.code} is confirmed.\n\n${lines}\n\nSubtotal: ${money(order.subtotal)}\nDiscount: -${money(order.discount)}\nShipping: ${money(order.shipping_fee)}\nTotal: ${money(order.total)}${order.credits_earned > 0 ? `\nYou earned ${order.credits_earned} credits from this order.` : ''}\n\nTrack it any time at ${config.email.appUrl}/order/${order.id}`,
  });
}

export function sendOrderStatusEmail(to, order) {
  return sendMail({
    to,
    subject: `Order ${order.code} update: ${order.status} — WebShop3D`,
    text: `Your order ${order.code} is now "${order.status}".\n\nTotal: ${money(order.total)}\nTrack it any time at ${config.email.appUrl}/order/${order.id}`,
  });
}

export function sendTopupCompletedEmail(to, amountUsd, amountVnd, referenceCode) {
  return sendMail({
    to,
    subject: 'Wallet topped up — WebShop3D',
    text: `Your wallet top-up of ${money(amountUsd)}${amountVnd ? ` (${Number(amountVnd).toLocaleString('vi-VN')} ₫)` : ''} was received (reference ${referenceCode || '—'}).\n\nYour new balance is ready at ${config.email.appUrl}/wallet`,
  });
}
