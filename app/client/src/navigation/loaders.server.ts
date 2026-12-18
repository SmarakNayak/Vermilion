import { Cause, Effect, Schema } from "effect";
import { redirect, type LoaderFunctionArgs } from "react-router";
import { addCommas } from "../utils/format";
import { extractCollectionTitleFromMetadata } from "../utils/metadata";
import { FullMetadata, GallerySummary, OnChainCollectionSummary, CollectionSummary } from "../api/rustClient/RustClient";
import { ProfileView } from "../../../shared/types/effectProfile";
import { PlaylistPreviewSchema, PlaylistTable, PlaylistInscriptionsWithMetadataSchema } from "../../../shared/types/playlist";
import type { PageInfo } from "./Document";
import { ADDRESS_FILTERS, IMAGE_FILTERS, gridQuery } from "./gridQuery";

const site = "https://vermilion.place";
const api = globalThis.process.env.API_ORIGIN || (globalThis.process.env.NODE_ENV === "production" ? "http://127.0.0.1" : "https://vermilion.place");
const social = globalThis.process.env.LOCAL_SOCIAL === "1" ? "http://127.0.0.1:1083" : api + "/effect";
const missing = () => new Response("Page not found", { status: 404 });

// Anonymous reads only. Never forward cookies, authorization or the incoming Host header.
function read(url: string) {
  return Effect.tryPromise({
    try: async signal => {
      const res = await fetch(url, { signal, redirect: "error" });
      if ([400, 404, 410, 422].includes(res.status)) throw missing();
      if (!res.ok) throw new Error(`Upstream HTTP ${res.status}`);
      return await res.json() as unknown;
    },
    catch: cause => cause
  }).pipe(Effect.timeout("8 seconds"));
}

function get(path: string) {
  return read(api + "/api/" + path);
}

const rows = Schema.Array(Schema.Record({ key: Schema.String, value: Schema.Unknown }));
// Grid items link to content. Do not duplicate the inscription bodies in hydration data.
const decodeRows = (value: unknown) => Schema.decodeUnknown(rows)(value).pipe(
  Effect.map(entries => entries.map(({ text: _text, ...entry }) => entry))
);
const parallel = { concurrency: 5 } as const;

function page<T extends { title: string }, E>(
  request: Request, program: Effect.Effect<T, E>, options: { page?: number; onchain?: boolean; bookmarks?: boolean; noindex?: boolean } = {}
) {
  return Effect.runPromise(program.pipe(
    Effect.map(value => {
      const url = new URL(request.url);
      const canonical = new URL(site);
      canonical.pathname = url.pathname.replace(/\/+$/, "") || "/";
      if (options.onchain) canonical.searchParams.set("tab", "onchain");
      if (options.bookmarks) canonical.searchParams.set("tab", "bookmarks");
      if (options.page && options.page > 1) canonical.searchParams.set("page", String(options.page));
      const info: PageInfo = {
        title: value.title + (options.page && options.page > 1 ? ` – Page ${options.page}` : ""),
        canonical: canonical.href, ...options
      };
      return { ...value, ...info };
    }),
    Effect.catchAll(error => Effect.succeed(error instanceof Response ? error :
      new Response("Could not load explorer data", { status: 503, headers: { "Retry-After": "30" } })))
  ), { signal: request.signal }).then(value => {
    if (value instanceof Response) throw value;
    return value;
  });
}

function parameter(value: string | undefined, pattern?: RegExp) {
  if (!value || value === "." || value === ".." || value.length > 4096 ||
      (pattern && !pattern.test(value))) throw missing();
  return encodeURIComponent(value).replaceAll("%2C", ",");
}

function integer(value: string | undefined, signed = false) {
  const result = parameter(value, signed ? /^-?\d+$/ : /^\d+$/);
  if (!Number.isSafeInteger(Number(result)) || String(Number(result)) !== result) throw missing();
  return result;
}

function list<T extends { title: string }, E>(
  request: Request, base: string, size: number, details: Effect.Effect<T, E>, onchain = false
) {
  const url = new URL(request.url);
  const n = integer(url.searchParams.get("page") ?? "1");
  const number = Number(n);
  if (number < 1 || number > 10_000_000) throw missing();
  const endpoint = "/api/" + base;
  const query = `${endpoint}${endpoint.includes("?") ? "&" : "?"}page_size=${size}&page_number=${number - 1}`;
  return page(request, Effect.gen(function* () {
    const [data, items] = yield* Effect.all([details, read(api + query).pipe(Effect.flatMap(decodeRows))], parallel);
    if (!items.length && (number > 1 || base.startsWith("inscription_editions_sha256/"))) return yield* Effect.fail(missing());
    return { ...data, items, endpoint, size, more: items.length === size };
  }), { page: number, onchain });
}

export const simple = (title: string, noindex = false) => ({ request }: LoaderFunctionArgs) =>
  page(request, Effect.succeed({ title }), { noindex });

export function notFound({ request }: LoaderFunctionArgs) {
  if (new URL(request.url).pathname === "/trending") throw redirect("/", 301);
  throw missing();
}

