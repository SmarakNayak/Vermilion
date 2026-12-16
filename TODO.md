# Vermilion TODO

## Priorities
- [x] 1. **Replace faiss with pgvector.** Live on blue (Discover `f69a35c`, Vermilion `c96f9d7`).
- [ ] 2. **Choose an image model to replace CLIP.** Switch only if one is meaningfully better than clip-ViT-L-14.
  - Bake-off done: siglip2-so400m 0.930 p@10 vs clip-l14 0.925 on 10k images, so no meaningful win.
  - Running on green: collection-name text-search test (`bakeoff/textcol.py`).
  - Maybe later: DINOv3 and siglip2-giant, after green's reindex.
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
