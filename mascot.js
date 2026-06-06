/* ============================================================
   Mascot — a physics-driven signal-being.
   It falls under gravity, lands on the content boxes of the
   active tab, climbs toward a perch at the top, and rests there
   until dragged off. Click it to open the knowledge-agent chat.
   ============================================================ */

let popOpen = false;

/* ---- physics state ---- */
const SIZE = 52;
const G = 0.62;                 // gravity per frame²
const MAX_VY0 = 14.4;           // strongest jump
const WALL_PAD = 12;
const FLOOR_PAD = 14;

const M = {
  x: 0, y: 0, vx: 0, vy: 0,
  mode: 'fall',                 // fall | idle | jump | rest | drag
  idleUntil: 0,
  platforms: [],
  perch: { left: 0, right: 0, y: 0 },
  raf: null,
  // drag bookkeeping
  grabDX: 0, grabDY: 0, downX: 0, downY: 0, downT: 0, moved: false,
  lastDX: 0, lastDY: 0,
  reduced: false,
};

function buildMascot() {
  if (document.getElementById('mascot')) return;
  M.reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // --- the mascot ---
  const m = document.createElement('button');
  m.id = 'mascot';
  m.className = 'mascot';
  m.setAttribute('aria-label', "Chat with Usman's agent");
  m.innerHTML = `
    <span class="mascot-core">
      <span class="m-eyes"><i></i><i></i></span>
      <span class="m-mouth"><i></i><i></i><i></i><i></i><i></i></span>
    </span>
    <span class="mascot-pulse"></span>`;
  document.body.appendChild(m);

  // --- the perch ---
  const perch = document.createElement('div');
  perch.id = 'mascotPerch';
  perch.className = 'mascot-perch';
  document.body.appendChild(perch);

  // --- one-time hint bubble ---
  const hint = document.createElement('div');
  hint.id = 'mascotHint';
  hint.className = 'mascot-hint';
  hint.textContent = "Hi — ask me anything about Usman (or toss me around)";
  document.body.appendChild(hint);

  // --- the chat popup ---
  const pop = document.createElement('div');
  pop.id = 'agentPop';
  pop.className = 'agent-pop';
  pop.hidden = true;
  pop.innerHTML = `
    <div class="ap-head">
      <span class="ap-id">
        <span class="ap-avatar">MU</span>
        <span class="ap-meta"><b>Usman's agent</b><em id="apStatus">primed with my knowledge</em></span>
      </span>
      <div class="ap-tools">
        <button id="agentMic" class="ap-mic" type="button" title="Talk to it"><span class="mi">●</span> talk</button>
        <button id="agentClose" class="ap-close" type="button" aria-label="Close">×</button>
      </div>
    </div>
    <div class="agent-thread" id="agentThread"></div>
    <div class="agent-suggests" id="agentSuggests"></div>
    <form class="agent-input" id="agentForm" autocomplete="off">
      <span class="agent-prompt">›</span>
      <input id="agentInput" type="text" placeholder="Ask about Usman…" aria-label="Message the agent">
      <button type="submit" class="agent-send" id="agentSend" aria-label="Send">send</button>
    </form>`;
  document.body.appendChild(pop);

  const sg = pop.querySelector('#agentSuggests');
  (typeof AGENT_SUGGESTS !== 'undefined' ? AGENT_SUGGESTS : []).forEach(text => {
    const c = document.createElement('button');
    c.type = 'button'; c.className = 'sg-chip'; c.textContent = text;
    c.addEventListener('click', () => { if (!agentBusy) agentSend(text); });
    sg.appendChild(c);
  });
  pop.querySelector('#agentForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('agentInput');
    const val = inp.value.trim();
    if (!val || agentBusy) return;
    inp.value = '';
    agentSend(val);
  });
  document.getElementById('agentClose').addEventListener('click', closeMascotPop);
  document.getElementById('agentMic').addEventListener('click', startAgentVoice);

  // drag + click
  m.addEventListener('pointerdown', onMascotDown);
  m.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleMascotPop(); }
  });

  window.addEventListener('resize', positionPerch);

  // reveal + start physics once the console is live (after boot)
  const wait = setInterval(() => {
    if (document.querySelector('.console.live')) {
      clearInterval(wait);
      positionPerch();
      // start resting on the perch
      M.x = (M.perch.left + M.perch.right) / 2 - SIZE / 2;
      M.y = M.perch.y - SIZE;
      setMode('rest');
      render();
      m.classList.add('in');
      perch.classList.add('in');
      maybeHint();
      if (!M.reduced) startLoop();
    }
  }, 250);
}

