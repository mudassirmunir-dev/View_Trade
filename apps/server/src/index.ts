import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import Fastify from 'fastify';
import { CandleCache } from './cache/candleCache.js';
import { openDatabase } from './db/database.js';
import { TerminalRepository } from './db/repositories.js';
import { ProviderRegistry } from './providers/registry.js';
import { registerApiRoutes } from './routes/api.js';
import { NewsCalendarService } from './services/newsCalendar.js';
import { AlertEngine } from './ws/alerts.js';
import { WsHub } from './ws/hub.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

const PORT = Number(process.env.PORT ?? 4000);
const HOST = process.env.HOST ?? '0.0.0.0';
const DB_PATH = resolve(process.env.DB_PATH ?? join(__dirname, '../../data/view-trade.db'));
const ALLOWED_ORIGINS = (process.env.CORS_ORIGIN ?? 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

async function main() {
  const app = Fastify({ logger: { level: 'info' } });

  await app.register(cors, {
    origin: (origin, cb) => {
      if (!origin || ALLOWED_ORIGINS.includes(origin) || process.env.NODE_ENV === 'production') {
        cb(null, true);
        return;
      }
      cb(new Error('Origin not allowed by CORS'), false);
    },
  });

  const db = openDatabase(DB_PATH);
  const repo = new TerminalRepository(db);
  const providers = new ProviderRegistry();
  const adapter = providers.getAdapter();
  const cache = new CandleCache();
  const newsCalendar = new NewsCalendarService();

  let hub: WsHub | null = null;
  const alertEngine = new AlertEngine(repo, adapter, (payload) => {
    hub?.broadcastAlert(payload);
  });

  await registerApiRoutes(app, { repo, adapter, cache, alertEngine, newsCalendar });

  // Serve built web assets in production if present
  const webDist = resolve(__dirname, '../../web/dist');
  if (existsSync(webDist)) {
    await app.register(fastifyStatic, {
      root: webDist,
      prefix: '/',
    });
    app.setNotFoundHandler((request, reply) => {
      if (request.url.startsWith('/api/')) {
        return reply.code(404).send({ error: 'Not found' });
      }
      return reply.sendFile('index.html');
    });
  }

  hub = new WsHub(app.server, adapter, cache, alertEngine);
  alertEngine.start();

  const shutdown = async () => {
    alertEngine.stop();
    hub?.close();
    await app.close();
    db.close();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
  process.on('uncaughtException', (err) => {
    app.log.error({ err }, 'Uncaught exception');
  });
  process.on('unhandledRejection', (reason) => {
    app.log.error({ reason }, 'Unhandled rejection');
  });

  await app.listen({ port: PORT, host: HOST });
}

main().catch((err) => {
  console.error('Fatal server error:', err);
  process.exit(1);
});
