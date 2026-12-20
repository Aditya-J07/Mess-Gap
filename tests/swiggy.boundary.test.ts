import { describe, it, expect } from 'vitest';
import { SwiggyFoodProvider } from '../server/services/swiggyFoodProvider.js';
import type { AppConfig } from '../server/config.js';

function makeConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    nodeEnv: 'test',
    port: 3000,
    databasePath: ':memory:',
    demoMode: true,
    swiggyMcpEnabled: false,
    swiggyMcpEndpoint: 'https://mcp.swiggy.com/food',
    swiggyOauthBaseUrl: 'https://mcp.swiggy.com',
    swiggyOauthClientId: 'mess-gap-test',
    swiggyOauthRedirectUri: 'http://localhost:3000/api/swiggy/oauth/callback',
    sessionSecret: 'test-secret-key',
    ...overrides
  };
}

describe('SwiggyFoodProvider Integration Boundary', () => {
  it('defaults to disabled and Demo Mode', () => {
    const provider = new SwiggyFoodProvider(makeConfig());
    const status = provider.getStatus('stu-1');

    expect(status.enabled).toBe(false);
    expect(status.authenticated).toBe(false);
    expect(status.modeLabel).toBe('Demo Mode (Simulated)');
    expect(status.documentedTools).toContain('search_restaurants');
    expect(status.documentedTools).toContain('place_food_order');
  });

  it('blocks MCP tool calls when disabled or unauthenticated', async () => {
    const disabledProvider = new SwiggyFoodProvider(makeConfig({ swiggyMcpEnabled: false }));
    await expect(
      disabledProvider.callMcpTool('stu-1', 'search_restaurants', { query: 'Dosa' })
    ).rejects.toThrow('SWIGGY_MCP_DISABLED');

    const enabledUnauth = new SwiggyFoodProvider(makeConfig({ swiggyMcpEnabled: true }));
    await expect(
      enabledUnauth.callMcpTool('stu-1', 'search_restaurants', { query: 'Dosa' })
    ).rejects.toThrow('SWIGGY_MCP_UNAUTHENTICATED');
  });

  it('generates PKCE S256 authorization URL when enabled', () => {
    const provider = new SwiggyFoodProvider(makeConfig({ swiggyMcpEnabled: true }));
    const { authorizeUrl, state } = provider.createPkceAuthorizationUrl('stu-1');

    expect(authorizeUrl).toContain('https://mcp.swiggy.com/auth/authorize');
    expect(authorizeUrl).toContain('code_challenge_method=S256');
    expect(authorizeUrl).toContain(`state=${state}`);
  });
});
