import fs from 'node:fs';
import path from 'node:path';
import { mockStore } from './mockStore.js';

function encode(): string {
  return JSON.stringify({ version: 1, store: mockStore }, (_key, value) => {
    if (value instanceof Map) return { type: 'Map', entries: [...value] };
    if (value instanceof Set) return { type: 'Set', entries: [...value] };
    return value;
  });
}

export function startLocalPersistence(filePath: string): () => void {
  if (fs.existsSync(filePath)) {
    const saved = JSON.parse(fs.readFileSync(filePath, 'utf8'), (_key, value) => {
      if (value?.type === 'Map' && Array.isArray(value.entries)) return new Map(value.entries);
      if (value?.type === 'Set' && Array.isArray(value.entries)) return new Set(value.entries);
      return value;
    });
    if (saved.version !== 1 || !saved.store) throw new Error('Unsupported local data format');
    // Restore only known store fields; never replace methods or arbitrary properties.
    for (const key of Object.keys(mockStore) as Array<keyof typeof mockStore>) {
      const value = saved.store[key];
      if (value === undefined) continue;
      const current = mockStore[key];
      if (!(current instanceof Map && value instanceof Map) &&
          !(current instanceof Set && value instanceof Set) &&
          !(Array.isArray(current) && Array.isArray(value))) {
        throw new Error(`Invalid local data field: ${key}`);
      }
      Object.assign(mockStore, { [key]: value });
    }
    // A stopped process cannot still own a job. Resume it after loading.
    for (const job of mockStore.jobs) {
      if (job.status === 'running') {
        job.status = 'queued';
        job.runAt = new Date().toISOString();
        job.startedAt = null;
      }
    }
  }

  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  let lastSaved = '';
  const flush = () => {
    const next = encode();
    if (next === lastSaved) return;
    fs.writeFileSync(`${filePath}.tmp`, next, { mode: 0o600 });
    fs.renameSync(`${filePath}.tmp`, filePath);
    lastSaved = next;
  };
  flush();
  const timer = setInterval(flush, 1_000);
  return () => { clearInterval(timer); flush(); };
}