/* ============================================================
   GEOMETRY
   ============================================================ */
function stageRect() {
  const s = document.querySelector('.stage');
  return s ? s.getBoundingClientRect() : { left: 0, top: 0, right: innerWidth, bottom: innerHeight, width: innerWidth };
}

function positionPerch() {
  const st = stageRect();
  const w = 90;
  const cx = st.left + st.width * 0.60;
  M.perch.left = cx - w / 2;
  M.perch.right = cx + w / 2;
  M.perch.y = st.top + 72;
  const el = document.getElementById('mascotPerch');
  if (el) { el.style.left = M.perch.left + 'px'; el.style.top = M.perch.y + 'px'; el.style.width = w + 'px'; }
}

// measure the platforms in the current view + perch + floor
const PLAT_SEL = '.stat, .node, .dep, .adapter, .contact, .pipe-demo, .pipe-readout, .pipe-detail, .cv-row, .transcript';
function measurePlatforms() {
  const st = stageRect();
  const out = [];
  // floor
  out.push({ left: st.left + 2, right: st.right - 2, y: st.bottom - FLOOR_PAD, floor: true });
  // perch
  out.push({ left: M.perch.left, right: M.perch.right, y: M.perch.y, perch: true });
  // boxes in the active view
  const view = document.querySelector('.view.active');
  if (view) {
    view.querySelectorAll(PLAT_SEL).forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.width < 56 || r.height < 22) return;
      // must be on-screen within the stage
      if (r.bottom < st.top + 30 || r.top > st.bottom - 4) return;
      if (r.right < st.left || r.left > st.right) return;
      out.push({ left: Math.max(r.left, st.left + 2), right: Math.min(r.right, st.right - 2), y: r.top });
    });
  }
  M.platforms = out;
}

/* ============================================================
   STATE
   ============================================================ */
function setMode(mode) {
  M.mode = mode;
  const m = document.getElementById('mascot');
  if (!m) return;
  m.classList.toggle('resting', mode === 'rest');
  m.classList.toggle('jumping', mode === 'jump');
  if (mode !== 'land') m.classList.remove('landing');
  const perch = document.getElementById('mascotPerch');
  if (perch) perch.classList.toggle('occupied', mode === 'rest' && onPerch());
}

function onPerch() {
  const cx = M.x + SIZE / 2, foot = M.y + SIZE;
  return Math.abs(foot - M.perch.y) < 6 && cx > M.perch.left - 6 && cx < M.perch.right + 6;
}

/* ============================================================
   PHYSICS LOOP
   ============================================================ */
function startLoop() { if (!M.raf) M.raf = requestAnimationFrame(tick); }
function stopLoop() { if (M.raf) { cancelAnimationFrame(M.raf); M.raf = null; } }

function tick() {
  M.raf = requestAnimationFrame(tick);
  if (popOpen) return;             // paused while chatting
  step();
  render();
}

function step() {
  if (M.mode === 'drag') return;
  measurePlatforms();
  const st = stageRect();

  // floating home to the perch (final approach when boxes run out)
  if (M.mode === 'home') {
    const dockX = (M.perch.left + M.perch.right) / 2 - SIZE / 2;
    const dockY = M.perch.y - SIZE;
    M.x += (dockX - M.x) * 0.09;
    M.y += (dockY - M.y) * 0.09;
    M.vx = M.vy = 0;
    if (Math.hypot(dockX - M.x, dockY - M.y) < 1.5) { M.x = dockX; M.y = dockY; setMode('rest'); }
    return;
  }

  // grounded states: follow the supporting platform, decide next move
  if (M.mode === 'rest' || M.mode === 'idle') {
    const sup = support();
    if (sup) M.y = sup.y - SIZE;                    // ride the platform
    if (!sup && !onPerch()) {
      setMode('fall');                              // box vanished (tab change/scroll) → fall
    } else {
      if (M.mode === 'idle' && performance.now() > M.idleUntil) decideNext(sup);
      return;                                       // grounded, or just launched (jump/home)
    }
  }

  // airborne
  const prevFoot = M.y + SIZE;
  M.vy = Math.min(M.vy + G, 22);
  M.x += M.vx;
  M.y += M.vy;

  // walls
  const minX = st.left + WALL_PAD, maxX = st.right - SIZE - WALL_PAD;
  if (M.x < minX) { M.x = minX; M.vx = Math.abs(M.vx) * 0.4; }
  if (M.x > maxX) { M.x = maxX; M.vx = -Math.abs(M.vx) * 0.4; }

  // landing — find highest surface crossed while descending
  if (M.vy >= 0) {
    const cx = M.x + SIZE / 2, foot = M.y + SIZE;
    let best = null;
    for (const p of M.platforms) {
      if (cx < p.left || cx > p.right) continue;
      if (prevFoot <= p.y + 2 && foot >= p.y) {
        if (!best || p.y < best.y) best = p;
      }
    }
    if (best) land(best);
  }
}

