import { mkdir, readFile, rename, writeFile, access } from 'node:fs/promises';
import * as path from 'node:path';
import * as os from 'node:os';
import { score, bumped, type Db, type FrecencyRecord } from './score.ts';

function dbDir(): string {
  if (process.platform === 'win32') {
    const appData = process.env.APPDATA;
    if (appData) return path.join(appData, 'cdx');
    return path.join(os.homedir(), 'AppData', 'Roaming', 'cdx');
  }
  const xdg = process.env.XDG_DATA_HOME;
  if (xdg) return path.join(xdg, 'cdx');
  return path.join(os.homedir(), '.local', 'share', 'cdx');
}

function dbPath(): string {
  return path.join(dbDir(), 'db.json');
}

const EMPTY: Db = { version: 1, entries: {} };

export async function load(): Promise<Db> {
  try {
    const raw = await readFile(dbPath(), 'utf8');
    const parsed = JSON.parse(raw) as Db;
    if (!parsed || typeof parsed !== 'object' || !parsed.entries) return { ...EMPTY };
    return parsed;
  } catch {
    return { ...EMPTY };
  }
}

export async function save(db: Db): Promise<void> {
  const dir = dbDir();
  try {
    await mkdir(dir, { recursive: true });
  } catch {}
  const tmp = path.join(dir, `db.tmp-${process.pid}-${Date.now()}.json`);
  await writeFile(tmp, JSON.stringify(db), 'utf8');
  await rename(tmp, dbPath());
}

export async function bump(p: string): Promise<void> {
  const abs = path.resolve(p);
  const db = await load();
  const now = Math.floor(Date.now() / 1000);
  db.entries[abs] = bumped(db.entries[abs], now);
  await save(db);
}

export type RankedPath = {
  path: string;
  rec: FrecencyRecord;
  score: number;
};

export function rank(db: Db, nowSec?: number): RankedPath[] {
  const now = nowSec ?? Math.floor(Date.now() / 1000);
  const out: RankedPath[] = [];
  for (const [p, rec] of Object.entries(db.entries)) {
    out.push({ path: p, rec, score: score(rec, now) });
  }
  out.sort((a, b) => b.score - a.score);
  return out;
}

export async function pruneMissing(db: Db): Promise<Db> {
  const next: Db = { version: db.version, entries: {} };
  for (const [p, rec] of Object.entries(db.entries)) {
    try {
      await access(p);
      next.entries[p] = rec;
    } catch {}
  }
  return next;
}

export function getRecord(db: Db, p: string): FrecencyRecord | undefined {
  return db.entries[path.resolve(p)];
}
