import { access, stat } from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';

export type Drive = {
  label: string;
  path: string;
};

const WIN_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

async function exists(p: string): Promise<boolean> {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

async function isDir(p: string): Promise<boolean> {
  try {
    const s = await stat(p);
    return s.isDirectory();
  } catch {
    return false;
  }
}

export async function listDrives(): Promise<Drive[]> {
  const drives: Drive[] = [];

  if (process.platform === 'win32') {
    const checks = WIN_LETTERS.split('').map(async (l) => {
      const p = `${l}:\\`;
      if (await exists(p)) return { label: `${l}:`, path: p } as Drive;
      return null;
    });
    const results = await Promise.all(checks);
    for (const r of results) if (r) drives.push(r);

    const home = os.homedir();
    drives.push({ label: '~', path: home });

    return drives;
  }

  drives.push({ label: '/', path: '/' });

  const home = os.homedir();
  drives.push({ label: '~', path: home });

  for (const candidate of ['/mnt', '/media', '/srv', '/var', '/etc', '/opt', '/tmp']) {
    if (await isDir(candidate)) drives.push({ label: candidate, path: candidate });
  }

  return drives;
}

export function findDriveIndex(drives: Drive[], cwd: string): number {
  if (drives.length === 0) return 0;
  let best = 0;
  let bestLen = -1;
  for (let i = 0; i < drives.length; i++) {
    const d = drives[i]!;
    const dp = path.resolve(d.path);
    const cwdRes = path.resolve(cwd);
    if (cwdRes.toLowerCase().startsWith(dp.toLowerCase()) && dp.length > bestLen) {
      best = i;
      bestLen = dp.length;
    }
  }
  return best;
}
