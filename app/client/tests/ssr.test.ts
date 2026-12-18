import { afterAll, expect, test } from "bun:test";

const id = "a".repeat(64) + "i0";
const parent = "b".repeat(64) + "i0";
const record = (number: number) => ({
  id, number, sequence_number: 100 + number, genesis_height: 767430,
  genesis_fee: 322, genesis_transaction: id.slice(0, 64), timestamp: 1671049920,
  parents: [parent], referenced_ids: [], satributes: [], charms: [], sat: 12345,
  content_category: "image", content_type: "image/png", content_length: 7,
  on_chain_metadata: null, is_json: false, is_maybe_json: false, is_bitmap_style: false,
  is_recursive: false, text: "unused inscription body", collection_name: "Cats & Dogs",
  collection_symbol: "cats"
});

const uuid = "12345678-abcd-4123-89ab-123456789012";
const timestamp = "2024-08-01T00:00:00.000Z";
const folder = {
  playlist_id: uuid, user_id: uuid, playlist_name: "Public favorites", playlist_inscription_icon: null,
  playlist_description: null, playlist_created_at: timestamp, playlist_updated_at: timestamp
};
const requests: Request[] = [];
const api = Bun.serve({
  hostname: "127.0.0.1", port: 0,
  fetch(request) {
    requests.push(request);
    const { pathname, searchParams } = new URL(request.url);
    if (pathname === "/search_api/search/slow") {
      return new Promise<Response>(resolve => {
        request.signal.addEventListener("abort", () => resolve(new Response(null, { status: 499 })), { once: true });
      });
    }
    if (pathname === "/search_api/search/unavailable") return new Response(null, { status: 503 });
    if (pathname === "/search_api/search/cats") return Response.json([record(0)]);
    if (pathname === "/api/inscription_metadata_number/404") return new Response(null, { status: 404 });
    if (pathname === "/api/inscription_metadata_number/500") return new Response(null, { status: 500 });
    if (pathname.startsWith("/api/inscription_metadata_number/")) {
      return Response.json(record(Number(pathname.split("/").pop())));
    }
    if (pathname === "/api/inscription_metadata/" + parent) return Response.json(record(27));
    if (pathname.startsWith("/effect/social/get_profile_by_")) {
      return Response.json({
        user_id: uuid, user_name: "Explorer", user_handle: "explorer", user_picture: null, user_bio: null,
        user_twitter: null, user_discord: null, user_website: null, user_addresses: ["test"],
        user_created_at: timestamp, user_updated_at: timestamp
      });
    }
    if (pathname === "/effect/social/get_playlists_by_user_id_preview/" + uuid) {
      return Response.json([{ ...folder, inscription_previews: [id], count: 1 }]);
    }
    if (pathname === "/effect/social/get_playlist/" + uuid) return Response.json(folder);
    if (pathname === "/api/trending_feed") {
      return Response.json([{ inscriptions: [record(0)], activity: { delegate_count: 0, comment_count: 0 } }]);
    }
    if (pathname === "/api/inscriptions") {
      const n = Number(searchParams.get("page_number"));
      return Response.json(n > 1 ? [] : Array.from({ length: n ? 1 : 24 }, (_, i) => record(i + 24 * n)));
    }
    if (pathname === "/api/gallery_inscriptions") return Response.json([record(0)]);
    if (pathname.startsWith("/api/inscription_last_transfer_number/")) return new Response(null, { status: 500 });
    return Response.json([]);
  }
});
const original = process.env.API_ORIGIN;
process.env.API_ORIGIN = api.url.origin;
const { respond } = await import("../server");
afterAll(() => {
  api.stop(true);
  if (original === undefined) delete process.env.API_ORIGIN;
  else process.env.API_ORIGIN = original;
});

const get = (path: string) => respond(new Request("https://preview.invalid" + path, {
  headers: { Cookie: "session=private", Authorization: "Bearer private" }
}));
async function html(path: string) {
  const response = await get(path);
  expect(response.status).toBe(200);
  // Assert against the document a crawler reads, excluding the serialized hydration payload.
  return (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
}

test("the home page links to the archive and individual inscriptions", async () => {
  const page = await html("/");
  expect(page).toContain('href="/explore/inscriptions"');
  expect(page).toContain('href="/inscription/0"');
  expect(page).toContain("data-styled");
});

test("concurrent pages keep their data, styles and canonical URLs separate", async () => {
  await Promise.all([-1, 0, 1, 17].map(async number => {
    const page = await html("/inscription/" + number + "?utm_source=bot");
    expect(page).toContain(`<title>Inscription ${number} | Vermilion</title>`);
    expect(page).toContain(`href="https://vermilion.place/inscription/${number}"`);
    expect(page).toContain("https://vermilion.place/bun/inscription_card/" + id);
    expect(page).toContain("image/png");
    expect(page).toMatch(/<time datetime="2022-12-14T20:32:00.000Z">Dec 14, 2022, 8:32 PM<\/time>/i);
    expect(page).toContain('href="/sat/12345"');
    expect(page).toContain('href="/block/767430"');
    expect(page).toContain('href="/inscription/' + parent + '"');
    expect(page).toContain('href="/collection/cats"');
    expect(page).not.toContain("preview.invalid");
  }));
  expect(requests.filter(req => req.url.includes("/inscription_metadata_number/"))).toHaveLength(4);
  expect(requests.some(req => req.headers.has("cookie") || req.headers.has("authorization"))).toBe(false);
});

test("gallery atoms and paginated archives render links on the server", async () => {
  expect(await html("/explore/galleries")).toContain('href="/gallery/' + id + '"');
  const first = await html("/explore/inscriptions");
  expect(first).toContain('href="/explore/inscriptions?page=2"');
  const second = await html("/explore/inscriptions?page=2");
  expect(second).toContain('href="/inscription/24"');
  expect(second).toContain('rel="prev"');
  expect(second).not.toContain('rel="next"');
  expect(second).toContain('href="https://vermilion.place/explore/inscriptions?page=2"');
  expect((await get("/explore/inscriptions?page=3")).status).toBe(404);
});

test("private routes and arbitrary searches stay out of the index", async () => {
  for (const path of ["/history", "/settings/profile", "/search/test", "/SETTINGS/profile", "/%68istory"]) {
    const response = await get(path);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.text()).toContain('name="robots" content="noindex"');
  }
  expect((await get("/folder/" + uuid)).headers.get("Cache-Control")).toBe("private, no-store");
  expect((await get("/privacy")).headers.get("Cache-Control")).toContain("public");
  expect(await html("/privacy")).toContain("Privacy Policy");
  expect(await html("/terms")).toContain("Terms and Conditions");
});

