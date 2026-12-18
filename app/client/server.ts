import { createRequestHandler } from "react-router";
import { resolve, sep } from "node:path";

const serverBuild = "./build/server/index.js";
const handle = createRequestHandler(await import(serverBuild), "production");
const publicDir = resolve(import.meta.dir, "build/client");

export async function respond(request: Request) {
  if (!["GET", "HEAD"].includes(request.method)) {
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  const url = new URL(request.url);
  if (url.pathname === "/healthz") return new Response("ok");
  if (["/sitemap.xml", "/sitemap-pages.xml"].includes(url.pathname)) {
    return new Response(Bun.file(resolve(publicDir, "sitemap-pages.xml")));
  }
  // Serve local production previews as well as installations behind nginx.
  if (url.pathname.startsWith("/assets/") || /^\/[\w.-]+\.(png|ico|json|txt)$/.test(url.pathname)) {
    const path = resolve(publicDir, "." + url.pathname);
    if (path.startsWith(publicDir + sep) && !url.pathname.startsWith("/.")) {
      const file = Bun.file(path);
      if (await file.exists()) return new Response(file);
    }
    return new Response(null, { status: 404 });
  }
  const response = await handle(request);
  // Framework data and manifests are internal transport, never crawlable documents.
  if (!response.headers.get("Content-Type")?.startsWith("text/html")) {
    response.headers.set("Cache-Control", "private, no-store");
    if (!response.headers.has("Location")) response.headers.set("X-Robots-Tag", "noindex");
  }
  return response;
}

if (import.meta.main) {
  Bun.serve({ hostname: "127.0.0.1", port: Number(process.env.PORT ?? 1084), fetch: respond });
}
