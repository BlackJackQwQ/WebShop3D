/**
 * SMS verification codes. With Twilio env vars set (TWILIO_ACCOUNT_SID,
 * TWILIO_AUTH_TOKEN, TWILIO_FROM) codes are sent via the Twilio REST API.
 * Without them (local dev) codes are only logged — the API returns a
 * dev_code outside production so flows can still be tested.
 */
export async function sendSmsCode(to, code) {
  const sid = process.env.TWILIO_ACCOUNT_SID || '';
  const token = process.env.TWILIO_AUTH_TOKEN || '';
  const from = process.env.TWILIO_FROM || '';
  if (!sid || !token || !from) {
    console.log(`[sms:dev] to=${to} code=${code} (set TWILIO_* env vars to send real SMS)`);
    return { delivered: false, devMode: true };
  }
  try {
    const body = new URLSearchParams({ To: to, From: from, Body: `Your WebShop3D verification code is: ${code}` });
    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    });
    if (!response.ok) {
      console.error('[sms] Twilio error:', response.status, await response.text().catch(() => ''));
      return { delivered: false };
    }
    return { delivered: true };
  } catch (error) {
    console.error('[sms] send failed:', error?.message || error);
    return { delivered: false, error };
  }
}
