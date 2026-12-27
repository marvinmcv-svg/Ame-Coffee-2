// Cloudflare Worker: static site from dist/ plus the Amel-IA endpoint.
import { POST as amelia } from "../api/amelia";

export default {
  async fetch(request: Request, env: { ASSETS: { fetch(r: Request): Promise<Response> } }): Promise<Response> {
    if (new URL(request.url).pathname !== "/api/amelia") return env.ASSETS.fetch(request);
    if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
    // the endpoint rate-limits by x-forwarded-for; use the address Cloudflare verified, not one the client sent
    const headers = new Headers(request.headers);
    headers.set("x-forwarded-for", request.headers.get("cf-connecting-ip") ?? "");
    return amelia(new Request(request, { headers }));
  },
};
