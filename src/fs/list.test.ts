import { describe, expect, test, beforeAll, afterAll } from 'bun:test';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import * as path from 'node:path';
import * as os from 'node:os';
import { listDir } from './list.ts';

let tmpRoot: string;

beforeAll(async () => {
  tmpRoot = await mkdtemp(path.join(os.tmpdir(), 'cdx-test-'));
  await mkdir(path.join(tmpRoot, 'b-folder'));
  await mkdir(path.join(tmpRoot, 'a-folder'));
  await mkdir(path.join(tmpRoot, '.hidden'));
  await writeFile(path.join(tmpRoot, 'file.txt'), 'x');
});

afterAll(async () => {
  await rm(tmpRoot, { recursive: true, force: true });
});

describe('listDir', () => {
  test('separa pastas de arquivos e ordena alfabeticamente', async () => {
    const entries = await listDir(tmpRoot);
    const names = entries.map((e) => e.name);
    expect(names[0]).toBe('..');
    expect(names.slice(1)).toEqual(['a-folder', 'b-folder', 'file.txt']);
  });

  test('omite ocultos por padrão', async () => {
    const entries = await listDir(tmpRoot);
    expect(entries.find((e) => e.name === '.hidden')).toBeUndefined();
  });

  test('inclui ocultos quando showHidden=true', async () => {
    const entries = await listDir(tmpRoot, { showHidden: true });
    expect(entries.find((e) => e.name === '.hidden')).toBeDefined();
  });

  test('retorna [] em path inválido', async () => {
    const entries = await listDir(path.join(tmpRoot, 'nao-existe'));
    expect(entries).toEqual([]);
  });
});
