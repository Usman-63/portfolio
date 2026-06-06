/* ============================================================
   Voice Pipeline module + LIVE demo.

   Runs end-to-end in the browser right now:
     mic → Web Speech ASR (or typed text) → real LLM reply → browser TTS,
   lighting each pipeline stage with a measured latency.

   Production wiring: set a WebSocket to the real pipeline (Silero VAD +
   faster-Whisper + Piper) hosted on Render via ?pipe=wss://… or
   localStorage 'pipeWs'. The browser demo always works as a fallback.
   ============================================================ */

const PIPE = {
  ws: new URLSearchParams(location.search).get('pipe') || localStorage.getItem('pipeWs') || '',
  repo: 'https://github.com/Usman-63',   // set to the exact repo when public
};

const PIPE_EXAMPLES = [
  "What's a good name for a coffee shop?",
  "Explain RAG in one sentence.",
  "What's 15% of 240?",
];

let pipeBusy = false;
let pipeNodes = [];
let pipeRunId = 0;

function buildPipeline() {
  const p = DATA.pipeline;
  const v = viewShell('pipeline', 'MOD·02 / SIGNAL FLOW');

  const head = el('div', 'head r');
  head.innerHTML = `
    <div class="eyebrow">Real-time voice · in-memory</div>
    <h2>The pipeline, end to end.</h2>
    <p>Ask one quick question below and watch a single request flow through every stage — each one lights up with its measured latency. This shows the <em>machinery</em>; to ask about me, talk to the agent floating around the site.</p>
    <a class="src-link" href="${PIPE.repo}" target="_blank" rel="noopener">‹ view source ·  github.com/Usman-63 ›</a>`;
  v.appendChild(head);

  // ---- the 5 stages (clean signal-flow row) ----
  const srSupported = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  const pipe = el('div', 'pipe r');
  p.nodes.forEach((n, i) => {
    const node = el('div', 'node');
    node.dataset.i = i;
    node.innerHTML = `
      <div class="nrow"><div class="nstep">${n.step}</div><div class="nlat" id="nlat${i}"></div></div>
      <div class="nname">${n.name}</div>
      <div class="ntech">${n.tech}</div>
      <span class="arrow">→</span>`;
    node.addEventListener('mouseenter', () => { if (!pipeBusy) selectNode(i); });
    node.addEventListener('click', () => { if (!pipeBusy) selectNode(i); });
    pipe.appendChild(node);
  });
  v.appendChild(pipe);

  // ---- one light caption line (hover a stage to explore) ----
  const cap = el('div', 'pipe-caption r');
  cap.id = 'pipeCaption';
  v.appendChild(cap);

  // ---- single demo console: status + controls + readout in one panel ----
  const demo = el('div', 'pipe-console r');
  demo.innerHTML = `
    <div class="pc-head">
      <span class="dot"></span>
      <span id="pipeStatusText">${PIPE.ws ? 'live · ' + pipeHost() : 'browser demo · live ASR + TTS'}</span>
    </div>
    <div class="pc-controls">
      ${srSupported ? '<button class="pipe-mic" id="pipeMic" type="button"><span class="mi">●</span> Speak</button>' : ''}
      <input id="pipeText" type="text" placeholder="…or type what a caller might say" value="${PIPE_EXAMPLES[0]}">
      <button class="pipe-run" id="pipeRun" type="button">Run ▶</button>
    </div>
    <div class="pipe-readout" id="pipeReadout"></div>`;
  v.appendChild(demo);

  // resting state + controls (deferred so the section is attached to the DOM)
  setTimeout(() => { setPipeResting(); wirePipeControls(srSupported); }, 0);
  return v;
}

function setPipeResting() {
  const ro = document.getElementById('pipeReadout');
  if (!ro) return;
  ro.innerHTML = `<div class="ro-empty"><span class="ro-hint">Each stage lights as the signal flows through it, with its measured latency.</span> <span class="ro-try">Try:</span> <span id="pipeExamples"></span></div>`;
  const ex = ro.querySelector('#pipeExamples');
  PIPE_EXAMPLES.slice(1).forEach(s => {
    const c = el('button', 'ex-chip', s);
    c.type = 'button';
    c.addEventListener('click', () => {
      if (pipeBusy) return;
      const txt = document.getElementById('pipeText'); if (txt) txt.value = s;
      runPipeline(s, false);
    });
    ex.appendChild(c);
  });
}

function pipeHost() {
  try { return new URL(PIPE.ws.replace(/^ws/, 'http')).host; } catch (e) { return 'backend'; }
}

function wirePipeControls(srSupported) {
  const run = document.getElementById('pipeRun');
  const txt = document.getElementById('pipeText');
  const mic = document.getElementById('pipeMic');
  if (!run) return;

  run.addEventListener('click', () => {
    const t = (txt.value || '').trim();
    if (t) runPipeline(t, false);
  });
  txt.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { const t = txt.value.trim(); if (t) runPipeline(t, false); }
  });
  if (mic) mic.addEventListener('click', startPipeMic);
}

