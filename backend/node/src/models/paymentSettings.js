import { execute, queryOne } from '../db.js';

export async function getSettings() {
  const row = await queryOne('SELECT * FROM payment_settings WHERE id = 1 LIMIT 1');
  if (!row) return null;
  return {
    bank_bin: row.bank_bin || '',
    bank_name: row.bank_name || '',
    account_number: row.account_number || '',
    account_name: row.account_name || '',
    merchant_city: row.merchant_city || 'HO CHI MINH',
    vnd_per_usd: Number(row.vnd_per_usd || 26000),
    is_enabled: Boolean(Number(row.is_enabled ?? 0)),
    webhook_secret: row.webhook_secret || '',
  };
}

export async function upsertSettings(settings) {
  await execute(
    `INSERT INTO payment_settings
       (id, bank_bin, bank_name, account_number, account_name, merchant_city, vnd_per_usd, is_enabled, webhook_secret)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       bank_bin = VALUES(bank_bin), bank_name = VALUES(bank_name),
       account_number = VALUES(account_number), account_name = VALUES(account_name),
       merchant_city = VALUES(merchant_city), vnd_per_usd = VALUES(vnd_per_usd),
       is_enabled = VALUES(is_enabled), webhook_secret = VALUES(webhook_secret)`,
    [
      settings.bankBin,
      settings.bankName,
      settings.accountNumber,
      settings.accountName,
      settings.merchantCity,
      settings.vndPerUsd,
      settings.isEnabled ? 1 : 0,
      settings.webhookSecret || '',
    ],
  );
  return getSettings();
}

export function isVietQrEnabled(settings) {
  return Boolean(
    settings
    && settings.is_enabled
    && settings.bank_bin
    && settings.account_number
    && settings.account_name
    && Number(settings.vnd_per_usd) > 0,
  );
}
