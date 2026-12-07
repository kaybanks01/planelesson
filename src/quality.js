// Phones and tablets get a lighter version of the world so the game runs smoothly on them.
// Add ?quality=low to the web address to try the light version on a computer, or ?quality=high to force the full one.
const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
const forced = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('quality') : null;
const phone = /Android|iPhone|iPad|iPod|Mobi/i.test(ua) ||
  (/Macintosh/i.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1); // iPads say they are Macs
export const LOW = forced === 'low' || (forced !== 'high' && phone);