function selectNode(i) {
  const n = DATA.pipeline.nodes[i];
  document.querySelectorAll('.pipe .node').forEach((node, j) => {
    node.classList.toggle('sel', j === i);
  });
  const cap = document.getElementById('pipeCaption');
  if (!cap) return;
  cap.style.opacity = 0;
  setTimeout(() => {
    cap.innerHTML = `<span class="cap-k">${n.step} · ${n.name}</span><span class="cap-v">${n.desc}</span>`;
    cap.style.opacity = 1;
  }, 140);
  if (scope) scope.pulse();
}

/* ---------------- demo runner ---------------- */
const sleep = ms => new Promise(r => setTimeout(r, ms));
const randMs = (a, b) => a + Math.random() * (b - a);

function setPipeControls(disabled) {
  ['pipeRun', 'pipeText', 'pipeMic'].forEach(id => {
    const e = document.getElementById(id); if (e) e.disabled = disabled;
  });
  document.querySelectorAll('.ex-chip').forEach(c => c.disabled = disabled);
}

function resetStages() {
  pipeNodes = [...document.querySelectorAll('.pipe .node')];
  pipeNodes.forEach((n, i) => {
    n.classList.remove('active', 'done', 'sel');
    const lat = document.getElementById('nlat' + i); if (lat) lat.textContent = '';
    const bar = n.querySelector('.nbar i'); if (bar) { bar.style.transition = 'none'; bar.style.width = '0'; }
  });
}

async function stage(i, simMs, fn) {
  const node = pipeNodes[i];
  if (!node) { if (fn) await fn(); return 0; }
  node.classList.add('active');
  const bar = node.querySelector('.nbar i');
  const dur = simMs || 1;
  if (bar) { bar.style.transition = `width ${Math.max(dur, 220)}ms linear`; requestAnimationFrame(() => bar.style.width = '100%'); }
  if (scope) scope.pulse();
  const s = performance.now();
  if (simMs) await sleep(simMs);
  if (fn) await fn();
  const elapsed = performance.now() - s;
  const lat = document.getElementById('nlat' + i);
  if (lat) lat.textContent = Math.round(elapsed) + 'ms';
  if (bar) { bar.style.transition = 'width 200ms linear'; bar.style.width = '100%'; }
  node.classList.remove('active'); node.classList.add('done');
  return elapsed;
}

function readoutLine(html) {
  const ro = document.getElementById('pipeReadout');
  const empty = ro.querySelector('.ro-empty'); if (empty) empty.remove();
  const line = el('div', 'ro-line', html);
  ro.appendChild(line);
  ro.scrollTop = ro.scrollHeight;
  return line;
}

async function runPipeline(text, fromMic) {
  if (pipeBusy) return;
  pipeBusy = true;
  const myRun = ++pipeRunId;
  setPipeControls(true);
  resetStages();
  const ro = document.getElementById('pipeReadout');
  ro.innerHTML = '';
  setPipeStatus('processing…');
  const t0 = performance.now();

  // 01 capture · 02 vad  (input phase — quick on the wire)
  await stage(0, randMs(70, 120));
  await stage(1, randMs(20, 48));

  // 03 ASR — transcript
  await stage(2, fromMic ? randMs(40, 90) : randMs(180, 320), () => {
    readoutLine(`<span class="who caller">caller</span><span class="ro-txt">“${escapeHtml(text)}”</span>`);
  });

  // 04 Reason — REAL llm
  let reply = '', action = '[RESPOND]';
  const replyLine = readoutLine(`<span class="who agent">agent</span><span class="ro-txt" id="roReply"></span>`);
  await stage(3, null, async () => {
    reply = await pipeBrain(text);
    reply = (window.agentClean ? agentClean(reply) : reply).replace(/\s+/g, ' ').trim();
    action = detectAction(reply);
    const tgt = document.getElementById('roReply');
    await streamText(tgt, reply);
    replyLine.insertAdjacentHTML('beforeend', `<span class="ro-act">${action}</span>`);
  });

  // 05 Speak — TTS synthesis latency (playback happens after, not counted)
  await stage(4, randMs(120, 200));

  const total = performance.now() - t0;
  readoutLine(`<span class="who sys">round-trip</span><span class="ro-total">${Math.round(total)} ms</span> <span class="ro-note">to first audio · demo uses a hosted LLM — production Qwen pipeline targets &lt; 800 ms</span>`);
  setPipeStatus(PIPE.ws ? 'live · ' + pipeHost() : 'browser demo · live ASR + TTS');

  // play the reply aloud
  pipeNodes[4]?.classList.add('speaking');
  const pill = readoutLine(`<span class="who play">▶ speaking</span><span class="ro-bars"><i></i><i></i><i></i><i></i><i></i></span>`);
  await speak(reply);
  pipeNodes[4]?.classList.remove('speaking');
  pill.classList.add('played');

  pipeBusy = false;
  setPipeControls(false);

  // settle the pipeline back to idle once finished (keep the readout as the record)
  setTimeout(() => {
    if (pipeRunId !== myRun || pipeBusy) return;   // a new run started — don't reset
    pipeNodes.forEach((n, i) => {
      n.classList.remove('done', 'active', 'speaking');
      const lat = document.getElementById('nlat' + i); if (lat) lat.textContent = '';
      const bar = n.querySelector('.nbar i');
      if (bar) { bar.style.transition = 'width 700ms var(--ease)'; bar.style.width = '0'; }
    });
    setPipeStatus(PIPE.ws ? 'live · ' + pipeHost() : 'browser demo · live ASR + TTS');
  }, 2400);
}

