/* ============================================================
   Agent module — a live portfolio agent primed with Usman's
   background. Routes to a configurable HF Space endpoint; falls
   back to the in-prototype brain, then to a canned responder so
   it is never dead.
   ============================================================ */

const AGENT = {
  // Point this at your Hugging Face Space, e.g.
  //   https://<user>-<space>.hf.space/chat
  // or override live with ?agent=<url> in the address bar.
  endpoint: new URLSearchParams(location.search).get('agent')
    || localStorage.getItem('agentEndpoint')
    || 'https://mercy-62-usman-portfolio.hf.space/chat',
  model: 'Qwen2.5-1.5B-Instruct · cpu',
};

const AGENT_SUGGESTS = [
  "What does Usman actually build?",
  "Explain the voice pipeline",
  "Which models has he fine-tuned?",
  "Is he available for work?",
];

let agentHistory = [];     // {role, content}
let agentBusy = false;
let agentGreeted = false;
let agentVoice = false;   // when true, the next reply is spoken aloud

function agentSystemPrompt() {
  const d = DATA;
  const deps = d.deployments.map(p => `- ${p.name} (${p.ctx}): ${p.points[0]}`).join('\n');
  const adps = d.adapters.map(a => `- ${a.name}: ${a.desc}`).join('\n');
  const stacks = d.stacks.map(s => `${s.h}: ${s.items.join(', ')}`).join('\n');
  return `You are "Usman's Agent", the portfolio assistant for Muhammad Usman, an AI & ML Engineer based in ${d.meta.location} (currently ${d.meta.current}; ${d.meta.edu}).

You speak ON HIS BEHALF to recruiters, founders, and engineers visiting his portfolio. Voice: confident, concise, technical, friendly. Keep answers to 2–4 sentences unless asked for detail. Never invent facts that are not in the background below — if you don't know, say so and point them to his contact details (email usman4443@yahoo.com, GitHub Usman-63, Hugging Face Mercy-62). If asked something unrelated to Usman or his work, briefly answer then steer back to what he can build.

== BACKGROUND ==
Specialty: agentic systems, LLM fine-tuning, and production voice AI. He has shipped real-time voice agents that run live calls end-to-end with zero human handoff, released 4 open-source LLM adapters, and fine-tuned a 20B model on AWS SageMaker.

Signature build — a fully in-memory real-time voice pipeline over WebSocket: browser capture → ffmpeg (zero temp files) → Silero VAD (500ms) → faster-Whisper ASR → Qwen/QwQ-32B with multi-tenant ChromaDB RAG → Piper TTS, streamed back. Async-safe concurrency keeps the socket responsive; the LLM emits action tags ([SEARCH_KB], [API_CALL]) so one codebase redeploys as any domain bot via a config swap.

Projects:
${deps}

Fine-tuned / open-source:
${adps}

Stack:
${stacks}

He is open to roles and freelance work involving voice agents, agentic systems, and LLM fine-tuning — especially anything that must run in production with no human in the loop.`;
}

async function agentComplete(userText) {
  agentHistory.push({ role: 'user', content: userText });
  const sys = agentSystemPrompt();
  const primed = [
    { role: 'user', content: sys },
    { role: 'assistant', content: "Understood — I'm Muhammad Usman's portfolio agent. Ask me about his projects, the voice pipeline, models he's fine-tuned, his stack, or availability." },
    ...agentHistory,
  ];

  let reply;
  try {
    if (AGENT.endpoint) {
      const res = await fetch(AGENT.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: agentHistory, system: sys }),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      reply = data.reply || data.response || data.text
        || (data.choices && data.choices[0] && (data.choices[0].message?.content || data.choices[0].text));
      if (!reply) throw new Error('empty response');
    } else if (window.claude && window.claude.complete) {
      reply = await window.claude.complete({ messages: primed });
    } else {
      throw new Error('no-brain');
    }
  } catch (e) {
    reply = agentFallback(userText);
  }
  reply = agentClean((reply || '').trim());
  agentHistory.push({ role: 'assistant', content: reply });
  return reply;
}

