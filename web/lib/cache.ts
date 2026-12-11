/** Tiny LRU cache. A Map keeps insertion order, so the first key is the oldest. */
export function createLru<V>(max = 500) {
  const map = new Map<string, V>();
  return {
    get(key: string): V | undefined {
      const value = map.get(key);
      if (value !== undefined) {
        map.delete(key);
        map.set(key, value);
      }
      return value;
    },
    set(key: string, value: V): void {
      map.delete(key);
      map.set(key, value);
      if (map.size > max) map.delete(map.keys().next().value as string);
    },
  };
}

export const explainCache = createLru<{ text: string; model: string }>(500);
