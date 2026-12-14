/**
 * VietQR (NAPAS EMVCo) payload builder — pure, no API key needed.
 * Banking apps in Vietnam (BIDV, Vietcombank, MB, Techcombank, …) scan
 * VietQR codes and prefill amount + transfer memo, so the shop only needs a
 * receiving bank account. Payment confirmation stays manual (admin matches
 * the reference code) until a gateway/webhook integration is added later.
 *
 * Reference: VietQR specification (EMVCo merchant-presented QR).
 */

export function crc16Ccitt(input) {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i += 1) {
    crc ^= input.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function asciiUpper(value, maxLength) {
  const cleaned = String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^A-Za-z0-9 ._-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
  return cleaned.slice(0, maxLength);
}

function tlv(tag, value) {
  const str = String(value);
  return `${tag}${String(str.length).padStart(2, '0')}${str}`;
}

export const VIETNAM_BANKS = [
  { bin: '970418', name: 'BIDV' },
  { bin: '970436', name: 'Vietcombank' },
  { bin: '970415', name: 'VietinBank' },
  { bin: '970405', name: 'Agribank' },
  { bin: '970407', name: 'Techcombank' },
  { bin: '970422', name: 'MB Bank' },
  { bin: '970416', name: 'ACB' },
  { bin: '970403', name: 'Sacombank' },
  { bin: '970432', name: 'VPBank' },
  { bin: '970443', name: 'SHB' },
  { bin: '970437', name: 'HDBank' },
  { bin: '970426', name: 'MSB' },
  { bin: '970423', name: 'TPBank' },
  { bin: '970441', name: 'VIB' },
  { bin: '970448', name: 'OCB' },
  { bin: '970803', name: 'LienVietPostBank' },
  { bin: '970409', name: 'Bac A Bank' },
  { bin: '970431', name: 'Eximbank' },
];

/**
 * Build a dynamic VietQR payload (amount + memo encoded).
 * amountVnd: integer VND amount. reference: transfer memo code.
 */
export function buildVietQrPayload({ bankBin, accountNumber, accountName, amountVnd, reference, city = 'HO CHI MINH' }) {
  const bin = String(bankBin ?? '').replace(/\D/g, '');
  const account = String(accountNumber ?? '').replace(/\D/g, '');
  const amount = Math.round(Number(amountVnd || 0));

  const merchantAccount = tlv('00', 'A000000727') + tlv('01', bin) + tlv('02', account);

  let payload = '';
  payload += tlv('00', '01');
  payload += tlv('01', amount > 0 ? '12' : '11');
  payload += tlv('38', merchantAccount);
  payload += tlv('53', '704');
  if (amount > 0) payload += tlv('54', String(amount));
  payload += tlv('58', 'VN');
  payload += tlv('59', asciiUpper(accountName || 'WEB SHOP', 25));
  payload += tlv('60', asciiUpper(city || 'HO CHI MINH', 15));
  if (reference) payload += tlv('62', tlv('08', asciiUpper(reference, 25)));
  payload += '6304';
  payload += crc16Ccitt(payload);
  return payload;
}

export function verifyVietQrPayload(payload) {
  const str = String(payload ?? '');
  if (str.length < 8 || str.slice(-8, -4) !== '6304') return false;
  return crc16Ccitt(str.slice(0, -4)) === str.slice(-4).toUpperCase();
}

/** Convert a USD wallet amount to a VND transfer amount using the admin rate. */
export function usdToVnd(amountUsd, vndPerUsd) {
  return Math.round(Number(amountUsd || 0) * Number(vndPerUsd || 0));
}
