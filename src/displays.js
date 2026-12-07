import { GROUND_HEIGHT } from './plane.js';
import { drawMap } from './map.js';

// Three live glass screens, drawn with code: PFD (flying), ND (map) and EICAS (engines and systems).
// cockpit.js shows them on the dashboard, main.js can show them on the page too.

const D = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function makeCanvas() {
  const c = document.createElement('canvas');
  c.width = c.height = 320;
  return c;
}

function text(g, t, x, y, color, size, align) {
  g.fillStyle = color || '#fff';
  g.font = (size || 14) + 'px sans-serif';
  g.textAlign = align || 'center';
  g.fillText(String(t), x, y);
}

export function createDisplays() {
  const canvases = { pfd: makeCanvas(), nd: makeCanvas(), eicas: makeCanvas() };
  const pf = canvases.pfd.getContext('2d');
  const nx = canvases.nd.getContext('2d');
  const ex = canvases.eicas.getContext('2d');
  const headingOf = s => ((90 - s.yaw / D) % 360 + 360) % 360;
  const stallMs = s => 36 - s.flaps * 0.2; // same number flight.js uses

  // ---------- PFD: horizon, speed tape, altitude tape, vertical speed, heading ----------
  function drawPFD(s, ft) {
    const kt = s.speed * 1.944, fpm = s.vy * 196.85, h = headingOf(s), stallKt = stallMs(s) * 1.944;
    pf.fillStyle = '#000'; pf.fillRect(0, 0, 320, 320);

    pf.save();
    pf.beginPath(); pf.rect(68, 28, 184, 222); pf.clip();
    pf.translate(160, 139); pf.rotate(-s.roll); pf.translate(0, s.pitch * 229);
    pf.fillStyle = '#1a8bd8'; pf.fillRect(-300, -600, 600, 600);
    pf.fillStyle = '#8b4513'; pf.fillRect(-300, 0, 600, 600);
    pf.strokeStyle = '#fff'; pf.lineWidth = 2; pf.beginPath();
    pf.moveTo(-300, 0); pf.lineTo(300, 0);
    for (let d = -20; d <= 20; d += 5) {
      if (!d) continue;
      const y = -d * 4, w = d % 10 ? 18 : 36;
      pf.moveTo(-w, y); pf.lineTo(w, y);
    }
    pf.stroke();
    for (let d = -20; d <= 20; d += 10) {
      if (!d) continue;
      text(pf, Math.abs(d), -52, -d * 4 + 4, '#fff', 11);
      text(pf, Math.abs(d), 52, -d * 4 + 4, '#fff', 11);
    }
    pf.restore();

    // fixed yellow aircraft symbol and the bank scale
    pf.strokeStyle = '#ffd24a'; pf.lineWidth = 4; pf.beginPath();
    pf.moveTo(100, 139); pf.lineTo(138, 139); pf.lineTo(138, 150);
    pf.moveTo(220, 139); pf.lineTo(182, 139); pf.lineTo(182, 150);
    pf.stroke();
    pf.fillStyle = '#ffd24a'; pf.fillRect(157, 136, 6, 6);
    pf.save(); pf.translate(160, 139); pf.strokeStyle = '#fff'; pf.lineWidth = 2;
    [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60].forEach(a => {
      pf.save(); pf.rotate(a * D); pf.beginPath();
      pf.moveTo(0, -104); pf.lineTo(0, -(a % 30 ? 110 : 116)); pf.stroke(); pf.restore();
    });
    pf.rotate(-s.roll); pf.fillStyle = '#ffd24a'; pf.beginPath();
    pf.moveTo(0, -102); pf.lineTo(-6, -92); pf.lineTo(6, -92); pf.fill(); pf.restore();

    // speed tape (left) and altitude tape (right)
    pf.fillStyle = '#2b2f36'; pf.fillRect(4, 28, 58, 222); pf.fillRect(254, 28, 48, 222);
    pf.save(); pf.beginPath(); pf.rect(4, 28, 58, 222); pf.rect(254, 28, 48, 222); pf.clip();
    for (let v = Math.floor(kt / 10) * 10 - 60; v <= kt + 60; v += 10) {
      const y = 139 - (v - kt) * 2.2;
      if (v < 0) continue;
      pf.fillStyle = '#fff'; pf.fillRect(52, y - 1, 10, 2);
      if (v % 20 === 0) text(pf, v, 46, y + 5, '#fff', 14, 'right');
    }
    const ys = 139 - (stallKt - kt) * 2.2; // red bar below the stall speed
    if (ys < 250) { pf.fillStyle = '#d22'; pf.fillRect(54, Math.max(28, ys), 8, 250); }
    for (let a = Math.floor(ft / 50) * 50 - 250; a <= ft + 250; a += 50) {
      const y = 139 - (a - ft) * 0.44;
      if (a < 0) continue;
      pf.fillStyle = '#fff'; pf.fillRect(254, y - 1, 10, 2);
      if (a % 100 === 0) text(pf, a, 298, y + 5, '#fff', 13, 'right');
    }
    pf.restore();
    pf.fillStyle = '#000'; pf.strokeStyle = '#fff'; pf.lineWidth = 2;
    pf.fillRect(2, 124, 54, 30); pf.strokeRect(2, 124, 54, 30);
    pf.fillRect(246, 124, 58, 30); pf.strokeRect(246, 124, 58, 30);
    text(pf, Math.round(kt), 50, 147, '#0f0', 20, 'right');
    text(pf, Math.round(ft), 300, 147, '#0f0', 18, 'right');

    // vertical speed bar
    pf.fillStyle = '#2b2f36'; pf.fillRect(306, 28, 12, 222);
    pf.fillStyle = '#fff'; [-2, -1, 0, 1, 2].forEach(q => pf.fillRect(306, 139 - q * 50 - 1, 8, 2));
    const vy = clamp(fpm / 2000, -1, 1) * 100;
    pf.fillStyle = '#0f0'; pf.fillRect(308, vy < 0 ? 139 : 139 - vy, 6, Math.abs(vy) + 1);

    // heading strip
    pf.fillStyle = '#2b2f36'; pf.fillRect(68, 262, 184, 40);
    pf.save(); pf.beginPath(); pf.rect(68, 262, 184, 40); pf.clip();
    for (let q = Math.floor(h / 5) * 5 - 40; q <= h + 40; q += 5) {
      const x = 160 + (q - h) * 2.6;
      pf.fillStyle = '#fff'; pf.fillRect(x - 1, 262, 2, q % 10 ? 6 : 12);
      if (q % 10 === 0) text(pf, ((q / 10) % 36 + 36) % 36, x, 290, '#fff', 13);
    }
    pf.restore();
    pf.fillStyle = '#000'; pf.strokeStyle = '#fff'; pf.fillRect(135, 254, 50, 20); pf.strokeRect(135, 254, 50, 20);
    text(pf, String(Math.round(h) % 360).padStart(3, '0'), 160, 270, '#0f0', 16);
    text(pf, 'MANUAL', 160, 18, '#ffd24a', 14);
  }

  // ---------- ND: moving map with compass arc, the runway and the terminal ----------
  function drawND(s, p, opts) {
    const h = headingOf(s);
    nx.fillStyle = '#000'; nx.fillRect(0, 0, 320, 320);
    drawMap(nx, 160, 250, 196, 2400, p, s.yaw, { route: opts.route, overlay: false });
    nx.strokeStyle = 'rgba(255,255,255,0.35)'; nx.lineWidth = 1;
    [65, 130].forEach(r => { nx.beginPath(); nx.arc(160, 250, r, Math.PI * 1.1, Math.PI * 1.9); nx.stroke(); });

    nx.strokeStyle = '#fff'; nx.lineWidth = 2;
    const base = Math.round(h / 5) * 5;
    for (let i = -14; i <= 14; i++) {
      const v = base + i * 5, an = (v - h) * D;
      if (Math.abs(an) > 1.1) continue;
      const sn = Math.sin(an), cs = Math.cos(an), l = v % 10 ? 8 : 15;
      nx.beginPath(); nx.moveTo(160 + 196 * sn, 250 - 196 * cs); nx.lineTo(160 + (196 - l) * sn, 250 - (196 - l) * cs); nx.stroke();
      if (v % 30 === 0) text(nx, ((v / 10) % 36 + 36) % 36, 160 + 168 * sn, 250 - 168 * cs + 4, '#fff', 13);
    }
    nx.fillStyle = '#4f4'; nx.beginPath(); nx.moveTo(160, 232); nx.lineTo(152, 258); nx.lineTo(168, 258); nx.fill();
    text(nx, 'HDG', 118, 22, '#0f0', 14);
    text(nx, String(Math.round(h) % 360).padStart(3, '0'), 160, 22, '#fff', 18);
    text(nx, 'MAG', 204, 22, '#0f0', 14);
    text(nx, 'GS ' + Math.round(s.speed * 1.944), 6, 44, '#fff', 13, 'left');
    text(nx, 'RWY ' + (Math.hypot(p.x, p.z) / 1852).toFixed(1) + ' NM', 314, 44, '#c6f', 13, 'right');
  }

  // ---------- EICAS: engines, gear, flaps and warnings ----------
  function drawEICAS(s, ft) {
    ex.fillStyle = '#000'; ex.fillRect(0, 0, 320, 320);
    [85, 235].forEach((c0, i) => {
      const n1 = 25 + s.throttle * 75, f = n1 / 110;
      ex.lineWidth = 9; ex.strokeStyle = '#444'; ex.beginPath(); ex.arc(c0, 95, 48, 0.75 * Math.PI, 2.25 * Math.PI); ex.stroke();
      ex.strokeStyle = '#0f0'; ex.beginPath(); ex.arc(c0, 95, 48, 0.75 * Math.PI, (0.75 + 1.5 * f) * Math.PI); ex.stroke();
      text(ex, n1.toFixed(1), c0, 100, '#fff', 18);
      text(ex, 'N1 ' + (i + 1), c0, 138, '#8ff', 12);
    });
    text(ex, 'GEAR', 160, 190, '#8ff', 12);
    ['NOSE', 'LEFT', 'RIGHT'].forEach((n, i) => {
      ex.fillStyle = s.gear ? '#2c2' : '#333'; ex.fillRect(70 + i * 70, 198, 60, 24);
      text(ex, s.gear ? 'DOWN' : 'UP', 100 + i * 70, 215, s.gear ? '#000' : '#999', 12);
    });
    text(ex, 'FLAPS ' + s.flaps, 110, 262, '#fff', 14);
    text(ex, 'THR ' + Math.round(s.throttle * 100) + '%', 230, 262, '#fff', 14);
    text(ex, 'ALT ' + Math.round(ft) + ' ft', 160, 296, '#8ff', 13);
    const blink = Date.now() % 600 < 350;
    if (s.crashed) text(ex, 'CRASH', 160, 40, '#f33', 24);
    else if (!s.onGround && s.speed < stallMs(s) && blink) text(ex, 'STALL', 160, 40, '#f33', 24);
    else if (!s.gear && ft < 500 && s.speed > 25) text(ex, 'GEAR', 160, 40, '#fa0', 20);
  }

  let ndFrame = 0;
  return {
    canvases,
    draw(state, plane, opts = {}) {
      const ft = (plane.position.y - GROUND_HEIGHT) * 3.281;
      drawPFD(state, ft);
      if (ndFrame++ % 3 === 0) drawND(state, plane.position, opts); // the map changes slowly, 20 times a second is enough
      drawEICAS(state, ft);
    }
  };
}