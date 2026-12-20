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
  swiggyOauthClientId: string;
  swiggyOauthRedirectUri: string;
  sessionSecret: string;
}

const fallbackSecret = crypto.randomBytes(32).toString('hex');

export function loadConfig(): AppConfig {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const port = Number(process.env.PORT || 3000);
  const defaultDbPath =
    nodeEnv === 'production' ? '/var/data/mess-gap.sqlite' : './data/mess-gap.sqlite';
  const databasePath = path.resolve(process.env.DATABASE_PATH || defaultDbPath);

  const demoMode = process.env.DEMO_MODE !== 'false';
  const swiggyMcpEnabled = process.env.SWIGGY_MCP_ENABLED === 'true';

  return {
    nodeEnv,
    port: Number.isFinite(port) && port > 0 ? port : 3000,
    databasePath,
    demoMode,
    swiggyMcpEnabled,
    swiggyMcpEndpoint: process.env.SWIGGY_MCP_ENDPOINT || 'https://mcp.swiggy.com/food',
    swiggyOauthBaseUrl: process.env.SWIGGY_OAUTH_BASE_URL || 'https://mcp.swiggy.com',
    swiggyOauthClientId: process.env.SWIGGY_OAUTH_CLIENT_ID || '',
    swiggyOauthRedirectUri:
      process.env.SWIGGY_OAUTH_REDIRECT_URI ||
      'http://localhost:3000/api/swiggy/oauth/callback',
    sessionSecret: process.env.SESSION_SECRET || fallbackSecret
  };
}
