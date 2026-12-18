# Server rendering and discovery

Vermilion uses React Router 7 Framework Mode with Vite, React 19 and a Bun HTTP server. See the [client README](app/client/README.md) for local commands.

## Design decision

| Option | What it provides | What we maintain |
| --- | --- | --- |
| React Router Framework Mode | Route modules, server loaders, hydration, split browser bundles, navigation and error routing | Vite integration for the wallet, styled-components and shared Effect schemas, plus a Bun adapter |
| Bun and React Router Data Mode | Direct control of the bundler, request handling and data protocol | Client and server entry points, route matching, loader transport, asset manifest, hydration and navigation behavior |

The first option keeps routing and data transfer consistent across the explorer. The application still controls HTTP caching, Effect programs, browser state and what goes into the HTML. The choice of router does not determine search ranking.

## Request lifecycle

1. [Routes](app/client/src/routes.ts) map the existing URLs to page modules. Each loader calls a [server-only Effect program](app/client/src/navigation/loaders.server.ts). Anonymous reads use a configured origin, never the incoming host, cookies or authorization. The request abort signal cancels the program. Optional inscription details have shorter timeouts.
2. [The server entry](app/client/src/entry.server.tsx) creates an Effect atom registry and styled-components sheet for each request. It collects the document before sending it so the initial response includes the styles and public content. This trades some first-byte latency and memory for a complete document. The registry is disposed after rendering.
3. React Router transfers loader data for hydration. Galleries seed their Effect streams with the requested page. Public social atoms start from server snapshots and can revalidate in the browser. Wallet persistence and analytics start after hydration. Media requiring script execution, modal actions, live comments and wallet operations remain interactive browser features.
4. Public documents use a short shared cache lifetime. Data responses, errors, folders, search and personal pages bypass shared caches. Settings and history render a signed-out view and carry `noindex`. Arbitrary search queries and empty bookmark tabs also carry `noindex`. Missing routes, malformed numbers and upstream 404s return HTTP 404. Upstream failures return 503. Some indexer lookups currently report missing rows as 500, so these also yield 503.

## Discovery

- [Document metadata](app/client/src/navigation/Document.tsx) uses a fixed production origin, titles, descriptions, canonical links, Open Graph and Twitter cards. Existing inscription image cards remain at `/bun/inscription_card/:id`.
- The archive exposes normal links and self-canonical `?page=N` pages. The base path corresponds to API page zero. Collection and bookmark tabs have distinct URLs. Interactive sorting, filters and infinite scroll enhance the standard archive. The default inscription lists include all content types. Feed pages link to the archive and individual records.
- [robots.txt](app/client/public/robots.txt) allows all agents. The initial [page sitemap](app/client/public/sitemap-pages.xml) lists stable entry points. nginx serves it at `/sitemap.xml` until the first generated index is available.
- The [offline generator](app/server/src/sitemaps.ts) reads the existing PostgreSQL index with the server's `~/ord.yaml` configuration. It publishes compressed root-level files for inscriptions, sats, editions, blocks, sat blocks, collections, galleries, addresses and public folders. Inscription pages link to their child and attribution archives where available. Files are individually replaced with atomic renames and the index is published last.
- Each range of 15,000 sequence numbers contains up to 45,000 URLs. Actual inscription numbers include zero and negatives. A sat or hash shared across ranges can appear in multiple files. Runs refresh the two most recent ranges, any new ranges and the auxiliary catalogs. For historical backfills or deep reorganizations, run `bun src/sitemaps.ts --rebuild` from `app/server` as the service user. Check disk capacity and database load on the first full run. Run `bun test src/sitemaps.test.ts` for the generator tests.

## Rollout

The [frontend workflow](.github/workflows/5.%20Frontend%20Deploy.yml) builds and tests the client and packages both bundles, the Bun entry point and dependencies into a release. Only `current-ssr/build/client` is a public web root. [nginx](nginx/server.conf) forwards documents, route data and manifest requests to `vermilion-ssr.service` on loopback port 1084. Previous assets remain available during a release change. Missing chunks return 404. Existing API and media proxy paths are preserved.

The sitemap timer starts two minutes after activation and runs again a day after each completed job. Inspect `journalctl -u vermilion-sitemaps.service` and the files in `/var/www/vermilion/sitemaps`. The renderer health endpoint checks process availability. Verify real pages separately.

After rollout, check the public edge with JavaScript disabled. Follow links from the homepage through the archive to an inscription. Check the XML files against the public inventory, inspect crawler access logs and confirm that CDN challenges or managed robots rules do not block the intended agents. Submit the index to search consoles. Search engines and AI services independently decide which pages to crawl, index or cite.
