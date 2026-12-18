import { Atom, Result, useAtomValue } from "@effect-atom/atom-react";
import { useMemo } from "react";

// Keep the server snapshot for hydration and while the live, invalidatable query starts.
export function useRouteAtom<A, E>(atom: Atom.Atom<Result.Result<A, E>>, value: A): Result.Result<A, E> {
  const snapshot = useMemo(() => Result.success(value), [value]);
  const seeded = useMemo(() => Atom.withServerValue(atom, () => snapshot), [atom, snapshot]);
  const current = useAtomValue(seeded);
  return Result.isInitial(current) ? snapshot : current;
}
