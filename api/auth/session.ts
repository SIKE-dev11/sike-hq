import {
  handleSessionRequest,
  type AuthRequestLike,
  type AuthResponseLike,
} from '../_lib/auth.ts';

export default function handler(req: AuthRequestLike, res: AuthResponseLike): void {
  handleSessionRequest(req, res);
}
