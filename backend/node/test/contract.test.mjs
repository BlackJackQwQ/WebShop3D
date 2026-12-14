import test, { describe } from 'node:test';
import assert from 'node:assert/strict';

const API = (process.env.API_URL || 'http://127.0.0.1:3000/api').replace(/\/$/, '');

async function call(path, { method = 'GET', body, cookie, headers = {}, csrf = true } = {}) {
  const verb = String(method).toUpperCase();
  const unsafe = !['GET', 'HEAD', 'OPTIONS'].includes(verb);
  const options = { method: verb, headers: { ...headers } };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = typeof body === 'string' ? body : JSON.stringify(body);
  }
  if (unsafe && csrf) {
    const pair = await csrfPair();
    if (pair.token) options.headers['X-CSRF-Token'] = pair.token;
    if (pair.cookie) cookie = [cookie, pair.cookie].filter(Boolean).join('; ');
  }
  if (cookie) options.headers.Cookie = cookie;
  const response = await fetch(`${API}${path}`, options);
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* keep null */ }
  return { status: response.status, data, headers: response.headers };
}

function cookieValueFrom(response, name) {
  const raw = response.headers.getSetCookie?.() ?? [];
  const found = raw.find((value) => value.startsWith(`${name}=`));
  return found ? found.split(';')[0] : null;
}

function cookieFrom(response) {
  return cookieValueFrom(response, 'webshop3d_session');
}

let csrfPairCache = null;
async function csrfPair() {
  if (csrfPairCache) return csrfPairCache;
  const response = await fetch(`${API}/auth/csrf`);
  const data = await response.json().catch(() => null);
  csrfPairCache = {
    token: data?.csrf_token ?? null,
    cookie: cookieValueFrom(response, 'webshop3d_csrf'),
  };
  return csrfPairCache;
}

describe('PHP contract parity', () => {
  test('health returns ok, counts and a database block', async () => {
    const { status, data } = await call('/health');
    assert.equal(status, 200);
    assert.equal(data.ok, true);
    assert.equal(data.database.connected, true);
    assert.equal(typeof data.database.accounts, 'number');
    assert.equal(typeof data.database.products, 'number');
    assert.ok('php' in data);
  });

  test('product list shape and limit clamp', async () => {
    const { status, data } = await call('/products?limit=2&offset=0');
    assert.equal(status, 200);
    assert.equal(data.items.length, 2);
    assert.equal(data.limit, 2);
    assert.equal(data.offset, 0);
    assert.equal(typeof data.total, 'number');
    const item = data.items[0];
    for (const key of [
      'id', 'name', 'price', 'compare_at_price', 'image', 'category', 'category_slug',
      'category_name_en', 'category_name_vi', 'description', 'rating', 'review_count',
      'is_featured', 'sales_count', 'created_at',
    ]) assert.ok(key in item, `missing product key ${key}`);
  });

  test('category slug filter resolves to English name', async () => {
    const bySlug = await call('/products?category=filament&limit=200');
    const byName = await call('/products?category=Filament&limit=200');
    assert.equal(bySlug.status, 200);
    assert.equal(bySlug.data.total, byName.data.total);
    assert.ok(bySlug.data.total > 0);
  });

  test('product detail and missing product', async () => {
    const ok = await call('/products/1');
    assert.equal(ok.status, 200);
    assert.ok(ok.data.item);
    const missing = await call('/products/999999');
    assert.equal(missing.status, 404);
    assert.deepEqual(missing.data, { error: { message: 'Product not found.' } });
  });

  test('categories list shape', async () => {
    const { status, data } = await call('/categories');
    assert.equal(status, 200);
    assert.ok(data.items.length >= 6);
    for (const key of ['id', 'name_en', 'name_vi', 'slug', 'description', 'product_count']) {
      assert.ok(key in data.items[0], `missing category key ${key}`);
    }
  });

  test('unknown route uses exact 404 message', async () => {
    const { status, data } = await call('/does-not-exist');
    assert.equal(status, 404);
    assert.deepEqual(data, { error: { message: 'Not found: GET /does-not-exist' } });
  });

  test('malformed JSON uses exact 400 message', async () => {
    const { status, data } = await call('/auth/login', { method: 'POST', body: '{not json' });
    assert.equal(status, 400);
    assert.deepEqual(data, { error: { message: 'Request body must be valid JSON.' } });
  });

  test('unauthenticated endpoints return exact errors', async () => {
    const me = await call('/auth/me');
    assert.equal(me.status, 401);
    assert.deepEqual(me.data, { error: { message: 'Not signed in.' } });

    const create = await call('/products/create', { method: 'POST', body: {} });
    assert.equal(create.status, 401);
    assert.deepEqual(create.data, { error: { message: 'Not authenticated.' } });

    const accounts = await call('/accounts');
    assert.equal(accounts.status, 401);
  });

  test('login validation and bad credentials', async () => {
    const empty = await call('/auth/login', { method: 'POST', body: {} });
    assert.equal(empty.status, 422);
    assert.equal(empty.data.error.message, 'Please fix the highlighted fields.');
    assert.equal(empty.data.error.fields.identifier, 'Enter your username or email.');
    assert.equal(empty.data.error.fields.password, 'Enter your password.');

    const bad = await call('/auth/login', {
      method: 'POST', body: { identifier: 'nobody', password: 'Wrong1234' },
    });
    assert.equal(bad.status, 401);
    assert.deepEqual(bad.data, { error: { message: 'Incorrect username/email or password.' } });
  });

  test('CORS allows localhost origins and OPTIONS returns 204', async () => {
    const cors = await call('/health', { headers: { Origin: 'http://localhost:5173' } });
    assert.equal(cors.headers.get('access-control-allow-origin'), 'http://localhost:5173');
    assert.equal(cors.headers.get('access-control-allow-credentials'), 'true');

    const options = await fetch(`${API}/health`, { method: 'OPTIONS' });
    assert.equal(options.status, 204);
  });

  test('CSRF endpoint issues a matching readable cookie', async () => {
    const { status, data, headers } = await call('/auth/csrf', { csrf: false });
    assert.equal(status, 200);
    assert.match(data.csrf_token, /^[a-f0-9]{64}$/);
    assert.equal(
      cookieValueFrom({ headers }, 'webshop3d_csrf'),
      `webshop3d_csrf=${data.csrf_token}`
    );
  });

  test('cross-site mutations are blocked before the handler runs', async () => {
    const response = await call('/newsletter', {
      method: 'POST',
      body: { email: 'victim@example.com' },
      headers: { Origin: 'https://evil.example' },
      csrf: false,
    });
    assert.equal(response.status, 403);
    assert.deepEqual(response.data, { error: { message: 'Cross-site request blocked.' } });
  });

  test('Google sign-in ignores client profile fields without a credential', async () => {
    const response = await call('/auth/google', {
      method: 'POST',
      body: { email: 'victim@example.com', first_name: 'Victim', last_name: 'User' },
      csrf: false,
    });
    assert.equal(response.status, 422);
    assert.deepEqual(response.data, {
      error: {
        message: 'Google credential is required.',
        fields: { credential: 'Sign in with Google again.' },
      },
    });
  });
});

