import path from 'node:path';
import crypto from 'node:crypto';

export interface AppConfig {
  nodeEnv: string;
  port: number;
  databasePath: string;
  demoMode: boolean;
  swiggyMcpEnabled: boolean;
  swiggyMcpEndpoint: string;
  swiggyOauthBaseUrl: string;
  swiggyOauthRedirectUri: string;
  swiggyTokenEncryptionKey: string;
  sessionSecret: string;
}

const fallbackSecret = crypto.randomBytes(32).toString('hex');

export function loadConfig(): AppConfig {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const port = Number(process.env.PORT || 3000);
  const swiggyMcpEndpoint =
    process.env.SWIGGY_MCP_ENDPOINT || 'https://mcp.swiggy.com/food';
  if (swiggyMcpEndpoint !== 'https://mcp.swiggy.com/food') {
    throw new Error('SWIGGY_MCP_ENDPOINT must use the official Swiggy production Food endpoint.');
  }

  const swiggyOauthBaseUrl =
    process.env.SWIGGY_OAUTH_BASE_URL || 'https://mcp.swiggy.com';
  if (swiggyOauthBaseUrl !== 'https://mcp.swiggy.com') {
    throw new Error('SWIGGY_OAUTH_BASE_URL must use the official Swiggy production OAuth server.');
  }

  const defaultDbPath =
    nodeEnv === 'production' ? '/var/data/mess-gap.sqlite' : './data/mess-gap.sqlite';
  const databasePath = path.resolve(process.env.DATABASE_PATH || defaultDbPath);

  const demoMode = false;
  const swiggyMcpEnabled = process.env.SWIGGY_MCP_ENABLED === 'true';

  return {
    nodeEnv,
    port: Number.isFinite(port) && port > 0 ? port : 3000,
    databasePath,
    demoMode,
    swiggyMcpEnabled,
    swiggyMcpEndpoint,
    swiggyOauthBaseUrl,
    swiggyOauthRedirectUri:
      process.env.SWIGGY_OAUTH_REDIRECT_URI ||
      'http://localhost:3000/api/swiggy/oauth/callback',
    swiggyTokenEncryptionKey: process.env.SWIGGY_TOKEN_ENCRYPTION_KEY || '',
    sessionSecret: process.env.SESSION_SECRET || fallbackSecret
  };
}
