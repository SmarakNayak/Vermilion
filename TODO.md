# Vermilion TODO

## Priorities
- [x] 1. **Replace faiss with pgvector.** Live on blue (Discover `f69a35c`, Vermilion `c96f9d7`).
- [ ] 2. **Search: one model and one search tab per modality** (decided 2026-12-17). No unified space: the 15-model bake-off found no omni model competitive on inscription images (best omni 0.80 image p@10 vs Clipstral 0.854). Each modality has one pgvector table keyed by content sha256, and Discover has one generic embedding pipeline with an entry per modality.
  - [ ] **Visual:** Clipstral (`mistralai/Mistral-Multimodal-Embed-1B`, 1024 dims) over images, video, plain SVG, and bun's screenshots of HTML and recursive SVG.
    - Code done and tested on green (not deployed). Blue keeps serving CLIP until the switchover to green.
    - Discover's pipeline is generic per modality, with moderation as its own pass (Vermilion-Discover `6ce18ef`), so audio and text are entries, not copies.
    - Backfill (~50 days on CPU) waits until green's reindex has its content.
    - Maybe later: cap images at 224 px for speed; fine-tune on our collection names and traits.
  - [ ] **Text: hybrid BM25 + text embedding over every searchable column.** One search document per inscription, built in one place from all columns (text and code, collection name and symbol, on/off-chain metadata, decoded properties and traits, metaprotocol, rune, content type, satributes, charms). Both the BM25 index and the text embedding read it; the tab merges the two rankings by rank.
    - [x] Indexer: decompress brotli/gzip bodies before storing text, capped against zip bombs (ordpg `9dbcc0de`). No backfill needed: green's reindex picked it up before the first compressed inscription.
    - [ ] Text embedding model: bake-off on code and text inscriptions running on green (EmbeddingGemma 2 leads so far), then backfill. One embedding per unique text or code file; BM25 covers the other columns.
  - [ ] **Audio:** WeMM-Omni-9B, chosen after the bake-off and a listening check. It runs on transformers 5.11 alongside Clipstral; next, add it to Discover and embed.
  - [ ] **Frontend:** search tabs (Visual, Text & code, Audio), each with its own ranking; optional "All" view as grouped sections.
  - [ ] Optional later: image descriptions in the text search document.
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
- [ ] 9. **Moving inference from Python into ordpg/Rust.** Undecided; revisit if Clipstral exports cleanly to ONNX.
- [ ] 10. **Faster Postgres indexing.** Ideas:
  - drop unused indexes;
  - cut the transfers trigger and `addresses` upsert cost;
  - overlap bitcoind fetches with inserts.

## Follow-ups
- [ ] 11. **Frontend:** show "N transfers not shown" between a BRC-20's first transfer and its latest move, from `transfers.skipped_transfers`.
