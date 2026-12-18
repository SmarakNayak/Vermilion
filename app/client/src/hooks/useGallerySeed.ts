import { useMemo } from "react";
import { Atom, Result } from "@effect-atom/atom-react";
import { Array as Arr, Cause } from "effect";
import type { FullMetadata } from "../api/rustClient/RustClient";

export function useGallerySeed(
  pull: Atom.Writable<Atom.PullResult<FullMetadata>, void>, items: readonly FullMetadata[]
) {
  return useMemo(() => {
    // React's getServerSnapshot must return the same object on every read.
    const snapshot: Atom.PullResult<FullMetadata> = Arr.isNonEmptyReadonlyArray(items)
      ? Result.success({ items: [items[0], ...items.slice(1)], done: items.length < 20 })
      : Result.failure(Cause.fail(new Cause.NoSuchElementException()));
    return Atom.withServerValue(pull, () => snapshot);
  }, [pull, items]);
}
