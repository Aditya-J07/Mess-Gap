import 'dotenv/config';
import { loadConfig } from './config.js';
import { openDatabase } from './db/database.js';
import { createApp } from './app.js';

const config = loadConfig();
const db = openDatabase(config.databasePath);
const app = createApp(config, db);
const demoDb = app.locals.demoDb as { close: () => void } | undefined;

const server = app.listen(config.port, () => {
  console.log(
    `[Mess Gap] Server listening on port ${config.port} (env=${config.nodeEnv}, db=${config.databasePath}, swiggyMcp=${config.swiggyMcpEnabled})`
  );
});

function shutdown(signal: string) {
  console.log(`[Mess Gap] Received ${signal}, shutting down gracefully...`);
  server.close(() => {
    db.close();
    demoDb?.close();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
