import './style.css';
import * as THREE from 'three';
import { createWorld } from './world.js';
import { loadCity } from './city.js';
import { createCrashEffects } from './effects.js';
import { createPlane, GROUND_HEIGHT } from './plane.js';
import { state, input, resetFlight, updateFlight } from './flight.js';
import { createAttitude } from './instruments.js';
import { createCockpit } from './cockpit.js';
import { createCabin, CABIN_FLOOR } from './cabin.js';
import { createDisplays } from './displays.js';
import { loadPlaneModel } from './model.js';
import { createMenu } from './menu.js';
import { createResult } from './result.js';
import { createLesson } from './lesson.js';
import { createAutopilot } from './autopilot.js';
import { createMinimap } from './minimap.js';
import { createPlaneLights } from './lights.js';
import { createSound } from './sound.js';
import { LOW } from './quality.js';
import { isTouch, createTouchControls } from './touch.js';
import { createHud } from './hud.js';

// show any error on screen, so we can see what went wrong
addEventListener('error', e => {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;bottom:0;left:0;right:0;background:#a00;color:#fff;padding:8px;font:14px monospace;z-index:99';
  d.textContent = 'ERROR: ' + e.message;
  document.body.appendChild(d);
});

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrapAngle = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 20000);

const renderer = new THREE.WebGLRenderer({ antialias: !LOW, logarithmicDepthBuffer: true });
renderer.setPixelRatio(LOW ? 1 : Math.min(devicePixelRatio, 2)); // phones draw fewer pixels
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

const world = createWorld(scene);
const city = loadCity(scene);
const effects = createCrashEffects(scene);

const plane = createPlane();
scene.add(plane);
resetFlight(plane);
const planeLights = createPlaneLights(plane);

const drawAttitude = createAttitude();
const minimap = createMinimap();
const sound = createSound();
const touch = isTouch ? createTouchControls() : null; // on-screen buttons on phones and tablets
const attitude = document.getElementById('attitude'); // the flight widget in the bottom-left corner
const displays = createDisplays();
const cockpit = createCockpit(plane, displays);
const COCKPIT = new THREE.Vector3(14, 3.5, 0); // moves the cockpit into the nose
cockpit.group.position.copy(COCKPIT);
const cabin = createCabin(plane);       // the passenger cabin, seen in the Passenger role
const ZERO = new THREE.Vector3();

// day or night
let night = true;
function applyNight(on) {
  night = on;
  world.setNight(on);
  city.setNight(on);
  planeLights.setNight(on);
  cockpit.setNight(on);
  cabin.setNight(on);
}
applyNight(true);
loadPlaneModel(plane, cockpit.group, import.meta.env.BASE_URL + 'models/plane.glb', 180, 40);

const hud = createHud(isTouch); // messages, status, buttons and the layout of the widget and the map

// ---------- game state ----------
const autopilot = createAutopilot();
const lesson = createLesson();
let role = '';                 // 'pilot', 'student', 'copilot' or 'passenger'
let view = 'chase';            // 'chase', 'cockpit' (pilot seat), 'copilot' (right seat), 'passenger' (cabin seat) or 'window'
let playing = false;
let finished = false;          // the flight is over and the result screen is showing
let speedUp = 1;               // fast-forward for the co-pilot role
let landing = null;            // filled at touchdown, used for the score
let crashTimer = 0;
let crashed = false, falling = false, fallSpeed = 0; // for the crash animation
let lookYaw = 0, lookPitch = 0;
let prevGear = true, prevFlaps = 0, prevLanding = false, prevCrashed = false, prevLessonIndex = 0, prevPhase = ''; // to notice changes for the sounds

const VIEWS = { pilot: ['chase', 'cockpit'], student: ['chase', 'cockpit'], copilot: ['copilot', 'chase'], passenger: ['passenger', 'window', 'chase'] };
const isAI = r => r === 'copilot' || r === 'passenger'; // the AI captain flies in these roles
const NARRATION = {
  takeoff: 'Full power. Rolling down the runway.',
  climb: 'Rotate. Gear up, climbing.',
  pattern: 'Flying the circuit around the airport.',
  final: 'Gear down, flaps out. On final approach.',
  flare: 'Flare. Easing the nose up.',
  rollout: 'Touchdown. Braking.',
  done: 'Parked on the runway.'
};

