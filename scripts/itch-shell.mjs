// itch.io only: wraps the built game in a tiny shell page (index.html) that hosts the real game (app.html)
// in a full-size iframe. On SHORT viewports (phone landscape, < MIN_H css px high) the game is rendered
// at a design height of MIN_H and uniformly scaled down, so every screen/button stays visible with no
// scrolling. On taller viewports the iframe is simply 100% x 100% (no scaling). It reacts to resize /
// orientationchange, so rotating mid-session works. Vercel builds never run this.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = 'dist-itch';
const MIN_H = 480;
if (!existsSync(join(dir, 'index.html'))) throw new Error('dist-itch/index.html missing — build first');
if (existsSync(join(dir, 'app.html'))) throw new Error('app.html already exists');
const app = readFileSync(join(dir, 'index.html'), 'utf8');
const title = (app.match(/<title>([^<]*)<\/title>/) || [, 'Point Catcher'])[1];
renameSync(join(dir, 'index.html'), join(dir, 'app.html'));
writeFileSync(join(dir, 'index.html'), `<!doctype html>
<html lang="ar" dir="ltr">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
<title>${title}</title>
<style>
html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#050814}
#g{position:absolute;left:0;top:0;border:0;display:block;transform-origin:0 0;background:#050814}
</style>
</head>
<body>
<iframe id="g" src="app.html" title="${title}" allow="autoplay; fullscreen; gamepad; clipboard-write" allowfullscreen></iframe>
<script>
(function () {
  var MIN_H = ${MIN_H}, f = document.getElementById('g');
  function fit() {
    var w = window.innerWidth, h = window.innerHeight;
    var s = h < MIN_H ? h / MIN_H : 1;
    f.style.width = (w / s) + 'px';
    f.style.height = (h / s) + 'px';
    f.style.transform = s < 1 ? 'scale(' + s + ')' : 'none';
  }
  fit();
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', function () { setTimeout(fit, 120); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fit);
  f.addEventListener('load', function () { try { f.contentWindow.focus(); } catch (e) {} });
  document.addEventListener('pointerdown', function () { try { f.contentWindow.focus(); } catch (e) {} }, true);
})();
</script>
</body>
</html>
`);
console.log('[itch] shell written (MIN_H=' + MIN_H + ')');