// strip light markdown so the bubble reads as clean prose
function agentClean(s) {
  return s
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(/^\s*[-*]\s+/gm, '• ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// Canned responder so the agent still answers if no brain is reachable.
function agentFallback(q) {
  const s = q.toLowerCase();
  if (/pipeline|voice|asr|tts|whisper|vad/.test(s))
    return "His signature build is a fully in-memory real-time voice pipeline over WebSocket: capture → Silero VAD → faster-Whisper → Qwen/QwQ-32B with ChromaDB RAG → Piper TTS, streamed back with zero dead air. See the Voice Pipeline module for the full flow.";
  if (/fine.?tun|model|adapter|qlora|lora|hugging/.test(s))
    return "He's released 4 open-source adapters on Hugging Face — including a 2-phase QLoRA Qwen3-4B (2× speed-up via Unsloth) and a BART-base PII masker (0.38 val loss) — and fine-tuned a 20B GPT-oss model on AWS SageMaker. The Lab & Stack module has details.";
  if (/avail|hire|work|contact|reach|email/.test(s))
    return "Yes — he's open to roles and freelance work in voice agents, agentic systems, and LLM fine-tuning. Reach him at usman4443@yahoo.com, or GitHub (Usman-63) and Hugging Face (Mercy-62).";
  if (/project|build|do|experience|symufolk/.test(s))
    return "At Symufolk he shipped a hands-free outbound voice agent (OpenAI Realtime + Twilio) that qualifies leads and books classes with no human involved, plus an agentic RAG voice system and a financial-reasoning benchmark. Check the Deployments module.";
  return "I'm Usman's portfolio agent. Ask me about his voice-AI pipeline, the LLM adapters he's fine-tuned, his stack, or whether he's available for work. (Tip: wire up the live model by adding ?agent=<your-space-url>.)";
}

/* ---------------- UI ----------------
   The chat UI is rendered by mascot.js into the floating popup,
   reusing the ids #agentThread / #agentInput / #agentSend / #agentSuggests.
   ------------------------------------ */

function agentMsgEl(role) {
  const m = document.createElement('div');
  m.className = 'msg ' + role;
  const avatar = role === 'bot' ? 'MU' : 'YOU';
  m.innerHTML = `<span class="avatar">${avatar}</span><div class="bubble"></div>`;
  return m;
}

function agentAppend(role, text, stream) {
  const thread = document.getElementById('agentThread');
  const m = agentMsgEl(role);
  thread.appendChild(m);
  const bubble = m.querySelector('.bubble');
  thread.scrollTop = thread.scrollHeight;
  if (!stream) { bubble.textContent = text; return Promise.resolve(); }
  return new Promise(res => {
    const tokens = text.split(/(\s+)/);
    let i = 0;
    (function tick() {
      if (i >= tokens.length) { res(); return; }
      bubble.textContent += tokens[i++];
      thread.scrollTop = thread.scrollHeight;
      if (scope && tokens[i - 1].trim()) scope.pulse();
      setTimeout(tick, 14 + Math.random() * 28);
    })();
  });
}

function agentThinking(on) {
  const thread = document.getElementById('agentThread');
  let t = document.getElementById('agentThinking');
  if (on) {
    if (t) return;
    t = document.createElement('div');
    t.id = 'agentThinking';
    t.className = 'msg bot';
    t.innerHTML = `<span class="avatar">MU</span><div class="bubble thinking"><i></i><i></i><i></i></div>`;
    thread.appendChild(t);
    thread.scrollTop = thread.scrollHeight;
  } else if (t) {
    t.remove();
  }
}

async function agentSend(text) {
  agentBusy = true;
  const sg = document.getElementById('agentSuggests');
  if (sg) sg.style.display = 'none';   // collapse starters once the chat begins
  const input = document.getElementById('agentInput');
  const send = document.getElementById('agentSend');
  if (input) input.disabled = true;
  if (send) send.disabled = true;
  document.querySelectorAll('.sg-chip').forEach(c => c.disabled = true);

  agentAppend('user', text, false);
  if (scope) scope.pulse();
  agentThinking(true);

  let reply;
  try { reply = await agentComplete(text); }
  catch (e) { reply = agentFallback(text); }

  agentThinking(false);
  await agentAppend('bot', reply, true);

  // speak the reply when the turn came in by voice
  if (agentVoice && typeof speak === 'function') { speak(reply); }
  agentVoice = false;

  agentBusy = false;
  if (input) { input.disabled = false; input.focus(); }
  if (send) send.disabled = false;
  document.querySelectorAll('.sg-chip').forEach(c => c.disabled = false);
}

function agentGreet() {
  if (agentGreeted) return;
  agentGreeted = true;
  const intro = AGENT.endpoint
    ? "Hi — I'm Usman's agent, running on his own model. Ask me anything about his work."
    : "Hi — I'm Usman's agent. Ask me about his voice-AI pipeline, the models he's fine-tuned, his stack, or whether he's open to work.";
  agentAppend('bot', intro, true);
}

/* ---------------- TTS (browser Speech Synthesis) ---------------- */
function speak(text) {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const utt = new SpeechSynthesisUtterance(text);
  utt.rate = 1.05;
  utt.pitch = 1;
  window.speechSynthesis.speak(utt);
}
