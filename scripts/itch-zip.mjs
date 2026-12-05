// Packs dist-itch/ into point-catcher-itch.zip (index.html at the zip root) and checks itch limits.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dir = 'dist-itch';
const out = 'point-catcher-itch.zip';
if (!existsSync(join(dir, 'index.html'))) throw new Error('dist-itch/index.html missing — build first');
const count = (d) => readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? count(join(d, e.name)) : 1), 0);
const files = count(dir);
if (files >= 1000) throw new Error(`itch allows <1000 files, got ${files}`);
rmSync(out, { force: true });
try {
  execFileSync('zip', ['-r', '-X', '-q', `../${out}`, '.'], { cwd: dir });
} catch {
  // no `zip` binary: fall back to Python's zipfile (paths stay relative to dist-itch/)
  const py = `import os,sys,zipfile
z=zipfile.ZipFile(sys.argv[2],'w',zipfile.ZIP_DEFLATED)
for r,_,fs in os.walk(sys.argv[1]):
    for f in sorted(fs):
        p=os.path.join(r,f); z.write(p,os.path.relpath(p,sys.argv[1]))
z.close()`;
  execFileSync('python3', ['-c', py, dir, out]);
}
const mb = statSync(out).size / 1048576;
if (mb > 500) throw new Error(`zip too large: ${mb.toFixed(1)} MB`);
console.log(`[itch] ${out}: ${files} files, ${mb.toFixed(2)} MB`);
