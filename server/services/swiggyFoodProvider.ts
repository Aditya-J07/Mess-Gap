import crypto from 'node:crypto';
import type Database from 'better-sqlite3';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { CallToolResultSchema, type CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import type { AppConfig } from '../config.js';

export const DOCUMENTED_SWIGGY_FOOD_TOOLS = [
  'create_address',
  'delete_address',
  'get_addresses',
  'get_restaurant_menu',
  'search_menu',
  'search_restaurants',
  'apply_food_coupon',
  'fetch_food_coupons',
  'flush_food_cart',
  'get_food_cart',
  'update_food_cart',
  'check_payment_status',
  'confirm_order',
  'get_payment_options',
  'place_food_order',
  'get_food_delivery_status',
  'get_food_order_details',
  'get_food_orders',
  'track_food_order',
  'report_error'
] as const;

export type SwiggyFoodTool = (typeof DOCUMENTED_SWIGGY_FOOD_TOOLS)[number];

export interface SwiggyStatus {
  enabled: boolean;
  configured: boolean;
  authenticated: boolean;
  endpoint: string;
  oauthBaseUrl: string;
  modeLabel:
    | 'Live Swiggy MCP'
    | 'Swiggy MCP configured; account not connected'
    | 'Swiggy MCP unavailable';
  message: string | null;
  documentedTools: string[];
}

interface StoredToken {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  scope?: string;
}

interface OAuthMetadata {
  authorization_endpoint: string;
  token_endpoint: string;
  registration_endpoint: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readToolData(result: CallToolResult): unknown {
  const structured = result.structuredContent;
  const textBlock = result.content?.find((block) => block.type === 'text');
  const text = textBlock?.type === 'text' ? textBlock.text : undefined;
  let envelope: unknown;

  try {
    envelope = text ? JSON.parse(text) : undefined;
  } catch {
    envelope = undefined;
  }

  const failed = (payload: unknown): boolean =>
    isRecord(payload) && payload.success === false && payload.error != null;
  if (result.isError || failed(structured) || failed(envelope)) {
    const payload = failed(structured) ? structured : envelope;
    const error = isRecord(payload) ? payload.error : undefined;
    const message = isRecord(error) ? error.message : error;
    throw new Error(
      typeof message === 'string' ? message : text || 'Swiggy MCP tool call failed.'
    );
  }

  if (isRecord(structured) && Object.keys(structured).length > 0) return structured;

  if (isRecord(envelope)) {
    const data = envelope.data;
    const siblings = Object.fromEntries(
      Object.entries(envelope).filter(([key]) => key !== 'success' && key !== 'message' && key !== 'data')
    );
    if (data === undefined) return siblings;
    return isRecord(data) ? { ...siblings, ...data } : data;
  }

  throw new Error('Swiggy MCP returned no machine-readable tool data.');
}

export class SwiggyFoodProvider {
  constructor(
    private readonly config: AppConfig,
    private readonly db: Database.Database
  ) {}

  getStatus(studentId?: string): SwiggyStatus {
    const token = studentId
      ? (this.db
          .prepare('SELECT expires_at FROM swiggy_tokens WHERE student_id = ?')
          .get(studentId) as { expires_at: number } | undefined)
      : undefined;
    const configurationError = this.getConfigurationError();
    const configured = configurationError === null;
    const authenticated = Boolean(token && configured);

    return {
      enabled: this.config.swiggyMcpEnabled,
      configured,
      authenticated,
      endpoint: this.config.swiggyMcpEndpoint,
      oauthBaseUrl: this.config.swiggyOauthBaseUrl,
      modeLabel: authenticated
        ? 'Live Swiggy MCP'
        : configured
          ? 'Swiggy MCP configured; account not connected'
          : 'Swiggy MCP unavailable',
      message: configurationError || (
        authenticated
          ? null
          : 'Configuration is present, but Swiggy production access and exact OAuth redirect allowlisting must be confirmed before authorization can succeed.'
      ),
      documentedTools: [...DOCUMENTED_SWIGGY_FOOD_TOOLS]
    };
  }

  private getConfigurationError(): string | null {
    if (!this.config.swiggyMcpEnabled) {
      return 'Live Swiggy MCP is disabled. Set SWIGGY_MCP_ENABLED=true after Swiggy production access and redirect allowlisting are confirmed.';
    }

    try {
      this.encryptionKey();
    } catch (error) {
      return error instanceof Error ? error.message : 'Swiggy token encryption is not configured.';
    }

    let redirect: URL;
    try {
      redirect = new URL(this.config.swiggyOauthRedirectUri);
    } catch {
      return 'SWIGGY_OAUTH_REDIRECT_URI must be an absolute URL.';
    }
    if (
      this.config.nodeEnv === 'production' &&
      redirect.protocol !== 'https:'
    ) {
      return 'SWIGGY_MCP_REDIRECT_URI must use HTTPS in production.';
    }

    return null;
  }

  private encryptionKey(): Buffer {
    if (this.config.swiggyTokenEncryptionKey.length < 32) {
      throw new Error(
        'SWIGGY_TOKEN_ENCRYPTION_KEY must contain at least 32 characters of secret random key material.'
      );
    }
    return crypto
      .createHash('sha256')
      .update(this.config.swiggyTokenEncryptionKey)
      .digest();
  }

  private encrypt(value: string): string {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.encryptionKey(), iv);
    const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    return [iv, cipher.getAuthTag(), ciphertext].map((part) => part.toString('base64')).join('.');
  }

  private decrypt(value: string): string {
    const [iv, tag, ciphertext] = value.split('.').map((part) => Buffer.from(part, 'base64'));
    if (!iv || !tag || !ciphertext) throw new Error('Stored Swiggy token is unreadable.');
    const decipher = crypto.createDecipheriv('aes-256-gcm', this.encryptionKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  }

  private async getOAuthMetadata(): Promise<OAuthMetadata> {
    const response = await fetch(
      `${this.config.swiggyOauthBaseUrl}/.well-known/oauth-authorization-server`
    );
    if (!response.ok) {
      throw new Error(`Swiggy OAuth discovery failed (HTTP ${response.status}).`);
    }
    const metadata: unknown = await response.json();
    if (
      !isRecord(metadata) ||
      typeof metadata.authorization_endpoint !== 'string' ||
      typeof metadata.token_endpoint !== 'string' ||
      typeof metadata.registration_endpoint !== 'string'
    ) {
      throw new Error('Swiggy OAuth discovery returned incomplete server metadata.');
    }
    return {
      authorization_endpoint: metadata.authorization_endpoint,
      token_endpoint: metadata.token_endpoint,
      registration_endpoint: metadata.registration_endpoint
    };
  }

  async createPkceAuthorizationUrl(
    studentId: string
  ): Promise<{ authorizeUrl: string; state: string }> {
    const configurationError = this.getConfigurationError();
    if (configurationError) throw new Error(configurationError);

    const metadata = await this.getOAuthMetadata();
    const registration = await fetch(metadata.registration_endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_name: 'Mess Gap',
        redirect_uris: [this.config.swiggyOauthRedirectUri],
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        token_endpoint_auth_method: 'none'
      })
    });
    if (!registration.ok) {
      throw new Error(`Swiggy OAuth client registration failed (HTTP ${registration.status}).`);
    }
    const client: unknown = await registration.json();
    if (!isRecord(client) || typeof client.client_id !== 'string') {
      throw new Error('Swiggy OAuth registration did not return a client_id.');
    }

    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto
      .createHash('sha256')
      .update(codeVerifier)
      .digest('base64url');
    const state = crypto.randomBytes(32).toString('base64url');
    const expiresAt = Date.now() + 10 * 60 * 1000;

    this.db.prepare('DELETE FROM swiggy_oauth_states WHERE expires_at <= ?').run(Date.now());
    this.db
      .prepare(
        `INSERT INTO swiggy_oauth_states
          (state, student_id, client_id, code_verifier_encrypted, expires_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(state, studentId, client.client_id, this.encrypt(codeVerifier), expiresAt);

    const url = new URL(metadata.authorization_endpoint);
    url.search = new URLSearchParams({
      response_type: 'code',
      client_id: client.client_id,
      redirect_uri: this.config.swiggyOauthRedirectUri,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      state,
      scope: 'mcp:tools'
    }).toString();

    return { authorizeUrl: url.toString(), state };
  }

  async exchangeAuthorizationCode(
    studentId: string,
    state: string,
    code: string
  ): Promise<void> {
    const pending = this.db
      .prepare(
        `SELECT student_id, client_id, code_verifier_encrypted, expires_at
         FROM swiggy_oauth_states WHERE state = ?`
      )
      .get(state) as
      | {
          student_id: string;
          client_id: string;
          code_verifier_encrypted: string;
          expires_at: number;
        }
      | undefined;

    if (!pending || pending.student_id !== studentId || pending.expires_at <= Date.now()) {
      throw new Error('Invalid, expired, or mismatched Swiggy OAuth state.');
    }

    this.db.prepare('DELETE FROM swiggy_oauth_states WHERE state = ?').run(state);
    const metadata = await this.getOAuthMetadata();
    const response = await fetch(metadata.token_endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        code,
        code_verifier: this.decrypt(pending.code_verifier_encrypted),
        redirect_uri: this.config.swiggyOauthRedirectUri
      })
    });
    const payload: unknown = await response.json();
    if (!response.ok) {
      throw new Error(this.oauthErrorMessage(payload, response.status, 'token exchange'));
    }
    this.storeToken(studentId, payload);
  }

  private oauthErrorMessage(payload: unknown, status: number, action: string): string {
    if (isRecord(payload) && typeof payload.error_description === 'string') {
      return `Swiggy OAuth ${action} failed: ${payload.error_description}`;
    }
    if (isRecord(payload) && typeof payload.error === 'string') {
      return `Swiggy OAuth ${action} failed: ${payload.error}`;
    }
    return `Swiggy OAuth ${action} failed (HTTP ${status}).`;
  }

  private storeToken(studentId: string, value: unknown): void {
    if (
      !isRecord(value) ||
      typeof value.access_token !== 'string' ||
      typeof value.refresh_token !== 'string' ||
      typeof value.expires_in !== 'number'
    ) {
      throw new Error('Swiggy OAuth token response is missing required token fields.');
    }

    this.db
      .prepare(
        `INSERT INTO swiggy_tokens
          (student_id, access_token_encrypted, refresh_token_encrypted, expires_at, scope, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(student_id) DO UPDATE SET
           access_token_encrypted = excluded.access_token_encrypted,
           refresh_token_encrypted = excluded.refresh_token_encrypted,
           expires_at = excluded.expires_at,
           scope = excluded.scope,
           updated_at = excluded.updated_at`
      )
      .run(
        studentId,
        this.encrypt(value.access_token),
        this.encrypt(value.refresh_token),
        Date.now() + value.expires_in * 1000,
        typeof value.scope === 'string' ? value.scope : null,
        new Date().toISOString()
      );
  }

  private getStoredToken(studentId: string): StoredToken | null {
    const row = this.db
      .prepare(
        `SELECT access_token_encrypted, refresh_token_encrypted, expires_at, scope
         FROM swiggy_tokens WHERE student_id = ?`
      )
      .get(studentId) as
      | {
          access_token_encrypted: string;
          refresh_token_encrypted: string;
          expires_at: number;
          scope: string | null;
        }
      | undefined;
    if (!row) return null;
    return {
      accessToken: this.decrypt(row.access_token_encrypted),
      refreshToken: this.decrypt(row.refresh_token_encrypted),
      expiresAt: row.expires_at,
      scope: row.scope ?? undefined
    };
  }

  private async refreshToken(studentId: string, token: StoredToken): Promise<StoredToken> {
    const metadata = await this.getOAuthMetadata();
    const response = await fetch(metadata.token_endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'refresh_token',
        refresh_token: token.refreshToken
      })
    });
    const payload: unknown = await response.json();
    if (!response.ok) {
      this.db.prepare('DELETE FROM swiggy_tokens WHERE student_id = ?').run(studentId);
      throw new Error(this.oauthErrorMessage(payload, response.status, 'refresh'));
    }
    this.storeToken(studentId, payload);
    const refreshed = this.getStoredToken(studentId);
    if (!refreshed) throw new Error('Swiggy OAuth refresh did not persist a token.');
    return refreshed;
  }

  private async getValidToken(studentId: string): Promise<StoredToken> {
    if (!this.config.swiggyMcpEnabled) {
      throw new Error('Live Swiggy MCP is disabled in this deployment.');
    }
    const configurationError = this.getConfigurationError();
    if (configurationError) throw new Error(configurationError);
    let token = this.getStoredToken(studentId);
    if (!token) throw new Error('Connect your Swiggy account before using live food services.');
    if (token.expiresAt <= Date.now() + 60_000) {
      token = await this.refreshToken(studentId, token);
    }
    return token;
  }

  private async invokeTool(
    token: StoredToken,
    toolName: SwiggyFoodTool,
    args: Record<string, unknown>
  ): Promise<unknown> {
    const client = new Client({ name: 'mess-gap', version: '1.0.0' });
    const transport = new StreamableHTTPClientTransport(
      new URL(this.config.swiggyMcpEndpoint),
      {
        requestInit: {
          headers: { Authorization: `Bearer ${token.accessToken}` }
        }
      }
    );

    try {
      await client.connect(transport);
      const { tools } = await client.listTools();
      if (!tools.some((tool) => tool.name === toolName)) {
        throw new Error(`Swiggy MCP tool "${toolName}" is not available to this account.`);
      }
      const result = await client.callTool({
        name: toolName,
        arguments: args
      });
      return readToolData(CallToolResultSchema.parse(result));
    } finally {
      await client.close();
    }
  }

  async callMcpTool(
    studentId: string,
    toolName: SwiggyFoodTool,
    args: Record<string, unknown>
  ): Promise<unknown> {
    let token = await this.getValidToken(studentId);
    try {
      return await this.invokeTool(token, toolName, args);
    } catch (error) {
      if (!this.isUnauthorized(error)) throw error;
      token = await this.refreshToken(studentId, token);
      return this.invokeTool(token, toolName, args);
    }
  }

  private isUnauthorized(error: unknown): boolean {
    if (!isRecord(error)) return false;
    return error.status === 401 || error.code === -32001;
  }

  async disconnect(studentId: string): Promise<void> {
    const token = this.getStoredToken(studentId);
    this.db.prepare('DELETE FROM swiggy_tokens WHERE student_id = ?').run(studentId);
    this.db.prepare('DELETE FROM swiggy_oauth_states WHERE student_id = ?').run(studentId);
    if (!token) return;

    const response = await fetch(`${this.config.swiggyOauthBaseUrl}/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token.accessToken}` }
    });
    if (!response.ok) {
      throw new Error(`Swiggy logout could not revoke the remote session (HTTP ${response.status}).`);
    }
  }
}
