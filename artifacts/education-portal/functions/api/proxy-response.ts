import { normalizeSessionSetCookie } from './session-cookie';

/** Réponse proxy Render → navigateur (préserve tous les en-têtes Set-Cookie). */
export function buildApiProxyResponse(response: Response, requestHost: string): Response {
  const responseHeaders = new Headers(response.headers);
  responseHeaders.delete('content-encoding');
  responseHeaders.delete('content-length');

  const setCookies =
    typeof response.headers.getSetCookie === 'function'
      ? response.headers.getSetCookie()
      : [];

  if (setCookies.length > 0) {
    responseHeaders.delete('set-cookie');
    for (const value of setCookies) {
      responseHeaders.append('set-cookie', normalizeSessionSetCookie(value, requestHost));
    }
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: responseHeaders,
  });
}
