import type { SQL } from "bun";
import { mkdir, readdir, rename, unlink } from "node:fs/promises";
import { join } from "node:path";

const site = "https://vermilion.place";
const namespace = "http://www.sitemaps.org/schemas/sitemap/0.9";
const batch = 15_000;

function xml(paths: Iterable<string>, index = false) {
  const tag = index ? "sitemap" : "url";
  const root = index ? "sitemapindex" : "urlset";
  const entries = Array.from(paths, path =>
    `<${tag}><loc>${site}${path.replaceAll("&", "&amp;")}</loc></${tag}>`);
  const content = `<?xml version="1.0" encoding="UTF-8"?>\n<${root} xmlns="${namespace}">\n${entries.join("\n")}\n</${root}>\n`;
  if (entries.length > 50_000 || Buffer.byteLength(content) > 52_428_800) {
    throw new Error("Sitemap limit exceeded");
  }
  return content;
}

async function publish(path: string, data: string | Uint8Array) {
  const staging = path + ".tmp";
  await Bun.write(staging, data);
  await rename(staging, path);
}

// This job is independent of web requests. Read indexed ranges instead of using deep offsets.
export async function generateSitemaps(sql: SQL, dir: string, rebuild = false) {
  await mkdir(dir, { recursive: true });
  const index = ["/sitemap-pages.xml"];
  async function write(name: string, paths: Set<string>) {
    if (!paths.size) return;
    await publish(join(dir, name), Bun.gzipSync(xml(paths), { level: 3 }));
    index.push("/" + name);
  }

  // Inscription-only shards use new names so old mixed shards cannot be reused.
  // Keep zero and negative numbers. Re-read the two newest ranges on every run.
  const [head] = await sql`SELECT max(sequence_number) AS latest FROM ordinals`;
  if (head.latest == null) throw new Error("No inscriptions indexed");
  const last = Math.floor(Number(head.latest) / batch);
  const statePath = join(dir, ".last-range");
  const state = Bun.file(statePath);
  const previous = await state.exists() ? Number(await state.text()) : 0;
  // A large import can move the head several ranges. Never reuse a previously partial file.
  const reusable = Math.min(last, previous) - 1;
  for (let part = 0; part <= last; part++) {
    const name = `sitemap-inscriptions-${part}.xml.gz`;
    if (!rebuild && part < reusable && await Bun.file(join(dir, name)).exists()) {
      index.push("/" + name);
      continue;
    }
    const records = await sql`
      SELECT number FROM ordinals
      WHERE sequence_number >= ${part * batch} AND sequence_number < ${(part + 1) * batch}
      ORDER BY sequence_number`;
    const paths = new Set<string>();
    for (const { number } of records) {
      if (number != null) paths.add("/inscription/" + number);
    }
    await write(name, paths);
  }

  // Each query advances by a primary key or an indexed distinct value.
  type Row = { key: string | number; value?: string };
  async function catalog(name: string, start: string | number, query: (after: string | number) => PromiseLike<Row[]>,
    pathsFor: (row: Row) => string[] = row => [`/${name}/${encodeURIComponent(row.key)}`]) {
    let cursor = start;
    for (let part = 0; ; part++) {
      const rows = await query(cursor);
      await write(`sitemap-${name.replaceAll("_", "-")}-${part}.xml.gz`, new Set(rows.flatMap(pathsFor)));
      if (rows.length < batch) break;
      cursor = rows.at(-1)!.key;
    }
  }
  // Totals change as copies arrive, including for hashes in otherwise immutable ranges.
  // The primary key gives each duplicated hash a single entry across the entire index.
  await catalog("edition", "", k => sql`SELECT sha256 AS key FROM editions_total
    WHERE sha256 > ${k} AND total > 1 ORDER BY sha256 LIMIT ${batch}`,
    ({ key }) => /^[a-f0-9]{64}$/.test(String(key)) ? ["/edition/" + key] : []);
  await catalog("block", -1, k => sql`SELECT block_number AS key FROM blockstats
    WHERE block_number > ${k} ORDER BY block_number LIMIT ${batch}`);
  await catalog("sat_block", -1, k => sql`SELECT DISTINCT block AS key FROM sat
    WHERE block > ${k} ORDER BY block LIMIT ${batch}`);
  await catalog("collection", "", k => sql`SELECT collection_symbol AS key FROM collection_summary
    WHERE collection_symbol > ${k} ORDER BY collection_symbol LIMIT ${batch}`);
  await catalog("gallery", "", k => sql`SELECT gallery_id AS key FROM gallery_summary
    WHERE gallery_id > ${k} ORDER BY gallery_id LIMIT ${batch}`);
  await catalog("onchain_collection", -2147483649, k => sql`
    SELECT parents_hash AS key, array_to_string(parents, ',') AS value FROM on_chain_collection_summary
    WHERE parents_hash > ${k}::bigint ORDER BY parents_hash LIMIT ${batch}`,
    ({ value }) => value && value.length < 1900 && /^[a-f0-9]{64}i\d+(,[a-f0-9]{64}i\d+)*$/.test(value) ? ["/onchain_collection/" + value] : []);
  await catalog("address", "", k => sql`SELECT DISTINCT address AS key FROM addresses
    WHERE address > ${k} ORDER BY address LIMIT ${batch}`,
    ({ key }) => /^[a-zA-Z0-9]{14,90}$/.test(String(key)) ? ["/address/" + key] : []);
  await catalog("folder", "00000000-0000-0000-0000-000000000000", k => sql`
    SELECT playlist_id AS key FROM social.playlist_info
    WHERE playlist_id > ${k}::uuid ORDER BY playlist_id LIMIT ${batch}`);

  await publish(join(dir, "sitemap.xml"), xml(index, true));
  await publish(statePath, String(last));

  // Only retire the old mixed shards once the replacement index is live.
  for (const name of await readdir(dir)) {
    if (/^sitemap-ordinals-\d+\.xml\.gz$/.test(name)) await unlink(join(dir, name));
  }
}

if (import.meta.main) {
  const { default: db } = await import("./db");
  try {
    await generateSitemaps(db.sql, "/var/www/vermilion/sitemaps", Bun.argv.includes("--rebuild"));
  } finally {
    await db.sql.close();
  }
}
