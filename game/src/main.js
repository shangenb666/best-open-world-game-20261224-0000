// FOLDCOAST game loop and input. Walk or ride the post trike across a paper
// coast, fold seams to move the shortcut, deliver 12 parcels against par.
'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW.w * dpr; canvas.height = VIEW.h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', fitCanvas); fitCanvas();

const S = {
  p: { x: 1180, y: 620 }, face: 1, moving: false, riding: true,
  time: 0, elapsed: 0, dayT: 0.32, stamina: 1,
  task: 0, carrying: false, taskTime: 0, done: 0, stamps: 0,
  cranes: 0, folds: 0, openSeam: -1, pin: null,
  mapOpen: false, title: true, won: false, lantern: false,
  toast: '', toastT: 0, foldAnim: 0, foldLabel: '', nearTask: false,
  target() {
    const d = DELIVERIES[this.task % DELIVERIES.length];
    return LANDMARKS[this.carrying ? d.to : d.from];
  },
  camera() {
    return {
      x: clamp(this.p.x - VIEW.w / 2, 0, WORLD.w - VIEW.w),
      y: clamp(this.p.y - VIEW.h / 2, 0, WORLD.h - VIEW.h),
    };
  },
  clockLabel() {
    const h = Math.floor(this.dayT * 24), m = Math.floor((this.dayT * 24 - h) * 60);
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  },
  duskAmount() { // 0 at noon, 1 deep at night
    const h = this.dayT * 24;
    return clamp((Math.abs(h - 13) - 4.5) / 5, 0, 1);
  },
  say(msg) { this.toast = msg; this.toastT = 3.4; statusEl.textContent = msg; },
};

const keys = new Set();
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (e.repeat) return;
  keys.add(k); Sound.unlock();
  if (S.title || S.won) { if (k === 'enter' || k === ' ') startRound(); return; }
  if (k === 'm') S.mapOpen = !S.mapOpen;
  else if (k === 'escape') S.mapOpen = false;
  else if (k === 'e') interact();
  else if (k === 'f') fold();
  else if (k === 'b') ringBell();
  else if (k === 'l') { S.lantern = !S.lantern; S.say(S.lantern ? 'Lantern lit — cranes glint across the coast' : 'Lantern out'); }
  else if (k === 'r') rowboat();
  else if (k === 'n') S.say(Sound.toggleMute() ? 'Sound off' : 'Sound on');
});
window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointerdown', e => {
  Sound.unlock();
  if (S.title || S.won) { startRound(); return; }
  const rect = canvas.getBoundingClientRect();
  const mx = (e.clientX - rect.left) / rect.width * VIEW.w;
  const my = (e.clientY - rect.top) / rect.height * VIEW.h;
  if (S.mapOpen) {
    S.pin = { x: clamp((mx - 150) / 980 * WORLD.w, 40, WORLD.w - 40),
              y: clamp((my - 76) / 570 * WORLD.h, 40, WORLD.h - 40) };
    S.say('Route pin dropped on the map');
  } else {
    const cam = S.camera();
    S.pin = { x: clamp(mx + cam.x, 40, WORLD.w - 40), y: clamp(my + cam.y, 40, WORLD.h - 40) };
    S.say(`Route pin: ${fmtM(dist(S.p.x, S.p.y, S.pin.x, S.pin.y))} away`);
  }
});

