import crypto from 'node:crypto';
import type { AppConfig } from '../config.js';
import type {
  FoodDiscoveryFilter,
  FoodProvider,
  RestaurantDetail
} from './foodProvider.js';

export interface SwiggyTokenRecord {
  accessToken: string;
  expiresAt: number;
  scope?: string;
}

export interface SwiggyStatus {
  enabled: boolean;
  authenticated: boolean;
  endpoint: string;
  oauthBaseUrl: string;
  modeLabel: 'Live Swiggy MCP' | 'Demo Mode (Simulated)';
  documentedTools: string[];
}

export const DOCUMENTED_SWIGGY_FOOD_TOOLS = [
  'search_restaurants',
  'search_menu',
  'get_restaurant_menu',
  'get_addresses',
  'create_address',
  'delete_address',
  'get_food_cart',
  'update_food_cart',
  'flush_food_cart',
  'fetch_food_coupons',
  'apply_food_coupon',
  'place_food_order',
  'get_food_orders',
  'track_food_order'
] as const;

export class SwiggyFoodProvider implements FoodProvider {
  readonly providerName = 'swiggy' as const;

  // Backend-only token and PKCE verifier stores keyed by studentId / state.
  private readonly tokens = new Map<string, SwiggyTokenRecord>();
  private readonly pkceStates = new Map<
    string,
    { studentId: string; codeVerifier: string; createdAt: number }
  >();

  constructor(private readonly config: AppConfig) {}

  getStatus(studentId?: string): SwiggyStatus {
    const token = studentId ? this.tokens.get(studentId) : undefined;
    const authenticated = Boolean(
      this.config.swiggyMcpEnabled && token && token.expiresAt > Date.now()
    );

    return {
      enabled: this.config.swiggyMcpEnabled,
      authenticated,
      endpoint: this.config.swiggyMcpEndpoint,
      oauthBaseUrl: this.config.swiggyOauthBaseUrl,
      modeLabel: authenticated ? 'Live Swiggy MCP' : 'Demo Mode (Simulated)',
      documentedTools: [...DOCUMENTED_SWIGGY_FOOD_TOOLS]
    };
  }

  createPkceAuthorizationUrl(studentId: string): {
    authorizeUrl: string;
    state: string;
  } {
    if (!this.config.swiggyMcpEnabled) {
      throw new Error('Swiggy MCP integration is disabled in configuration.');
    }

    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto
      .createHash('sha256')
      .update(codeVerifier)
      .digest('base64url');
    const state = crypto.randomBytes(16).toString('hex');

    this.pkceStates.set(state, {
      studentId,
      codeVerifier,
      createdAt: Date.now()
    });

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: this.config.swiggyOauthClientId || 'mess-gap-web',
      redirect_uri: this.config.swiggyOauthRedirectUri,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      state
    });

    return {
      authorizeUrl: `${this.config.swiggyOauthBaseUrl}/auth/authorize?${params.toString()}`,
      state
    };
  }

  async exchangeAuthorizationCode(
    state: string,
    code: string
  ): Promise<{ studentId: string; authenticated: boolean }> {
    const pending = this.pkceStates.get(state);
    if (!pending) {
      throw new Error('Invalid or expired OAuth state parameter.');
    }
    this.pkceStates.delete(state);

    const response = await fetch(`${this.config.swiggyOauthBaseUrl}/auth/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        code,
        redirect_uri: this.config.swiggyOauthRedirectUri,
        client_id: this.config.swiggyOauthClientId || 'mess-gap-web',
        code_verifier: pending.codeVerifier
      })
    });

    if (!response.ok) {
      throw new Error(`Swiggy OAuth token exchange failed with status ${response.status}`);
    }

    const payload = (await response.json()) as {
      access_token?: string;
      expires_in?: number;
      scope?: string;
    };

    if (!payload.access_token) {
      throw new Error('Swiggy OAuth token response did not include an access_token.');
    }

    this.tokens.set(pending.studentId, {
      accessToken: payload.access_token,
      expiresAt: Date.now() + (payload.expires_in ?? 3600) * 1000,
      scope: payload.scope
    });

    return { studentId: pending.studentId, authenticated: true };
  }

  async disconnect(studentId: string): Promise<void> {
    const token = this.tokens.get(studentId);
    this.tokens.delete(studentId);
    if (token && this.config.swiggyMcpEnabled) {
      try {
        await fetch(`${this.config.swiggyOauthBaseUrl}/auth/logout`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token.accessToken}`
          }
        });
      } catch {
        // Best-effort revocation; local backend token is already cleared.
      }
    }
  }

  async callMcpTool<T = unknown>(
    studentId: string,
    toolName: (typeof DOCUMENTED_SWIGGY_FOOD_TOOLS)[number],
    args: Record<string, unknown>
  ): Promise<T> {
    if (!this.config.swiggyMcpEnabled) {
      throw new Error('SWIGGY_MCP_DISABLED');
    }

    const token = this.tokens.get(studentId);
    if (!token || token.expiresAt <= Date.now()) {
      throw new Error('SWIGGY_MCP_UNAUTHENTICATED');
    }

    const response = await fetch(this.config.swiggyMcpEndpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token.accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        method: 'tools/call',
        params: {
          name: toolName,
          arguments: args
        },
        id: crypto.randomUUID()
      })
    });

    if (!response.ok) {
      throw new Error(`Swiggy MCP HTTP error ${response.status}`);
    }

    const rpc = (await response.json()) as {
      result?: T;
      error?: { message?: string; code?: number };
    };

    if (rpc.error) {
      throw new Error(rpc.error.message || 'Swiggy MCP tool call error');
    }

    return rpc.result as T;
  }

  async discoverFood(_filter: FoodDiscoveryFilter): Promise<never> {
    throw new Error(
      'SwiggyFoodProvider requires an authenticated Swiggy MCP session; use DemoFoodProvider when demo mode is active.'
    );
  }

  async getRestaurantDetails(_restaurantId: string): Promise<RestaurantDetail | null> {
    throw new Error(
      'SwiggyFoodProvider requires an authenticated Swiggy MCP session; use DemoFoodProvider when demo mode is active.'
    );
  }
}
