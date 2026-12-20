import request from 'supertest';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type Database from 'better-sqlite3';
import { openDatabase } from '../server/db/database.js';
import { createApp } from '../server/app.js';
import type { AppConfig } from '../server/config.js';

const testConfig: AppConfig = {
  nodeEnv: 'test',
  port: 0,
  databasePath: ':memory:',
  demoMode: true,
  swiggyMcpEnabled: false,
  swiggyMcpEndpoint: 'https://mcp.swiggy.com/food',
  swiggyOauthBaseUrl: 'https://mcp.swiggy.com',
  swiggyOauthClientId: '',
  swiggyOauthRedirectUri: 'http://localhost:3000/api/swiggy/oauth/callback',
  sessionSecret: 'vitest-session-secret'
};

describe('Mess Gap API Integration & E2E Demo Journey', () => {
  let db: Database.Database;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    db = openDatabase(':memory:');
    app = createApp(testConfig, db);
  });

  afterEach(() => {
    db.close();
  });

  it('returns healthy status from /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.demoMode).toBe(true);
    expect(res.body.swiggyMcpEnabled).toBe(false);
  });

  it('supports complete guided demo journey, menu CRUD, privacy export & deletion', async () => {
    const agent = request.agent(app);

    // 1. Bootstrap anonymous session
    const boot = await agent.post('/api/session/bootstrap');
    expect(boot.status).toBe(200);
    expect(boot.body.isNew).toBe(true);

    // 2. Onboarding
    const onboard = await agent.post('/api/session/onboarding').send({
      name: 'Riya Verma',
      college: 'IIIT Campus',
      hostelType: 'Hostel',
      location: 'Gate 2, Knowledge Park',
      defaultBudgetInr: 150,
      dietaryPreference: 'Veg',
      cuisines: ['North Indian', 'South Indian'],
      spiceLevel: 'Medium',
      analyticsConsent: true,
      feedbackConsent: true
    });
    expect(onboard.status).toBe(200);
    expect(onboard.body.profile.name).toBe('Riya Verma');

    // 3. Mess Menu CRUD
    const addMenu = await agent.post('/api/mess-menu/items').send({
      dayOfWeek: 'Monday',
      mealType: 'Dinner',
      name: 'Mix Veg Special',
      category: 'Main',
      isVeg: true,
      caloriesEst: 250
    });
    expect(addMenu.status).toBe(201);
    const createdItemId = addMenu.body.item.id;

    const editMenu = await agent.put(`/api/mess-menu/items/${createdItemId}`).send({
      name: 'Mix Veg & Paneer'
    });
    expect(editMenu.status).toBe(200);
    expect(editMenu.body.item.name).toBe('Mix Veg & Paneer');

    const delMenu = await agent.delete(`/api/mess-menu/items/${createdItemId}`);
    expect(delMenu.status).toBe(200);

    // 4. Skip Meal (Dinner, ₹150 budget)
    const skipRes = await agent.post('/api/skips').send({
      mealType: 'Dinner',
      reason: 'repetition',
      notes: 'Same dal again',
      budgetInr: 150,
      isDemo: true
    });
    expect(skipRes.status).toBe(201);
    const skipId = skipRes.body.skip.id;

    // 5. Discover food within ₹150 budget & Veg
    const discover = await agent.get('/api/food/discover?budget=150&dietary=Veg&mealType=Dinner');
    expect(discover.status).toBe(200);
    expect(discover.body.isSimulated).toBe(true);
    expect(discover.body.items.length).toBeGreaterThan(0);
    for (const item of discover.body.items) {
      expect(item.priceInr).toBeLessThanOrEqual(150);
      expect(item.isVeg).toBe(true);
    }

    // 6. Cart operations & coupon
    const chosenId = discover.body.items[0].id;
    const cartAdd = await agent.post('/api/cart/items').send({
      foodItemId: chosenId,
      quantity: 1
    });
    expect(cartAdd.status).toBe(200);
    expect(cartAdd.body.cart.items.length).toBe(1);

    const couponRes = await agent.post('/api/cart/coupon').send({ couponCode: 'MESSGAP25' });
    expect(couponRes.status).toBe(200);

    // 7. Reject order without explicit user confirmation
    const unconfirmedOrder = await agent.post('/api/orders').send({
      deliveryAddress: 'Hostel Gate 2',
      paymentMethod: 'Demo UPI',
      skipId,
      confirmedByUser: false
    });
    expect(unconfirmedOrder.status).toBe(400);

    // 8. Place order with explicit confirmation
    const confirmedOrder = await agent.post('/api/orders').send({
      deliveryAddress: 'Hostel Gate 2',
      paymentMethod: 'Demo UPI',
      skipId,
      confirmedByUser: true
    });
    expect(confirmedOrder.status).toBe(201);
    expect(confirmedOrder.body.order.isSimulated).toBe(true);
    expect(confirmedOrder.body.order.status).toBe('CONFIRMED');

    const orderId = confirmedOrder.body.order.id;
    const advanced = await agent.post(`/api/orders/${orderId}/advance`);
    expect(advanced.status).toBe(200);
    expect(advanced.body.order.status).toBe('PREPARING');

    // 9. Cross-user isolation check
    const otherAgent = request.agent(app);
    await otherAgent.post('/api/session/bootstrap');
    const otherOrderRead = await otherAgent.get(`/api/orders/${orderId}`);
    expect(otherOrderRead.status).toBe(404);

    // 10. Privacy export & account deletion
    const exported = await agent.get('/api/privacy/export');
    expect(exported.status).toBe(200);
    expect(exported.body.profile.name).toBe('Riya Verma');
    expect(exported.body.orders.length).toBe(1);
    expect(exported.body.mealSkips.length).toBe(1);

    const deleted = await agent.delete('/api/privacy/account');
    expect(deleted.status).toBe(200);
    expect(deleted.body.deleted).toBe(true);

    // Session should now be unauthorized
    const afterDelete = await agent.get('/api/profile');
    expect(afterDelete.status).toBe(401);
  });
});
