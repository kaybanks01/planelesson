// The main menu. onPick receives the role name: 'pilot', 'student' or 'copilot'.
export function createMenu(onPick) {
  const menu = document.createElement('div');
  menu.style.cssText =
    'position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;' +
    'justify-content:center;gap:18px;background:#06101fcc;color:white;' +
    'font-family:sans-serif;text-align:center;z-index:10;padding:16px';
  menu.innerHTML =
    '<h1 style="margin:0;letter-spacing:3px">SKYLINE FLIGHT ACADEMY</h1>' +
    '<p style="margin:0;opacity:.8">Choose how you want to fly</p>';

  const row = document.createElement('div');
  row.style.cssText = 'display:flex;flex-wrap:wrap;gap:14px;justify-content:center;max-width:900px';
  menu.appendChild(row);

  const roles = [
    ['pilot', 'Pilot', 'Fly the plane yourself from the cockpit.', true],
    ['student', 'Student', 'Guided lesson step by step, with a landing score.', true],
    ['passenger', 'Passenger', 'Sit in the cabin among the passengers while the AI captain flies. Look out of the window.', true],
    ['copilot', 'Co-pilot', 'Sit in the right seat and watch the AI captain fly: takeoff, circuit and landing.', true]
  ];

  roles.forEach(([key, name, text, ready]) => {
    const card = document.createElement('div');
    card.style.cssText =
      'width:190px;padding:16px;border:1px solid #ffffff44;border-radius:14px;background:#0a1220;' +
      (ready ? 'cursor:pointer;' : 'opacity:.45;');
    card.innerHTML = `<b style="font-size:18px">${name}</b><br><span style="opacity:.8">${text}</span>`;
    if (ready) card.onclick = () => onPick(key);
    row.appendChild(card);
  });

  const help = document.createElement('p');
  help.style.cssText = 'margin:0;opacity:.7;font-size:13px';
  help.textContent = 'Press Esc during a flight to come back to this menu.';
  menu.appendChild(help);

  const nightRow = document.createElement('label');
  nightRow.style.cssText = 'cursor:pointer;opacity:.9';
  const nightBox = document.createElement('input');
  nightBox.type = 'checkbox'; nightBox.checked = true;
  nightRow.append(nightBox, ' Night flight (press N during a flight to switch)');
  menu.appendChild(nightRow);

  const credits = document.createElement('p');
  credits.style.cssText = 'margin:0;opacity:.55;font-size:11px';
  credits.textContent = '3D plane: "Boeing 777 Airplane" by K-Sto Creations (CC BY). City blocks: Kenney (CC0).';
  menu.appendChild(credits);

  // smaller title and cards on short screens, and the menu scrolls if it still does not fit
  const fit = () => {
    const small = innerHeight < 520;
    menu.style.overflowY = 'auto';
    menu.style.justifyContent = small ? 'flex-start' : 'center';
    menu.style.gap = small ? '8px' : '18px';
    menu.querySelector('h1').style.fontSize = small ? '18px' : '';
    row.style.gap = small ? '8px' : '14px';
    row.querySelectorAll('div').forEach(c => { c.style.width = small ? '140px' : '190px'; c.style.padding = small ? '8px' : '16px'; c.style.fontSize = small ? '11px' : ''; });
  };
  fit();
  addEventListener('resize', fit);

  document.body.appendChild(menu);
  return {
    isNight() { return nightBox.checked; },
    show() { menu.style.display = 'flex'; },
    hide() { menu.style.display = 'none'; }
  };
}