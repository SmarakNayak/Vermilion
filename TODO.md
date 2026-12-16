# Vermilion TODO

## Priorities
- [x] 1. **Replace faiss with pgvector.** Live on blue (Discover `f69a35c`, Vermilion `c96f9d7`).
- [ ] 2. **Replace CLIP with Clipstral** (`mistralai/Mistral-Multimodal-Embed-1B`, 1024 dims), chosen 2026-12-16 because it also embeds video.
  - Bake-off (2k images): image p 0.854 vs CLIP 0.836; collection-name text search 0.188 vs 0.157; about 1 img/s on CPU vs 6.4.
  - One table keyed by image hash, covering content images (~2.34M), videos (2,053 unique) and bun's screenshots of HTML/SVG inscriptions (~735k unique in `rendered_images`).
  - Code done and tested on green: Vermilion-Discover `949e829` (not deployed). Blue keeps serving CLIP; the switch comes with the switchover to green.
  - Backfill (~50 days on CPU) waits until green's reindex has its content.
  - Omni bake-off running on green (`~/bakeoff/omni.log`, `omni2.log`): EmbeddingGemma 2, WeMM-Omni 0.9B/9B, Omni-Embed-Mini 0.9B/2.3B, Ovis-Omni-3B. Switch model if one beats Clipstral.
  - New dependencies (OpenCV, video decoding) go in Discover's requirements, so workflow 4 installs them.
  - Maybe later: cap images at 224 px for speed; fine-tune on our collection names and traits.
- [ ] 3. **BRC-20s keep genesis, first transfer and latest move.** Code done (ordpg `58032caf`). It goes live when green, now reindexing with it, becomes primary.
- [ ] 4. **Rebuild green.**
  - [x] Postgres 19 with pgvector and pg_search (workflows 0 and 1).
  - [ ] ord reindex from scratch (ordpg `vermilion-flow`), in progress.
  - [ ] Check galleries match ord.net once past block ~964k: green's old code could not read ord 0.27's gallery format.
  - [ ] Discover (workflow 4).
  - [ ] Frontend (workflow 5).
  - [ ] Social-schema replication from blue (workflow 7).
  - [ ] Switchover to green (workflow 8).

## Designed or discussed, not built
- [ ] 5. **Filter by trait on collection pages.** Design done: `inscription_traits` covering Magic Eden, on-chain metadata and ord traits; `collection_trait_counts`; `?traits=` on the collection endpoints.
- [ ] 6. **Family tree / lineage.** Design done: `inscription_edges` (parent, gallery, delegate, reference), lineage summary, `/api/lineage/{number}`, graph view.
- [ ] 7. **Live mempool view** from bitcoind's ZMQ feed; no mempool.space node needed.
- [ ] 8. **SSR for SEO** (parked).
- [ ] 9. **Multimodal search** (audio, video, PDF, HTML) and **moving inference from Python into ordpg/Rust.** Undecided.
- [ ] 10. **Faster Postgres indexing.** Ideas:
  - drop unused indexes;
  - cut the transfers trigger and `addresses` upsert cost;
  - overlap bitcoind fetches with inserts.
- [ ] 11. **Image descriptions in pg_search:** CLIP-derived tags or captions for each image, added to the BM25 (pg_search) index so text search also matches what an image shows.

## Follow-ups
- [ ] 12. **Frontend:** show "N transfers not shown" between a BRC-20's first transfer and its latest move, from `transfers.skipped_transfers`.
