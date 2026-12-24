// FOLDCOAST renderer: paper-map terrain, giant landmarks, HUD with the task,
// minimap, quantified fold decision cards and the content-count bar.
'use strict';

const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
const INK = '#21303e', PAPER = 'rgba(255,250,238,0.94)', ACCENT = '#d9534f', TEAL = '#177e70';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function panel(ctx, x, y, w, h, fill = PAPER) {
  ctx.save(); ctx.shadowColor = 'rgba(20,40,50,0.35)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
  rr(ctx, x, y, w, h, 12); ctx.fillStyle = fill; ctx.fill(); ctx.restore();
  rr(ctx, x, y, w, h, 12); ctx.strokeStyle = 'rgba(33,48,62,0.25)'; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, s, x, y, size, color = INK, weight = 600, align = 'left') {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = align;
  ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
}
const fmtM = px => px >= 1000 ? (px / 1000).toFixed(2) + ' km' : Math.round(px) + ' m';
const fmtT = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

function drawTerrain(ctx, cam) {
  const cw = WORLD.w / 4, ch = WORLD.h / 3;
  for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) {
    const r = REGIONS[row * 4 + col];
    const x = col * cw - cam.x, y = row * ch - cam.y;
    if (x + cw < 0 || y + ch < 0 || x > VIEW.w || y > VIEW.h) continue;
    const g = ctx.createLinearGradient(x, y, x + cw, y + ch);
    g.addColorStop(0, r.c); g.addColorStop(1, r.c2);
    ctx.fillStyle = g; ctx.fillRect(x, y, cw + 1, ch + 1);
  }
  // paper creases between regions
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([10, 8]);
  for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(i * cw - cam.x, -cam.y); ctx.lineTo(i * cw - cam.x, WORLD.h - cam.y); ctx.stroke(); }
  for (let i = 1; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-cam.x, i * ch - cam.y); ctx.lineTo(WORLD.w - cam.x, i * ch - cam.y); ctx.stroke(); }
  ctx.setLineDash([]);
  for (const p of PATCHES) {
    const x = p.x - cam.x, y = p.y - cam.y;
    if (x < -p.r || y < -p.r || x > VIEW.w + p.r || y > VIEW.h + p.r) continue;
    ctx.fillStyle = `rgba(255,255,255,${p.a})`;
    ctx.beginPath(); ctx.ellipse(x, y, p.r, p.r * 0.55, 0.4, 0, 6.29); ctx.fill();
  }
  // south sea + beach
  const seaY = WORLD.h - 130 - cam.y;
  if (seaY < VIEW.h) {
    ctx.fillStyle = '#f7e3ae'; ctx.fillRect(0, seaY, VIEW.w, 26);
    const g = ctx.createLinearGradient(0, seaY + 26, 0, VIEW.h);
    g.addColorStop(0, '#57b6d9'); g.addColorStop(1, '#2b7fb8');
    ctx.fillStyle = g; ctx.fillRect(0, seaY + 26, VIEW.w, VIEW.h - seaY);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const y = seaY + 44 + i * 26, off = Math.sin(i * 2.1) * 30;
      ctx.beginPath();
      for (let x = -20; x < VIEW.w + 20; x += 46) ctx.arc(x + off, y, 16, 3.4, 6.0);
      ctx.stroke();
    }
  }
  // river
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [w, c] of [[86, '#8fd0e8'], [64, '#57b6d9'], [30, '#8fd8f2']]) {
    ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath();
    RIVER.forEach(([x, y], i) => i ? ctx.lineTo(x - cam.x, y - cam.y) : ctx.moveTo(x - cam.x, y - cam.y));
    ctx.stroke();
  }
  for (const b of BRIDGES) {
    const x = b.x - cam.x, y = b.y - cam.y;
    ctx.fillStyle = '#a97c50'; rr(ctx, x - 78, y - 26, 156, 52, 8); ctx.fill();
    ctx.strokeStyle = '#7d5836'; ctx.lineWidth = 3;
    for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(x + i * 22, y - 26); ctx.lineTo(x + i * 22, y + 26); ctx.stroke(); }
  }
  // roads
  for (const [w, c, dash] of [[30, '#e8d3a2', []], [30, 'rgba(160,120,70,0.35)', []], [3, '#fff6dd', [16, 14]]]) {
    ctx.strokeStyle = c; ctx.lineWidth = w === 3 ? 3 : w; ctx.setLineDash(dash);
    for (const [a, b] of ROADS) {
      const A = LANDMARKS[a], B = LANDMARKS[b];
      const mx = (A.x + B.x) / 2 + Math.sin(a * 7 + b) * 60, my = (A.y + B.y) / 2 + Math.cos(b * 5 + a) * 60;
      ctx.beginPath(); ctx.moveTo(A.x - cam.x, A.y - cam.y);
      ctx.quadraticCurveTo(mx - cam.x, my - cam.y, B.x - cam.x, B.y - cam.y); ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  for (const f of FLOWERS) {
    const x = f.x - cam.x, y = f.y - cam.y;
    if (x < 0 || y < 0 || x > VIEW.w || y > VIEW.h) continue;
    ctx.fillStyle = f.c; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 6.29); ctx.fill();
  }
  for (const t of THORNS) {
    const x = t.x - cam.x, y = t.y - cam.y;
    if (x < -t.r || y < -t.r || x > VIEW.w + t.r || y > VIEW.h + t.r) continue;
    ctx.fillStyle = 'rgba(90,60,110,0.35)';
    ctx.beginPath(); ctx.ellipse(x, y, t.r, t.r * 0.7, 0.3, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#5a3c6e'; ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4, d = t.r * (0.3 + (i % 5) / 7);
      const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.7;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 5, py - 13); ctx.lineTo(px + 10, py); ctx.stroke();
    }
  }
}