// Mutating calls are opt-in so this suite is safe to run against production.
if (process.env.RUN_MUTATIONS === '1') {
  // These defaults match backend/node/test/fixture.sql and the CI env block.
  const username = process.env.TEST_USERNAME || 'admin';
  const password = process.env.TEST_PASSWORD || 'TestPass123!';
  const userUsername = process.env.TEST_USER_USERNAME || 'buyer';
  const userPassword = process.env.TEST_USER_PASSWORD || 'TestPass123!';

  async function login(identifier, secret) {
    const response = await call('/auth/login', {
      method: 'POST', body: { identifier, password: secret },
    });
    assert.equal(response.status, 200, JSON.stringify(response.data));
    const cookie = cookieFrom(response);
    assert.ok(cookie && cookie.startsWith('webshop3d_session='));
    return { cookie, user: response.data.user };
  }

  async function postMultipart(path, form, cookie) {
    const pair = await csrfPair();
    const headers = {};
    if (pair.token) headers['X-CSRF-Token'] = pair.token;
    const mergedCookie = [cookie, pair.cookie].filter(Boolean).join('; ');
    if (mergedCookie) headers.Cookie = mergedCookie;
    const response = await fetch(`${API}${path}`, { method: 'POST', headers, body: form });
    const text = await response.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { /* keep null */ }
    return { status: response.status, data };
  }

  // Checkout requires a verified email; confirm via the dev code (test env
  // has no mail provider configured, so the API returns it in the response).
  async function ensureEmailVerified(cookie) {
    const status = await call('/email/status', { cookie });
    if (status.data?.verified) return;
    const requested = await call('/email/request', { method: 'POST', cookie, body: {} });
    assert.equal(requested.status, 200, JSON.stringify(requested.data));
    assert.ok(requested.data.dev_code, 'dev_code expected in test environment');
    const confirmed = await call('/email/confirm', {
      method: 'POST', cookie, body: { code: requested.data.dev_code },
    });
    assert.equal(confirmed.status, 200, JSON.stringify(confirmed.data));
  }

  async function createOrder(cookie) {
    await ensureEmailVerified(cookie);
    const created = await call('/orders', {
      method: 'POST',
      cookie,
      body: {
        items: [{ product_id: 1, quantity: 1 }],
        payment_method: 'cod',
        full_name: 'Fixture Buyer',
        email: 'buyer@example.com',
        phone: '+84 912 345 678',
        address_line1: '1 Test Street',
        city: 'Hanoi',
        country: 'Vietnam',
      },
    });
    assert.equal(created.status, 201, JSON.stringify(created.data));
    return created.data.order;
  }

  describe('session + authenticated contract (mutations enabled)', () => {
    test('authenticated mutations reject a missing or wrong CSRF token', async () => {
      const login = await call('/auth/login', {
        method: 'POST', body: { identifier: username, password },
      });
      assert.equal(login.status, 200, JSON.stringify(login.data));
      const cookie = cookieFrom(login);

      const missing = await call('/auth/logout', { method: 'POST', cookie, csrf: false });
      assert.equal(missing.status, 403);
      assert.deepEqual(missing.data, { error: { message: 'Invalid or missing CSRF token.' } });

      const wrong = await call('/auth/logout', {
        method: 'POST',
        cookie,
        headers: { 'X-CSRF-Token': '0'.repeat(64) },
        csrf: false,
      });
      assert.equal(wrong.status, 403);
      assert.deepEqual(wrong.data, { error: { message: 'Invalid or missing CSRF token.' } });

      const allowed = await call('/auth/logout', { method: 'POST', cookie });
      assert.equal(allowed.status, 200);
      assert.deepEqual(allowed.data, { ok: true });
    });

    test('login sets webshop3d_session and /auth/me works', async () => {
      const login = await call('/auth/login', {
        method: 'POST', body: { identifier: username, password, remember: true },
      });
      assert.equal(login.status, 200, JSON.stringify(login.data));
      assert.equal(login.data.user.username, username);
      const cookie = cookieFrom(login);
      assert.ok(cookie && cookie.startsWith('webshop3d_session='));

      const me = await call('/auth/me', { cookie });
      assert.equal(me.status, 200);
      assert.equal(me.data.user.id, login.data.user.id);
    });

    test('admin cannot reach owner-only account list', async () => {
      const login = await call('/auth/login', { method: 'POST', body: { identifier: username, password } });
      const cookie = cookieFrom(login);
      if (login.data.user.role === 'owner') return;
      const accounts = await call('/accounts', { cookie });
      assert.equal(accounts.status, 403);
      assert.deepEqual(accounts.data, { error: { message: 'Owner access required.' } });
    });

    test('logout clears the session', async () => {
      const login = await call('/auth/login', { method: 'POST', body: { identifier: username, password } });
      const cookie = cookieFrom(login);
      const logout = await call('/auth/logout', { method: 'POST', cookie });
      assert.equal(logout.status, 200);
      assert.deepEqual(logout.data, { ok: true });
      const me = await call('/auth/me', { cookie });
      assert.equal(me.status, 401);
    });
  });

  describe('checkout and orders (mutations enabled)', () => {
    const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

    test('placing an order requires authentication', async () => {
      const response = await call('/orders', {
        method: 'POST',
        body: { items: [{ product_id: 1, quantity: 1 }] },
      });
      assert.equal(response.status, 401);
      assert.deepEqual(response.data, { error: { message: 'Not authenticated.' } });

      const list = await call('/orders');
      assert.equal(list.status, 401);
    });

    test('checkout validates the cart and shipping details', async () => {
      const login = await call('/auth/login', { method: 'POST', body: { identifier: username, password } });
      const cookie = cookieFrom(login);
      await ensureEmailVerified(cookie);

      const empty = await call('/orders', { method: 'POST', cookie, body: { items: [] } });
      assert.equal(empty.status, 422);
      assert.equal(empty.data.error.message, 'Add at least one product to your order.');
      assert.equal(empty.data.error.fields.items, 'Your cart is empty.');

      const missing = await call('/orders', {
        method: 'POST',
        cookie,
        body: { items: [{ product_id: 1, quantity: 1 }] },
      });
      assert.equal(missing.status, 422);
      assert.equal(missing.data.error.message, 'Please fix the highlighted fields.');
      assert.ok(missing.data.error.fields.full_name);
      assert.ok(missing.data.error.fields.email);
      assert.ok(missing.data.error.fields.address_line1);
    });

    test('order is created from server-side prices and can be listed', async () => {
      const login = await call('/auth/login', { method: 'POST', body: { identifier: username, password } });
      assert.equal(login.status, 200);
      const cookie = cookieFrom(login);
      await ensureEmailVerified(cookie);

      const productOne = await call('/products/1');
      const productTwo = await call('/products/2');
      assert.equal(productOne.status, 200);
      assert.equal(productTwo.status, 200);

      const expectedSubtotal = round2(
        productOne.data.item.price * 2 + productTwo.data.item.price
      );
      const expectedShipping = expectedSubtotal >= 1300000 ? 0 : 130000;
      const expectedTotal = round2(expectedSubtotal + expectedShipping);

      const created = await call('/orders', {
        method: 'POST',
        cookie,
        body: {
          // The client-supplied price is deliberately ignored by the API.
          items: [
            { product_id: 1, quantity: 2, price: 0.01 },
            { id: 2, quantity: 1 },
          ],
          payment_method: 'cod',
          full_name: 'Fixture Buyer',
          email: 'buyer@example.com',
          phone: '+84 912 345 678',
          address_line1: '1 Test Street',
          address_line2: 'Unit 2',
          city: 'Hanoi',
          region: '',
          postal_code: '100000',
          country: 'Vietnam',
          notes: 'Leave at the door',
        },
      });

      assert.equal(created.status, 201, JSON.stringify(created.data));
      const order = created.data.order;
      assert.equal(order.status, 'pending');
      assert.equal(order.payment_method, 'cod');
      assert.equal(order.payment_status, 'unpaid');
      assert.equal(order.code, `ORD-${String(order.id).padStart(5, '0')}`);
      assert.equal(order.item_count, 3);
      assert.equal(order.items.length, 2);
      assert.equal(order.shipping_address.full_name, 'Fixture Buyer');
      assert.equal(order.shipping_address.city, 'Hanoi');
      assert.equal(Number(order.subtotal.toFixed(2)), expectedSubtotal);
      assert.equal(Number(order.shipping_fee.toFixed(2)), expectedShipping);
      assert.equal(Number(order.total.toFixed(2)), expectedTotal);
      assert.equal(Number(order.items[0].unit_price.toFixed(2)), Number(productOne.data.item.price.toFixed(2)));

      const list = await call('/orders', { cookie });
      assert.equal(list.status, 200);
      assert.ok(list.data.items.some((item) => item.id === order.id));

      const detail = await call(`/orders/${order.id}`, { cookie });
      assert.equal(detail.status, 200);
      assert.equal(detail.data.order.id, order.id);
      assert.equal(detail.data.order.notes, 'Leave at the door');

      const missing = await call('/orders/999999', { cookie });
      assert.equal(missing.status, 404);
      assert.deepEqual(missing.data, { error: { message: 'Order not found.' } });
    });
  });

  describe('role-based access control (mutations enabled)', () => {
    test('regular users cannot reach admin or owner endpoints', async () => {
      const buyer = await login(userUsername, userPassword);
      assert.equal(buyer.user.role, 'user');

      const orders = await call('/admin/orders', { cookie: buyer.cookie });
      assert.equal(orders.status, 403);
      assert.deepEqual(orders.data, { error: { message: 'Administrator access required.' } });

      const create = await call('/products/create', {
        method: 'POST', cookie: buyer.cookie, body: { name: 'Not allowed' },
      });
      assert.equal(create.status, 403);
      assert.deepEqual(create.data, { error: { message: 'Administrator access required.' } });

      const accounts = await call('/accounts', { cookie: buyer.cookie });
      assert.equal(accounts.status, 403);
      assert.deepEqual(accounts.data, { error: { message: 'Owner access required.' } });

      const admin = await login(username, password);
      assert.ok(['admin', 'owner'].includes(admin.user.role));
      const adminOrders = await call('/admin/orders', { cookie: admin.cookie });
      assert.equal(adminOrders.status, 200);
      assert.ok(Array.isArray(adminOrders.data.items));
    });
  });

  describe('admin order management (mutations enabled)', () => {
    test('only admins can update orders and invalid values are rejected', async () => {
      const buyer = await login(userUsername, userPassword);
      const order = await createOrder(buyer.cookie);

      const forbidden = await call(`/admin/orders/${order.id}`, {
        method: 'PATCH', cookie: buyer.cookie, body: { status: 'shipped' },
      });
      assert.equal(forbidden.status, 403);
      assert.deepEqual(forbidden.data, { error: { message: 'Administrator access required.' } });

      const admin = await login(username, password);

      const invalidStatus = await call(`/admin/orders/${order.id}`, {
        method: 'PATCH', cookie: admin.cookie, body: { status: 'lost' },
      });
      assert.equal(invalidStatus.status, 422);
      assert.deepEqual(invalidStatus.data, {
        error: {
          message: 'Invalid order status.',
          fields: { status: 'Choose a valid order status.' },
        },
      });

      const invalidPayment = await call(`/admin/orders/${order.id}`, {
        method: 'PATCH', cookie: admin.cookie, body: { payment_status: 'pending' },
      });
      assert.equal(invalidPayment.status, 422);
      assert.deepEqual(invalidPayment.data, {
        error: {
          message: 'Invalid payment status.',
          fields: { payment_status: 'Choose a valid payment status.' },
        },
      });

      const empty = await call(`/admin/orders/${order.id}`, {
        method: 'PATCH', cookie: admin.cookie, body: {},
      });
      assert.equal(empty.status, 422);
      assert.deepEqual(empty.data, {
        error: { message: 'Provide status or payment_status to update.' },
      });

      const updated = await call(`/admin/orders/${order.id}`, {
        method: 'PATCH',
        cookie: admin.cookie,
        body: { status: 'shipped', payment_status: 'paid' },
      });
      assert.equal(updated.status, 200, JSON.stringify(updated.data));
      assert.equal(updated.data.order.status, 'shipped');
      assert.equal(updated.data.order.payment_status, 'paid');

      // The customer sees the same update through their own order endpoint.
      const detail = await call(`/orders/${order.id}`, { cookie: buyer.cookie });
      assert.equal(detail.status, 200);
      assert.equal(detail.data.order.status, 'shipped');
      assert.equal(detail.data.order.payment_status, 'paid');

      const missing = await call('/admin/orders/999999', {
        method: 'PATCH', cookie: admin.cookie, body: { status: 'shipped' },
      });
      assert.equal(missing.status, 404);
      assert.deepEqual(missing.data, { error: { message: 'Order not found.' } });
    });
  });

  describe('product image upload (mutations enabled)', () => {
    // 1x1 transparent PNG. The API only needs the PNG magic bytes, but a real
    // image keeps the fixture honest if validation becomes stricter later.
    const PNG = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    );

    function imageForm() {
      const form = new FormData();
      form.append('file', new Blob([PNG], { type: 'image/png' }), 'pixel.png');
      return form;
    }

    test('upload requires an admin session and a file', async () => {
      const buyer = await login(userUsername, userPassword);
      const forbidden = await postMultipart('/products/upload-image', imageForm(), buyer.cookie);
      assert.equal(forbidden.status, 403);
      assert.deepEqual(forbidden.data, { error: { message: 'Administrator access required.' } });

      const admin = await login(username, password);
      const empty = await postMultipart('/products/upload-image', new FormData(), admin.cookie);
      assert.equal(empty.status, 422);
      assert.deepEqual(empty.data, {
        error: {
          message: 'Choose an image to upload.',
          fields: { file: 'No file received.' },
        },
      });
    });

    test('admin upload accepts real images and rejects other file types', async () => {
      const admin = await login(username, password);

      const rejectedForm = new FormData();
      rejectedForm.append(
        'file',
        new Blob([Buffer.from('definitely not an image')], { type: 'text/plain' }),
        'note.txt'
      );
      const rejected = await postMultipart('/products/upload-image', rejectedForm, admin.cookie);
      assert.equal(rejected.status, 422);
      assert.deepEqual(rejected.data, {
        error: {
          message: 'Upload a JPEG, PNG, WebP or GIF image.',
          fields: { file: 'Unsupported image type.' },
        },
      });

      const accepted = await postMultipart('/products/upload-image', imageForm(), admin.cookie);
      assert.equal(accepted.status, 201, JSON.stringify(accepted.data));
      // Still images are normalized to WebP by the sharp pipeline (plus a thumbnail).
      assert.match(
        accepted.data.url,
        /^\/uploads\/products\/product-\d{8}-\d{6}-[a-f0-9]{8}\.webp$/
      );
      assert.match(
        accepted.data.thumb_url,
        /^\/uploads\/products\/product-\d{8}-\d{6}-[a-f0-9]{8}-thumb\.webp$/
      );
      assert.equal(accepted.data.mime, 'image/webp');
      assert.ok(accepted.data.size > 0);

      // The Node server also serves /uploads directly in local/CI runs.
      const origin = API.replace(/\/api$/, '');
      const image = await fetch(`${origin}${accepted.data.url}`);
      assert.equal(image.status, 200);
      assert.equal(image.headers.get('content-type'), 'image/webp');
    });
  });
}
