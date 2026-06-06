/* ============================================================
   Content — sourced from Muhammad Usman's resume
   ============================================================ */

const DATA = {
  identity: {
    name: ["MUHAMMAD", "USMAN"],
    role: "AI & ML Engineer",
    // streaming tokens — rendered word-by-word like an LLM
    tagline: [
      "I build ", { hl: "agentic systems" }, ", fine-tune ", { hl: "LLMs" },
      ", and ship ", { hl: "production voice AI" },
      " — real-time agents that run live calls end-to-end with ",
      { hl: "zero human handoff" }, ".",
    ],
    stats: [
      { v: "20", u: "B", k: "Param model fine-tuned" },
      { v: "4", u: "", k: "Open-source adapters" },
      { v: "800", u: "ms", k: "Call latency eliminated" },
      { v: "0", u: "", k: "Human-in-the-loop" },
    ],
  },

  pipeline: {
    intro: "The signature build: a fully in-memory, real-time voice agent over WebSocket. Audio never touches disk. Every stage is tuned for one thing — keeping the conversation responsive under load.",
    nodes: [
      {
        step: "01", name: "Capture", tech: "WebM / ffmpeg",
        title: "Browser capture → conversion",
        desc: "Browser captures WebM audio and streams it over a WebSocket. An ffmpeg pass converts the stream in-flight with zero temporary files — nothing is ever written to disk.",
        spec: [["transport", "WebSocket"], ["temp files", "0"], ["format", "WebM → PCM"]],
      },
      {
        step: "02", name: "VAD", tech: "Silero",
        title: "Voice activity detection",
        desc: "Silero VAD gates the stream with a 500 ms silence threshold, deciding precisely when the speaker has finished so the agent never talks over a caller — or hears its own playback.",
        spec: [["model", "Silero VAD"], ["silence", "500 ms"], ["barge-in", "guarded"]],
      },
      {
        step: "03", name: "ASR", tech: "faster-Whisper",
        title: "Speech → text",
        desc: "faster-Whisper (CTranslate2) transcribes with GPU/CPU auto-detection, so the same pipeline runs on whatever hardware a deployment lands on without a code change.",
        spec: [["engine", "CTranslate2"], ["device", "auto GPU/CPU"], ["model", "faster-Whisper"]],
      },
      {
        step: "04", name: "Reason", tech: "Qwen/QwQ-32B",
        title: "LLM + multi-tenant RAG",
        desc: "Qwen/QwQ-32B reasons over per-tenant ChromaDB retrieval (similarity threshold with top-1 fallback). It emits structured action tags — [SEARCH_KB], [API_CALL] — parsed at runtime, so one codebase redeploys as any domain bot via a single config swap.",
        spec: [["llm", "Qwen/QwQ-32B"], ["retrieval", "ChromaDB"], ["dispatch", "action tags"]],
      },
      {
        step: "05", name: "Speak", tech: "Piper TTS",
        title: "Text → speech, streamed",
        desc: "Piper TTS synthesizes the reply and streams audio back to the browser on completion. LLM calls run as asyncio tasks, TTS in a thread-pool executor, with double-checked locking on model singletons.",
        spec: [["tts", "Piper"], ["concurrency", "async + pool"], ["state", "singleton lock"]],
      },
    ],
  },

  deployments: [
    {
      no: "01",
      name: "Lead Qualification & Booking System",
      ctx: "Symufolk · live in production",
      stat: { v: "0", k: "human handoff" },
      tags: ["Node.js", "OpenAI Realtime", "Twilio", "Acuity", "Zapier", "Render"],
      points: [
        "A real-time AI voice agent (OpenAI Realtime API + Twilio Media Streams bridged over WebSocket) runs live outbound calls end-to-end with no human handoff, replacing a manual sales workflow.",
        "Step-based instruction injection updates the agent's context after each confirmed answer via session.update — preventing the model from skipping steps or looping mid-conversation.",
        "Integrated Acuity Scheduling + Twilio Messaging so the agent books trial classes and fires personalised SMS confirmations the moment a slot locks.",
        "Mid-flow correction handling: callers can revise any prior answer (age, slot, name) at any point, and the conversation deterministically resumes from the corrected step.",
        "Deployed on Render with a token-authenticated /zap/call webhook, Zapier trigger, graceful shutdown, and a live SSE log-streaming dashboard for the ops team.",
      ],
    },
    {
      no: "02",
      name: "Agentic AI System",
      ctx: "real-time voice · in-memory pipeline",
      stat: { v: "32", k: "B param LLM" },
      tags: ["FastAPI", "WebSocket", "faster-Whisper", "Silero VAD", "Qwen/QwQ-32B", "Piper TTS", "LangChain", "ChromaDB"],
      points: [
        "A fully in-memory real-time voice pipeline over WebSocket: browser WebM capture → ffmpeg conversion (zero temp files) → Silero VAD → faster-Whisper ASR → Qwen/QwQ-32B → Piper TTS, streamed back on completion.",
        "Async-safe concurrency: LLM calls as asyncio.create_task, TTS in a thread-pool executor, double-checked locking on model singletons, and a processing_active flag keeping the WebSocket loop responsive under load.",
        "Multi-tenant RAG (LangChain + ChromaDB) with per-tenant ingestion, similarity-threshold retrieval with top-1 fallback, and UUID-based deletion — every deployment gets an isolated, updatable knowledge base.",
        "Configurable agent framework: the LLM emits structured action tags ([SEARCH_KB], [API_CALL]) parsed at runtime, making the codebase redeployable as any domain bot by swapping one config file.",
      ],
    },
    {
      no: "03",
      name: "FinEval Benchmark",
      ctx: "NYC TRAE AI Hackathon · 6-hour build",
      stat: { v: "60/40", k: "judge weighting" },
      tags: ["Flask", "Next.js", "React", "Gemini 3", "Fin-o1-14B", "Render", "Vercel"],
      points: [
        "An LLM financial-reasoning benchmark with an automated Gemini 2.5 Pro judge (60% accuracy / 40% reasoning weighting) and a React/Next.js results dashboard.",
        "Led a 3-person team to a working full-stack deployment within a 6-hour hackathon window.",
        "Shipped the harness as the basis for ongoing model-selection decisions, benchmarking Gemini 3 vs. Fin-o1-14B on financial reasoning.",
      ],
    },
    {
      no: "04",
      name: "AI PDF Editor",
      ctx: "Streamlit · layout-preserving rewrites",
      stat: { v: "1:1", k: "layout fidelity" },
      tags: ["Streamlit", "Gemini 2.5", "PyMuPDF"],
      points: [
        "Rewrites documents from plain-English prompts while preserving original fonts, sizes, and layout — edits read as native, not regenerated.",
        "PyMuPDF drives precise text-region manipulation; Gemini 2.5 handles the language transformation behind a single prompt box.",
      ],
    },
  ],

  adapters: [
    { name: "Qwen3-4B · QLoRA", base: "2-phase / Unsloth", desc: "Two-phase QLoRA fine-tune with a 2× training speed-up via Unsloth.", metricLabel: "speed-up", pct: 100, val: "2×" },
    { name: "BART-base · PII mask", base: "200K examples", desc: "PII-masking adapter trained on 200K examples, converging at 0.38 validation loss.", metricLabel: "val loss", pct: 62, val: "0.38" },
    { name: "GPT-oss-20B", base: "AWS SageMaker", desc: "20B-parameter model fine-tuned on a financial-reasoning corpus with distributed multi-GPU training.", metricLabel: "params", pct: 100, val: "20B" },
    { name: "Empathy Research AI", base: "multimodal", desc: "Behavioural-analysis platform capturing audio + transcripts through multimodal pipelines (team of 2).", metricLabel: "modality", pct: 85, val: "audio+text" },
  ],

  stacks: [
    { h: "LLM & Agents", items: ["OpenAI Realtime (GPT-4o)", "LangChain", "LlamaIndex", "Tool Calling", "Gemini", "Together AI"] },
    { h: "Fine-Tuning & ML", items: ["PyTorch", "HF Transformers", "PEFT · QLoRA/LoRA", "Unsloth", "TensorFlow", "scikit-learn"] },
    { h: "Voice & Real-Time", items: ["Twilio Media Streams", "WebSocket pipelines", "Silero VAD", "faster-Whisper", "Piper TTS"] },
    { h: "Retrieval & MLOps", items: ["ChromaDB", "FAISS", "FastAPI", "Docker", "AWS SageMaker", "GCP", "MLflow"] },
  ],

  contacts: [
    { ci: "@", cl: "Email", cv: "usman4443@yahoo.com", href: "mailto:usman4443@yahoo.com" },
    { ci: "in", cl: "LinkedIn", cv: "muhammadusman63", href: "https://linkedin.com/in/muhammadusman63" },
    { ci: "{}", cl: "GitHub", cv: "Usman-63", href: "https://github.com/Usman-63" },
    { ci: "HF", cl: "Hugging Face", cv: "Mercy-62", href: "https://huggingface.co/Mercy-62" },
  ],

  phone: "0349-745-6361",

  meta: {
    location: "Lahore, PK",
    edu: "BS Computer Science · GCU Lahore · 2025",
    current: "AI Engineer @ Symufolk",
  },
};
