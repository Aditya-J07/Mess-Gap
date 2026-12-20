import request from 'supertest';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type Database from 'better-sqlite3';
import { openDatabase } from '../server/db/database.js';
import { createApp } from '../server/app.js';
import type { AppConfig } from '../server/config.js';
import { SwiggyFoodProvider } from '../server/services/swiggyFoodProvider.js';

const testConfig: AppConfig = {
  nodeEnv: 'test',
  port: 0,
  databasePath: ':memory:',
  demoMode: false,
  swiggyMcpEnabled: false,
  swiggyMcpEndpoint: 'https://mcp.swiggy.com/food',
  swiggyOauthBaseUrl: 'https://mcp.swiggy.com',
  swiggyOauthRedirectUri: 'http://localhost:3000/api/swiggy/oauth/callback',
  swiggyTokenEncryptionKey: 'test-only-random-key-material-32-bytes',
  sessionSecret: 'vitest-session-secret'
};

describe('Production Swiggy API boundary', () => {
  let db: Database.Database;
  let app: ReturnType<typeof createApp>;
  let provider: SwiggyFoodProvider;

  beforeEach(() => {
    db = openDatabase(':memory:');
    provider = new SwiggyFoodProvider(testConfig, db);
    app = createApp(testConfig, db, provider);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    const demoDb = app.locals.demoDb as { close: () => void } | undefined;
    demoDb?.close();
    db.close();
  });

  it('reports demo mode off and the production integration disabled until approved', async () => {
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.demoMode).toBe(false);
    expect(health.body.swiggyMcpEnabled).toBe(false);

    const status = await request(app).get('/api/swiggy/status');
    expect(status.body.status.modeLabel).toBe('Swiggy MCP unavailable');
    expect(status.body.status.endpoint).toBe('https://mcp.swiggy.com/food');

    const agent = request.agent(app);
    await agent.post('/api/session/bootstrap');
    const oauthStart = await agent.post('/api/swiggy/oauth/start');
    expect(oauthStart.status).toBe(503);
    expect(oauthStart.body.error).toBe('SWIGGY_MCP_UNAVAILABLE');
  });

  it('serves the existing Demo Mode separately with its own session cookie and demo API', async () => {
    const mainAgent = request.agent(app);
    const mainSession = await mainAgent.post('/api/session/bootstrap');
    expect(mainSession.headers['set-cookie']?.[0]).toContain('mg_session=');

    const demoAgent = request.agent(app);
    const demoSession = await demoAgent.post('/demo/api/session/bootstrap');
    expect(demoSession.status).toBe(200);
    expect(demoSession.headers['set-cookie']?.[0]).toContain('mg_demo_session=');
    expect(demoSession.headers['set-cookie']?.[0]).not.toContain('mg_session=');

    const demoHealth = await demoAgent.get('/demo/api/health');
    expect(demoHealth.body.demoMode).toBe(true);
    const discovery = await demoAgent.get('/demo/api/food/discover');
    expect(discovery.body.provider).toBe('demo');
    expect(discovery.body.restaurants.length).toBeGreaterThan(0);
  });

  it('returns explicit service errors instead of simulated discovery or carts', async () => {
    const agent = request.agent(app);
    await agent.post('/api/session/bootstrap');

    const discovery = await agent.get('/api/food/discover?q=pizza&addressId=addr-live');
    expect(discovery.status).toBe(503);
    expect(discovery.body.error).toBe('SWIGGY_MCP_UNAVAILABLE');
    expect(discovery.body.message).toMatch(/disabled/i);

    const cart = await agent.get('/api/cart?addressId=addr-live');
    expect(cart.status).toBe(503);
    expect(cart.body.error).toBe('SWIGGY_MCP_UNAVAILABLE');

    const address = await agent.get('/api/swiggy/addresses');
    expect(address.status).toBe(503);
    expect(address.body.error).toBe('SWIGGY_MCP_UNAVAILABLE');
  });

  it('blocks order placement without explicit user confirmation and a fresh review', async () => {
    const agent = request.agent(app);
    await agent.post('/api/session/bootstrap');

    const unconfirmed = await agent.post('/api/orders').send({
      addressId: 'addr-live',
      confirmationId: '00000000-0000-4000-8000-000000000001',
      paymentMethod: 'Cash',
      confirmedByUser: false
    });
    expect(unconfirmed.status).toBe(400);

    const withoutReview = await agent.post('/api/orders').send({
      addressId: 'addr-live',
      confirmationId: '00000000-0000-4000-8000-000000000001',
      paymentMethod: 'Cash',
      confirmedByUser: true
    });
    expect(withoutReview.status).toBe(409);
    expect(withoutReview.body.error).toBe('ORDER_REVIEW_EXPIRED');
  });

  it('does not store a client-supplied demo marker on real meal-skip records', async () => {
    const agent = request.agent(app);
    await agent.post('/api/session/bootstrap');
    const response = await agent.post('/api/skips').send({
      mealType: 'Lunch',
      reason: 'taste',
      notes: '',
      budgetInr: 150,
      isDemo: true
    });

    expect(response.status).toBe(201);
    expect(response.body.skip).not.toHaveProperty('isDemo');
    const row = db.prepare('SELECT is_demo FROM meal_skips').get() as { is_demo: number };
    expect(row.is_demo).toBe(0);
  });

  it('enforces Swiggy’s documented ₹1,000 order limit against the live cart total', async () => {
    const agent = request.agent(app);
    await agent.post('/api/session/bootstrap');
    vi.spyOn(provider, 'callMcpTool').mockImplementation(async (_studentId, name) => {
      if (name === 'get_food_cart') {
        return { data: { items: [{ menu_item_id: 'live-id' }], pricing: { to_pay: 1000.01 } } };
      }
      throw new Error(`Unexpected tool: ${name}`);
    });

    const response = await agent.post('/api/orders/prepare').send({ addressId: 'live-address' });
    expect(response.status).toBe(400);
    expect(response.body.error).toBe('SWIGGY_ORDER_LIMIT_EXCEEDED');
  });

  it('allows checkout preparation at the documented ₹1,000 order limit', async () => {
    const agent = request.agent(app);
    await agent.post('/api/session/bootstrap');
    vi.spyOn(provider, 'callMcpTool').mockImplementation(async (_studentId, name) => {
      if (name === 'get_food_cart') {
        return { data: { items: [{ menu_item_id: 'live-id' }], pricing: { to_pay: 1000 } } };
      }
      if (name === 'get_payment_options') return { allMethods: [] };
      throw new Error(`Unexpected tool: ${name}`);
    });

    const response = await agent.post('/api/orders/prepare').send({ addressId: 'live-address' });
    expect(response.status).toBe(200);
    expect(response.body.confirmationId).toBeDefined();
  });

  it('keeps UPI orders pending until a throttled successful payment check is confirmed', async () => {
    const agent = request.agent(app);
    await agent.post('/api/session/bootstrap');
    const cart = {
      data: {
        items: [{ menu_item_id: 'live-id', quantity: 1 }],
        pricing: { to_pay: 500 }
      }
    };
    const paymentOptions = {
      allMethods: [{ id: 'gpay', groupName: 'UPI' }]
    };
    const placeOrder = vi.spyOn(provider, 'callMcpTool').mockImplementation(async (_studentId, name) => {
      if (name === 'get_food_cart') return cart;
      if (name === 'get_payment_options') return paymentOptions;
      if (name === 'place_food_order') {
        return {
          orderId: 'live-order-id',
          paasId: 'live-payment-id',
          addressId: 'live-address',
          cartId: 'live-cart-id',
          status: 'PENDING_PAYMENT',
          normalizedStatus: 'pending',
          pollingIntervalInMs: 1000,
          maxTimeToPollForInMs: 60000,
          bridgeUrl: 'https://pay.swiggy.com/opaque'
        };
      }
      if (name === 'check_payment_status') {
        return {
          orderId: 'live-order-id',
          status: 'success',
          terminal: true,
          isTerminalSuccess: true,
          isTerminalFailure: false,
          confirmed: false
        };
      }
      if (name === 'confirm_order') {
        return { orderId: 'live-order-id', result: 'success' };
      }
      throw new Error(`Unexpected tool: ${name}`);
    });

    const prepared = await agent.post('/api/orders/prepare').send({ addressId: 'live-address' });
    expect(prepared.status).toBe(200);
    const placed = await agent.post('/api/orders').send({
      addressId: 'live-address',
      confirmationId: prepared.body.confirmationId,
      paymentMethod: 'UPI',
      intentApp: 'gpay',
      confirmedByUser: true
    });
    expect(placed.status).toBe(202);
    expect(placed.body.order.status).toBe('PENDING_PAYMENT');
    expect(placeOrder.mock.calls.filter(([, name]) => name === 'place_food_order')).toHaveLength(1);

    const pending = await agent.get('/api/orders/pending-payment');
    expect(pending.body.payments[0].orderId).toBe('live-order-id');
    const tooEarly = await agent.post('/api/orders/live-order-id/payment-status');
    expect(tooEarly.status).toBe(429);
    expect(tooEarly.body.error).toBe('PAYMENT_POLL_TOO_EARLY');

    await new Promise((resolve) => setTimeout(resolve, 1010));
    const checked = await agent.post('/api/orders/live-order-id/payment-status');
    expect(checked.status).toBe(200);
    expect(checked.body.confirmedOrder.result).toBe('success');
    expect(placeOrder.mock.calls.filter(([, name]) => name === 'confirm_order')).toHaveLength(1);

    const repeatedPlacement = await agent.post('/api/orders').send({
      addressId: 'live-address',
      confirmationId: prepared.body.confirmationId,
      paymentMethod: 'UPI',
      intentApp: 'gpay',
      confirmedByUser: true
    });
    expect(repeatedPlacement.status).toBe(409);
    expect(placeOrder.mock.calls.filter(([, name]) => name === 'place_food_order')).toHaveLength(1);
  });

  it('does not allow bypassing the reviewed checkout endpoint for place_food_order', async () => {
    const agent = request.agent(app);
    await agent.post('/api/session/bootstrap');
    for (const name of ['place_food_order', 'check_payment_status', 'confirm_order']) {
      const response = await agent.post('/api/swiggy/tools').send({
        name,
        arguments: { addressId: 'addr-live' }
      });
      expect(response.status).toBe(400);
      expect(response.body.error).toBe('ORDER_CONFIRMATION_REQUIRED');
    }
  });
});
