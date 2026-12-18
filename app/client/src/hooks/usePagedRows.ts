import { Atom, useAtom } from "@effect-atom/atom-react";
import { Effect } from "effect";
import { useCallback, useEffect, useMemo } from "react";
import { useLoaderData } from "react-router";

type Filters = { "Content Type": readonly string[]; Satributes: readonly string[]; Charms: readonly string[] };
type InitialPage<Row> = { items: Row[]; endpoint: string; size: number; page: number; more: boolean };

export function useGridApi(sort: string, filters?: Filters) {
  const { endpoint } = useLoaderData<{ endpoint: string }>();
  const path = endpoint.split("?")[0];
  const query = new URLSearchParams({ sort_by: sort });
  if (filters?.["Content Type"].length) query.set("content_types", filters["Content Type"].join(","));
  if (filters?.Satributes.length) query.set("satributes", filters.Satributes.join(","));
  if (filters?.Charms.length) query.set("charms", filters.Charms.join(","));
  return path + "?" + query;
}

// SSR supplies the requested page. Changing a filter starts a new list at API page zero.
export function usePagedRows<Row>(endpoint?: string) {
  const initial = useLoaderData<InitialPage<Row>>();
  const base = endpoint ?? initial.endpoint;
  const seed = base === initial.endpoint;
  const state = useMemo(() => Atom.make({
    items: seed ? initial.items as Row[] : [],
    next: seed ? initial.page : 0,
    more: seed ? initial.more : true,
    failed: false,
  }), [base, initial, seed]);
  const [rows, setRows] = useAtom(state);
  const pending = useMemo(() => new Set<number>(), [state]);
  const fetchData = useCallback((signal?: AbortSignal) => {
    if (!rows.more || pending.has(rows.next)) return;
    pending.add(rows.next);
    const url = base + (base.includes("?") ? "&" : "?") + `page_size=${initial.size}&page_number=${rows.next}`;
    const request = Effect.tryPromise(async abort => {
      const response = await fetch(url, { signal: abort });
      if (!response.ok) throw new Error("Could not load this page");
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error("Expected a list");
      return data as Row[];
    });
    void Effect.runPromiseExit(request, signal ? { signal } : {}).then(exit => {
      pending.delete(rows.next);
      if (signal?.aborted) return;
      if (exit._tag === "Failure") return setRows({ ...rows, failed: true, more: false });
      setRows({ items: [...rows.items, ...exit.value], more: exit.value.length === initial.size,
        next: rows.next + 1, failed: false });
    });
  }, [base, initial.size, rows, pending, setRows]);

  useEffect(() => {
    if (seed || rows.next || rows.failed) return;
    const controller = new AbortController();
    fetchData(controller.signal);
    return () => controller.abort();
  }, [seed, rows.next, rows.failed, fetchData]);

  return { items: rows.items, hasMore: rows.more, failed: rows.failed, fetchData: () => fetchData() };
}
