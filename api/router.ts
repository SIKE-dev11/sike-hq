import { handleOperationsRequest } from './_lib/employees/handler.ts';
import { ApiError } from './_lib/errors.ts';
import {
  handleActivityRequest,
  handleApprovalsRequest,
  handleBackupRequest,
  handleMigrationsRequest,
  handleSettingsRequest,
  handleTasksRequest,
} from './_lib/handlers.ts';
import {
  handleEmployeesRequest,
  handleMediaRequest,
} from './_lib/phase1Handlers.ts';
import {
  getQueryParams,
  sendError,
  type BackendRequestLike,
  type BackendResponseLike,
} from './_lib/security.ts';

type RouteHandler = (req: BackendRequestLike, res: BackendResponseLike) => Promise<void> | void;

const ROUTES: Readonly<Record<string, RouteHandler>> = {
  settings: handleSettingsRequest,
  activity: handleActivityRequest,
  tasks: handleTasksRequest,
  approvals: handleApprovalsRequest,
  migrations: handleMigrationsRequest,
  backup: handleBackupRequest,
  employees: handleEmployeesRequest,
  media: handleMediaRequest,
  operations: handleOperationsRequest,
};

function resolveRouteName(req: BackendRequestLike): string | null {
  const params = getQueryParams(req);
  if (params.__route && params.__route in ROUTES) {
    return params.__route;
  }

  if (typeof req.url === 'string') {
    const pathname = req.url.split('?')[0];
    const match = /^\/api\/([a-z0-9_-]+)\/?$/i.exec(pathname);
    if (match && match[1].toLowerCase() in ROUTES) {
      return match[1].toLowerCase();
    }
  }

  return null;
}

/**
 * Consolidated Vercel serverless router keeping total deployed functions
 * strictly under the Vercel Hobby plan limit (6 functions total vs. 12 max).
 */
export default async function handler(
  req: BackendRequestLike,
  res: BackendResponseLike
): Promise<void> {
  const routeName = resolveRouteName(req);
  if (!routeName) {
    sendError(res, new ApiError(404, 'NOT_FOUND', 'API endpoint not found.'));
    return;
  }
  await ROUTES[routeName](req, res);
}
