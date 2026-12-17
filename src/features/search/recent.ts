import * as SecureStore from "expo-secure-store";
import { useCallback, useEffect, useRef, useState } from "react";
import { selectUserId, useAuthStore } from "@/features/auth";

const MAX_ITEMS = 8;
const MAX_LENGTH = 60;

/** One key per signed-in user, so a shared device never shows one learner's searches to the next. */
const keyOf = (userId?: string) => `cinx.search.recent.${(userId ?? "anon").replace(/[^a-zA-Z0-9._-]/g, "_")}`;

/** The learner's last searches, newest first, kept on the device in the secure store (a small JSON list). */
export function useRecentSearches() {
  const key = keyOf(useAuthStore(selectUserId));
  const [items, setItems] = useState<string[]>([]);
  const current = useRef<string[]>([]);

  const commit = useCallback(
    (next: string[]) => {
      current.current = next;
      setItems(next);
      const write = next.length > 0 ? SecureStore.setItemAsync(key, JSON.stringify(next)) : SecureStore.deleteItemAsync(key);
      write.catch(() => undefined);
    },
    [key],
  );

  useEffect(() => {
    let live = true;
    SecureStore.getItemAsync(key)
      .then((raw) => {
        if (!live) return;
        const parsed: unknown = JSON.parse(raw ?? "[]");
        const list = Array.isArray(parsed) ? parsed.filter((q): q is string => typeof q === "string").slice(0, MAX_ITEMS) : [];
        current.current = list;
        setItems(list);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [key]);

  const add = useCallback(
    (query: string) => {
      const q = query.trim().slice(0, MAX_LENGTH);
      if (!q) return;
      commit([q, ...current.current.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, MAX_ITEMS));
    },
    [commit],
  );
  const remove = useCallback((query: string) => commit(current.current.filter((x) => x !== query)), [commit]);
  const clear = useCallback(() => commit([]), [commit]);

  return { items, add, remove, clear };
}
