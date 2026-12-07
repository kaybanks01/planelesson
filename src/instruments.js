// The flight widget in the bottom-left corner: a blue panel with a tilting horizon line, a pitch ladder,
// the altitude, the speed, a pin that points to the runway, and three small status lights above it.
export function createAttitude() {
  const W = 440, H = 300;                       // drawing size; the page shows it at half size
  const PY = 60, PW = 440, PH = 240;            // the panel inside it
  const canvas = document.createElement('canvas');
  canvas.id = 'attitude';
  canvas.width = W; canvas.height = H;
  canvas.style.cssText = 'position:fixed;left:12px;bottom:12px;width:220px;height:150px;z-index:3;pointer-events:none';
  document.body.appendChild(canvas);
  const g = canvas.getContext('2d');

  function round(x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function light(x, label, color, on) {
    g.beginPath(); g.arc(x, 30, 16, 0, Math.PI * 2);
    g.fillStyle = on ? color : 'rgba(255,255,255,0.12)'; g.fill();
    g.fillStyle = on ? '#000' : 'rgba(255,255,255,0.45)'; g.font = 'bold 16px sans-serif'; g.textAlign = 'center';
    g.fillText(label, x, 36);
  }
  function pin(x, y, color) {
    g.fillStyle = color;
    g.beginPath(); g.arc(x, y - 6, 11, Math.PI, 0); g.lineTo(x, y + 14); g.closePath(); g.fill();
    g.fillStyle = '#04201c'; g.beginPath(); g.arc(x, y - 6, 4, 0, Math.PI * 2); g.fill();
  }

  // state: the flight state; info: { alt (ft), bearing (rad, positive = to the left), dist (m), ap (AI flying) }
  return function draw(state, info = {}) {
    const cx = PW / 2, cy = PY + PH / 2;
    g.clearRect(0, 0, W, H);

    // status lights: gear, flaps, autopilot
    light(170, 'G', state.gear ? '#6f6' : '#f66', state.gear || (info.alt < 800 && state.speed > 25));
    light(220, 'F', '#fc4', state.flaps > 0);
    light(270, 'AP', '#4de', !!info.ap);

    // the panel
    round(2, PY + 2, PW - 4, PH - 4, 36);
    const grad = g.createLinearGradient(0, PY, 0, PY + PH);
    grad.addColorStop(0, 'rgba(80,140,240,0.85)'); grad.addColorStop(1, 'rgba(25,55,150,0.85)');
    g.fillStyle = grad; g.fill();
    g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,0.45)'; g.stroke();

    g.save();
    round(2, PY + 2, PW - 4, PH - 4, 36); g.clip();

    // the horizon: tilts with the roll, moves with the pitch (nose up = the line goes down)
    g.save();
    g.translate(cx, cy); g.rotate(-state.roll); g.translate(0, state.pitch * 260);
    g.fillStyle = 'rgba(0,10,40,0.28)'; g.fillRect(-700, 0, 1400, 700);
    g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(-700, 0); g.lineTo(700, 0); g.stroke();
    g.restore();

    // pitch ladder: fixed ticks, long every second one
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 2;
    for (let i = -4; i <= 4; i++) {
      if (i === 0) continue;
      const half = i % 2 === 0 ? 18 : 9;
      g.beginPath(); g.moveTo(cx - half, cy + i * 24); g.lineTo(cx + half, cy + i * 24); g.stroke();
    }
    // the aircraft ring
    g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, 16, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, 4, 0, Math.PI * 2); g.fill();

    // altitude (bottom left) and speed (bottom right)
    const arrow = state.vy > 1 ? '▲' : state.vy < -1 ? '▼' : '●';
    g.fillStyle = '#fff'; g.font = 'bold 34px sans-serif'; g.textAlign = 'left';
    g.fillText(arrow + ' ' + Math.max(0, Math.round(info.alt || 0)) + ' ft', 28, PY + PH - 24);
    g.font = '26px sans-serif'; g.textAlign = 'right';
    g.fillText(Math.round(state.speed * 1.944) + ' kt', PW - 28, PY + PH - 24);

    // heading, top left
    if (info.hdg != null) { g.fillStyle = 'rgba(255,255,255,0.9)'; g.font = '24px sans-serif'; g.textAlign = 'left'; g.fillText('HDG ' + String(info.hdg).padStart(3, '0'), 28, PY + 42); }

    // the runway pin: on the left or right edge when it is off to the side, on top when it is ahead
    const b = info.bearing || 0;
    const km = info.dist != null ? (info.dist / 1000).toFixed(1) + ' km' : '';
    if (b > 0.35) { pin(30, cy, '#3ee0c8'); g.fillStyle = '#fff'; g.font = '22px sans-serif'; g.textAlign = 'left'; g.fillText(km, 14, cy + 44); }
    else if (b < -0.35) { pin(PW - 30, cy, '#3ee0c8'); g.fillStyle = '#fff'; g.font = '22px sans-serif'; g.textAlign = 'right'; g.fillText(km, PW - 14, cy + 44); }
    else { pin(cx, PY + 40, '#3ee0c8'); g.fillStyle = '#fff'; g.font = '22px sans-serif'; g.textAlign = 'left'; g.fillText(km, cx + 24, PY + 46); }
    g.restore();
  };
}