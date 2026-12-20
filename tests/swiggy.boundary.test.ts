import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type Database from 'better-sqlite3';
import { openDatabase } from '../server/db/database.js';
import { createAnonymousStudent } from '../server/middleware/session.js';
import { SwiggyFoodProvider } from '../server/services/swiggyFoodProvider.js';
import type { AppConfig } from '../server/config.js';

function makeConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    nodeEnv: 'test',
    port: 3000,
    databasePath: ':memory:',
    demoMode: false,
    swiggyMcpEnabled: false,
    swiggyMcpEndpoint: 'https://mcp.swiggy.com/food',
    swiggyOauthBaseUrl: 'https://mcp.swiggy.com',
    swiggyOauthRedirectUri: 'http://localhost:3000/api/swiggy/oauth/callback',
    swiggyTokenEncryptionKey: 'test-only-random-key-material-32-bytes',
    sessionSecret: 'test-secret-key',
    ...overrides
  };
}

describe('Swiggy Food MCP boundary', () => {
  let db: Database.Database;

  beforeEach(() => {
    db = openDatabase(':memory:');
  });

  afterEach(() => {
    db.close();
    vi.unstubAllGlobals();
  });

  it('reports production integration unavailable instead of a demo mode', () => {
    const provider = new SwiggyFoodProvider(makeConfig(), db);
    const status = provider.getStatus('stu-1');

    expect(status.enabled).toBe(false);
    expect(status.authenticated).toBe(false);
    expect(status.modeLabel).toBe('Swiggy MCP unavailable');
    expect(status.message).toMatch(/disabled/i);
    expect(status.endpoint).toBe('https://mcp.swiggy.com/food');
    expect(status.documentedTools).toContain('search_restaurants');
    expect(status.documentedTools).toContain('get_payment_options');
    expect(status.documentedTools).toContain('place_food_order');
    expect(status.documentedTools).toContain('track_food_order');
  });

  it('blocks disabled and unauthenticated tool calls', async () => {
    const disabledProvider = new SwiggyFoodProvider(makeConfig(), db);
    await expect(
      disabledProvider.callMcpTool('stu-1', 'search_restaurants', { query: 'Dosa' })
    ).rejects.toThrow('Live Swiggy MCP is disabled');

    const enabledProvider = new SwiggyFoodProvider(
      makeConfig({ swiggyMcpEnabled: true }),
      db
    );
    await expect(
      enabledProvider.callMcpTool('stu-1', 'search_restaurants', { query: 'Dosa' })
    ).rejects.toThrow('Connect your Swiggy account');
  });

  it('uses OAuth discovery and DCR to create an S256 authorization request', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            authorization_endpoint: 'https://mcp.swiggy.com/auth/authorize',
            token_endpoint: 'https://mcp.swiggy.com/auth/token',
            registration_endpoint: 'https://mcp.swiggy.com/auth/register'
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ client_id: 'registered-client-id' }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            authorization_endpoint: 'https://mcp.swiggy.com/auth/authorize',
            token_endpoint: 'https://mcp.swiggy.com/auth/token',
            registration_endpoint: 'https://mcp.swiggy.com/auth/register'
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: 'live-access-token',
            refresh_token: 'rotating-refresh-token',
            expires_in: 3600,
            scope: 'mcp:tools'
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock);
    const studentId = createAnonymousStudent(db);
    const provider = new SwiggyFoodProvider(
      makeConfig({ swiggyMcpEnabled: true }),
      db
    );

    const { authorizeUrl, state } = await provider.createPkceAuthorizationUrl(studentId);
    const url = new URL(authorizeUrl);
    const pending = db
      .prepare('SELECT client_id, code_verifier_encrypted FROM swiggy_oauth_states WHERE state = ?')
      .get(state) as { client_id: string; code_verifier_encrypted: string } | undefined;

    expect(url.origin + url.pathname).toBe('https://mcp.swiggy.com/auth/authorize');
    expect(url.searchParams.get('client_id')).toBe('registered-client-id');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('state')).toBe(state);
    expect(pending?.client_id).toBe('registered-client-id');
    expect(pending?.code_verifier_encrypted.split('.')).toHaveLength(3);
    await provider.exchangeAuthorizationCode(studentId, state, 'authorization-code');
    const stored = db
      .prepare('SELECT access_token_encrypted, refresh_token_encrypted FROM swiggy_tokens WHERE student_id = ?')
      .get(studentId) as { access_token_encrypted: string; refresh_token_encrypted: string };
    expect(stored.access_token_encrypted).not.toContain('live-access-token');
    expect(stored.refresh_token_encrypted).not.toContain('rotating-refresh-token');
    expect(provider.getStatus(studentId).authenticated).toBe(true);

    await provider.disconnect(studentId);
    expect(db.prepare('SELECT 1 FROM swiggy_tokens WHERE student_id = ?').get(studentId)).toBeUndefined();
    expect(provider.getStatus(studentId).authenticated).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });
});
