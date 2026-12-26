import { createApp } from './app.js';

const PORT = Number(process.env.PORT) || 3001;
const HOST = process.env.HOST || '0.0.0.0';

const app = createApp();

const server = app.listen(PORT, HOST, () => {
  console.log(`Necroporra API listening on http://${HOST}:${PORT}`);
  console.log(`SQLite DB: ${app.locals.dbPath}`);
});

function shutdown() {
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