// what the captain says over the speakers, for the Passenger role
const PA = {
  takeoff: 'Ladies and gentlemen, we are cleared for takeoff. Please stay seated.',
  climb: 'We are climbing. You may see the city below.',
  pattern: 'We are flying over the airport. Enjoy the view.',
  final: 'Please return your seat to the upright position. We are about to land.',
  flare: 'Landing in a moment.',
  rollout: 'Welcome to your destination. Please stay seated until the plane stops.',
  done: 'Thank you for flying with us.'
};

const menu = createMenu(startRole);
const result = createResult(() => startRole(role), showMenu);

function startRole(r) {
  role = r;
  applyNight(menu.isNight());
  playing = true; finished = false; landing = null; crashTimer = 0; speedUp = 1;
  lookYaw = lookPitch = 0;
  input.auto = isAI(r);                // the AI captain flies in the co-pilot and passenger roles
  autopilot.reset();
  resetFlight(plane);
  if (r === 'student') state.flaps = 0;
  sound.start(); sound.reset(); // sound can only start after a click, and this runs from a click
  if (touch) touch.setRole(r);
  hud.setRole(r); hud.help(r, true);
  prevGear = state.gear; prevFlaps = state.flaps; prevLanding = false; prevCrashed = false; prevLessonIndex = 0; prevPhase = '';
  lesson.reset();
  if (r === 'student' && !isTouch) lesson.show(); else lesson.hide(); // on a phone the lesson step shows at the top instead
  if (r === 'student') setTimeout(() => sound.speak(lesson.current()), 800);
  view = VIEWS[r][0];
  menu.hide();
  result.hide();
}

function showMenu() {
  playing = false; finished = false; role = '';
  input.auto = false;
  lesson.hide();
  result.hide();
  effects.clear();
  sound.reset();
  if (touch) touch.hide();
  hud.hideHelp();
  view = 'chase';
  menu.show();
}

function finish(title, text) {
  finished = true;
  result.show(title, text);
}

function landingResult(t) {
  const off = Math.abs(t.z) > 22 || t.x < -1000 || t.x > 1000;
  const smooth = t.rate < 1 ? 30 : t.rate < 2 ? 25 : t.rate < 3 ? 15 : 5;
  const centre = Math.abs(t.z) < 3 ? 20 : Math.abs(t.z) < 8 ? 15 : Math.abs(t.z) < 15 ? 8 : 0;
  let score = 40 + smooth + centre + (t.flaps >= 20 ? 10 : 0);
  if (off) score = Math.min(score, 40);
  const feel = t.rate < 1 ? 'very smooth' : t.rate < 2 ? 'smooth' : t.rate < 3 ? 'OK' : 'hard';
  return ['LANDED: SCORE ' + score + ' / 100',
    'Touchdown: ' + t.rate.toFixed(1) + ' m/s down (' + feel + ')\n' +
    'Centre line: ' + Math.abs(t.z).toFixed(0) + ' m off\n' +
    'Speed: ' + Math.round(t.speed) + ' kt\n' +
    'Flaps: ' + t.flaps + '°\n' +
    (off ? 'You landed off the runway.\n' : '') +
    (role === 'student' ? 'Lesson steps done: ' + lesson.index + ' of ' + lesson.total : '')];
}

// what happens during the flight: crash, landing, end of the AI flight
function gameFlow(dt) {
  if (state.crashed) {
    crashTimer += dt;
    if (crashTimer > 3.5) finish('CRASHED', state.message.replace(' Press R to restart.', '') + '\n\nSlow down for the approach, lower the gear (G) and flare gently.');
    return;
  }
  crashTimer = 0;
  if (isAI(role)) {
    if (autopilot.phase === 'done') finish('WELCOME TO YOUR DESTINATION', 'The captain landed the plane safely.\nThank you for flying with us.');
    return;
  }
  if (role === 'student') lesson.update(state, plane);
  if (state.landing && !landing) landing = { ...state.landing, x: plane.position.x, z: plane.position.z };
  if (landing && state.speed < 1.5) {
    const [title, text] = landingResult(landing);
    finish(title, text);
  }
}

