import { readdir } from 'node:fs/promises';
import * as path from 'node:path';

export type Entry = {
  name: string;
  fullPath: string;
  isDir: boolean;
  isHidden: boolean;
  isParent?: boolean;
};

export async function listDir(dir: string, opts?: { showHidden?: boolean }): Promise<Entry[]> {
  const showHidden = opts?.showHidden ?? false;
  let raw;
  try {
    raw = await readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }

  const entries: Entry[] = [];
  for (const d of raw) {
    const isHidden = d.name.startsWith('.');
    if (!showHidden && isHidden) continue;
    entries.push({
      name: d.name,
      fullPath: path.join(dir, d.name),
      isDir: d.isDirectory() || d.isSymbolicLink(),
      isHidden,
    });
  }

  entries.sort((a, b) => {
    if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
  });

  const parent = path.dirname(dir);
  if (parent !== dir) {
    entries.unshift({
      name: '..',
      fullPath: parent,
      isDir: true,
      isHidden: false,
      isParent: true,
    });
  }

  return entries;
}
