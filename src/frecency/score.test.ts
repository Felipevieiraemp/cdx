import { describe, expect, test } from 'bun:test';
import { score, bumped } from './score.ts';

describe('score', () => {
  test('acesso recente (< 1h) tem multiplier 4', () => {
    const now = 1_000_000;
    const rec = { frequency: 10, lastAccess: now - 60 };
    expect(score(rec, now)).toBe(40);
  });

  test('acesso de 1 dia tem multiplier 2', () => {
    const now = 1_000_000;
    const rec = { frequency: 10, lastAccess: now - 3600 * 5 };
    expect(score(rec, now)).toBe(20);
  });

  test('acesso de 1 semana tem multiplier 0.5', () => {
    const now = 1_000_000;
    const rec = { frequency: 10, lastAccess: now - 3600 * 48 };
    expect(score(rec, now)).toBe(5);
  });

  test('acesso antigo tem multiplier 0.25', () => {
    const now = 1_000_000;
    const rec = { frequency: 10, lastAccess: now - 3600 * 24 * 30 };
    expect(score(rec, now)).toBe(2.5);
  });
});

describe('bumped', () => {
  test('sem registro prévio cria com freq 1', () => {
    const r = bumped(undefined, 100);
    expect(r).toEqual({ frequency: 1, lastAccess: 100 });
  });

  test('incrementa frequência e atualiza lastAccess', () => {
    const r = bumped({ frequency: 5, lastAccess: 50 }, 200);
    expect(r).toEqual({ frequency: 6, lastAccess: 200 });
  });

  test('cap em MAX_FREQUENCY (9999)', () => {
    const r = bumped({ frequency: 9999, lastAccess: 0 }, 100);
    expect(r.frequency).toBe(9999);
  });
});
