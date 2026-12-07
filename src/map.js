import { terrainMap } from './terrain.js';
import { cityCell, CELL_SIZE } from './city.js';
import { PATTERN } from './autopilot.js';

// Draws a moving map, nose up, with the plane at the centre. Used by the minimap on the page and by the ND screen.
//   g: 2D drawing context, (cx, cy): centre in pixels, r: radius in pixels,
//   span: metres from the centre to the edge, pos: plane position, yaw: plane direction
// One picture of a city block (road, pavement, a building) that repeats over the whole city.
// Filling the map with it costs almost nothing, while drawing thousands of blocks one by one is slow.
const patterns = new WeakMap();
function cityPattern(g) {
  if (!patterns.has(g)) {
    const t = document.createElement('canvas');
    t.width = t.height = CELL_SIZE;
    const c = t.getContext('2d');
    c.fillStyle = '#4b4f57'; c.fillRect(0, 0, CELL_SIZE, CELL_SIZE);
    c.fillStyle = '#a9aca5'; c.fillRect(10, 10, CELL_SIZE - 20, CELL_SIZE - 20);
    c.fillStyle = '#8a909a'; c.fillRect(25, 25, 40, 40);
    patterns.set(g, g.createPattern(t, 'repeat'));
  }
  return patterns.get(g);
}

export function drawMap(g, cx, cy, r, span, pos, yaw, opts = {}) {
  const k = r / span; // pixels per metre
  g.save();
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
  g.translate(cx, cy); g.rotate(yaw - Math.PI / 2); g.scale(k, k); g.translate(-pos.x, -pos.z);

  const e = span * 1.45; // half size of a square that covers the circle at any rotation

  // city: roads and pavement from the repeating picture; on the closest zoom, each block is drawn on top
  g.fillStyle = cityPattern(g);
  g.fillRect(pos.x - e, pos.z - e, 2 * e, 2 * e);
  if (span <= 1500) {
    const i0 = Math.floor((pos.x - e) / CELL_SIZE), i1 = Math.floor((pos.x + e) / CELL_SIZE);
    const j0 = Math.floor((pos.z - e) / CELL_SIZE), j1 = Math.floor((pos.z + e) / CELL_SIZE);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const z = j * CELL_SIZE;
        if (Math.abs(z + CELL_SIZE / 2) < 900) continue; // the strip beside the runway comes from the terrain picture
        const c = cityCell(i, j);
        if (c) { g.fillStyle = c.tall ? '#6f7a8c' : '#9298a2'; g.fillRect(c.x - 20, c.z - 20, 40, 40); }
        else { g.fillStyle = '#6f9a58'; g.fillRect(i * CELL_SIZE + 10, z + 10, CELL_SIZE - 20, CELL_SIZE - 20); } // empty lot: a park
      }
    }
  }

  // lakes, sand, fields and forests
  if (terrainMap.canvas) g.drawImage(terrainMap.canvas, terrainMap.X0, terrainMap.Z0, terrainMap.XW, terrainMap.ZH);

  // the airport (drawn a little wider than real, so it can be seen on a small map)
  const px = Math.max(1, 3 / k); // 3 pixels in metres
  g.fillStyle = '#5aa043'; g.fillRect(-2300, -330, 4600, 660);
  g.fillStyle = '#9a9d9f';
  g.fillRect(-950, -80 - Math.max(24, px) / 2, 1900, Math.max(24, px));   // taxiway
  g.fillRect(-300, -250, 600, 150);                                      // apron
  g.fillStyle = '#8ab4d8'; g.fillRect(-150, -290, 300, 40);              // terminal
  g.fillStyle = '#2a2d33'; g.fillRect(-1000, -Math.max(45, 2 * px) / 2, 2000, Math.max(45, 2 * px)); // runway
  g.fillStyle = '#ffffff'; g.fillRect(-950, -px / 4, 1900, px / 2);                                   // centre line

  // the AI captain's route
  if (opts.route) {
    g.strokeStyle = '#e040e0'; g.lineWidth = 2 / k; g.beginPath();
    g.moveTo(-900, 0);
    PATTERN.forEach(p => g.lineTo(p[0], p[1]));
    g.lineTo(-800, 0);
    g.stroke();
    g.fillStyle = '#e040e0';
    PATTERN.forEach(p => { g.beginPath(); g.arc(p[0], p[1], 5 / k, 0, Math.PI * 2); g.fill(); });
  }
  g.restore();

  if (opts.overlay === false) return;

  // rings, north marker, the plane, and a border
  g.strokeStyle = 'rgba(255,255,255,0.3)'; g.lineWidth = 1;
  [r / 3, 2 * r / 3].forEach(rr => { g.beginPath(); g.arc(cx, cy, rr, 0, Math.PI * 2); g.stroke(); });
  const th = yaw - Math.PI / 2;
  g.fillStyle = '#fff'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center';
  g.fillText('N', cx + Math.sin(th) * (r - 12), cy - Math.cos(th) * (r - 12) + 5);
  g.fillStyle = '#ffd24a'; g.strokeStyle = '#000'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(cx, cy - 12); g.lineTo(cx - 8, cy + 9); g.lineTo(cx, cy + 5); g.lineTo(cx + 8, cy + 9); g.closePath();
  g.fill(); g.stroke();
  g.strokeStyle = '#555'; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
}