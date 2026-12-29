import { handleCronBackupRequest } from '../_lib/phase1Handlers.ts';
import type { BackendRequestLike, BackendResponseLike } from '../_lib/security.ts';

export default async function handler(
  req: BackendRequestLike,
  res: BackendResponseLike
): Promise<void> {
  await handleCronBackupRequest(req, res);
}
