import { createApp } from './app.js';

const PORT = Number(process.env.PORT) || 3001;
const HOST = process.env.HOST || '0.0.0.0';

const app = createApp();

const server = app.listen(PORT, HOST, () => {
  console.log(`Necroporra API listening on http://${HOST}:${PORT}`);
  console.log(`SQLite DB: ${app.locals.dbPath}`);
});

const AUTO_CLOSE_INTERVAL_MS = 5 * 60 * 1000;
const autoCloseTimer = setInterval(() => {
  try {
    const result = app.locals.autoCloseExpiredEditions?.();
    if (result?.closedCount > 0) {
      console.log(
        `[necroporra-api] Auto-closed ${result.closedCount} expired edition(s) for calendar year ${result.currentYear}`
      );
    }
  } catch (err) {
    console.error('[necroporra-api auto-close error]', err);
  }
}, AUTO_CLOSE_INTERVAL_MS);
autoCloseTimer.unref();

function shutdown() {
  clearInterval(autoCloseTimer);
  server.close(() => {
    try {
      app.locals.db.close();
    } catch {
      // ignore close errors
    }
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