function drawTree(ctx, x, y, s, pine, hue) {
  ctx.fillStyle = 'rgba(30,60,40,0.25)';
  ctx.beginPath(); ctx.ellipse(x + 8 * s, y + 6 * s, 20 * s, 8 * s, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#7d5836'; ctx.fillRect(x - 3 * s, y - 6 * s, 6 * s, 14 * s);
  if (pine) {
    ctx.fillStyle = hue < 0.5 ? '#2e7d5b' : '#3a9e6e';
    for (let i = 0; i < 3; i++) {
      const w = (30 - i * 7) * s, yy = y - 8 * s - i * 17 * s;
      ctx.beginPath(); ctx.moveTo(x - w / 2, yy); ctx.lineTo(x + w / 2, yy); ctx.lineTo(x, yy - 26 * s); ctx.closePath(); ctx.fill();
    }
  } else {
    const cols = ['#57a773', '#7bc47f', '#e8a3b8', '#f2b879'];
    ctx.fillStyle = cols[Math.floor(hue * 4) % 4];
    for (const [dx, dy, r] of [[-11, -14, 15], [11, -14, 15], [0, -26, 18], [0, -10, 16]]) {
      ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r * s, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(x - 6 * s, y - 28 * s, 8 * s, 0, 6.29); ctx.fill();
  }
}
function drawHouse(ctx, x, y, s, roof) {
  ctx.fillStyle = 'rgba(30,50,60,0.25)';
  ctx.beginPath(); ctx.ellipse(x + 6, y + 16 * s, 30 * s, 9 * s, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#fff6e6'; rr(ctx, x - 24 * s, y - 14 * s, 48 * s, 32 * s, 4); ctx.fill();
  ctx.fillStyle = roof;
  ctx.beginPath(); ctx.moveTo(x - 30 * s, y - 12 * s); ctx.lineTo(x, y - 38 * s); ctx.lineTo(x + 30 * s, y - 12 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd166'; ctx.fillRect(x - 15 * s, y - 4 * s, 9 * s, 9 * s); ctx.fillRect(x + 7 * s, y - 4 * s, 9 * s, 9 * s);
  ctx.fillStyle = '#7d5836'; ctx.fillRect(x - 4 * s, y + 2 * s, 9 * s, 16 * s);
}

// The giant Paper Crane: origami silhouette, big enough to navigate by.
function drawCrane(ctx, x, y, t) {
  const flap = Math.sin(t * 0.7) * 14;
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(30,60,70,0.28)';
  ctx.beginPath(); ctx.ellipse(30, 118, 230, 34, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#8a6d4f'; rr(ctx, -46, 82, 92, 34, 8); ctx.fill();
  ctx.fillStyle = '#a97c50'; rr(ctx, -62, 108, 124, 16, 6); ctx.fill();
  const facet = (pts, c) => { ctx.fillStyle = c; ctx.beginPath(); pts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(90,120,150,0.55)'; ctx.lineWidth = 2.5; ctx.stroke(); };
  facet([[-8, 30], [-258, -96 - flap], [-120, 44]], '#f4f7fb');            // left wing
  facet([[-8, 30], [-258, -96 - flap], [-96, -18]], '#dbe7f2');
  facet([[14, 26], [268, -118 - flap], [128, 40]], '#ffffff');             // right wing
  facet([[14, 26], [268, -118 - flap], [104, -26]], '#e8eff7');
  facet([[-58, 58], [66, 58], [10, -34]], '#fdfdff');                      // body
  facet([[10, -34], [66, 58], [30, 62]], '#d5e2ef');
  facet([[10, -34], [86, -128], [112, -104], [34, -8]], '#ffffff');        // neck
  facet([[86, -128], [168, -108], [112, -104]], '#f2b879');                // beak
  facet([[-58, 58], [-196, -6], [-44, 22]], '#e8eff7');                    // tail
  ctx.fillStyle = ACCENT; ctx.beginPath(); ctx.arc(96, -116, 9, 0, 6.29); ctx.fill();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(98, -116, 3.4, 0, 6.29); ctx.fill();
  ctx.restore();
}

function drawLandmark(ctx, l, cam, t, isTarget) {
  const x = l.x - cam.x, y = l.y - cam.y;
  if (x < -320 || y < -320 || x > VIEW.w + 320 || y > VIEW.h + 320) return;
  if (l.kind === 'crane') { drawCrane(ctx, x, y, t); }
  else {
    ctx.fillStyle = 'rgba(30,50,60,0.25)';
    ctx.beginPath(); ctx.ellipse(x + 8, y + 30, 52, 14, 0, 0, 6.29); ctx.fill();
    const wall = '#fff6e6', roof = '#c65d4e';
    const box = (dx, dy, w, h, c) => { ctx.fillStyle = c; rr(ctx, x + dx, y + dy, w, h, 5); ctx.fill(); };
    const tri = (dx, dy, w, h, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x + dx - w / 2, y + dy); ctx.lineTo(x + dx, y + dy - h); ctx.lineTo(x + dx + w / 2, y + dy); ctx.closePath(); ctx.fill(); };
    switch (l.kind) {
      case 'lighthouse': case 'tower': case 'bell':
        box(-17, -86, 34, 116, wall); box(-17, -66, 34, 16, ACCENT); box(-17, -34, 34, 16, ACCENT);
        tri(0, -86, 52, 34, INK); ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(x, y - 76, 8, 0, 6.29); ctx.fill(); break;
      case 'mill':
        box(-26, -46, 52, 76, wall); tri(0, -46, 66, 30, roof);
        ctx.strokeStyle = '#7d5836'; ctx.lineWidth = 6; ctx.lineCap = 'round';
        for (let i = 0; i < 4; i++) { const a = t * 0.5 + i * 1.57; ctx.beginPath(); ctx.moveTo(x, y - 52); ctx.lineTo(x + Math.cos(a) * 52, y - 52 + Math.sin(a) * 52); ctx.stroke(); } break;
      case 'harbor': case 'ferry': case 'tram':
        box(-52, -30, 104, 52, wall); tri(0, -30, 122, 36, TEAL);
        ctx.fillStyle = '#7d5836'; for (let i = -2; i <= 2; i++) ctx.fillRect(x + i * 20 - 3, y + 22, 6, 26);
        ctx.fillStyle = '#ffd166'; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(x + i * 20, y - 44, 5, 0, 6.29); ctx.fill(); } break;
      case 'market': case 'press': case 'barn': case 'apiary':
        box(-46, -26, 92, 52, wall); tri(0, -26, 112, 40, l.kind === 'market' ? '#7a5fc0' : roof);
        ctx.fillStyle = '#ffd166'; for (let i = -3; i <= 3; i++) ctx.fillRect(x + i * 13 - 4, y + 2, 8, 12); break;
      case 'arch': case 'bridge':
        ctx.strokeStyle = '#a97c50'; ctx.lineWidth = 13;
        ctx.beginPath(); ctx.arc(x, y + 26, 52, 3.14, 6.29); ctx.stroke();
        ctx.fillStyle = '#7d5836'; ctx.fillRect(x - 58, y + 18, 12, 26); ctx.fillRect(x + 46, y + 18, 12, 26); break;
      case 'oak': case 'reeds': case 'orchard':
        drawTree(ctx, x, y + 16, 2.6, false, l.kind === 'orchard' ? 0.55 : 0.1);
        drawTree(ctx, x - 62, y + 26, 1.5, false, 0.3); drawTree(ctx, x + 62, y + 26, 1.5, false, 0.8); break;
      case 'turtle':
        ctx.fillStyle = '#3f9e8a'; ctx.beginPath(); ctx.ellipse(x, y, 74, 46, 0, 0, 6.29); ctx.fill();
        ctx.fillStyle = '#2e7d6b'; ctx.beginPath(); ctx.ellipse(x, y - 6, 52, 32, 0, 0, 6.29); ctx.fill();
        ctx.fillStyle = '#7fc7a8'; ctx.beginPath(); ctx.arc(x + 80, y - 4, 17, 0, 6.29); ctx.fill();
        ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x + 86, y - 9, 3, 0, 6.29); ctx.fill(); break;
      case 'dune':
        ctx.fillStyle = '#f7e3ae'; ctx.beginPath(); ctx.ellipse(x, y + 18, 96, 44, 0, 3.14, 6.29); ctx.fill();
        ctx.strokeStyle = '#d9b96a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x - 96, y + 18); ctx.quadraticCurveTo(x, y - 66, x + 96, y + 18); ctx.stroke(); break;
      default: // post, clock, chapel, terrace, kiln
        box(-34, -58, 68, 88, wall); tri(0, -58, 84, 38, l.kind === 'chapel' ? '#7a5fc0' : roof);
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y - 34, 15, 0, 6.29); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x, y - 34); ctx.lineTo(x, y - 45); ctx.moveTo(x, y - 34); ctx.lineTo(x + 8, y - 30); ctx.stroke();
        ctx.fillStyle = '#7d5836'; ctx.fillRect(x - 8, y + 2, 16, 28);
    }
  }
  // name plate
  ctx.font = `700 15px ${FONT}`;
  const w = ctx.measureText(l.name).width + 22, ly = y + (l.kind === 'crane' ? 150 : 58);
  panel(ctx, x - w / 2, ly - 14, w, 28, isTarget ? 'rgba(255,209,102,0.96)' : 'rgba(255,250,238,0.88)');
  text(ctx, (isTarget ? '★ ' : '') + l.name, x, ly + 1, 15, INK, 700, 'center');
  if (isTarget) {
    const bob = Math.sin(t * 3) * 6;
    ctx.fillStyle = ACCENT;
    ctx.beginPath(); ctx.moveTo(x - 13, ly - 128 + bob); ctx.lineTo(x + 13, ly - 128 + bob); ctx.lineTo(x, ly - 104 + bob); ctx.closePath(); ctx.fill();
  }
}

function drawSeamPost(ctx, x, y, name, open, t) {
  const pulse = 1 + Math.sin(t * 3) * 0.08;
  ctx.save(); ctx.translate(x, y); ctx.scale(pulse, pulse);
  ctx.strokeStyle = open ? ACCENT : TEAL; ctx.lineWidth = 4; ctx.setLineDash([7, 6]);
  ctx.beginPath(); ctx.arc(0, 0, 34, 0, 6.29); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = open ? ACCENT : TEAL;
  ctx.beginPath(); ctx.moveTo(-16, 14); ctx.lineTo(0, -20); ctx.lineTo(16, 14); ctx.lineTo(0, 4); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.font = `700 13px ${FONT}`;
  const w = ctx.measureText(name).width + 18;
  panel(ctx, x - w / 2, y + 40, w, 24, open ? 'rgba(255,209,102,0.95)' : 'rgba(255,250,238,0.85)');
  text(ctx, (open ? 'OPEN · ' : '') + name, x, y + 53, 13, INK, 700, 'center');
}

function drawPerson(ctx, x, y, c, face, walk, scale = 1, wave = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(30,50,60,0.3)';
  ctx.beginPath(); ctx.ellipse(3, 22, 17, 6, 0, 0, 6.29); ctx.fill();
  const step = Math.sin(walk) * 7;
  ctx.strokeStyle = '#33475b'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(-6 + step, 21); ctx.moveTo(0, 6); ctx.lineTo(6 - step, 21); ctx.stroke();
  ctx.fillStyle = c; rr(ctx, -11, -16, 22, 25, 8); ctx.fill();
  ctx.strokeStyle = c; ctx.lineWidth = 6;
  const armY = wave > 0 ? -26 : -2 + Math.sin(walk) * 4;
  ctx.beginPath(); ctx.moveTo(-10, -10); ctx.lineTo(-17, armY); ctx.moveTo(10, -10); ctx.lineTo(17, wave > 0 ? -26 : -2 - Math.sin(walk) * 4); ctx.stroke();
  ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(0, -26, 11, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#33475b'; ctx.beginPath(); ctx.arc(0, -30, 11, 3.3, 6.1); ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(face * 4 - 3, -25, 1.8, 0, 6.29); ctx.arc(face * 4 + 4, -25, 1.8, 0, 6.29); ctx.fill();
  ctx.restore();
}
function drawTrike(ctx, x, y, face, t, parcels) {
  ctx.save(); ctx.translate(x, y); ctx.scale(face, 1);
  ctx.fillStyle = 'rgba(30,50,60,0.3)';
  ctx.beginPath(); ctx.ellipse(2, 26, 46, 10, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (const wx of [-30, 30]) {
    ctx.beginPath(); ctx.arc(wx, 18, 13, 0, 6.29); ctx.stroke();
    for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1; ctx.beginPath(); ctx.moveTo(wx, 18); ctx.lineTo(wx + Math.cos(a) * 12, 18 + Math.sin(a) * 12); ctx.stroke(); }
  }
  ctx.strokeStyle = ACCENT; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-30, 18); ctx.lineTo(-4, -6); ctx.lineTo(28, 18); ctx.lineTo(2, 18); ctx.lineTo(-4, -6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(28, 18); ctx.lineTo(36, -16); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(28, -18); ctx.lineTo(44, -18); ctx.stroke();
  // parcel crate behind the saddle
  ctx.fillStyle = '#a97c50'; rr(ctx, -52, -16, 34, 30, 4); ctx.fill();
  ctx.strokeStyle = '#7d5836'; ctx.lineWidth = 3; ctx.strokeRect(-52, -16, 34, 30);
  if (parcels) { ctx.fillStyle = '#fff6e6'; rr(ctx, -47, -28, 24, 16, 3); ctx.fill(); ctx.fillStyle = ACCENT; ctx.fillRect(-37, -28, 4, 16); }
  ctx.restore();
}
function drawFox(ctx, x, y, face, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(face, 1);
  ctx.fillStyle = 'rgba(30,50,60,0.25)';
  ctx.beginPath(); ctx.ellipse(2, 14, 26, 7, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#e8833a';
  ctx.beginPath(); ctx.ellipse(0, 0, 24, 13, 0, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-20, -4); ctx.quadraticCurveTo(-44, -16 + Math.sin(t * 5) * 4, -40, 6); ctx.quadraticCurveTo(-28, 8, -18, 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-40, 2, 7, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#e8833a'; ctx.beginPath(); ctx.arc(24, -8, 11, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.moveTo(16, -16); ctx.lineTo(19, -28); ctx.lineTo(24, -17); ctx.moveTo(26, -17); ctx.lineTo(32, -27); ctx.lineTo(34, -15); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(31, -4, 7, 5, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(27, -10, 2, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#c9662a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  const s = Math.sin(t * 10) * 6;
  ctx.beginPath(); ctx.moveTo(-12, 10); ctx.lineTo(-12 + s, 20); ctx.moveTo(12, 10); ctx.lineTo(12 - s, 20); ctx.stroke();
  ctx.restore();
}
function drawCranePickup(ctx, x, y, t, glint) {
  const bob = Math.sin(t * 2.4) * 4;
  ctx.save(); ctx.translate(x, y + bob);
  if (glint) { ctx.fillStyle = 'rgba(255,209,102,0.4)'; ctx.beginPath(); ctx.arc(0, 0, 24, 0, 6.29); ctx.fill(); }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(-16, 6); ctx.lineTo(0, -10); ctx.lineTo(16, 6); ctx.lineTo(0, 2); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(12, -18); ctx.lineTo(6, -4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(33,48,62,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.restore();
}

// Route line: player -> (fold far end if that is shorter) -> target, dashed.
function routePoints(s) {
  const t = s.target(); if (!t) return [];
  const pts = [{ x: s.p.x, y: s.p.y }];
  let best = dist(s.p.x, s.p.y, t.x, t.y), via = null;
  for (const seam of SEAMS) for (const end of ['a', 'b']) {
    const d = foldedDistance(s.p.x, s.p.y, t.x, t.y, seam, end);
    if (d < best) { best = d; via = { seam, end }; }
  }
  if (via) {
    pts.push({ ...via.seam[via.end] });
    pts.push({ ...via.seam[via.end === 'a' ? 'b' : 'a'], fold: true });
  }
  pts.push({ x: t.x, y: t.y });
  return { pts, total: best, via };
}
function drawRoute(ctx, cam, s) {
  const r = routePoints(s); if (!r.pts.length) return r;
  ctx.strokeStyle = ACCENT; ctx.lineWidth = 5; ctx.setLineDash([14, 10]); ctx.lineCap = 'round';
  ctx.beginPath();
  r.pts.forEach((p, i) => i ? ctx.lineTo(p.x - cam.x, p.y - cam.y) : ctx.moveTo(p.x - cam.x, p.y - cam.y));
  ctx.stroke(); ctx.setLineDash([]);
  for (const p of r.pts.slice(1, -1)) {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x - cam.x, p.y - cam.y, 8, 0, 6.29); ctx.fill();
    ctx.strokeStyle = ACCENT; ctx.lineWidth = 3; ctx.stroke();
  }
  return r;
}

function drawMinimap(ctx, s, x, y, w, h, big) {
  panel(ctx, x - 6, y - 6, w + 12, h + 12, 'rgba(255,250,238,0.95)');
  const sx = w / WORLD.w, sy = h / WORLD.h;
  for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) {
    ctx.fillStyle = REGIONS[row * 4 + col].c;
    ctx.fillRect(x + col * WORLD.w / 4 * sx, y + row * WORLD.h / 3 * sy, WORLD.w / 4 * sx, WORLD.h / 3 * sy);
  }
  ctx.fillStyle = '#57b6d9'; ctx.fillRect(x, y + (WORLD.h - 104) * sy, w, 104 * sy);
  ctx.strokeStyle = '#57b6d9'; ctx.lineWidth = big ? 7 : 4; ctx.beginPath();
  RIVER.forEach(([px, py], i) => i ? ctx.lineTo(x + px * sx, y + py * sy) : ctx.moveTo(x + px * sx, y + py * sy));
  ctx.stroke();
  ctx.strokeStyle = 'rgba(160,120,70,0.8)'; ctx.lineWidth = big ? 3 : 2;
  for (const [a, b] of ROADS) {
    ctx.beginPath(); ctx.moveTo(x + LANDMARKS[a].x * sx, y + LANDMARKS[a].y * sy);
    ctx.lineTo(x + LANDMARKS[b].x * sx, y + LANDMARKS[b].y * sy); ctx.stroke();
  }
  // fold seams as crease pairs
  for (const seam of SEAMS) {
    const open = s.openSeam === seam.id;
    ctx.strokeStyle = open ? ACCENT : 'rgba(23,126,112,0.55)';
    ctx.lineWidth = open ? 3 : 1.6; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.moveTo(x + seam.a.x * sx, y + seam.a.y * sy); ctx.lineTo(x + seam.b.x * sx, y + seam.b.y * sy); ctx.stroke();
    ctx.setLineDash([]);
    for (const e of ['a', 'b']) {
      ctx.fillStyle = open ? ACCENT : TEAL;
      ctx.beginPath(); ctx.arc(x + seam[e].x * sx, y + seam[e].y * sy, big ? 6 : 4, 0, 6.29); ctx.fill();
    }
  }
  for (const l of LANDMARKS) {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + l.x * sx, y + l.y * sy, big ? 7 : 4.5, 0, 6.29); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
    if (big) text(ctx, l.name, x + l.x * sx, y + l.y * sy - 16, 14, INK, 700, 'center');
  }
  if (big) for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++)
    text(ctx, REGIONS[row * 4 + col].name.toUpperCase(), x + (col + 0.5) * WORLD.w / 4 * sx,
      y + (row + 0.5) * WORLD.h / 3 * sy + 34, 15, 'rgba(33,48,62,0.55)', 800, 'center');
  const r = routePoints(s);
  if (r.pts.length) {
    ctx.strokeStyle = ACCENT; ctx.lineWidth = big ? 5 : 3.5; ctx.setLineDash([9, 7]);
    ctx.beginPath();
    r.pts.forEach((p, i) => i ? ctx.lineTo(x + p.x * sx, y + p.y * sy) : ctx.moveTo(x + p.x * sx, y + p.y * sy));
    ctx.stroke(); ctx.setLineDash([]);
    const t = r.pts[r.pts.length - 1];
    text(ctx, '★', x + t.x * sx, y + t.y * sy, big ? 30 : 20, ACCENT, 900, 'center');
  }
  if (s.pin) text(ctx, '⚑', x + s.pin.x * sx, y + s.pin.y * sy, big ? 26 : 18, TEAL, 900, 'center');
  ctx.fillStyle = ACCENT; ctx.beginPath(); ctx.arc(x + s.p.x * sx, y + s.p.y * sy, big ? 9 : 6, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, 'YOU', x + s.p.x * sx, y + s.p.y * sy - (big ? 20 : 15), big ? 14 : 11, ACCENT, 900, 'center');
}

function drawHUD(ctx, s, route) {
  // mechanism banner
  panel(ctx, 215, 12, 850, 52, 'rgba(33,48,62,0.92)');
  text(ctx, 'FOLDCOAST — fold a seam, the far shore comes to you; the last fold unfolds',
    640, 30, 19, '#fff6e6', 800, 'center');
  text(ctx, 'WASD walk · E trike · F fold · Click route pin · M map · Shift kite-sprint · B bell · L lantern · R rowboat',
    640, 53, 14, '#ffd166', 600, 'center');
  // task card
  const d = DELIVERIES[s.task % DELIVERIES.length];
  const target = s.target(), from = LANDMARKS[d.from], to = LANDMARKS[d.to];
  panel(ctx, 14, 76, 330, 150);
  text(ctx, `DELIVERY ${s.done + 1} OF 12 · ${s.carrying ? 'CARRYING' : 'PICK UP'}`, 30, 98, 14, ACCENT, 900);
  ctx.font = `800 20px ${FONT}`;
  text(ctx, d.parcel, 30, 124, ctx.measureText(d.parcel).width > 300 ? 16.5 : 20, INK, 800);
  text(ctx, `${from.name}  →  ${to.name}`, 30, 150, 15, TEAL, 700);
  const direct = dist(s.p.x, s.p.y, target.x, target.y);
  text(ctx, `route ${fmtM(route.total)}${route.via ? ' via fold' : ''} · direct ${fmtM(direct)}`, 30, 176, 15, INK, 600);
  text(ctx, `par ${fmtT(d.par)} · clock ${fmtT(s.taskTime)} · stamps ${s.stamps}`, 30, 200, 15, INK, 600);
  // counters + region + clock
  panel(ctx, 14, 238, 330, 66);
  text(ctx, `◈ cranes ${s.cranes}/64   ⛏ folds ${s.folds}   ${s.riding ? '🚲 trike' : '🚶 on foot'}`, 30, 260, 16, INK, 800);
  text(ctx, `${regionAt(s.p.x, s.p.y).name} · ${s.clockLabel()}`, 30, 286, 14, TEAL, 700);
  ctx.fillStyle = '#e3d9c4'; rr(ctx, 238, 280, 92, 10, 5); ctx.fill();
  ctx.fillStyle = TEAL; rr(ctx, 238, 280, 92 * clamp(s.stamina, 0, 1), 10, 5); ctx.fill();
  drawMinimap(ctx, s, 976, 76, 282, 204, false);
  panel(ctx, 1047, 288, 140, 24);
  text(ctx, 'COAST MAP · M', 1117, 301, 13, INK, 900, 'center');
  // compass arrow to target
  const ang = Math.atan2(target.y - s.p.y, target.x - s.p.x);
  ctx.save(); ctx.translate(640, 92); ctx.rotate(ang);
  ctx.fillStyle = ACCENT;
  ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(-8, -10); ctx.lineTo(-2, 0); ctx.lineTo(-8, 10); ctx.closePath(); ctx.fill();
  ctx.restore();
  panel(ctx, 588, 104, 104, 26);
  text(ctx, `★ ${fmtM(route.total)}`, 640, 118, 15, INK, 900, 'center');
  if (s.toast) {
    ctx.font = `800 19px ${FONT}`;
    const w = ctx.measureText(s.toast).width + 44;
    panel(ctx, 640 - w / 2, 140, w, 42, 'rgba(255,209,102,0.97)');
    text(ctx, s.toast, 640, 162, 19, INK, 800, 'center');
  }
  drawDecisionCards(ctx, s, route);
  // content bar
  ctx.fillStyle = 'rgba(33,48,62,0.94)'; ctx.fillRect(0, VIEW.h - 34, VIEW.w, 34);
  text(ctx, '12 REGIONS · 24 NAMED LANDMARKS · 16 FOLD SEAMS · 64 HIDDEN CRANES · 12 DELIVERIES · 8 TOOLS · 18 NEIGHBOURS · 1 PAPER CRANE',
    640, VIEW.h - 17, 16, '#fff6e6', 800, 'center');
}

// Three quantified choices whenever a seam, the trike or a delivery is near.
function drawDecisionCards(ctx, s, route) {
  const near = nearestSeamEnd(s.p.x, s.p.y, 170);
  const target = s.target();
  const cards = [];
  if (near) {
    const far = near.seam[near.end === 'a' ? 'b' : 'a'];
    const folded = foldedDistance(s.p.x, s.p.y, target.x, target.y, near.seam, near.end);
    const direct = dist(s.p.x, s.p.y, target.x, target.y);
    const saved = direct - folded;
    cards.push({ key: 'F', title: `Fold ${near.seam[near.end].name}`, hot: true,
      lines: [`${target.name}: ${fmtM(direct)} → ${fmtM(folded)}`,
        saved >= 0 ? `saves ${fmtM(saved)} · ${Math.round(saved / direct * 100)}% shorter · unfolds last fold`
                   : `adds ${fmtM(-saved)} · wrong way round`] });
    cards.push({ key: 'E', title: s.riding ? 'Stay on the trike' : 'Ride the post trike',
      lines: [`${fmtM(direct)} direct at trike speed`,
        `trike runs ${(TRIKE_SPEED / WALK_SPEED).toFixed(1)}× walking · foxes can't keep up`] });
    cards.push({ key: 'M', title: 'Open the coast map',
      lines: [`16 seams · route ${fmtM(route.total)}`, `cranes ${s.cranes}/64 · stamps ${s.stamps}`] });
  } else if (s.nearTask) {
    cards.push({ key: 'E', title: s.carrying ? `Deliver to ${target.name}` : `Pick up ${DELIVERIES[s.task % 12].parcel}`, hot: true,
      lines: [`par ${fmtT(DELIVERIES[s.task % 12].par)} · clock ${fmtT(s.taskTime)}`, 'under par earns a gold stamp'] });
    cards.push({ key: 'F', title: 'Fold a seam instead', lines: ['nearest crease post is ringed', 'only one fold stays open'] });
    cards.push({ key: 'M', title: 'Plan on the map', lines: [`route ${fmtM(route.total)}`, 'click anywhere to pin a route'] });
  } else return;
  const w = 372, gap = 14, x0 = (VIEW.w - (w * 3 + gap * 2)) / 2, y = VIEW.h - 158;
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 6;
  text(ctx, near ? `You are at ${near.seam[near.end].name} — the far end is ${near.seam[near.end === 'a' ? 'b' : 'a'].name}:`
    : `You are at ${target.name}:`, x0, y - 18, 17, '#fff', 900);
  ctx.restore();
  cards.forEach((c, i) => {
    const x = x0 + i * (w + gap);
    panel(ctx, x, y, w, 108, c.hot ? 'rgba(255,209,102,0.97)' : PAPER);
    ctx.fillStyle = c.hot ? ACCENT : TEAL;
    ctx.beginPath(); ctx.arc(x + 30, y + 30, 19, 0, 6.29); ctx.fill();
    text(ctx, c.key, x + 30, y + 31, 17, '#fff', 900, 'center');
    text(ctx, c.title, x + 60, y + 30, 19, INK, 900);
    text(ctx, c.lines[0], x + 24, y + 66, 16, INK, 700);
    text(ctx, c.lines[1], x + 24, y + 90, 15, 'rgba(33,48,62,0.75)', 600);
  });
}

function drawWorld(ctx, s) {
  const cam = s.camera();
  drawTerrain(ctx, cam);
  // seam crease lines across the world (faint until open)
  for (const seam of SEAMS) {
    const open = s.openSeam === seam.id;
    ctx.strokeStyle = open ? 'rgba(217,83,79,0.85)' : 'rgba(23,126,112,0.28)';
    ctx.lineWidth = open ? 5 : 2.5; ctx.setLineDash([16, 14]);
    ctx.beginPath(); ctx.moveTo(seam.a.x - cam.x, seam.a.y - cam.y);
    ctx.lineTo(seam.b.x - cam.x, seam.b.y - cam.y); ctx.stroke(); ctx.setLineDash([]);
  }
  const route = drawRoute(ctx, cam, s);
  if (s.pin) {
    ctx.strokeStyle = TEAL; ctx.lineWidth = 4; ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.moveTo(s.p.x - cam.x, s.p.y - cam.y); ctx.lineTo(s.pin.x - cam.x, s.pin.y - cam.y); ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, '⚑', s.pin.x - cam.x, s.pin.y - cam.y - 14, 30, TEAL, 900, 'center');
  }
  for (const c of CRANES) if (!c.got) {
    const x = c.x - cam.x, y = c.y - cam.y;
    if (x > -40 && y > -40 && x < VIEW.w + 40 && y < VIEW.h + 40)
      drawCranePickup(ctx, x, y, s.time + c.bob, s.lantern || dist(c.x, c.y, s.p.x, s.p.y) < 260);
  }
  // depth-sorted sprites
  const sprites = [];
  for (const t of TREES) sprites.push({ y: t.y, f: () => drawTree(ctx, t.x - cam.x, t.y - cam.y, t.s, t.pine, t.hue) });
  for (const h of HOUSES) sprites.push({ y: h.y, f: () => drawHouse(ctx, h.x - cam.x, h.y - cam.y, h.s, h.roof) });
  for (const l of LANDMARKS) sprites.push({ y: l.y + (l.kind === 'crane' ? 130 : 30), f: () => drawLandmark(ctx, l, cam, s.time, s.target() === l) });
  for (const seam of SEAMS) for (const e of ['a', 'b'])
    sprites.push({ y: seam[e].y + 30, f: () => drawSeamPost(ctx, seam[e].x - cam.x, seam[e].y - cam.y, seam[e].name, s.openSeam === seam.id, s.time) });
  for (const n of NPCS) sprites.push({ y: n.y, f: () => {
    drawPerson(ctx, n.x - cam.x, n.y - cam.y, n.c, 1, s.time * 6 + n.phase, 0.92, n.wave);
    text(ctx, n.name, n.x - cam.x, n.y - cam.y - 52, 13, 'rgba(33,48,62,0.85)', 800, 'center');
  } });
  for (const f of FOXES) sprites.push({ y: f.y, f: () => drawFox(ctx, f.x - cam.x, f.y - cam.y, f.vx < 0 ? -1 : 1, s.time + f.phase) });
  sprites.push({ y: s.p.y + 4, f: () => {
    const x = s.p.x - cam.x, y = s.p.y - cam.y;
    if (s.riding) { drawTrike(ctx, x, y + 6, s.face, s.moving ? s.time : 0, s.carrying); drawPerson(ctx, x - s.face * 2, y - 26, ACCENT, s.face, 0, 1.05); }
    else drawPerson(ctx, x, y, ACCENT, s.face, s.moving ? s.time * 11 : 0, 1.12);
    if (s.carrying && !s.riding) {
      ctx.fillStyle = '#fff6e6'; rr(ctx, x + s.face * 14 - 11, y - 34, 22, 16, 3); ctx.fill();
      ctx.fillStyle = ACCENT; ctx.fillRect(x + s.face * 14 - 2, y - 34, 4, 16);
    }
    if (s.lantern) {
      const g = ctx.createRadialGradient(x, y, 10, x, y, 190);
      g.addColorStop(0, 'rgba(255,209,102,0.5)'); g.addColorStop(1, 'rgba(255,209,102,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 190, 0, 6.29); ctx.fill();
    }
    text(ctx, 'YOU · post rider', x, y - 62, 14, '#fff', 900, 'center');
  } });
  sprites.sort((a, b) => a.y - b.y).forEach(sp => sp.f());
  // dusk tint by clock
  const dusk = s.duskAmount();
  if (dusk > 0.02) { ctx.fillStyle = `rgba(38,32,84,${dusk * 0.55})`; ctx.fillRect(0, 0, VIEW.w, VIEW.h); }
  if (s.lantern) {
    const x = s.p.x - cam.x, y = s.p.y - cam.y;
    const g = ctx.createRadialGradient(x, y, 10, x, y, 230);
    g.addColorStop(0, 'rgba(255,209,102,0.55)'); g.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 230, 0, 6.29); ctx.fill();
  }
  if (s.foldAnim > 0) drawFold(ctx, s);
  if (!s.mapOpen) drawHUD(ctx, s, route);
  if (s.mapOpen) {
    ctx.fillStyle = 'rgba(20,30,44,0.88)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    text(ctx, 'THE COAST, UNFOLDED — 12 regions · 24 landmarks · 16 seams (red = the one fold now open)',
      640, 44, 22, '#fff6e6', 900, 'center');
    drawMinimap(ctx, s, 150, 76, 980, 570, true);
    text(ctx, 'M or Esc to fold the map away · click the map to pin a route', 640, 682, 17, '#ffd166', 700, 'center');
  }
  if (s.title) drawTitle(ctx, s);
  if (s.won) drawWon(ctx, s);
}

