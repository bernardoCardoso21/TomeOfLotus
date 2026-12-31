import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { isUuid } from '@/lib/uuid';

export interface Storage {
  put(key: string, bytes: Uint8Array): Promise<void>;
  get(key: string): Promise<Uint8Array | null>;
  delete(key: string): Promise<void>;
}

export function localStorage(directory: string): Storage {
  function fileFor(key: string): string {
    if (!isUuid(key)) throw new Error(`Not a storage key: ${key}`);
    return path.join(/* turbopackIgnore: true */ directory, key);
  }

  return {
    async put(key, bytes) {
      const file = fileFor(key);
      await mkdir(directory, { recursive: true });
      await writeFile(file, bytes);
    },
    async get(key) {
      try {
        return await readFile(fileFor(key));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
        throw error;
      }
    },
    async delete(key) {
      await rm(fileFor(key), { force: true });
    },
  };
}

export function getStorage(): Storage {
  return localStorage(process.env.UPLOAD_DIR ?? 'uploads');
}
