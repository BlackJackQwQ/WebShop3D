import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { buildVietQrPayload, crc16Ccitt, verifyVietQrPayload, usdToVnd } from '../src/vietqr.js';

describe('VietQR payload', () => {
  test('CRC16-CCITT check value for "123456789" is 29B1', () => {
    assert.equal(crc16Ccitt('123456789'), '29B1');
  });

  test('dynamic payload carries BIN, account, amount, currency, memo and valid CRC', () => {
    const payload = buildVietQrPayload({
      bankBin: '970418',
      accountNumber: '1234567890',
      accountName: 'Nguyễn Văn A',
      amountVnd: 260000,
      reference: 'WS3D42',
      city: 'Hà Nội',
    });
    assert.ok(payload.startsWith('000201'));
    assert.ok(payload.includes('A000000727'));
    assert.ok(payload.includes('970418'));
    assert.ok(payload.includes('1234567890'));
    assert.ok(payload.includes('5303704'));
    assert.ok(payload.includes('5406260000'));
    assert.ok(payload.includes('WS3D42'));
    assert.ok(payload.includes('NGUYEN VAN A'));
    assert.equal(verifyVietQrPayload(payload), true);
  });

  test('tampered payload fails CRC verification', () => {
    const payload = buildVietQrPayload({
      bankBin: '970436', accountNumber: '0011002233', accountName: 'SHOP',
      amountVnd: 10000, reference: 'WS3D7',
    });
    const tampered = `${payload.slice(0, -1)}${payload.endsWith('0') ? '1' : '0'}`;
    assert.equal(verifyVietQrPayload(tampered), false);
  });

  test('usdToVnd converts with rounding', () => {
    assert.equal(usdToVnd(10, 26000), 260000);
    assert.equal(usdToVnd(24.99, 26100), 652239);
    assert.equal(usdToVnd(0, 26000), 0);
  });
});
