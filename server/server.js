import { PORT } from './config/env.js';
import { connectDb, disconnectDb } from './config/db.js';
import { createApp } from './app.js';
import { seed } from './seed/seed.js';

try {
  await connectDb();
  const s = await seed();
  console.log(`Database ready: ${s.topics} topics, ${s.questions} built-in questions (${s.added} added now).`);
} catch (e) {
  console.error(`\nCould not prepare the database: ${e.message}\nSee "Troubleshooting" in README.md.`);
  process.exit(1);
}
const server = createApp().listen(PORT, (err) => {
  if (err) {
    console.error(err.code === 'EADDRINUSE' ? `Port ${PORT} is in use. Set another PORT in .env.` : err);
    return disconnectDb().finally(() => process.exit(1));
  }
  console.log(`Open http://localhost:${PORT}`);
});

let closing = false;
async function stop() {
  if (closing) return;
  closing = true;
  server.close(); server.closeAllConnections();
  await disconnectDb();
  process.exit(0);
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
