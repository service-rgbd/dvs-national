/** Une seule requête GET /api/healthz toutes les 10 minutes pour empêcher la mise en veille Render. */
const KEEP_ALIVE_URL = "https://api-dvs.voyagesdecouvertes-menaet.ci/api/healthz";

export default {
  async fetch(): Promise<Response> {
    const response = await ping();
    return new Response(response.ok ? "ok" : `upstream ${response.status}`, {
      status: response.ok ? 200 : 502,
    });
  },

  async scheduled(
    _event: unknown,
    _env: unknown,
    ctx: { waitUntil: (promise: Promise<unknown>) => void },
  ): Promise<void> {
    ctx.waitUntil(ping());
  },
};

function ping(): Promise<Response> {
  return fetch(KEEP_ALIVE_URL, {
    method: "GET",
    headers: { "user-agent": "pnigvs-keepalive" },
  });
}
