// The screen shown at the end of a flight: a title, some lines of text, and two buttons.
export function createResult(onAgain, onMenu) {
  const box = document.createElement('div');
  box.style.cssText =
    'position:fixed;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;' +
    'gap:16px;background:#06101fd9;color:white;font-family:sans-serif;text-align:center;z-index:12;padding:16px';
  const title = document.createElement('h1');
  title.style.cssText = 'margin:0;letter-spacing:2px';
  const body = document.createElement('div');
  body.style.cssText = 'font-size:17px;line-height:1.6;white-space:pre-wrap;max-width:480px';
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:12px';
  const button = (label, onClick) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = 'padding:10px 18px;font-size:16px;border-radius:10px;border:1px solid #ffffff66;background:#12304f;color:white;cursor:pointer';
    b.onclick = onClick;
    row.appendChild(b);
  };
  button('Fly again', onAgain);
  button('Main menu', onMenu);
  box.append(title, body, row);
  const fit = () => { // smaller text on short screens, scrolls if needed
    const small = innerHeight < 520;
    box.style.overflowY = 'auto';
    title.style.fontSize = small ? '20px' : '';
    body.style.fontSize = small ? '14px' : '17px';
    body.style.lineHeight = small ? '1.4' : '1.6';
  };
  fit();
  addEventListener('resize', fit);
  document.body.appendChild(box);
  return {
    show(t, text) { title.textContent = t; body.textContent = text; box.style.display = 'flex'; },
    hide() { box.style.display = 'none'; }
  };
}