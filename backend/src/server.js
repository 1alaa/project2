import app from './app.js';
import { checkConnection, closePool } from './config/db.js';
import { env } from './config/env.js';

const HOST = '0.0.0.0';

async function startServer() {
  try {
    const { server_time } = await checkConnection();
    console.log(`[db] Connected to PostgreSQL (${server_time})`);
  } catch (err) {
    console.warn(`[db] Warning: initial database check failed (${err.message}).`);
    console.warn('[db] Server will start anyway; verify DATABASE_URL and PostgreSQL status.');
  }

  const server = app.listen(env.port, HOST, () => {
    console.log(`[api] GridPay backend listening on http://${HOST}:${env.port} (${env.nodeEnv})`);
  });

  const shutdown = (signal) => {
    console.log(`[api] Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await closePool();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer();