// The fold itself: the paper lifts, creases, and the far shore lands here.
function drawFold(ctx, s) {
  const k = s.foldAnim; // 1 -> 0
  const lift = Math.sin((1 - k) * Math.PI);
  ctx.fillStyle = `rgba(255,250,238,${lift * 0.35})`; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.save(); ctx.translate(640, 360); ctx.rotate((1 - k) * 0.5 - 0.25);
  ctx.strokeStyle = ACCENT; ctx.lineWidth = 6; ctx.setLineDash([22, 16]);
  ctx.beginPath(); ctx.moveTo(-900, 0); ctx.lineTo(900, 0); ctx.stroke(); ctx.setLineDash([]);
  ctx.restore();
  panel(ctx, 340, 250, 600, 92, 'rgba(255,209,102,0.97)');
  text(ctx, s.foldLabel || 'FOLD!', 640, 282, 30, INK, 900, 'center');
  text(ctx, 'the last fold unfolds behind you', 640, 318, 17, INK, 700, 'center');
}
function drawTitle(ctx, s) {
  ctx.fillStyle = 'rgba(20,30,44,0.45)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 290, 150, 700, 380);
  text(ctx, 'FOLDCOAST', 640, 222, 76, INK, 900, 'center');
  text(ctx, 'the open world is a paper map, and you fold it', 640, 272, 22, TEAL, 800, 'center');
  text(ctx, 'Fold a seam and the far shore comes to your feet —', 640, 322, 19, INK, 600, 'center');
  text(ctx, 'but the last fold unfolds behind you. The road home', 640, 350, 19, INK, 600, 'center');
  text(ctx, 'is never the road out.', 640, 378, 19, INK, 600, 'center');
  text(ctx, '12 regions · 24 landmarks · 16 seams · 64 cranes · 12 deliveries', 640, 424, 17, ACCENT, 900, 'center');
  text(ctx, 'Press Enter or click to start the post round', 640, 478, 20, INK, 800, 'center');
}
function drawWon(ctx, s) {
  ctx.fillStyle = 'rgba(20,30,44,0.5)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 320, 180, 640, 320);
  text(ctx, 'THE ROUND IS DONE', 640, 248, 48, INK, 900, 'center');
  text(ctx, `12 deliveries · ${s.stamps} stamps · ${s.cranes}/64 cranes · ${s.folds} folds`, 640, 310, 21, TEAL, 800, 'center');
  text(ctx, `coast crossed in ${fmtT(s.elapsed)} — every fold unfolded behind you`, 640, 352, 18, INK, 600, 'center');
  text(ctx, 'Press Enter to ride the round again', 640, 424, 20, ACCENT, 900, 'center');
}