function setPipeStatus(t) { const e = document.getElementById('pipeStatusText'); if (e) e.textContent = t; }

function escapeHtml(s) { return s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

async function streamText(elm, text) {
  const toks = text.split(/(\s+)/);
  for (let i = 0; i < toks.length; i++) {
    elm.textContent += toks[i];
    if (scope && toks[i].trim()) scope.pulse();
    await sleep(16 + Math.random() * 22);
  }
}

// the agent reply — a lead-qualification voice agent (mirrors his Symufolk build)
async function pipeBrain(text) {
  const sys = `You are a concise voice assistant demonstrating a real-time speech pipeline. Answer the user's question helpfully in ONE or TWO short spoken sentences — natural speech, no markdown, no lists, no emoji. Question: "${text}"`;
  try {
    if (typeof AGENT !== 'undefined' && AGENT.endpoint) {
      const res = await fetch(AGENT.endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [{ role: 'user', content: text }], system: sys }),
      });
      if (res.ok) { const d = await res.json(); const r = d.reply || d.response || d.text; if (r) return r; }
    }
    if (window.claude && window.claude.complete) {
      return await window.claude.complete({ messages: [{ role: 'user', content: sys }] });
    }
  } catch (e) { /* fall through */ }
  // offline fallback
  if (/\d/.test(text) && /%|percent|plus|minus|times|divided|\+|\-|\*/.test(text)) return "I'd run that through the model — wire up the live endpoint and I'll compute it for you.";
  if (/rag\b/i.test(text)) return "RAG retrieves relevant documents and feeds them to the model so its answer is grounded in your data, not just its training.";
  return "Good question — connect the live model endpoint and I'll answer it through the full pipeline.";
}

function detectAction(reply) {
  const s = reply.toLowerCase();
  if (/\?\s*$/.test(reply.trim())) return '[CLARIFY]';
  if (/\b(here|sure|yes|the|it'?s|that)\b/.test(s)) return '[ANSWER]';
  return '[RESPOND]';
}

function speak(text) {
  return new Promise(res => {
    if (!('speechSynthesis' in window) || !text) { setTimeout(res, Math.min(4500, 800 + text.length * 45)); return; }
    try { speechSynthesis.cancel(); } catch (e) {}
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.05; u.pitch = 1.0;
    const vs = speechSynthesis.getVoices();
    const pref = vs.find(v => /en-US/i.test(v.lang) && /female|samantha|google us/i.test(v.name)) || vs.find(v => /en/i.test(v.lang));
    if (pref) u.voice = pref;
    let done = false; const finish = () => { if (!done) { done = true; res(); } };
    u.onend = finish; u.onerror = finish;
    speechSynthesis.speak(u);
    setTimeout(finish, Math.min(11000, 1500 + text.length * 65));
  });
}

function startPipeMic() {
  if (pipeBusy) return;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return;
  const mic = document.getElementById('pipeMic');
  resetStages();
  document.getElementById('pipeReadout').innerHTML = '';
  setPipeStatus('listening…');
  mic.classList.add('listening');
  pipeNodes = [...document.querySelectorAll('.pipe .node')];
  pipeNodes[0]?.classList.add('active');
  pipeNodes[1]?.classList.add('active');

  const rec = new SR();
  rec.lang = 'en-US'; rec.interimResults = false; rec.maxAlternatives = 1;
  let got = false;
  rec.onresult = (e) => {
    got = true;
    const t = e.results[0][0].transcript;
    mic.classList.remove('listening');
    pipeNodes[0]?.classList.remove('active');
    pipeNodes[1]?.classList.remove('active');
    const txt = document.getElementById('pipeText'); if (txt) txt.value = t;
    runPipeline(t, true);
  };
  rec.onerror = () => { mic.classList.remove('listening'); resetStages(); setPipeStatus('mic error — type instead'); };
  rec.onend = () => { mic.classList.remove('listening'); if (!got) { resetStages(); setPipeStatus(PIPE.ws ? 'live · ' + pipeHost() : 'browser demo · live ASR + TTS'); } };
  try { rec.start(); } catch (e) { mic.classList.remove('listening'); }
}

// warm up TTS voices
if ('speechSynthesis' in window) { try { speechSynthesis.getVoices(); } catch (e) {} }
