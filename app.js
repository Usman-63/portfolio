/* ============================================================
   REALTIME console — app logic
   ============================================================ */

const VIEWS = [
  { id: 'identity',    label: 'Identity',    ix: 'ID' },
  { id: 'pipeline',    label: 'Voice Pipeline', ix: 'VP' },
  { id: 'deployments', label: 'Deployments', ix: 'DP' },
  { id: 'adapters',    label: 'Lab & Stack', ix: 'LB' },
  { id: 'channel',     label: 'Open Channel', ix: 'CH' },
];

let scope = null;
let current = 'identity';
let taglineTimer = null;

/* ---------- helpers ---------- */
function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}
function stagger(container, base = 60, start = 80) {
  container.querySelectorAll('.r').forEach((n, i) => {
    n.style.animationDelay = (start + i * base) + 'ms';
  });
}

/* ============================================================
   BOOT SEQUENCE
   ============================================================ */
function runBoot() {
  const boot = document.getElementById('boot');
  // skip boot for returning visitors (this session) or via ?skipboot
  const skip = /skipboot/.test(location.search) || sessionStorage.getItem('booted');
  if (skip) {
    boot.remove();
    document.querySelector('.console').classList.add('live');
    activate(initialView(), true);
    return;
  }
  sessionStorage.setItem('booted', '1');
  const lines = [
    ['sys',  'kernel 6.1.0 · x86_64 · 16 vCPU · 32 GB RAM'],
    ['fs',   'tmpfs mounted · /proc/shm · no disk writes'],
    ['net',  'eth0 up · mtu 1500 · assigned 10.0.0.1'],
    ['svc',  'uvicorn workers spawned · pid 1 → 4'],
    ['auth', 'token verified · session key derived'],
    ['ok',   'ready · awaiting input'],
  ];
  const wrap = boot.querySelector('.boot-lines');
  lines.forEach(([tag, txt], i) => {
    const ln = el('div', 'boot-line');
    const isOk = tag === 'ok';
    ln.innerHTML = `<span class="tag">[${tag}]</span><span>${txt}</span><span class="ok">${isOk ? '✓ READY' : '✓'}</span>`;
    wrap.appendChild(ln);
    setTimeout(() => ln.classList.add('in'), 220 + i * 340);
  });
  const bar = boot.querySelector('.boot-bar i');
  setTimeout(() => { bar.style.transition = 'width 2s cubic-bezier(.4,0,.2,1)'; bar.style.width = '100%'; }, 240);

  setTimeout(() => {
    boot.classList.add('done');
    document.querySelector('.console').classList.add('live');
    setTimeout(() => boot.remove(), 700);
    activate(initialView(), true);
  }, 2500);
}

function initialView() {
  const h = (location.hash || '').replace('#', '');
  return VIEWS.some(v => v.id === h) ? h : 'identity';
}

/* ============================================================
   HUD
   ============================================================ */
function buildHUD() {
  const hud = document.querySelector('.hud');

  const top = el('div', 'hud-top');
  top.innerHTML = `
    <div class="sigil">MU</div>
    <div class="hud-id">
      <div class="nm">Muhammad Usman</div>
      <div class="rl">AI · ML Engineer</div>
    </div>`;
  hud.appendChild(top);

  const status = el('div', 'status');
  status.innerHTML = `<span class="dot"></span><span id="statusText">session active</span>`;
  hud.appendChild(status);

  const nav = el('nav', 'nav');
  nav.appendChild(el('div', 'nav-h', '<span>Channels</span><span class="nav-h-r">tune ▸</span>'));
  const chans = el('div', 'channels');
  VIEWS.forEach((v, i) => {
    const item = el('div', 'nav-item');
    item.dataset.view = v.id;
    item.innerHTML = `
      <span class="ch-node"></span>
      <span class="ch-ix">0${i + 1}</span>
      <span class="ch-name">${v.label}</span>
      <span class="ch-eq"><i></i><i></i><i></i><i></i></span>`;
    item.addEventListener('click', () => { activate(v.id); closeMobile(); });
    chans.appendChild(item);
  });
  nav.appendChild(chans);
  hud.appendChild(nav);

  // waveform
  const wave = el('div', 'hud-wave');
  wave.innerHTML = `
    <canvas id="scope"></canvas>
    <div class="wave-meta"><span>signal · in</span><span><b id="latency">142</b> ms rtt</span></div>`;
  hud.appendChild(wave);

  const links = el('div', 'hud-links');
  links.innerHTML = `
    <a href="https://github.com/Usman-63" target="_blank" rel="noopener">GH</a>
    <a href="https://huggingface.co/Mercy-62" target="_blank" rel="noopener">HF</a>
    <a href="https://linkedin.com/in/muhammadusman63" target="_blank" rel="noopener">IN</a>`;
  hud.appendChild(links);

  scope = createScope(document.getElementById('scope'));

  // live latency flicker — he cares about latency, so the HUD reads it out
  setInterval(() => {
    const lat = document.getElementById('latency');
    if (lat) lat.textContent = (120 + Math.floor(Math.random() * 60));
  }, 1400);
}

