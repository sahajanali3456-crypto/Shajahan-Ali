import 'dotenv/config';
import express from 'express';
import { existsSync } from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import type { AuthRequest } from './src/middleware/auth.ts';
import {
  isStoreOwnerToken,
  requireAuth,
  requireOwner,
} from './src/middleware/auth.ts';
import { getOrCreateUser } from './src/db/users.ts';
import {
  listAllOrders,
  listExpenses,
  listOrdersForUser,
  listProducts,
  listUdharAccounts,
  upsertExpense,
  upsertOrder,
  upsertProduct,
  upsertUdharAccount,
} from './src/db/storeRepo.ts';
import {
  validateSqlExpensePayload,
  validateSqlOrderPayload,
  validateSqlProductPayload,
  validateSqlUdharPayload,
} from './src/utils/sqlValidation.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

async function syncAuthenticatedUser(req: AuthRequest) {
  const uid = req.user?.uid;
  if (!uid) throw new Error('Unauthorized');
  const email = req.user?.email || `${uid}@shajahan-store.local`;
  const displayName = typeof req.user?.name === 'string' ? req.user.name : '';
  const role = isStoreOwnerToken(req.user) ? 'owner' : 'customer';
  return getOrCreateUser(uid, email, displayName, role);
}

function isCloudSqlSocketAvailable(): boolean {
  const host = (process.env.SQL_HOST || '').trim();
  if (!host || !process.env.SQL_USER || !process.env.SQL_DB_NAME) {
    return false;
  }
  if (host.startsWith('/')) {
    return existsSync(path.join(host, '.s.PGSQL.5432'));
  }
  return true;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.use('/api/sql', (_req, res, next) => {
    if (!isCloudSqlSocketAvailable()) {
      return res.status(503).json({
        error: 'Relational SQL sync is not active for this project; store data uses Firestore.',
      });
    }
    return next();
  });

  // Sync authenticated Firebase user profile to Cloud SQL
  app.get('/api/sql/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await syncAuthenticatedUser(req);
      return res.json({ user });
    } catch (error) {
      console.error('Failed in GET /api/sql/me:', error);
      return res.status(500).json({ error: 'Unable to load user profile.' });
    }
  });

  // Orders: Owners view all store orders; customers view only their own orders
  app.get('/api/sql/orders', requireAuth, async (req: AuthRequest, res) => {
    try {
      await syncAuthenticatedUser(req);
      const orders = isStoreOwnerToken(req.user)
        ? await listAllOrders()
        : await listOrdersForUser(req.user!.uid);
      return res.json({ orders });
    } catch (error) {
      console.error('Failed in GET /api/sql/orders:', error);
      return res.status(500).json({ error: 'Unable to load orders.' });
    }
  });

  app.post('/api/sql/orders', requireAuth, async (req: AuthRequest, res) => {
    const parsed = validateSqlOrderPayload(req.body);
    if (!parsed.valid) {
      return res.status(400).json({ error: parsed.error });
    }
    try {
      await syncAuthenticatedUser(req);
      const order = await upsertOrder(req.user!.uid, parsed.data);
      return res.status(201).json({ order });
    } catch (error) {
      console.error('Failed in POST /api/sql/orders:', error);
      return res.status(500).json({ error: 'Unable to save order.' });
    }
  });

  // Products: Authenticated reads; Owner-only writes
  app.get('/api/sql/products', requireAuth, async (req: AuthRequest, res) => {
    try {
      await syncAuthenticatedUser(req);
      const products = await listProducts();
      return res.json({ products });
    } catch (error) {
      console.error('Failed in GET /api/sql/products:', error);
      return res.status(500).json({ error: 'Unable to load products.' });
    }
  });

  app.post('/api/sql/products', requireAuth, requireOwner, async (req: AuthRequest, res) => {
    const parsed = validateSqlProductPayload(req.body);
    if (!parsed.valid) {
      return res.status(400).json({ error: parsed.error });
    }
    try {
      await syncAuthenticatedUser(req);
      const product = await upsertProduct(req.user!.uid, parsed.data);
      return res.status(201).json({ product });
    } catch (error) {
      console.error('Failed in POST /api/sql/products:', error);
      return res.status(500).json({ error: 'Unable to save product.' });
    }
  });

  // Expenses: Owner-only
  app.get('/api/sql/expenses', requireAuth, requireOwner, async (req: AuthRequest, res) => {
    try {
      await syncAuthenticatedUser(req);
      const expenses = await listExpenses();
      return res.json({ expenses });
    } catch (error) {
      console.error('Failed in GET /api/sql/expenses:', error);
      return res.status(500).json({ error: 'Unable to load expenses.' });
    }
  });

  app.post('/api/sql/expenses', requireAuth, requireOwner, async (req: AuthRequest, res) => {
    const parsed = validateSqlExpensePayload(req.body);
    if (!parsed.valid) {
      return res.status(400).json({ error: parsed.error });
    }
    try {
      await syncAuthenticatedUser(req);
      const expense = await upsertExpense(req.user!.uid, parsed.data);
      return res.status(201).json({ expense });
    } catch (error) {
      console.error('Failed in POST /api/sql/expenses:', error);
      return res.status(500).json({ error: 'Unable to save expense.' });
    }
  });

  // Udhar Accounts: Owner-only
  app.get('/api/sql/udhar', requireAuth, requireOwner, async (req: AuthRequest, res) => {
    try {
      await syncAuthenticatedUser(req);
      const udharAccounts = await listUdharAccounts();
      return res.json({ udharAccounts });
    } catch (error) {
      console.error('Failed in GET /api/sql/udhar:', error);
      return res.status(500).json({ error: 'Unable to load Udhar accounts.' });
    }
  });

  app.post('/api/sql/udhar', requireAuth, requireOwner, async (req: AuthRequest, res) => {
    const parsed = validateSqlUdharPayload(req.body);
    if (!parsed.valid) {
      return res.status(400).json({ error: parsed.error });
    }
    try {
      await syncAuthenticatedUser(req);
      const account = await upsertUdharAccount(req.user!.uid, parsed.data);
      return res.status(201).json({ account });
    } catch (error) {
      console.error('Failed in POST /api/sql/udhar:', error);
      return res.status(500).json({ error: 'Unable to save Udhar account.' });
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