function startRound() {
  S.title = false; S.won = false;
  S.p = { x: 1180, y: 620 }; S.riding = true; S.face = 1;
  S.task = 0; S.carrying = false; S.taskTime = 0; S.done = 0; S.stamps = 0;
  S.cranes = 0; S.folds = 0; S.openSeam = -1; S.elapsed = 0; S.pin = null;
  CRANES.forEach(c => c.got = false);
  S.say('First parcel waits at Harbor of Bells — fold the Crane crease, or ride');
}
function interact() {
  const t = S.target();
  if (dist(S.p.x, S.p.y, t.x, t.y) <= TASK_REACH) {
    const d = DELIVERIES[S.task % DELIVERIES.length];
    if (!S.carrying) {
      S.carrying = true; S.taskTime = 0; Sound.pickup();
      S.say(`Picked up ${d.parcel} — deliver to ${LANDMARKS[d.to].name}, par ${fmtT(d.par)}`);
    } else {
      const gold = S.taskTime <= d.par;
      S.stamps += gold ? 2 : 1; S.done++; S.carrying = false; Sound.deliver(gold);
      if (S.done >= 12) { S.won = true; S.say('The round is done'); return; }
      S.task++;
      const next = DELIVERIES[S.task % DELIVERIES.length];
      S.say(`${gold ? 'Gold stamp! ' : 'Delivered. '}Next: ${next.parcel} at ${LANDMARKS[next.from].name}`);
    }
    return;
  }
  S.riding = !S.riding;
  S.say(S.riding ? 'On the post trike — twice walking speed' : 'On foot — Shift to kite-sprint');
}
function fold() {
  const near = nearestSeamEnd(S.p.x, S.p.y);
  if (!near) { S.say('No crease post in reach — seams are the ringed triangles'); return; }
  const far = near.seam[near.end === 'a' ? 'b' : 'a'];
  const wasOpen = S.openSeam;
  S.openSeam = near.seam.id; S.folds++;
  S.p.x = far.x + 56; S.p.y = far.y + 30;
  S.foldAnim = 1;
  S.foldLabel = `FOLD! ${near.seam[near.end].name} → ${far.name}`;
  Sound.fold(); if (wasOpen >= 0 && wasOpen !== near.seam.id) setTimeout(() => Sound.unfold(), 260);
  const t = S.target();
  S.say(`${far.name}. ★ ${t.name} is now ${fmtM(dist(S.p.x, S.p.y, t.x, t.y))} away` +
    (wasOpen >= 0 && wasOpen !== near.seam.id ? ' — the last fold unfolded' : ''));
}
function ringBell() {
  Sound.bell();
  let waved = 0;
  for (const n of NPCS) if (dist(n.x, n.y, S.p.x, S.p.y) < 520) { n.wave = 2.2; waved++; }
  for (const f of FOXES) if (dist(f.x, f.y, S.p.x, S.p.y) < 460) f.flee = 3;
  S.say(`The harbor bell rings — ${waved} neighbour${waved === 1 ? '' : 's'} wave, foxes scatter`);
}
function rowboat() {
  if (riverDist(S.p.x, S.p.y) > 150) { S.say('The rowboat needs the river — stand on its bank'); return; }
  // cross to the far bank: step across the river line
  const step = S.p.x < 1980 ? 190 : -190;
  S.p.x = clamp(S.p.x + step, 60, WORLD.w - 60);
  Sound.splash(); S.say('Rowed across the river — no bridge, no fold');
}