// ---------- input ----------
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'r' && role) startRole(role);
  if (k === 'c' && role) {
    const list = VIEWS[role];
    view = list[(list.indexOf(view) + 1) % list.length];
    lookYaw = lookPitch = 0;
  }
  if (k === 'm') minimap.zoom();
  if (k === 'n') applyNight(!night);
  if (k === 'x') sound.toggleMute();
  if (k === 'h' && playing) hud.help(role);
  if (k === 'v') sound.toggleVoice();
  if (k === 't' && isAI(role)) speedUp = speedUp === 1 ? 2 : speedUp === 2 ? 4 : 1;
  if (k === 'escape' && playing) showMenu();
});

// drag with the mouse or a finger to look around inside the cockpit
let dragging = false;
renderer.domElement.addEventListener('pointerdown', e => { dragging = true; renderer.domElement.setPointerCapture(e.pointerId); });
addEventListener('pointerup', () => { dragging = false; });
renderer.domElement.addEventListener('pointermove', e => {
  if (!dragging || view === 'chase') return;
  lookYaw = clamp(lookYaw - e.movementX * 0.005, -1.8, 1.8);
  lookPitch = clamp(lookPitch - e.movementY * 0.005, -1, 1);
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const clock = new THREE.Clock();

function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);

  // fly the plane (the AI captain, or you)
  if (playing && !finished) {
    const steps = isAI(role) ? speedUp : 1;
    for (let i = 0; i < steps; i++) {
      if (isAI(role)) autopilot.update(plane);
      updateFlight(plane, dt);
    }
  }
  city.update(plane.position.x, plane.position.z);
  if (touch) touch.update();
  world.follow(plane.position);
  planeLights.update(clock.elapsedTime);

  // crash when the plane flies into a building
  if (playing && !finished && !state.crashed && city.hit(plane.position.x, plane.position.y, plane.position.z)) {
    state.crashed = true;
    state.speed = 0;
    state.message = 'CRASH: you hit a building. Press R to restart.';
  }

  // crash animation: explosion, fire and smoke, a tumbling fall, and a second blast on the ground
  if (state.crashed && !crashed) {
    crashed = true;
    falling = plane.position.y > GROUND_HEIGHT + 1;
    fallSpeed = 0;
    effects.start(plane);
  }
  if (!state.crashed && crashed) {
    crashed = false;
    falling = false;
    effects.clear();
  }
  if (falling) {
    fallSpeed += 25 * dt;
    plane.position.y = Math.max(GROUND_HEIGHT, plane.position.y - fallSpeed * dt);
    plane.rotation.z = Math.max(-1.1, plane.rotation.z - 0.9 * dt); // nose drops
    plane.rotation.x += 2 * dt;                                     // and it rolls
    if (plane.position.y <= GROUND_HEIGHT) { falling = false; effects.impact(); }
  }
  effects.update(dt);

  if (playing && !finished) gameFlow(dt);

  plane.updateMatrixWorld(true);

  // show or hide parts depending on the view
  const inCockpit = view === 'cockpit' || view === 'copilot';
  const inCabin = view === 'passenger' || view === 'window';
  const inside = inCockpit || inCabin;
  plane.userData.hull.visible = !inside;
  cockpit.group.visible = inCockpit;
  cabin.group.visible = inCabin;
  cockpit.setViewer(view);                      // hide the body of the pilot whose seat the camera is in
  if (inCockpit) displays.draw(state, plane, { route: isAI(role) });
  cockpit.update(state);
  attitude.style.display = inside || !playing ? 'none' : 'block';
  minimap.show(!inside && playing);
  if (!inside && playing) minimap.draw(state, plane, { route: isAI(role) }, performance.now());

  // sound
  sound.update(dt, {
    playing: playing && !finished,
    throttle: state.throttle, speed: state.speed, onGround: state.onGround, crashed: state.crashed,
    view: inCabin ? 'cabin' : inCockpit ? 'cockpit' : 'outside',
    stall: !state.onGround && state.speed < 36 - state.flaps * 0.2,
    gearWarn: !state.gear && !state.onGround && state.vy < -1 && plane.position.y - GROUND_HEIGHT < 200 && state.speed > 25
  });
  if (playing) {
    if (state.gear !== prevGear) sound.gearMove();
    if (state.flaps !== prevFlaps) sound.flapMove();
    if (state.landing && !prevLanding && !state.crashed) sound.touchdown(state.landing.rate);
    if (state.crashed && !prevCrashed) sound.crash();
    if (role === 'student' && lesson.index !== prevLessonIndex) { sound.chime(); setTimeout(() => sound.speak(lesson.current()), 500); }
    if (isAI(role) && autopilot.phase !== prevPhase) {
      if (role === 'passenger') sound.pa(PA[autopilot.phase]); else sound.speak(NARRATION[autopilot.phase]);
    }
  }
  prevGear = state.gear; prevFlaps = state.flaps; prevLanding = !!state.landing; prevCrashed = state.crashed;
  prevLessonIndex = lesson.index; prevPhase = autopilot.phase;

  const wantFov = inside ? 75 : 60;
  if (camera.fov !== wantFov) { camera.fov = wantFov; camera.updateProjectionMatrix(); }

  if (inside) {
    const seat = [0.15, CABIN_FLOOR + 1.1, 1.375]; // the window seat in the cabin
    const cam = {
      cockpit:   { eye: [2.7, 0.5, -0.6], aim: [30, -2.4, -0.6], shift: COCKPIT },
      copilot:   { eye: [2.7, 0.5, 0.6], aim: [3.0, 0.1, -0.6], shift: COCKPIT },
      passenger: { eye: seat, aim: [7, CABIN_FLOOR + 0.7, -1.0], shift: ZERO },
      window:    { eye: seat, aim: [0.15, CABIN_FLOOR + 0.75, 6], shift: ZERO }
    }[view];
    camera.up.set(0, 1, 0).applyQuaternion(plane.quaternion);
    camera.position.copy(plane.localToWorld(new THREE.Vector3(...cam.eye).add(cam.shift)));
    camera.lookAt(plane.localToWorld(new THREE.Vector3(...cam.aim).add(cam.shift)));
    camera.rotateY(lookYaw);
    camera.rotateX(lookPitch);
    if (inCabin) { // the cabin rumbles on the runway and trembles in the air
      const rumble = state.onGround ? Math.min(state.speed / 40, 1) * 0.02 : 0.004;
      camera.position.x += (Math.random() - 0.5) * rumble;
      camera.position.y += (Math.random() - 0.5) * rumble;
    }
  } else {
    camera.up.set(0, 1, 0);
    camera.position.set(
      plane.position.x - 65 * Math.cos(state.yaw),
      plane.position.y + 15,
      plane.position.z + 65 * Math.sin(state.yaw)
    );
    camera.lookAt(plane.position);
  }

  // shake the camera when something explodes
  const shake = effects.shake();
  if (shake > 0) {
    camera.position.x += (Math.random() - 0.5) * 4 * shake;
    camera.position.y += (Math.random() - 0.5) * 4 * shake;
    camera.position.z += (Math.random() - 0.5) * 4 * shake;
  }

  // text on the screen
  const heading = (((90 - state.yaw * 180 / Math.PI) % 360) + 360) % 360;
  let line = '', sticky = false;
  if (playing) {
    if (state.message) line = state.message;
    else if (role === 'copilot') line = 'Captain: ' + (NARRATION[autopilot.phase] || '');
    else if (role === 'passenger') line = 'Captain: ' + (PA[autopilot.phase] || '');
    else if (role === 'student' && isTouch) { line = `Lesson ${lesson.index + 1}/${lesson.total}: ${lesson.current()}`; sticky = true; }
    else if (role !== 'student' && state.speed === 0 && state.throttle === 0) line = isTouch ? 'Slide the POWER bar up, then slide the stick down to take off' : 'Hold W to add power, then press the Down arrow to take off';
  }
  hud.toast(line, sticky);
  hud.update({ show: playing, hdg: Math.round(heading) % 360, thr: Math.round(state.throttle * 100), gear: state.gear, flaps: state.flaps, speedUp: isAI(role) ? speedUp : 0 });

  const dxr = -800 - plane.position.x, dzr = -plane.position.z; // the runway, where we want to land
  drawAttitude(state, {
    alt: (plane.position.y - GROUND_HEIGHT) * 3.281,
    bearing: wrapAngle(Math.atan2(-dzr, dxr) - state.yaw),
    dist: Math.hypot(dxr, dzr),
    hdg: Math.round(heading) % 360,
    ap: isAI(role)
  });

  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
showMenu();
loop();