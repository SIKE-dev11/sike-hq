import { handleMigrationsRequest } from './_lib/handlers.ts';
import type { BackendRequestLike, BackendResponseLike } from './_lib/security.ts';

export default async function handler(
  req: BackendRequestLike,
  res: BackendResponseLike
): Promise<void> {
  await handleMigrationsRequest(req, res);
}