function setActiveNav(id) {
  document.querySelectorAll('.nav-item').forEach(n =>
    n.classList.toggle('active', n.dataset.view === id));
}

/* ============================================================
   VIEW BUILDERS
   ============================================================ */
function viewShell(id, tagCoord) {
  const v = el('section', 'view');
  v.dataset.view = id;
  v.setAttribute('data-screen-label', id);
  v.appendChild(el('div', 'view-tag', tagCoord));
  return v;
}

function buildIdentity() {
  const d = DATA.identity;
  const v = viewShell('identity', 'MOD·01 / IDENTITY');
  const wrap = el('div', 'idn');
  wrap.innerHTML = `
    <div class="eyebrow r">${DATA.meta.current}</div>
    <h1 class="r">${d.name[0]}<br><span class="ln2">${d.name[1]}</span></h1>
    <div class="tagline r" id="tagline"><span class="cur"></span></div>`;

  const stats = el('div', 'stats r');
  d.stats.forEach(s => {
    stats.appendChild(el('div', 'stat',
      `<div class="v">${s.v}<span class="u">${s.u}</span></div><div class="k">${s.k}</div>`));
  });
  wrap.appendChild(stats);
  v.appendChild(wrap);
  return v;
}

function buildDeployments() {
  const v = viewShell('deployments', 'MOD·03 / DEPLOYMENTS');
  v.appendChild(el('div', 'head r',
    `<div class="eyebrow">Shipped · ${DATA.deployments.length} systems</div>
     <h2>What's running in production.</h2>`));

  const deps = el('div', 'deps');
  DATA.deployments.forEach((dp, i) => {
    const card = el('div', 'dep r');
    const points = dp.points.map(p => `<li>${p}</li>`).join('');
    const tags = dp.tags.map(t => `<span class="tag">${t}</span>`).join('');
    card.innerHTML = `
      <div class="dep-head">
        <div class="dep-no">${dp.no}</div>
        <div class="dep-main">
          <h3>${dp.name}</h3>
          <div class="ctx">${dp.ctx}</div>
        </div>
        <div class="dep-stat"><div class="v">${dp.stat.v}</div><div class="k">${dp.stat.k}</div></div>
        <div class="dep-toggle">+</div>
      </div>
      <div class="dep-body"><div class="dep-inner"><ul>${points}</ul><div class="dep-tags">${tags}</div></div></div>`;
    const head = card.querySelector('.dep-head');
    head.addEventListener('click', () => {
      const wasOpen = card.classList.contains('open');
      deps.querySelectorAll('.dep').forEach(c => c.classList.remove('open'));
      if (!wasOpen) { card.classList.add('open'); if (scope) scope.pulse(); }
    });
    deps.appendChild(card);
  });
  v.appendChild(deps);
  // open first by default
  setTimeout(() => deps.querySelector('.dep')?.classList.add('open'), 100);
  return v;
}

