import { Registry, RegistryContext } from "@effect-atom/atom-react";
import { ServerRouter, type EntryContext } from "react-router";
import { renderToReadableStream } from "react-dom/server.browser";
import { ServerStyleSheet } from "styled-components";

export default async function handleRequest(
  request: Request, status: number, headers: Headers, context: EntryContext
) {
  const sheet = new ServerStyleSheet();
  const registry = Registry.make();
  try {
    const stream = await renderToReadableStream(
      sheet.collectStyles(<RegistryContext.Provider value={registry}><ServerRouter context={context} url={request.url} /></RegistryContext.Provider>),
      { signal: request.signal, onError(error) { status = 500; console.error(error); } }
    );
    // Collect the complete page before emitting the head so even no-JS clients get all styles.
    const html = await new Response(stream).text();
    const styles = sheet.getStyleTags();
    headers.set("Content-Type", "text/html; charset=utf-8");
    // The router already resolved percent-encoded and case-insensitive paths.
    // Use that match for cache policy so aliases receive the same protection.
    const route = context.staticHandlerContext.matches.at(-1)?.route.id;
    const personal = !route || ["pages/Settings", "pages/History", "pages/Search", "pages/Folder"].includes(route);
    headers.set("Cache-Control", status !== 200 || personal
      ? "private, no-store"
      : "public, max-age=0, s-maxage=60, stale-while-revalidate=120");
    if (status === 503) headers.set("Retry-After", "30");
    return new Response(html.replace("</head>", () => styles + "</head>"), { status, headers });
  } finally {
    sheet.seal();
    registry.dispose();
  }
}
