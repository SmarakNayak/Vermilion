# Vermilion web client

React Router 7 Framework Mode renders documents and handles browser navigation. Use Bun for packages and the production server. Run the React Router CLI with a current Node 22 or 24.

## Development

From `app/client` run the following commands.

```sh
bun install --frozen-lockfile
bun run dev
```

Open <http://localhost:3000>. The default upstream is the public Vermilion site. Set `API_ORIGIN` to an alternative gateway origin without a trailing slash. Use `bun run dev:local-social` for local social APIs on ports 1082 and 1083. The client install also installs dependencies in `app/shared`.

## Production check

```sh
bun run check
bun run build
bun run test:ssr
API_ORIGIN=https://vermilion.place bun run start
```

The tests exercise the compiled renderer against local fixtures. The preview binds to 127.0.0.1 on `PORT` or 1084. It serves HTML, React Router data and built assets. Use the dev server or nginx for the browser's relative API and media requests. In production the default API gateway is `http://127.0.0.1`.

See [SSR and discovery](../../SSR.md) for the request lifecycle, sitemap job, deployment and checks.
