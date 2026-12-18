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
3. React Router transfers loader data for hydration. Galleries seed their Effect streams with the requested page. Public social atoms start from server snapshots and can revalidate in the browser. The server and first browser render show UTC dates. After hydration, timestamps switch to the browser’s time zone. Wallet persistence and analytics start after hydration. Media requiring script execution, modal actions, live comments and wallet operations remain interactive browser features.
4. Public documents use a short shared cache lifetime. Data responses, errors, folders, search and personal pages bypass shared caches. Settings and history render a signed-out view and carry `noindex`. Arbitrary search queries and empty bookmark tabs also carry `noindex`. Missing routes, malformed numbers and upstream 404s return HTTP 404. Missing and unavailable pages retain the top bar. Search failures, including an eight-second timeout, leave the form and query available with an inline message. Other required upstream failures return 503. Some indexer lookups currently report missing rows as 500, so these also yield 503.

## Discovery

- [Document metadata](app/client/src/navigation/Document.tsx) uses a fixed production origin, titles, descriptions, canonical links, Open Graph and Twitter cards. Existing inscription image cards remain at `/bun/inscription_card/:id`.
- The archive exposes normal links and self-canonical `?page=N` pages. The base path corresponds to API page zero. Collection and bookmark tabs have distinct URLs. Interactive sorting, filters and infinite scroll enhance the standard archive. Archives keep the existing default filters from [gridQuery](app/client/src/navigation/gridQuery.ts): images on the inscription, block and sat block grids, everything except JSON on addresses. Server and browser request the same first page. Feed pages link to the archive and individual records.
- [robots.txt](app/client/public/robots.txt) allows all agents. The initial [page sitemap](app/client/public/sitemap-pages.xml) lists stable entry points. nginx serves it at `/sitemap.xml` until the first generated index is available.
- The [offline generator](app/server/src/sitemaps.ts) uses the PostgreSQL index configured in `~/ord.yaml`. It publishes compressed files for inscriptions, editions, blocks, sat blocks, collections, galleries, addresses and public folders. Individual sat pages remain reachable through inscription links. The initial sitemap omits those pages and lists each edition hash once when `editions_total.total > 1`.
- Each range of 15,000 sequence numbers contains up to 15,000 inscription URLs, including zero and negative numbers. The generator refreshes the two latest ranges, any new ranges and the other catalogs on each run. This picks up second copies of older inscriptions. It replaces files with atomic renames and publishes the index last. Only after publication does it remove legacy `sitemap-ordinals-<number>.xml.gz` files.
- For historical backfills or deep reorganizations run `bun src/sitemaps.ts --rebuild` in `app/server` as the service user. Check disk capacity and database load on the first full run. Run `bun test src/sitemaps.test.ts src/frontendDeploy.test.ts` for the generator and workflow checks.

## Rollout

The [frontend workflow](.github/workflows/5.%20Frontend%20Deploy.yml) builds and tests the client and packages both bundles, the Bun entry point and dependencies into a release. Only `current-ssr/build/client` is a public web root. [nginx](nginx/server.conf) forwards documents, route data and manifest requests to `vermilion-ssr.service` on loopback port 1084. Previous assets remain available during a release change. Missing chunks return 404. Existing API and media proxy paths are preserved.

The build uses [app/.nvmrc](app/.nvmrc) for both the React Router CLI and node-gyp. The workflow requests `/privacy` directly from the new renderer before installing, testing and reloading the nginx configuration. If that check fails the existing nginx files stay in place. The workflow backs up both nginx configurations and the default site link before installing changes. A failed install, validation or reload restores the original files and removes any newly created ones. All these failures roll back the renderer, removing the new link on a first deployment.

nginx caches successful anonymous requests for numeric inscription and sat pages and edition hashes for up to 60 seconds per release. The second request populates the cache. A single visit to a new URL still reaches the renderer and database. The cache uses up to 256 MiB of disk with a two-minute inactivity limit. On eligible pages nginx strips Google Analytics and PostHog cookies before proxying when those are the only cookies present. Requests with any other cookie, authorization or query strings bypass the cache. This works independently of any CDN HTML cache.

The sitemap timer starts the first run two minutes after activation and schedules the next run a day after each completed job. Deployments start the timer only if it is inactive. Inspect `journalctl -u vermilion-sitemaps.service` and the files in `/var/www/vermilion/sitemaps`. The renderer health endpoint checks process availability. Verify real pages separately.

After rollout, check the public edge with JavaScript disabled. Follow links from the homepage through the archive to an inscription. Check the XML files against the public inventory, inspect crawler access logs and confirm that CDN challenges or managed robots rules do not block the intended agents. Check renderer latency and database load on uncached requests before submitting the index to search consoles. Search engines and AI services independently decide which pages to crawl, index or cite.
