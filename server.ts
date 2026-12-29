import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  handleLoginRequest,
  handleLogoutRequest,
  handleSessionRequest,
} from './api/_lib/auth.ts';
import { ensureBackendInitialized } from './api/_lib/bootstrap.ts';
import { closeActiveDatabaseAdapter } from './api/_lib/db/index.ts';
import { ApiError } from './api/_lib/errors.ts';
import {
  handleActivityRequest,
  handleApprovalsRequest,
  handleBackupRequest,
  handleHealthRequest,
  handleMigrationsRequest,
  handleSettingsRequest,
  handleTasksRequest,
} from './api/_lib/handlers.ts';
import {
  handleCronBackupRequest,
  handleEmployeesRequest,
  handleMediaRequest,
} from './api/_lib/phase1Handlers.ts';
import { handleOperationsRequest } from './api/_lib/employees/handler.ts';
import {
  applySecurityHeaders,
  sendError,
  type BackendRequestLike,
} from './api/_lib/security.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function toBackendRequest(req: Request): BackendRequestLike {
  return {
    method: req.method,
    url: req.originalUrl || req.url,
    headers: req.headers,
    body: req.body,
    ip: req.ip,
    socket: req.socket,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
    applySecurityHeaders(res);
    next();
  });

  // Backup restore accepts up to 512kb snapshots before the general 16kb JSON cap
  app.all('/api/backup', express.json({ limit: '512kb' }), (req: Request, res: Response) => {
    void handleBackupRequest(toBackendRequest(req), res);
  });

  // Small direct media uploads accept up to 3mb JSON (base64); large videos use presigned URLs
  app.all('/api/media', express.json({ limit: '3mb' }), (req: Request, res: Response) => {
    void handleMediaRequest(toBackendRequest(req), res);
  });

  app.use(express.json({ limit: '16kb' }));

  app.get('/api/auth/session', (req: Request, res: Response) => {
    handleSessionRequest(req, res);
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    handleLoginRequest(req, res, req.body);
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    handleLogoutRequest(req, res);
  });

  app.all('/api/health', (req: Request, res: Response) => {
    void handleHealthRequest(toBackendRequest(req), res);
  });

  app.all('/api/settings', (req: Request, res: Response) => {
    void handleSettingsRequest(toBackendRequest(req), res);
  });

  app.all('/api/employees', (req: Request, res: Response) => {
    void handleEmployeesRequest(toBackendRequest(req), res);
  });

  app.all('/api/operations', (req: Request, res: Response) => {
    void handleOperationsRequest(toBackendRequest(req), res);
  });

  app.all('/api/activity', (req: Request, res: Response) => {
    void handleActivityRequest(toBackendRequest(req), res);
  });

  app.all('/api/tasks', (req: Request, res: Response) => {
    void handleTasksRequest(toBackendRequest(req), res);
  });

  app.all('/api/approvals', (req: Request, res: Response) => {
    void handleApprovalsRequest(toBackendRequest(req), res);
  });

  app.all('/api/migrations', (req: Request, res: Response) => {
    void handleMigrationsRequest(toBackendRequest(req), res);
  });

  app.all('/api/cron/backup', (req: Request, res: Response) => {
    void handleCronBackupRequest(toBackendRequest(req), res);
  });

  app.use('/api', (_req: Request, res: Response) => {
    sendError(res, new ApiError(404, 'NOT_FOUND', 'API endpoint not found.'));
  });

  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (!req.path.startsWith('/api')) {
      next(err);
      return;
    }
    const maybeErr = err as { type?: string; status?: number } | null;
    if (maybeErr?.type === 'entity.too.large' || maybeErr?.status === 413) {
      sendError(res, new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Request payload exceeds allowed size.'));
      return;
    }
    if (err instanceof SyntaxError && maybeErr?.status === 400) {
      sendError(res, new ApiError(400, 'BAD_REQUEST', 'Invalid JSON request body.'));
      return;
    }
    sendError(res, err);
  });

  void ensureBackendInitialized();

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`SIKE server listening on http://0.0.0.0:${PORT}`);
  });

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close(() => {
      void closeActiveDatabaseAdapter().finally(() => {
        process.exit(0);
      });
    });
  };
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
}

void startServer();
