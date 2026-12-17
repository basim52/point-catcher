// Iframe fit for short viewports (GamePix Standard / Small 620x349 /
// Mobile 640x360 previews, landscape phones): the whole UI is laid out on a
// fixed-height design stage and scaled down to fill the frame exactly, so
// nothing is clipped and no screen needs the frame itself to scroll.
// Taller viewports (portrait phones, desktop) are left completely untouched.

const DESIGN_HEIGHT = 500;

function applyViewportFit() {
  const root = document.getElementById('root');
  if (!root) return;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (!vw || !vh || vh >= DESIGN_HEIGHT) {
    document.documentElement.classList.remove('pc-fit');
    root.style.width = '';
    root.style.height = '';
    root.style.transform = '';
    root.style.transformOrigin = '';
    return;
  }
  const scale = vh / DESIGN_HEIGHT;
  document.documentElement.classList.add('pc-fit');
  root.style.width = `${vw / scale}px`;
  root.style.height = `${DESIGN_HEIGHT}px`;
  root.style.transformOrigin = 'top left';
  root.style.transform = `scale(${scale})`;
}

export function installViewportFit() {
  applyViewportFit();
  window.addEventListener('resize', applyViewportFit);
  window.addEventListener('orientationchange', applyViewportFit);
  window.visualViewport?.addEventListener('resize', applyViewportFit);
}
