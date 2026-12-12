// The Erasmus logo written while the editor's module page loads.
// The logo is cut into short pieces along the pen's way, and each piece only changes opacity.
// Opacity is animated by the browser's compositor, so the writing stays smooth while the page itself is busy loading.
(() => {
  const frame = document.querySelector('#lab-frame'), box = document.querySelector('.editor-logo');
  if (!frame || !box || !box.animate) return;
  // Pen strokes over common/assets/erasmus-logo.png (521 × 229), in writing order.
  const STROKES = [
    [250,54, 204,56, 178,72, 160,96, 146,110, 134,132, 131,160, 140,180, 166,188, 192,184, 214,173],
    [40,170, 37,160, 52,146, 82,133, 122,121, 152,112, 216,109],
    [236,118, 246,108, 257,112, 250,122, 238,134, 262,138],
    [294,114, 279,120, 272,131, 281,133, 291,121, 295,129, 303,133, 312,130],
    [350,91, 334,106, 324,120, 318,136, 314,153],
    [340,120, 346,132, 357,132, 367,122, 375,114, 377,126, 383,132, 392,127, 399,116, 407,120, 411,130, 421,133, 432,126, 441,116, 450,109, 457,116, 455,128, 445,140, 426,152]];
  const WIDTH = 521, HEIGHT = 229, STEP = 9, HALF = 13, OVERLAP = 5, PERIOD = 2800, WAIT = 800;
  const scale = box.clientWidth / WIDTH, pieces = [];
  let written = 0;
  for (const stroke of STROKES) for (let i = 0; i + 3 < stroke.length; i += 2) {
    const [x1, y1, x2, y2] = stroke.slice(i, i + 4), length = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / length, uy = (y2 - y1) / length;
    for (let at = 0; at < length; at += STEP) {
      const from = at - OVERLAP, to = Math.min(at + STEP, length) + OVERLAP;
      const corners = [[from, -HALF], [to, -HALF], [to, HALF], [from, HALF]].map(([along, across]) => [(x1 + ux * along - uy * across) * scale, (y1 + uy * along + ux * across) * scale]);
      pieces.push({corners, at: written + at});
    }
    written += length;
  }
  box.style.height = Math.round(HEIGHT * scale) + 'px';
  const animations = pieces.map(({corners, at}) => {
    const left = Math.floor(Math.min(...corners.map(c => c[0]))), top = Math.floor(Math.min(...corners.map(c => c[1])));
    const right = Math.ceil(Math.max(...corners.map(c => c[0]))), bottom = Math.ceil(Math.max(...corners.map(c => c[1])));
    const piece = box.appendChild(document.createElement('i'));
    piece.style.cssText = 'left:' + left + 'px;top:' + top + 'px;width:' + (right - left) + 'px;height:' + (bottom - top) + 'px;background-size:' + box.clientWidth + 'px ' + Math.round(HEIGHT * scale) + 'px;background-position:' + -left + 'px ' + -top + 'px;clip-path:polygon(' + corners.map(c => (c[0] - left).toFixed(1) + 'px ' + (c[1] - top).toFixed(1) + 'px').join(',') + ')';
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return null;
    const start = .02 + .6 * at / written;
    const animation = piece.animate([{opacity: 0, offset: 0}, {opacity: 0, offset: start}, {opacity: 1, offset: start + .05}, {opacity: 1, offset: .84}, {opacity: 0, offset: .93}, {opacity: 0, offset: 1}], {duration: PERIOD, delay: WAIT, iterations: Infinity, fill: 'backwards'});
    animation.cancel(); return animation;
  }).filter(Boolean);
  let stop = 0;
  const follow = () => {
    clearTimeout(stop);
    if (frame.hasAttribute('data-loading')) animations.forEach(animation => { animation.cancel(); animation.play(); });
    else stop = setTimeout(() => animations.forEach(animation => animation.cancel()), 400);
  };
  new MutationObserver(follow).observe(frame, {attributes: true, attributeFilter: ['data-loading']});
  follow();
})();
