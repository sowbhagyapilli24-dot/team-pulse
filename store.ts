import fs from 'node:fs';
import path from 'node:path';

export type MemberStatus = 'available' | 'busy' | 'away';

export interface MemberRecord {
  id: string;
  name: string;
  role: string;
  team: string;
  status: MemberStatus;
  note: string;
  updatedAt: string;
}

export interface JsonStore<T> {
  all: () => T[];
  save: (items: T[]) => void;
}

/**
 * Atomic JSON file store persisted on disk.
 * Writes to a sibling temporary file first, then renames into place
 * so a crash never leaves a half-written JSON database file.
 */
export function createStore<T>(file: string, seed: T[] = []): JsonStore<T> {
  const resolved = path.resolve(file);
  const dir = path.dirname(resolved);
  fs.mkdirSync(dir, { recursive: true });

  if (!fs.existsSync(resolved)) {
    fs.writeFileSync(resolved, JSON.stringify(seed, null, 2), 'utf8');
  }

  return {
    all(): T[] {
      const raw = fs.readFileSync(resolved, 'utf8');
      return JSON.parse(raw) as T[];
    },
    save(items: T[]): void {
      const tmp = `${resolved}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(items, null, 2), 'utf8');
      fs.renameSync(tmp, resolved);
    },
  };
}
