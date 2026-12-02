// Eigen CORS-proxy voor de Tankvergelijker (Cloudflare Workers, gratis laag).
// Deploy: Cloudflare dashboard → Workers & Pages → Create → plak deze code → Deploy.
// Zet daarna het worker-adres (bijv. https://tankproxy.jouwnaam.workers.dev) in
// Tankvergelijker → Instellingen → API-adres.
//
// Let op: de ANWB-API is niet officieel gedocumenteerd. ANWB kan hem wijzigen of blokkeren.

const UPSTREAM = "https://api.anwb.nl";
const ALLOWED_PATH = "/routing/points-of-interest/v3/all"; // alleen deze route doorlaten

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,OPTIONS",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Max-Age": "86400",
};

export default {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (request.method !== "GET") return new Response("Only GET", { status: 405, headers: CORS });

    const url = new URL(request.url);
    if (url.pathname !== ALLOWED_PATH) return new Response("Not found", { status: 404, headers: CORS });

    const upstream = UPSTREAM + url.pathname + url.search;
    const cache = caches.default;
    const key = new Request(upstream, { method: "GET" });

    let resp = await cache.match(key);
    if (!resp) {
      const r = await fetch(upstream, { headers: { Accept: "application/json" } });
      resp = new Response(r.body, r);
      resp.headers.set("Cache-Control", "public, max-age=60"); // prijzen max. 1 minuut oud
      if (r.ok) ctx.waitUntil(cache.put(key, resp.clone()));
    }

    const out = new Response(resp.body, resp);
    for (const [k, v] of Object.entries(CORS)) out.headers.set(k, v);
    return out;
  },
};
