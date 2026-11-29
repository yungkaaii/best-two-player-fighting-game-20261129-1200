// Ember Clash — the entry program.
// Copies game/ and screenshots/ into the output directory and writes the
// dossier buildDossier builds from them, byte for byte. Node 22, stdlib only.

import { buildDossier } from './vendor/makefun-game.ts';
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyTree(from: string, to: string): void {
  if (!existsSync(from)) throw new Error(`missing ${from}: the repository must hold game/ and screenshots/`);
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

// Never remove the output directory itself: the grader runs as uid 65534
// with a read-only root filesystem, so deleting /output throws EACCES.
// Instead create it, then delete only its contents. cpSync preserves the
// source modes, so the first run's copies land read-only — including
// nested directories (mode 555), inside which nothing can be unlinked
// until the directory itself is made writable again. So make every entry
// writable first, then remove it.
function removeEntry(path: string): void {
  const st = statSync(path);
  if (st.isDirectory()) {
    // Writable BEFORE descending: unlinking a child needs write permission
    // on the directory holding it, not on the child itself.
    chmodSync(path, 0o755);
    for (const sub of readdirSync(path)) removeEntry(join(path, sub));
  } else {
    chmodSync(path, 0o644);
  }
  rmSync(path, { recursive: true, force: true });
}

mkdirSync(outDir, { recursive: true });
for (const entry of readdirSync(outDir)) {
  removeEntry(join(outDir, entry));
}

copyTree(join(repoRoot, 'game'), join(outDir, 'game'));
copyTree(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'));

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
