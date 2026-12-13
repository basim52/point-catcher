// GamePix only: checks dist-gamepix/ against the GamePix submission rules and packs it into
// point-catcher-gamepix.zip (index.html at the zip root). Set GAMEPIX_ZIP_OUT to also copy the zip.
//   https://partners.gamepix.com/guidelines/submission
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';

const dir = 'dist-gamepix';
const out = resolve('point-catcher-gamepix.zip');
const SDK_URL = 'https://integration.gamepix.com/sdk/v3/gamepix.sdk.js';
if (!existsSync(join(dir, 'index.html'))) throw new Error(dir + '/index.html missing — build first');

// Never ship the stats web config (Firebase) if it exists in public/.
rmSync(join(dir, 'stats-config.json'), { force: true });

const files = [];
const walk = (d) => {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) walk(p);
    else files.push(p);
  }
};
walk(dir);

const errors = [];
const html = readFileSync(join(dir, 'index.html'), 'utf8');
if (!html.includes(`<script src="${SDK_URL}"`)) errors.push('index.html: GamePix SDK <script> missing');
if (!html.includes("lifecycle: 'manual'")) errors.push('index.html: GamePixConfig manual lifecycle missing');
if (/(src|href)="\/(?!\/)/.test(html)) errors.push('index.html: root-relative asset path (must be relative ./)');

// Forbidden: external analytics / ads / third-party SDKs / Firebase / external links.
const forbidden = [
  /firebaseapp\.com/i,
  /firestore\.googleapis\.com/i,
  /identitytoolkit\.googleapis\.com/i,
  /securetoken\.googleapis\.com/i,
  /google-analytics\.com/i,
  /googletagmanager\.com/i,
  /\bgtag\(/,
  /doubleclick\.net/i,
  /googlesyndication\.com/i,
  /vercel\.app/i,
  /vercel-insights|@vercel\/analytics/i,
  /signInWithPopup/,
  /apis\.google\.com/i,
];
for (const f of files) {
  if (!['.js', '.html', '.css', '.json'].includes(extname(f))) continue;
  const txt = readFileSync(f, 'utf8');
  for (const re of forbidden) if (re.test(txt)) errors.push(`${relative(dir, f)}: forbidden pattern ${re}`);
  if (extname(f) === '.css' && /url\(\s*['"]?\/(?!\/)/.test(txt)) errors.push(`${relative(dir, f)}: root-relative url() in CSS`);
}
if (errors.length) {
  console.error('[gamepix] submission check FAILED:\n - ' + errors.join('\n - '));
  process.exit(1);
}

rmSync(out, { force: true });
try {
  execFileSync('zip', ['-r', '-X', '-q', out, '.'], { cwd: dir });
} catch {
  const py = `import os,sys,zipfile
z=zipfile.ZipFile(sys.argv[2],'w',zipfile.ZIP_DEFLATED)
for r,_,fs in os.walk(sys.argv[1]):
    for f in sorted(fs):
        p=os.path.join(r,f); z.write(p,os.path.relpath(p,sys.argv[1]))
z.close()`;
  execFileSync('python3', ['-c', py, dir, out]);
}
const mb = statSync(out).size / 1048576;
console.log(`[gamepix] checks passed · ${out}: ${files.length} files, ${mb.toFixed(2)} MB`);
if (process.env.GAMEPIX_ZIP_OUT) {
  const target = resolve(process.env.GAMEPIX_ZIP_OUT);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(out, target);
  console.log('[gamepix] copied to ' + target);
}