test("error documents keep the top bar, while legal pages keep their standalone layout", async () => {
  for (const path of ["/bad", "/inscription/404", "/inscription/500"]) {
    const response = await get(path);
    const page = (await response.text()).split("</header>")[0]!;
    expect(page).toContain("<header");
    expect(page).toContain('href="/explore/inscriptions"');
    expect(page).toContain('href="/discover"');
  }
  expect(await html("/privacy")).not.toContain("<header");
});

test("search results and upstream errors render inside the search page", async () => {
  expect(await html("/search/cats")).toContain('href="/inscription/0"');
  const page = await html("/search/unavailable");
  expect(page).toContain('value="unavailable"');
  expect(page).toContain('role="alert"');
  expect(page).toContain("Search is temporarily unavailable.");
});

test("an eight-second search timeout keeps the query, controls and private response", async () => {
  const response = await get("/search/slow");
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  const page = await response.text();
  expect(page).toContain('name="robots" content="noindex"');
  expect(page).toContain('value="slow"');
  expect(page).toContain('type="file"');
  expect(page).toContain("Search took too long. Please try again.");
  expect(page).not.toContain("Unable to load this page");
}, 12_000);

test("unknown records, invalid paths, missing assets and upstream failures have accurate statuses", async () => {
  for (const path of ["/bad", "/inscription/not-a-number", "/inscription/404", "/explore/blocks?page=0", "/assets/missing.js"]) {
    expect((await get(path)).status).toBe(404);
  }
  const unavailable = await get("/inscription/500");
  expect(unavailable.status).toBe(503);
  expect(unavailable.headers.get("Retry-After")).toBe("30");
  expect(unavailable.headers.get("Cache-Control")).toBe("private, no-store");
  expect(await unavailable.text()).toContain("noindex");
  const alias = await get("/inscription/" + parent);
  expect(alias.status).toBe(301);
  expect(alias.headers.get("Location")).toBe("/inscription/27");
});

test("Framework Mode serves route data for browser navigation", async () => {
  const data = await get("/inscription/0.data");
  expect(data.status).toBe(200);
  expect(data.headers.get("Cache-Control")).toBe("private, no-store");
  expect(data.headers.get("X-Robots-Tag")).toBe("noindex");
  expect(await data.text()).toContain(id);
});

test("public address and bookmark pages link to server-rendered folders", async () => {
  const profile = await html("/address/test");
  expect(profile).toContain("Explorer");
  expect(profile).toContain('href="/address/test?tab=bookmarks"');
  const bookmarks = await html("/address/test?tab=bookmarks");
  expect(bookmarks).toContain("Public favorites");
  expect(bookmarks).toContain('src="/bun/rendered_content/' + id + '"');
  expect(bookmarks).toContain('href="/folder/' + uuid + '"');
  expect(await html("/folder/" + uuid)).toContain("Public favorites");
});

test("robots and the preview sitemap expose the archive", async () => {
  expect(await (await get("/robots.txt")).text()).toContain("Sitemap: https://vermilion.place/sitemap.xml");
  expect(await (await get("/sitemap.xml")).text()).toContain("/explore/inscriptions</loc>");
});

test.skipIf(!process.env.CHROMIUM_PATH)("hydration localizes times and leaves search usable after a failure", async () => {
  const { chromium } = await import("playwright-core");
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH! });
  const site = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: respond });
  try {
    const page = await browser.newPage({ locale: "en-US", timezoneId: "Asia/Tokyo" });
    page.setDefaultTimeout(5000);
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.origin !== site.url.origin) return route.fulfill({ body: "", contentType: "application/javascript" });
      if (/^\/(api|bun|effect|search_api)\//.test(url.pathname)) return route.fulfill({ json: [] });
      return route.continue();
    });

    await page.goto(site.url.origin + "/inscription/0");
    await page.getByText("Dec 15, 2022, 5:32 AM", { exact: true }).waitFor();
    expect(await page.locator("main time").first().getAttribute("datetime")).toBe("2022-12-14T20:32:00.000Z");

    await page.goto(site.url.origin + "/search/unavailable");
    await page.waitForFunction(() => "__reactRouterDataRouter" in window);
    await page.getByRole("alert").filter({ hasText: "Search is temporarily unavailable" }).waitFor();
    const input = page.locator("main input[type=text]");
    await input.fill("cats");
    await input.press("Enter");
    await page.locator('main a[href="/inscription/0"]').first().waitFor();
    expect(await page.getByRole("alert").count()).toBe(0);
    expect(errors).toEqual([]);
  } finally {
    await browser.close();
    site.stop(true);
  }
}, 20_000);