function buildAdapters() {
  const v = viewShell('adapters', 'MOD·04 / LAB & STACK');
  v.appendChild(el('div', 'head r',
    `<div class="eyebrow">Fine-tuning · open source</div>
     <h2>Adapters, models & the stack.</h2>
     <p>Four LLM adapters released on the Hugging Face Hub, plus the toolkit behind every build.</p>`));

  const lab = el('div', 'lab');

  const adapters = el('div', 'adapters r');
  DATA.adapters.forEach(a => {
    const card = el('div', 'adapter');
    card.innerHTML = `
      <div class="a-top"><span class="a-name">${a.name}</span><span class="a-base">${a.base}</span></div>
      <div class="a-desc">${a.desc}</div>
      <div class="a-metric">
        <span class="ml">${a.metricLabel}</span>
        <span class="track"><i data-pct="${a.pct}"></i></span>
        <span class="mv">${a.val}</span>
      </div>`;
    adapters.appendChild(card);
  });
  lab.appendChild(adapters);

  const stacks = el('div', 'stacks r');
  DATA.stacks.forEach(s => {
    const block = el('div', '');
    block.innerHTML = `<div class="stack-h">${s.h}</div>`;
    const chips = el('div', 'chips');
    s.items.forEach(it => chips.appendChild(el('div', 'chip', it)));
    block.appendChild(chips);
    stacks.appendChild(block);
  });
  lab.appendChild(stacks);
  v.appendChild(lab);
  return v;
}

function buildChannel() {
  const v = viewShell('channel', 'MOD·05 / CHANNEL');
  const wrap = el('div', 'chan');
  wrap.innerHTML = `
    <div class="eyebrow r">Open a channel</div>
    <h2 class="r">Let's build something<br>that <em>answers on its own.</em></h2>
    <p class="sub r">Voice agents, agentic systems, LLM fine-tuning — if it needs to run in production with no human in the loop, I'm interested.</p>`;

  const contacts = el('div', 'contacts r');
  DATA.contacts.forEach(c => {
    const a = el('a', 'contact');
    a.href = c.href;
    if (c.href.startsWith('http')) { a.target = '_blank'; a.rel = 'noopener'; }
    a.innerHTML = `<span class="ci">${c.ci}</span><span class="cc"><span class="cl">${c.cl}</span><span class="cv">${c.cv}</span></span>`;
    contacts.appendChild(a);
  });
  wrap.appendChild(contacts);

  const cvAction = el('a', 'contact cv-row');
  cvAction.href = 'assets/Muhammad-Usman-CV.pdf';
  cvAction.setAttribute('download', 'Muhammad-Usman-CV.pdf');
  cvAction.innerHTML = `<span class="ci">↓</span><span class="cc"><span class="cl">PDF · 1-page résumé</span><span class="cv">Download full résumé</span></span>`;
  contacts.appendChild(cvAction);

  wrap.appendChild(el('div', 'transcript r',
    `<span class="sp">agent ›</span> ${DATA.meta.location} · ${DATA.meta.edu}<br>
     <span class="sp">caller ›</span> +${DATA.phone} · available for new sessions`));
  v.appendChild(wrap);
  return v;
}

/* ============================================================
   NAVIGATION + TRANSITIONS
   ============================================================ */
function activate(id, instant) {
  const stage = document.querySelector('.stage');
  const next = stage.querySelector(`.view[data-view="${id}"]`);
  const prev = stage.querySelector('.view.active');
  if (!next || (prev === next && !instant)) return;

  if (prev && prev !== next) {
    prev.style.transition = 'opacity 0.3s var(--ease), transform 0.3s var(--ease)';
    prev.style.opacity = 0;
    prev.style.transform = 'translateY(-10px)';
    setTimeout(() => {
      prev.classList.remove('active');
      prev.style.cssText = '';
      reveal(next);
    }, 260);
  } else {
    reveal(next);
  }

  current = id;
  setActiveNav(id);
  try { history.replaceState(null, '', '#' + id); } catch (e) {}
  if (window.mascotFall) mascotFall();
  if (scope) scope.pulse();

  const st = document.getElementById('statusText');
  if (st) {
    const names = { identity: 'session active', pipeline: 'streaming · pipeline', deployments: 'querying deployments', adapters: 'loading adapters', channel: 'channel open' };
    st.textContent = names[id] || 'session active';
  }
}

