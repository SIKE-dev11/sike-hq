import {
  handleLogoutRequest,
  type AuthRequestLike,
  type AuthResponseLike,
} from '../_lib/auth.ts';

export default function handler(req: AuthRequestLike, res: AuthResponseLike): void {
  handleLogoutRequest(req, res);
}
