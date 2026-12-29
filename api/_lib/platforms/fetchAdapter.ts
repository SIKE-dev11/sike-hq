import type { BackendRequestLike, BackendResponseLike } from '../security.ts';

export type BackendRouteHandler = (
  req: BackendRequestLike,
  res: BackendResponseLike
) => Promise<void> | void;

/**
 * Adapts any SIKE backend handler to standard Web Fetch Request/Response APIs
 * so Cloudflare Workers (with nodejs_compat), Deno, Bun, or Next.js App Router
 * can execute the exact same shared core handlers with zero logic duplication.
 */
export async function handleWebRequest(
  request: Request,
  handler: BackendRouteHandler
): Promise<Response> {
  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    headers[key.toLowerCase()] = value;
  });

  const url = new URL(request.url);
  let body: string | undefined;
  if (request.method !== 'GET' && request.method !== 'HEAD' && request.method !== 'DELETE') {
    body = await request.text();
  }

  const responseHeaders = new Headers();
  let statusCode = 200;
  let responseBody = '';

  const res: BackendResponseLike = {
    setHeader(name: string, value: string | string[]) {
      if (Array.isArray(value)) {
        responseHeaders.delete(name);
        for (const item of value) responseHeaders.append(name, item);
      } else {
        responseHeaders.set(name, value);
      }
    },
    get statusCode() {
      return statusCode;
    },
    set statusCode(code: number) {
      statusCode = code;
    },
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(data: unknown) {
      if (!responseHeaders.has('content-type')) {
        responseHeaders.set('content-type', 'application/json; charset=utf-8');
      }
      responseBody = JSON.stringify(data);
      return res;
    },
    end(data?: string) {
      if (typeof data === 'string') responseBody = data;
      return res;
    },
  };

  await handler(
    {
      method: request.method,
      url: `${url.pathname}${url.search}`,
      headers,
      body,
    },
    res
  );

  return new Response(responseBody, {
    status: statusCode,
    headers: responseHeaders,
  });
}
