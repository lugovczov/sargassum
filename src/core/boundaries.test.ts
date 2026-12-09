import { describe, expect, it } from 'vitest';

const PIXI_IMPORT = /from\s*['"]pixi\.js['"]/;
const ROOTS = ['src/core', 'src/game/math'];

type Fs = {
  readFileSync(path: string, encoding: string): string;
  readdirSync(path: string): string[];
  statSync(path: string): { isDirectory(): boolean };
};

type Path = {
  join(...paths: string[]): string;
};

async function fsModule(): Promise<Fs> {
  // Computed specifier: TS cannot resolve builtin types here (@types/node is
  // not installed and we must not add dependencies); runtime is node, so this works.
  const specifier = 'node:' + 'fs';
  return (await import(specifier)) as unknown as Fs;
}

async function pathModule(): Promise<Path> {
  const specifier = 'node:' + 'path';
  return (await import(specifier)) as unknown as Path;
}

function* listTsFiles(fs: Fs, path: Path, dir: string): Generator<string> {
  let entries: string[];
  try {
    entries = fs.readdirSync(dir);
  } catch {
    // Folder does not exist yet (e.g. src/game/math before T04) — skip it.
    return;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry);
    let stat: { isDirectory(): boolean };
    try {
      stat = fs.statSync(full);
    } catch {
      continue;
    }
    if (stat.isDirectory()) {
      yield* listTsFiles(fs, path, full);
    } else if (entry.endsWith('.ts')) {
      yield full;
    }
  }
}

describe('layering boundaries', () => {
  it('forbids pixi.js imports in core and game/math', async () => {
    const fs = await fsModule();
    const path = await pathModule();
    let files = 0;
    for (const root of ROOTS) {
      for (const file of listTsFiles(fs, path, root)) {
        files += 1;
        const content = fs.readFileSync(file, 'utf8');
        expect(content).not.toMatch(PIXI_IMPORT);
      }
    }
    // At least one scanned file exists; missing folders are skipped silently.
    expect(files).toBeGreaterThan(0);
  });
});