export function feed(kind: "trending" | "discover") {
  return ({ request }: LoaderFunctionArgs) => page(request, Effect.gen(function* () {
    const items = yield* get(kind + "_feed?n=12").pipe(Effect.flatMap(decodeRows));
    return { items, title: kind === "trending" ? "Trending Bitcoin inscriptions" : "Discover Bitcoin inscriptions" };
  }));
}

export function blocks({ request }: LoaderFunctionArgs) {
  return list(request, "blocks?sort_by=newest", 20, Effect.succeed({ title: "Bitcoin blocks" }));
}

export function collections({ request }: LoaderFunctionArgs) {
  const onchain = new URL(request.url).searchParams.get("tab") === "onchain";
  return list(request, (onchain ? "on_chain_collections" : "collections") + "?sort_by=most_volume", 20,
    Effect.succeed({ title: onchain ? "Onchain collections" : "Collections" }), onchain);
}

export function inscriptions({ request }: LoaderFunctionArgs) {
  return list(request, "inscriptions?" + gridQuery("newest", IMAGE_FILTERS), 24, Effect.succeed({ title: "Inscriptions" }));
}

export function galleries({ request }: LoaderFunctionArgs) {
  return list(request, "gallery_inscriptions?sort_by=newest", 20, Effect.succeed({ title: "Galleries" }));
}

export function gallery({ request, params }: LoaderFunctionArgs) {
  const id = parameter(params.gallery_id, /^[a-f0-9]{64}i\d+$/);
  return list(request, `inscriptions_in_gallery/${id}?sort_by=newest`, 20, Effect.gen(function* () {
    const [summary, metadata] = yield* Effect.all([
      get("gallery_summary/" + id).pipe(Effect.flatMap(Schema.decodeUnknown(GallerySummary))),
      get("inscription_metadata/" + id).pipe(Effect.flatMap(Schema.decodeUnknown(FullMetadata)))
    ], parallel);
    const title = extractCollectionTitleFromMetadata(metadata.on_chain_metadata) || "Gallery " + addCommas(metadata.number);
    return { title, metadata: { ...metadata }, summary: { ...summary } };
  }));
}

export function block(sats: boolean) {
  return ({ request, params }: LoaderFunctionArgs) => {
    const number = integer(params.number);
    const kind = sats ? "sat_block" : "block";
    return list(request, `inscriptions_in_${kind}/${number}?` + gridQuery("newest", IMAGE_FILTERS), 24,
      get(`${kind}_statistics/${number}`).pipe(Effect.map(stats => ({
        stats, title: (sats ? "Sat creation block " : "Block ") + addCommas(number)
      }))));
  };
}

export function sat({ request, params }: LoaderFunctionArgs) {
  const number = integer(params.sat);
  return page(request, Effect.all({
    metadata: get("sat_metadata/" + number),
    inscriptions: get("inscriptions_on_sat/" + number).pipe(Effect.flatMap(decodeRows)),
    title: Effect.succeed("Sat " + addCommas(number))
  }, parallel));
}

export function collection({ request, params }: LoaderFunctionArgs) {
  const symbol = parameter(params.symbol);
  return list(request, `inscriptions_in_collection/${symbol}?sort_by=oldest`, 24, Effect.gen(function* () {
    const summary = yield* get("collection_summary/" + symbol).pipe(Effect.flatMap(Schema.decodeUnknown(CollectionSummary)));
    return { title: summary.name || params.symbol!, description: summary.description?.slice(0, 300), summary: { ...summary } };
  }));
}

export function onChain({ request, params }: LoaderFunctionArgs) {
  const parents = parameter(params.number, /^[a-f0-9]{64}i\d+(,[a-f0-9]{64}i\d+)*$/);
  return list(request, `inscriptions_in_on_chain_collection/${parents}?sort_by=newest`, 24, Effect.gen(function* () {
    const metadata = yield* get("on_chain_collection_summary/" + parents).pipe(Effect.flatMap(Schema.decodeUnknown(OnChainCollectionSummary)));
    const inscriptionMetadata = metadata.parent_numbers.length === 1
      ? yield* get("inscription_metadata/" + parents).pipe(Effect.flatMap(Schema.decodeUnknown(FullMetadata)), Effect.option)
      : null;
    return { title: "Collection of " + metadata.parent_numbers.map(addCommas).join(" • "),
      metadata: { ...metadata }, inscriptionMetadata: inscriptionMetadata?._tag === "Some" ? { ...inscriptionMetadata.value } : null };
  }));
}

export function related(children: boolean) {
  return ({ request, params }: LoaderFunctionArgs) => {
    const number = integer(params.number, true);
    const base = children ? `inscription_children_number/${number}?sort_by=newest` :
      `inscription_referenced_by_number/${number}?sort_by=oldest`;
    return list(request, base, 24, get("inscription_metadata_number/" + number).pipe(
      Effect.map(metadata => ({ title: (children ? "Children of " : "Attributions of ") + addCommas(number), metadata }))));
  };
}