function support() {
  const cx = M.x + SIZE / 2, foot = M.y + SIZE;
  let best = null;
  for (const p of M.platforms) {
    if (cx < p.left || cx > p.right) continue;
    if (Math.abs(p.y - foot) < 7) { if (!best || p.y < best.y) best = p; }
  }
  return best;
}

function land(p) {
  M.y = p.y - SIZE;
  M.vy = 0;
  M.vx *= 0.55;
  if (Math.abs(M.vx) < 0.4) M.vx = 0;
  M.idleUntil = performance.now() + 380 + Math.random() * 820;
  setMode('idle');
  // landing squash
  const m = document.getElementById('mascot');
  if (m) { m.classList.add('landing'); setTimeout(() => m.classList.remove('landing'), 150); }
  if (typeof scope !== 'undefined' && scope) scope.pulse();
}

// pick the next hop: a higher reachable platform toward the perch, else float home
function decideNext(cur) {
  const target = pickTarget(cur);
  if (target) jumpTo(target);
  else if (onPerch()) setMode('rest');   // already docked
  else setMode('home');                  // climbed as high as boxes allow → float to perch
}

function pickTarget(cur) {
  const foot = M.y + SIZE, cx = M.x + SIZE / 2;
  const perchCx = (M.perch.left + M.perch.right) / 2;
  let best = null, bestScore = -Infinity;
  for (const p of M.platforms) {
    if (p === cur || p.floor) continue;
    const rise = foot - p.y;                 // >0 ⇒ higher
    if (rise < 16 || rise > 168) continue;   // must be higher, within jump height
    const pcx = (p.left + p.right) / 2;
    const dx = Math.abs(pcx - cx);
    if (dx > 250) continue;                  // within horizontal reach
    const score = -p.y - Math.abs(pcx - perchCx) * 0.14 - dx * 0.04;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return best;
}

function jumpTo(p) {
  const foot = M.y + SIZE, cx = M.x + SIZE / 2;
  const aim = Math.max(p.left + 16, Math.min(p.right - 16, cx));   // nearest landable point
  const rise = (foot - p.y) + 32;
  let vy0 = -Math.sqrt(2 * G * Math.max(rise, 26));
  vy0 = Math.max(vy0, -MAX_VY0);
  const disc = vy0 * vy0 - 2 * G * (foot - p.y);
  const t = (-vy0 + Math.sqrt(Math.max(disc, 1))) / G;            // airtime to descend onto target
  let vx = (aim - cx) / t;
  vx = Math.max(-7.2, Math.min(7.2, vx));
  M.vy = vy0; M.vx = vx;
  setMode('jump');
}

/* ============================================================
   RENDER
   ============================================================ */
function render() {
  const m = document.getElementById('mascot');
  if (!m) return;
  m.style.left = M.x + 'px';
  m.style.top = M.y + 'px';
  // eyes glance toward horizontal motion
  const look = Math.max(-2, Math.min(2, M.vx * 0.4));
  m.querySelectorAll('.m-eyes i').forEach(e => { e.style.transform = `translateX(${look}px)`; });
  positionHint();
}

/* expose a manual stepper for environments where rAF is throttled */
window.__mascStep = (n = 1) => { for (let i = 0; i < n; i++) step(); render(); return { mode: M.mode, x: Math.round(M.x), y: Math.round(M.y) }; };

/* ============================================================
   DRAG  (pointer) + click-to-chat
   ============================================================ */
function onMascotDown(e) {
  if (popOpen) return;
  const m = document.getElementById('mascot');
  M.downX = e.clientX; M.downY = e.clientY; M.downT = performance.now();
  M.grabDX = e.clientX - M.x; M.grabDY = e.clientY - M.y;
  M.moved = false; M.lastDX = 0; M.lastDY = 0;
  try { m.setPointerCapture(e.pointerId); } catch (_) {}
  window.addEventListener('pointermove', onMascotMove);
  window.addEventListener('pointerup', onMascotUp);
}

function onMascotMove(e) {
  const dist = Math.hypot(e.clientX - M.downX, e.clientY - M.downY);
  if (!M.moved && dist > 5) { M.moved = true; setMode('drag'); document.getElementById('mascot').classList.add('dragging'); }
  if (!M.moved) return;
  const nx = e.clientX - M.grabDX, ny = e.clientY - M.grabDY;
  M.lastDX = nx - M.x; M.lastDY = ny - M.y;
  M.x = nx; M.y = ny;
  render();
}

function onMascotUp(e) {
  window.removeEventListener('pointermove', onMascotMove);
  window.removeEventListener('pointerup', onMascotUp);
  const m = document.getElementById('mascot');
  m.classList.remove('dragging');
  const quick = performance.now() - M.downT < 250;
  if (!M.moved && quick) { toggleMascotPop(); return; }   // it was a click
  // thrown — fling with the last drag velocity, then physics takes over
  M.vx = Math.max(-20, Math.min(20, M.lastDX * 0.9));
  M.vy = Math.max(-22, Math.min(22, M.lastDY * 0.9));
  setMode('fall');
  if (!M.reduced) startLoop();
}

/* called by app.js when the active tab changes */
function mascotFall() {
  if (M.mode === 'drag' || popOpen || M.reduced) return;
  // if it isn't on the persistent perch, knock it loose so it re-climbs
  if (!onPerch()) { setMode('fall'); if (M.vy === 0) M.vy = 0.5; startLoop(); }
}

/* ============================================================
   HINT
   ============================================================ */
function positionHint() {
  const m = document.getElementById('mascot'), h = document.getElementById('mascotHint');
  if (!m || !h || !h.classList.contains('show')) return;
  const r = m.getBoundingClientRect();
  const onRight = r.left > window.innerWidth - 280;
  h.style.top = (r.top + 12) + 'px';
  if (onRight) { h.style.right = (window.innerWidth - r.left + 12) + 'px'; h.style.left = 'auto'; h.classList.add('flip'); }
  else { h.style.left = (r.right + 12) + 'px'; h.style.right = 'auto'; h.classList.remove('flip'); }
}
function maybeHint() {
  if (localStorage.getItem('mascotHinted')) return;
  const h = document.getElementById('mascotHint');
  setTimeout(() => { h.classList.add('show'); positionHint(); }, 1000);
  setTimeout(() => { h.classList.remove('show'); localStorage.setItem('mascotHinted', '1'); }, 7200);
}

/* ============================================================
   POPUP  (chat)
   ============================================================ */
function toggleMascotPop() { popOpen ? closeMascotPop() : openMascotPop(); }

function openMascotPop() {
  const pop = document.getElementById('agentPop');
  const m = document.getElementById('mascot');
  const h = document.getElementById('mascotHint');
  if (!pop) return;
  popOpen = true;
  h.classList.remove('show');
  localStorage.setItem('mascotHinted', '1');
  m.classList.add('pop');
  setTimeout(() => { m.classList.remove('pop'); m.classList.add('hidden'); }, 470);
  pop.hidden = false;
  requestAnimationFrame(() => pop.classList.add('open'));
  setTimeout(() => { agentGreet(); const i = document.getElementById('agentInput'); if (i) i.focus(); }, 260);
  if (typeof scope !== 'undefined' && scope) scope.pulse();
}

function closeMascotPop() {
  const pop = document.getElementById('agentPop');
  const m = document.getElementById('mascot');
  if (!pop) return;
  popOpen = false;
  pop.classList.remove('open');
  setTimeout(() => { pop.hidden = true; }, 320);
  m.classList.remove('hidden');
  // drop back in and re-climb
  setMode('fall');
  if (!M.reduced) startLoop();
}

/* ---------------- voice turn ---------------- */
function setApStatus(t) { const e = document.getElementById('apStatus'); if (e) e.textContent = t; }

function startAgentVoice() {
  if (agentBusy) return;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const mic = document.getElementById('agentMic');
  if (!SR) {
    setApStatus('voice needs Chrome — type instead');
    document.getElementById('agentInput')?.focus();
    return;
  }
  mic.classList.add('listening');
  setApStatus('listening…');
  const rec = new SR();
  rec.lang = 'en-US'; rec.interimResults = false; rec.maxAlternatives = 1;
  let got = false;
  rec.onresult = (e) => {
    got = true;
    const t = e.results[0][0].transcript;
    mic.classList.remove('listening');
    setApStatus('thinking…');
    agentVoice = true;
    agentSend(t).then(() => setApStatus('primed with my knowledge'));
  };
  rec.onerror = () => { mic.classList.remove('listening'); setApStatus('mic error — type instead'); };
  rec.onend = () => { mic.classList.remove('listening'); if (!got) setApStatus('primed with my knowledge'); };
  try { rec.start(); } catch (e) { mic.classList.remove('listening'); }
}

// close on Esc
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && popOpen) closeMascotPop(); });