function step(dt) {
  S.time += dt;
  if (S.toastT > 0) { S.toastT -= dt; if (S.toastT <= 0) S.toast = ''; }
  if (S.foldAnim > 0) S.foldAnim = Math.max(0, S.foldAnim - dt / 0.9);
  if (S.title || S.won) return;
  S.elapsed += dt; S.dayT = (S.dayT + dt / 300) % 1; // a coast day in 5 minutes
  if (S.carrying) S.taskTime += dt;

  let dx = 0, dy = 0;
  if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
  if (keys.has('d') || keys.has('arrowright')) dx += 1;
  if (keys.has('w') || keys.has('arrowup')) dy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) dy += 1;
  const len = Math.hypot(dx, dy);
  S.moving = len > 0 && !S.mapOpen;
  if (S.moving) {
    dx /= len; dy /= len;
    if (dx) S.face = dx > 0 ? 1 : -1;
    let speed = S.riding ? TRIKE_SPEED : WALK_SPEED;
    const sprint = !S.riding && (keys.has('shift')) && S.stamina > 0.02;
    if (sprint) { speed *= SPRINT_MULT; S.stamina = Math.max(0, S.stamina - dt * 0.32); }
    else S.stamina = Math.min(1, S.stamina + dt * 0.16);
    if (inThorns(S.p.x, S.p.y)) { speed *= 0.45; if (Math.random() < dt * 2) Sound.thorn(); }
    const nx = S.p.x + dx * speed * dt, ny = S.p.y + dy * speed * dt;
    if (!blocked(nx, S.p.y)) S.p.x = nx;
    if (!blocked(S.p.x, ny)) S.p.y = ny;
  } else S.stamina = Math.min(1, S.stamina + dt * 0.16);

  const t = S.target();
  S.nearTask = dist(S.p.x, S.p.y, t.x, t.y) <= TASK_REACH + 40;
  for (const c of CRANES) if (!c.got && dist(c.x, c.y, S.p.x, S.p.y) < 46) {
    c.got = true; S.cranes++; Sound.crane();
    S.say(`Paper crane ${S.cranes} of 64${S.cranes === 64 ? ' — the whole flock!' : ''}`);
  }
  if (S.pin && dist(S.pin.x, S.pin.y, S.p.x, S.p.y) < 44) { S.pin = null; S.say('Route pin reached'); }

  for (const n of NPCS) {
    if (n.wave > 0) n.wave -= dt;
    n.wait -= dt;
    if (n.wait <= 0) {
      const home = LANDMARKS[(NPCS.indexOf(n) * 7) % LANDMARKS.length];
      n.tx = clamp(home.x + (Math.random() - 0.5) * 520, 60, WORLD.w - 60);
      n.ty = clamp(home.y + (Math.random() - 0.5) * 420, 60, WORLD.h - 60);
      n.wait = 3 + Math.random() * 5;
    }
    const d = dist(n.x, n.y, n.tx, n.ty);
    if (d > 8) { n.x += (n.tx - n.x) / d * 62 * dt; n.y += (n.ty - n.y) / d * 62 * dt; }
  }
  for (const f of FOXES) {
    let tx, ty, sp = 55;
    if (f.flee > 0) { f.flee -= dt; tx = f.x + (f.x - S.p.x); ty = f.y + (f.y - S.p.y); sp = 240; }
    else if (S.carrying && dist(f.x, f.y, S.p.x, S.p.y) < 430) { tx = S.p.x; ty = S.p.y; sp = 128; }
    else { tx = f.x + Math.sin(S.time * 0.4 + f.phase) * 90; ty = f.y + Math.cos(S.time * 0.33 + f.phase) * 90; }
    const d = Math.max(1, dist(f.x, f.y, tx, ty));
    f.vx = (tx - f.x) / d * sp; f.vy = (ty - f.y) / d * sp;
    const nx = clamp(f.x + f.vx * dt, 50, WORLD.w - 50), ny = clamp(f.y + f.vy * dt, 50, WORLD.h - 50);
    if (!blocked(nx, ny)) { f.x = nx; f.y = ny; }
    if (S.carrying && dist(f.x, f.y, S.p.x, S.p.y) < 40 && f.flee <= 0) {
      f.flee = 2.5; S.taskTime += 8;
      S.say('A fox snatched at the parcel — 8 s lost. Ring the bell (B)!');
    }
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  step(S.frozen ? 0 : dt); // screenshot scenes hold their staged moment
  drawWorld(ctx, S);
  requestAnimationFrame(frame);
}

// Screenshot scenes (?shot=cover|fold|map|harbor): real states of the real
// game, staged deterministically so screenshots are true renders.
function stageShot(name) {
  S.title = false; S.won = false; S.mapOpen = false; S.foldAnim = 0;
  S.frozen = true; S.time = 2.2; S.toast = ''; S.toastT = 0;
  CRANES.forEach((c, i) => c.got = i % 3 === 0);
  if (name === 'cover') {
    S.p = { x: 1140, y: 530 }; S.riding = true; S.face = 1;
    S.task = 3; S.carrying = true; S.done = 3; S.stamps = 5; S.cranes = 21; S.folds = 4;
    S.openSeam = 0; S.taskTime = 74; S.dayT = 0.36; S.elapsed = 486;
  } else if (name === 'fold') {
    S.p = { x: 880, y: 2330 }; S.riding = false; S.face = 1;
    S.task = 0; S.carrying = true; S.done = 0; S.stamps = 0; S.cranes = 9; S.folds = 1;
    S.openSeam = 0; S.taskTime = 38; S.dayT = 0.42;
    S.foldAnim = 0.55; S.foldLabel = 'FOLD! Harbor crease → Crane crease';
  } else if (name === 'map') {
    S.p = { x: 1430, y: 1290 }; S.riding = true; S.face = 1;
    S.task = 5; S.carrying = true; S.done = 5; S.stamps = 9; S.cranes = 34; S.folds = 7;
    S.openSeam = 5; S.taskTime = 96; S.dayT = 0.5; S.mapOpen = true;
    S.pin = { x: 2540, y: 1440 };
  } else if (name === 'harbor') {
    S.p = { x: 700, y: 2220 }; S.riding = false; S.face = 1; S.lantern = true;
    S.task = 9; S.carrying = true; S.done = 9; S.stamps = 15; S.cranes = 47; S.folds = 11;
    S.openSeam = 6; S.taskTime = 121; S.dayT = 0.8; S.elapsed = 1510;
  }
  S.nearTask = dist(S.p.x, S.p.y, S.target().x, S.target().y) <= TASK_REACH + 40;
}
const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);
requestAnimationFrame(frame);