function reveal(view) {
  // reset stagger animations
  view.querySelectorAll('.r').forEach(n => { n.style.animation = 'none'; });
  view.offsetHeight; // reflow
  view.querySelectorAll('.r').forEach(n => { n.style.animation = ''; });
  stagger(view);
  view.classList.add('active');
  view.scrollTop = 0;

  // module-specific entrance hooks
  if (view.dataset.view === 'identity') startTagline();
  if (view.dataset.view === 'pipeline') {
    setTimeout(() => { selectNode(0); }, 440);
  }
  if (view.dataset.view === 'adapters') {
    setTimeout(() => view.querySelectorAll('.adapter .track i').forEach(b => {
      b.style.width = b.dataset.pct + '%';
    }), 500);
  }
}

/* ---------- streaming tagline (LLM token effect) ---------- */
function startTagline() {
  const box = document.getElementById('tagline');
  if (!box) return;
  clearTimeout(taglineTimer);
  box.innerHTML = '<span class="cur"></span>';
  const cur = box.querySelector('.cur');

  // flatten tagline into word tokens, preserving highlight spans
  const tokens = [];
  DATA.identity.tagline.forEach(part => {
    if (typeof part === 'string') {
      part.split(/(\s+)/).forEach(w => { if (w) tokens.push({ t: w, hl: false }); });
    } else {
      part.hl.split(/(\s+)/).forEach(w => { if (w) tokens.push({ t: w, hl: true }); });
    }
  });

  let i = 0;
  function emit() {
    if (i >= tokens.length) return;
    const tk = tokens[i++];
    const span = document.createElement('span');
    if (tk.hl) span.className = 'hl';
    span.textContent = tk.t;
    box.insertBefore(span, cur);
    if (scope && tk.t.trim()) scope.pulse();
    const delay = tk.t.trim() ? 55 + Math.random() * 70 : 30;
    taglineTimer = setTimeout(emit, delay);
  }
  setTimeout(emit, 300);
}

/* ---------- mobile drawer ---------- */
function closeMobile() {
  document.querySelector('.hud')?.classList.remove('open');
  document.querySelector('.scrim')?.classList.remove('show');
}

/* ============================================================
   INIT
   ============================================================ */
function init() {
  buildHUD();
  const stage = document.querySelector('.stage');
  stage.appendChild(buildIdentity());
  stage.appendChild(buildPipeline());
  stage.appendChild(buildDeployments());
  stage.appendChild(buildAdapters());
  stage.appendChild(buildChannel());

  // the knowledge agent lives as a floating mascot, not a tab
  if (window.buildMascot) buildMascot();

  // mobile
  document.querySelector('.menu-btn')?.addEventListener('click', () => {
    document.querySelector('.hud').classList.toggle('open');
    document.querySelector('.scrim').classList.toggle('show');
  });
  document.querySelector('.scrim')?.addEventListener('click', closeMobile);

  // keyboard nav
  window.addEventListener('keydown', (e) => {
    // don't hijack keys while typing in the agent input
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || e.target.isContentEditable) return;
    const idx = VIEWS.findIndex(v => v.id === current);
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); activate(VIEWS[Math.min(idx + 1, VIEWS.length - 1)].id); }
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); activate(VIEWS[Math.max(idx - 1, 0)].id); }
    if (/^[1-5]$/.test(e.key)) activate(VIEWS[+e.key - 1].id);
  });

  runBoot();

  // Safety net: detect a non-advancing animation timeline (offscreen/throttled
  // iframe) and fall back to visible base state so content is never stuck on an
  // animation's hidden first frame.
  detectStalledTimeline();
}

function detectStalledTimeline() {
  const sample = () => {
    const a = document.getAnimations().find(an => an.playState === 'running');
    return a ? (Number(a.currentTime) || 0) : null;
  };
  setTimeout(() => {
    const t0 = sample();
    setTimeout(() => {
      const t1 = sample();
      // running animations exist but their time never advanced => paused timeline
      if (t0 !== null && t1 !== null && t1 <= t0 + 1) {
        document.body.classList.add('no-anim');
      }
    }, 400);
  }, 120);
}

document.addEventListener('DOMContentLoaded', init);
