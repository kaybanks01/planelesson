import { drawMap } from './map.js';

const ZOOMS = [1200, 2500, 6000]; // metres from the plane to the edge of the circle (press M to change)

// A round map in the corner of the page, shown in the outside view.
export function createMinimap() {
  const size = 260;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  canvas.id = 'minimap';
  canvas.style.cssText = 'position:fixed;right:12px;bottom:12px;width:230px;height:230px;border-radius:50%;background:#000;display:none;z-index:3;pointer-events:none';
  document.body.appendChild(canvas);
  const g = canvas.getContext('2d');
  let zoom = 1, last = 0;

  return {
    show(on) { canvas.style.display = on ? 'block' : 'none'; },
    zoom() { zoom = (zoom + 1) % ZOOMS.length; last = 0; },
    draw(state, plane, opts, now) {
      if (now - last < (ZOOMS[zoom] > 1500 ? 100 : 66)) return; // 10 to 15 times a second is plenty
      last = now;
      const c = size / 2;
      g.clearRect(0, 0, size, size);
      drawMap(g, c, c, c - 4, ZOOMS[zoom], plane.position, state.yaw, opts);
      g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.textAlign = 'center';
      g.fillText((ZOOMS[zoom] * 2 / 1000) + ' km wide   M: zoom', c, size - 12);
    }
  };
}