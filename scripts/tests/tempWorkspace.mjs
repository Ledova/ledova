import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export async function tempWorkspace(t, prefix) {
  const root = await mkdtemp(path.join(os.tmpdir(), prefix));
  t.after(() => rm(root, { recursive: true, force: true }));
  return {
    root,
    async write(file, text) {
      const filename = path.join(root, file);
      await mkdir(path.dirname(filename), { recursive: true });
      await writeFile(filename, text);
    },
  };
}
