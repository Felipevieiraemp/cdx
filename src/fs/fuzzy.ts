export type FuzzyMatch<T> = {
  item: T;
  score: number;
  indices: number[];
};

export function fuzzyMatch(query: string, target: string): { score: number; indices: number[] } | null {
  if (!query) return { score: 0, indices: [] };
  const q = query.toLowerCase();
  const t = target.toLowerCase();

  const indices: number[] = [];
  let qi = 0;
  let prev = -2;
  let score = 0;

  for (let i = 0; i < t.length && qi < q.length; i++) {
    if (t[i] === q[qi]) {
      indices.push(i);
      const isWordStart =
        i === 0 || /[\s_\-./\\]/.test(target[i - 1] ?? '') || (target[i - 1] !== target[i - 1]?.toLowerCase() && target[i] === target[i]?.toUpperCase());
      if (isWordStart) score += 10;
      if (i === prev + 1) score += 5;
      score += 1;
      prev = i;
      qi++;
    }
  }

  if (qi !== q.length) return null;
  score -= t.length * 0.01;
  if (t === q) score += 100;
  if (t.startsWith(q)) score += 20;
  return { score, indices };
}

export function filterFuzzy<T>(query: string, items: T[], getName: (item: T) => string): FuzzyMatch<T>[] {
  if (!query) {
    return items.map((item) => ({ item, score: 0, indices: [] }));
  }
  const out: FuzzyMatch<T>[] = [];
  for (const item of items) {
    const m = fuzzyMatch(query, getName(item));
    if (m) out.push({ item, score: m.score, indices: m.indices });
  }
  out.sort((a, b) => b.score - a.score);
  return out;
}
