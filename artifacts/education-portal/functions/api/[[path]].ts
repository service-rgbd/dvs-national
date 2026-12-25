/** Proxy vers l'API Express (Render). */
import { buildApiProxyResponse } from './proxy-response';

const DEFAULT_API_ORIGIN = 'https://api-dvs.voyagesdecouvertes-menaet.ci';

interface Env {
  API_ORIGIN?: string;
}

export async function onRequest(context: { request: Request; env: Env }): Promise<Response> {
  const apiOrigin = (context.env.API_ORIGIN ?? DEFAULT_API_ORIGIN).replace(/\/$/, '');
  const incoming = new URL(context.request.url);
  const target = `${apiOrigin}${incoming.pathname}${incoming.search}`;

  const headers = new Headers(context.request.headers);
  headers.delete('host');

  const init: RequestInit = {
    method: context.request.method,
    headers,
    redirect: 'manual',
  };

  if (context.request.method !== 'GET' && context.request.method !== 'HEAD') {
    init.body = await context.request.arrayBuffer();
  }

  let response = await fetch(target, init);
  // Offre gratuite Render : 429 immédiat pendant le réveil (x-render-routing: hibernate-rate-limited).
  if (response.headers.get('x-render-routing') === 'hibernate-rate-limited') {
    await new Promise((resolve) => setTimeout(resolve, 12_000));
    response = await fetch(target, init);
  }

  return buildApiProxyResponse(response, incoming.hostname);
}
