import { afterEach, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import type { SQL } from "bun";
import { generateSitemaps } from "./sitemaps";

const tmp = await mkdtemp(join(tmpdir(), "vermilion-"));
afterEach(() => rm(tmp, { recursive: true, force: true }));

function database(latest: number | null, copies = 1) {
  return (async (query: TemplateStringsArray, min: number, max: number) => {
    if (query[0]!.includes("max(sequence_number)")) return [{ latest }];
    if (query[0]!.includes("FROM ordinals")) {
      return [0, 1, 700, 20_000, 40_000].filter(n => n >= min && n < max && n <= latest!)
        .map(n => ({ number: n - 1, sat: n, sha256: "a".repeat(64) }));
    }
    if (query[0]!.includes("FROM editions_total")) {
      expect(query.join("?")).toContain("total > 1");
      return copies > 1 ? [{ key: "a".repeat(64) }, { key: "invalid" }] : [];
    }
    if (query[0]!.includes("FROM collection_summary")) return [{ key: "cats & dogs" }];
    return [];
  }) as unknown as SQL;
}

async function readShard(name: string) {
  const file = Bun.file(join(tmp, "sitemap-" + name + ".xml.gz"));
  return new TextDecoder().decode(Bun.gunzipSync(await file.bytes()));
}

test("publish real record URLs and refresh an incomplete range after a bulk import", async () => {
  await generateSitemaps(database(1), tmp);
  const first = await readShard("inscriptions-0");
  expect(first).toContain("/inscription/-1</loc>");
  expect(first).toContain("/inscription/0</loc>");
  expect(first).not.toContain("/sat/");
  expect(first).not.toContain("/edition/");
  expect(await readShard("collection-0")).toContain("/collection/cats%20%26%20dogs</loc>");
  await generateSitemaps(database(40_000), tmp);
  expect(await readShard("inscriptions-0")).toContain("/inscription/699</loc>");
  expect(await readShard("inscriptions-2")).toContain("/inscription/39999</loc>");
  const index = await Bun.file(join(tmp, "sitemap.xml")).text();
  expect(index).toContain("/sitemap-pages.xml</loc>");
  expect(index).toContain("/sitemap-inscriptions-2.xml.gz</loc>");
});

test("keep the published index if the database has no inventory", async () => {
  await generateSitemaps(database(1), tmp);
  const index = Bun.file(join(tmp, "sitemap.xml"));
  const before = await index.text();
  await expect(generateSitemaps(database(null), tmp)).rejects.toThrow("No inscriptions indexed");
  expect(await index.text()).toBe(before);
});

test("a failed index write leaves legacy shards available to the previous index", async () => {
  const old = "sitemap-ordinals-0.xml.gz";
  const index = join(tmp, "sitemap.xml");
  await Bun.write(index, old);
  await Bun.write(join(tmp, old), Bun.gzipSync("legacy /sat/0"));
  await mkdir(join(tmp, "sitemap.xml.tmp"));
  await expect(generateSitemaps(database(1), tmp)).rejects.toThrow();
  expect(await Bun.file(index).text()).toBe(old);
  expect(await readShard("ordinals-0")).toContain("/sat/0");
});

test("exclude sat URLs and singletons, including when migrating old shards or changing totals", async () => {
  await Bun.write(join(tmp, ".last-range"), "2");
  await Bun.write(join(tmp, "sitemap-ordinals-0.xml.gz"), Bun.gzipSync("legacy /sat/0"));
  await Bun.write(join(tmp, "sitemap-ordinals-123.xml.gz"), Bun.gzipSync("legacy /sat/1"));
  await Bun.write(join(tmp, "sitemap-ordinals-backup.xml.gz"), "unrelated");
  const index = () => Bun.file(join(tmp, "sitemap.xml")).text();
  await generateSitemaps(database(40_000), tmp);
  expect(await index()).not.toContain("sitemap-ordinals-");
  expect(await Bun.file(join(tmp, "sitemap-ordinals-0.xml.gz")).exists()).toBe(false);
  expect(await Bun.file(join(tmp, "sitemap-ordinals-123.xml.gz")).exists()).toBe(false);
  expect(await Bun.file(join(tmp, "sitemap-ordinals-backup.xml.gz")).exists()).toBe(true);
  expect(await index()).not.toContain("sitemap-edition-");
  expect(await readShard("inscriptions-0")).toContain("/inscription/0</loc>");
  for (const n of [0, 1, 2]) {
    const xml = await readShard("inscriptions-" + n);
    expect(xml).not.toContain("/sat/");
    expect(xml).not.toContain("/edition/");
  }

  await generateSitemaps(database(40_000, 2), tmp);
  expect(await index()).toContain("sitemap-edition-0.xml.gz");
  const editions = await readShard("edition-0");
  expect(editions).toContain("/edition/" + "a".repeat(64) + "</loc>");
  expect(editions.match(/<url>/g)).toHaveLength(1);
  await generateSitemaps(database(40_000), tmp);
  expect(await index()).not.toContain("sitemap-edition-");
});
