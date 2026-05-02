import { describe, expect, test } from 'bun:test';
import { filterFuzzy, fuzzyMatch } from './fuzzy.ts';

describe('fuzzyMatch', () => {
  test('retorna null quando query não casa', () => {
    expect(fuzzyMatch('xyz', 'projects')).toBeNull();
  });

  test('aceita subsequência case-insensitive', () => {
    const m = fuzzyMatch('proj', 'Projects')!;
    expect(m).not.toBeNull();
    expect(m.indices).toEqual([0, 1, 2, 3]);
  });

  test('match no início da palavra pontua mais alto', () => {
    const start = fuzzyMatch('cdx', 'cdx-tool')!;
    const middle = fuzzyMatch('cdx', 'my-cdx-tool')!;
    expect(start.score).toBeGreaterThan(middle.score);
  });

  test('match exato pontua mais alto', () => {
    const exact = fuzzyMatch('proj', 'proj')!;
    const partial = fuzzyMatch('proj', 'projects')!;
    expect(exact.score).toBeGreaterThan(partial.score);
  });

  test('query vazia retorna score zero e indices vazios', () => {
    expect(fuzzyMatch('', 'qualquer')).toEqual({ score: 0, indices: [] });
  });
});

describe('filterFuzzy', () => {
  test('ranqueia matches por score (mais curto + word-start vence)', () => {
    const items = ['random', 'projects', 'project', 'proj-cli'];
    const ranked = filterFuzzy('proj', items, (s) => s);
    expect(ranked[0]?.item).toBe('project');
    expect(ranked.map((r) => r.item)).not.toContain('random');
    expect(ranked.length).toBe(3);
  });

  test('match no início vence match no meio', () => {
    const ranked = filterFuzzy('cdx', ['my-cdx-tool', 'cdx-fast'], (s) => s);
    expect(ranked[0]?.item).toBe('cdx-fast');
  });

  test('query vazia preserva ordem', () => {
    const items = ['c', 'a', 'b'];
    const ranked = filterFuzzy('', items, (s) => s);
    expect(ranked.map((r) => r.item)).toEqual(['c', 'a', 'b']);
  });
});
