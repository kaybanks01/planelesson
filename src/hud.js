const press = key => {
  window.dispatchEvent(new KeyboardEvent('keydown', { key }));
  window.dispatchEvent(new KeyboardEvent('keyup', { key }));
};

export function createHud(isTouch) {
  const style = document.createElement('style');
  style.textContent = `
    .hud-toast { position: fixed; left: 50%; transform: translateX(-50%); max-width: min(560px, 62vw); padding: 6px 12px; border-radius: 12px;
      background: rgba(6,16,31,.72); color: #fff; font: 600 13px/1.3 system-ui, sans-serif; text-align: center; pointer-events: none; z-index: 4; transition: opacity .6s; opacity: 0; }
    .hud-strip { position: fixed; left: 50%; bottom: 10px; transform: translateX(-50%); display: flex; gap: 14px; padding: 6px 14px; border-radius: 12px;
      background: rgba(6,16,31,.65); color: #fff; font: 600 13px system-ui, sans-serif; pointer-events: none; z-index: 4; white-space: nowrap; }
    .hud-strip b { color: #7fd0ff; margin-right: 4px; font-weight: 600; }
    .hud-bar { position: fixed; display: flex; gap: 6px; z-index: 7; }
    .hud-btn { display: flex; align-items: center; justify-content: center; border: 1px solid rgba(255,255,255,.35); border-radius: 12px;
      background: rgba(6,16,31,.72); color: #fff; cursor: pointer; user-select: none; -webkit-user-select: none; touch-action: none; }
    .hud-btn:active { background: rgba(42,95,176,.85); }
    .hud-help { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); padding: 14px 20px; border-radius: 14px;
      background: rgba(6,16,31,.88); color: #fff; font: 14px/1.8 system-ui, sans-serif; z-index: 8; display: none; max-width: 90vw; }
    .hud-credit { position: fixed; right: 12px; bottom: 2px; color: rgba(255,255,255,.55); font: 10px system-ui, sans-serif; pointer-events: none; z-index: 3; }
  `;
  document.head.appendChild(style);

  const make = (cls, text) => { const d = document.createElement('div'); d.className = cls; if (text) d.textContent = text; document.body.appendChild(d); return d; };
  const toastEl = make('hud-toast');
  const strip = make('hud-strip');
  const help = make('hud-help');
  const credit = make('hud-credit', isTouch ? '' : 'Plane: "Boeing 777 Airplane" by K-Sto Creations (CC BY)');
  const bar = make('hud-bar');

  // icon buttons (they press the same keys the keyboard does)
  const buttons = [];
  const addButton = (label, title, action) => {
    const b = document.createElement('div');
    b.className = 'hud-btn'; b.textContent = label; b.title = title;
    b.addEventListener('pointerdown', e => { e.preventDefault(); if (isTouch && navigator.vibrate) navigator.vibrate(8); action(); });
    bar.appendChild(b); buttons.push(b); return b;
  };
  const speedButton = addButton('⏩', 'Speed up (T)', () => press('t'));
  addButton('👁', 'View (C)', () => press('c'));
  addButton('🗺', 'Map zoom (M)', () => press('m'));
  addButton('🔊', 'Sound (X)', () => press('x'));
  addButton('🌙', 'Day or night (N)', () => press('n'));
  if (!isTouch) addButton('?', 'Help (H)', () => press('h'));
  addButton('⛶', 'Full screen', () => {
    const el = document.documentElement;
    if (document.fullscreenElement) document.exitFullscreen && document.exitFullscreen();
    else if (el.requestFullscreen) el.requestFullscreen();
  });
  addButton('☰', 'Menu (Esc)', () => press('Escape'));

  // ---- layout ----
  function layout() {
    const w = innerWidth, h = innerHeight, u = Math.min(Math.min(w, h) / 100, 6);
    const btn = isTouch ? Math.max(40, 10 * u) : 34;
    const pad = isTouch ? 2 * u : 10;
    bar.style.top = pad + 'px'; bar.style.right = pad + 'px';
    buttons.forEach(b => { b.style.width = b.style.height = btn + 'px'; b.style.fontSize = Math.round(btn * 0.46) + 'px'; });
    const att = document.getElementById('attitude'), mm = document.getElementById('minimap');
    if (isTouch) {
      // top-left: the map, then the flight widget next to it; top-right: the buttons; the middle stays free
      const ms = Math.max(92, 30 * u), aw = Math.max(130, Math.min(200, 46 * u)), ah = aw * 150 / 220;
      if (mm) Object.assign(mm.style, { left: pad + 'px', top: pad + 'px', right: 'auto', bottom: 'auto', width: ms + 'px', height: ms + 'px' });
      if (att) Object.assign(att.style, { left: (pad + ms + pad) + 'px', top: pad + 'px', right: 'auto', bottom: 'auto', transform: 'none', width: aw + 'px', height: ah + 'px' });
      toastEl.style.top = (pad + Math.max(ms, ah) + 6) + 'px';
      toastEl.style.fontSize = '12px';
    } else {
      const aw = Math.min(220, Math.max(150, w * 0.2)), ms = Math.min(230, Math.max(150, h * 0.28));
      if (att) Object.assign(att.style, { left: '12px', top: 'auto', right: 'auto', bottom: '12px', transform: 'none', width: aw + 'px', height: aw * 150 / 220 + 'px' });
      if (mm) Object.assign(mm.style, { right: '12px', left: 'auto', top: 'auto', bottom: '12px', width: ms + 'px', height: ms + 'px' });
      toastEl.style.top = '10px';
      toastEl.style.fontSize = '14px';
    }
  }
  layout();
  addEventListener('resize', layout);

  // ---- messages ----
  let lastText = '', hideAt = 0, lastStrip = '', helpTimer = 0;
  const HELP = {
    fly: 'W / S: throttle<br>Arrow keys: pitch (up = nose down) and roll<br>A / D: rudder &nbsp; B: brakes<br>G: gear &nbsp; F: flaps<br>C: view &nbsp; M: map zoom &nbsp; N: day / night<br>X: sound &nbsp; V: voice &nbsp; R: restart &nbsp; Esc: menu<br>Drag the mouse to look around',
    ai: 'T: speed up the flight<br>C: change view &nbsp; M: map zoom &nbsp; N: day / night<br>X: sound &nbsp; V: voice &nbsp; R: restart &nbsp; Esc: menu<br>Drag the mouse to look around'
  };

  return {
    setRole(role) { speedButton.style.display = role === 'copilot' || role === 'passenger' ? 'flex' : 'none'; layout(); },
    // text for the top of the screen; it fades after 7 seconds unless sticky
    toast(text, sticky = false) {
      if (!text) { toastEl.style.opacity = '0'; lastText = ''; return; }
      if (text !== lastText) { lastText = text; toastEl.textContent = text; toastEl.style.opacity = '1'; hideAt = sticky ? Infinity : performance.now() + 7000; }
      else if (performance.now() > hideAt) toastEl.style.opacity = '0';
    },
    // info: { show, hdg, thr, gear, flaps, speedUp }
    update(info) {
      bar.style.display = info.show ? 'flex' : 'none';
      strip.style.display = info.show && !isTouch ? 'flex' : 'none';
      credit.style.display = info.show ? 'block' : 'none';
      if (!info.show) { toastEl.style.opacity = '0'; lastText = ''; return; }
      const html = `<span><b>HDG</b>${String(info.hdg).padStart(3, '0')}°</span><span><b>POWER</b>${info.thr}%</span>` +
        `<span><b>GEAR</b>${info.gear ? 'DOWN' : 'UP'}</span><span><b>FLAPS</b>${info.flaps}</span>` + (info.speedUp ? `<span><b>SPEED</b>×${info.speedUp}</span>` : '');
      if (html !== lastStrip) { lastStrip = html; strip.innerHTML = html; }
    },
    // the help card: press H, or it appears for a few seconds when a flight starts
    help(role, on) {
      const show = on === undefined ? help.style.display === 'none' : on;
      help.innerHTML = '<b>Controls</b><br>' + (role === 'copilot' || role === 'passenger' ? HELP.ai : HELP.fly);
      help.style.display = show && !isTouch ? 'block' : 'none';
      clearTimeout(helpTimer);
      if (show) helpTimer = setTimeout(() => { help.style.display = 'none'; }, 9000);
    },
    hideHelp() { help.style.display = 'none'; }
  };
}