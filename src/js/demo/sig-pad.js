// sig-pad.js — dependency-free signature pad for the demo forms.
// Strokes are stored as points normalized to 0..1 of the pad, so a resize or a
// device-pixel-ratio change redraws them exactly, and export can re-render them
// in dark ink for the PDF regardless of the on-screen (light-on-dark) colour.
// Nothing leaves the page: the drawing lives only in this closure.

export function createSignaturePad(canvas, { onChange } = {}) {
  const strokes = [];
  let current = null;
  // Last on-screen size. A pad inside a hidden step measures 0×0, so export
  // uses the size it had when it was last visible.
  let size = { width: 0, height: 0 };
  const ctx = canvas.getContext('2d');

  const draw = (c, w, h, color) => {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.lineWidth = 2.2;
    c.strokeStyle = color;
    for (const s of strokes) {
      c.beginPath();
      s.forEach(([x, y], i) => (i ? c.lineTo(x * w, y * h) : c.moveTo(x * w, y * h)));
      if (s.length === 1) c.lineTo(s[0][0] * w + 0.1, s[0][1] * h + 0.1);
      c.stroke();
    }
  };

  const redraw = () => {
    const { width, height } = size;
    ctx.clearRect(0, 0, width, height);
    draw(ctx, width, height, getComputedStyle(canvas).color);
  };

  const resize = () => {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    size = { width, height };
    const dpr = Math.max(window.devicePixelRatio || 1, 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    redraw();
  };

  const point = (e) => {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  };

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    current = [point(e)];
    strokes.push(current);
    redraw();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!current) return;
    current.push(point(e));
    redraw();
  });
  const end = () => {
    if (!current) return;
    current = null;
    onChange?.();
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  new ResizeObserver(resize).observe(canvas);
  resize();

  return {
    isEmpty: () => strokes.length === 0,
    clear() {
      strokes.length = 0;
      redraw();
      onChange?.();
    },
    /** Draw a stroke point by point over `ms` (for the self-filling demo).
        points are normalized 0..1; resolves early if stop() returns true. */
    async playStroke(points, ms, stop = () => false) {
      const stroke = [];
      strokes.push(stroke);
      const t0 = performance.now();
      while (stroke.length < points.length && !stop()) {
        const want = Math.ceil(((performance.now() - t0) / ms) * points.length);
        stroke.push(...points.slice(stroke.length, Math.max(stroke.length + 1, want)));
        redraw();
        await new Promise(requestAnimationFrame);
      }
      onChange?.();
    },
    /** PNG bytes of the signature in dark ink on a transparent background. */
    async toPngBytes(ink = '#1b1f2a') {
      const { width, height } = size;
      const scale = 2;
      const off = document.createElement('canvas');
      off.width = Math.round(width * scale);
      off.height = Math.round(height * scale);
      const c = off.getContext('2d');
      c.scale(scale, scale);
      draw(c, width, height, ink);
      const blob = await new Promise((res) => off.toBlob(res, 'image/png'));
      return new Uint8Array(await blob.arrayBuffer());
    },
  };
}
