import { afterEach, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import type { SQL } from "bun";
import { generateSitemaps } from "./sitemaps";

const tmp = await mkdtemp(join(tmpdir(), "vermilion-"));
afterEach(() => rm(tmp, { recursive: true, force: true }));

function database(latest: number | null) {
  return (async (query: TemplateStringsArray, min: number, max: number) => {
    if (query[0]!.includes("max(sequence_number)")) return [{ latest }];
    if (query[0]!.includes("FROM ordinals")) {
      return [0, 1, 700, 20_000, 40_000].filter(n => n >= min && n < max && n <= latest!)
        .map(n => ({ number: n - 1, sat: n, sha256: "a".repeat(64) }));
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
  const first = await readShard("ordinals-0");
  expect(first).toContain("/inscription/-1</loc>");
  expect(first).toContain("/inscription/0</loc>");
  expect(first).toContain("/sat/0</loc>");
  expect(first.match(/\/edition\//g)).toHaveLength(1);
  expect(await readShard("collection-0")).toContain("/collection/cats%20%26%20dogs</loc>");
  await generateSitemaps(database(40_000), tmp);
  expect(await readShard("ordinals-0")).toContain("/inscription/699</loc>");
  expect(await readShard("ordinals-2")).toContain("/inscription/39999</loc>");
  const index = await Bun.file(join(tmp, "sitemap.xml")).text();
  expect(index).toContain("/sitemap-pages.xml</loc>");
  expect(index).toContain("/sitemap-ordinals-2.xml.gz</loc>");
});

test("keep the published index if the database has no inventory", async () => {
  await generateSitemaps(database(1), tmp);
  const index = Bun.file(join(tmp, "sitemap.xml"));
  const before = await index.text();
  await expect(generateSitemaps(database(null), tmp)).rejects.toThrow("No inscriptions indexed");
  expect(await index.text()).toBe(before);
});