export function edition({ request, params }: LoaderFunctionArgs) {
  const hash = parameter(params.sha256, /^[a-f0-9]{64}$/);
  const base = "inscription_editions_sha256/" + hash;
  const first = Number(new URL(request.url).searchParams.get("page")) > 1
    ? get(base + "?page_size=1&page_number=0").pipe(Effect.flatMap(decodeRows), Effect.map(items => items[0]?.number))
    : Effect.succeed(undefined);
  return list(request, base, 50, Effect.map(first, firstEdition => ({ title: "Editions of " + hash, firstEdition })));
}

export function inscription({ request, params }: LoaderFunctionArgs) {
  // Parent and delegate links can be followed by ID before the browser has resolved their numbers.
  if (params.number && /^[a-f0-9]{64}i\d+$/.test(params.number)) {
    return page(request, get("inscription_metadata/" + params.number).pipe(
      Effect.flatMap(Schema.decodeUnknown(FullMetadata)),
      Effect.flatMap(record => Effect.fail(redirect("/inscription/" + record.number, 301)))
    ));
  }
  const number = integer(params.number, true);
  return page(request, Effect.gen(function* () {
    const [raw, address, edition, children, references] = yield* Effect.all([
      get("inscription_metadata_number/" + number),
      get("inscription_last_transfer_number/" + number).pipe(Effect.timeout("2 seconds"), Effect.orElseSucceed(() => null)),
      get("inscription_edition_number/" + number).pipe(Effect.timeout("2 seconds"), Effect.orElseSucceed(() => null)),
      ...["inscription_children_number", "inscription_referenced_by_number"].map(path =>
        get(path + "/" + number + "?page_size=6").pipe(Effect.flatMap(decodeRows), Effect.timeout("2 seconds"), Effect.orElseSucceed(() => [])))
    ], parallel);
    const metadata = yield* Schema.decodeUnknown(FullMetadata)(raw);
    const title = "Inscription " + addCommas(number);
    const image = ["image", "html"].includes(metadata.content_category)
      ? site + "/bun/inscription_card/" + encodeURIComponent(metadata.id) : undefined;
    const description = [title, metadata.collection_name, metadata.content_type, "Bitcoin block " + metadata.genesis_height,
      metadata.id].filter(Boolean).join(" · ");
    const { text, ...publicFields } = raw as Record<string, unknown>;
    return { title, description, image, address, edition, children, references,
      metadata: metadata.content_type?.startsWith("text/plain") ? { ...publicFields, text } : publicFields };
  }));
}

export function search({ request, params }: LoaderFunctionArgs) {
  const query = params.query;
  if (!query) return page(request, Effect.succeed({ title: "Search", items: [], searchError: null }));

  // A failed search should leave the form available for another attempt.
  const title = "Search for " + query;
  return page(request, read(api + "/search_api/search/" + parameter(query) + "?n=48").pipe(
    Effect.flatMap(decodeRows),
    Effect.match({
      onSuccess: items => ({ title, items, searchError: null }),
      onFailure: error => ({
        title, items: [],
        searchError: Cause.isTimeoutException(error)
          ? "Search took too long. Please try again."
          : "Search is temporarily unavailable. Please try again."
      })
    })
  ), { noindex: true });
}

export function address({ request, params }: LoaderFunctionArgs) {
  const value = parameter(params.address);
  const base = `inscriptions_in_address/${value}?` + gridQuery("newest", ADDRESS_FILTERS);
  const profile = read(social + "/social/get_profile_by_address/" + value).pipe(
    Effect.timeout("2 seconds"), Effect.orElseSucceed(() => null)
  );
  if (new URL(request.url).searchParams.get("tab") === "bookmarks") {
    return page(request, Effect.gen(function* () {
      const raw = yield* profile;
      const owner = Schema.decodeUnknownOption(ProfileView.json)(raw);
      const folders = owner._tag === "Some" ? yield* read(
        social + "/social/get_playlists_by_user_id_preview/" + owner.value.user_id
      ) : [];
      const previews = yield* Schema.decodeUnknown(Schema.Array(PlaylistPreviewSchema))(folders);
      return { noindex: !previews.length, title: "Bookmarks of " + params.address, profile: raw, folders, endpoint: "/api/" + base };
    }), { bookmarks: true });
  }
  return list(request, base, 24, Effect.map(profile, profile => ({
    title: "Address " + params.address, profile, folders: null
  })));
}

export function folder({ request, params }: LoaderFunctionArgs) {
  const id = parameter(params.folderId, /^[a-f0-9-]{36}$/i);
  return page(request, Effect.gen(function* () {
    const [folder, items] = yield* Effect.all([
      read(social + "/social/get_playlist/" + id),
      read(social + "/social/get_playlist_inscriptions_with_metadata/" + id)
    ], parallel);
    const { playlist_name, user_id } = yield* Schema.decodeUnknown(PlaylistTable.json)(folder);
    yield* Schema.decodeUnknown(PlaylistInscriptionsWithMetadataSchema)(items);
    const owner = yield* read(social + "/social/get_profile_by_id/" + user_id).pipe(Effect.orElseSucceed(() => null));
    return { title: playlist_name, folder, items, owner };
  }));
}
