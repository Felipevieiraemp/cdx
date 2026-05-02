export type FrecencyRecord = {
  frequency: number;
  lastAccess: number;
};

export type Db = {
  version: number;
  entries: { [path: string]: FrecencyRecord };
};

const HOUR = 3600;
const DAY = HOUR * 24;
const WEEK = DAY * 7;
const MAX_FREQUENCY = 9999;

export function score(rec: FrecencyRecord, nowSec: number): number {
  const age = nowSec - rec.lastAccess;
  let multiplier: number;
  if (age < HOUR) multiplier = 4;
  else if (age < DAY) multiplier = 2;
  else if (age < WEEK) multiplier = 0.5;
  else multiplier = 0.25;
  return rec.frequency * multiplier;
}

export function bumped(rec: FrecencyRecord | undefined, nowSec: number): FrecencyRecord {
  const freq = Math.min(MAX_FREQUENCY, (rec?.frequency ?? 0) + 1);
  return { frequency: freq, lastAccess: nowSec };
}
