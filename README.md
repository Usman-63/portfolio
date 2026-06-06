# Muhammad Usman — Portfolio

Personal portfolio for **Muhammad Usman**, AI & ML Engineer. Built as an operator-console single-page app with a physics-driven mascot, interactive voice pipeline diagram, and a live AI chat agent.

**Live site:** [muhammadusman.vercel.app](https://muhammadusman.vercel.app) *(update after deploy)*

---

## Features

- **Boot sequence** — terminal-style startup animation on first visit
- **Voice Pipeline** — interactive 5-stage diagram (Capture → VAD → ASR → LLM → TTS)
- **Deployments** — collapsible project cards with full technical detail
- **Lab & Stack** — fine-tuned adapters with progress bars + full tech stack
- **Live AI Agent** — floating mascot chat backed by a real LLM (Qwen2.5-1.5B on HuggingFace Spaces)
- **Voice chat** — mic input via Web Speech API, TTS reply via Speech Synthesis
- **Physics mascot** — gravity-driven character that jumps between content boxes and lands on a perch
- **Keyboard navigation** — arrow keys or 1–5 to switch views

## Stack

Pure vanilla HTML / CSS / JS — no framework, no build step. Deploys as a static site.

| File | Role |
|------|------|
| `Portfolio.html` | Entry point |
| `data.js` | All content (edit this to update the portfolio) |
| `app.js` | Shell — boot, HUD, view builders, navigation |
| `pipeline.js` | Voice pipeline interactive diagram |
| `agent.js` | AI chat agent — routes to HF Space, falls back to canned |
| `mascot.js` | Physics mascot + chat popup |
| `waveform.js` | Canvas oscilloscope in the sidebar |
| `styles.css` | Full design system |

## Deployment

### Vercel (static site)
1. Import this repo into [vercel.com](https://vercel.com)
2. No build config needed — output directory is `./`
3. Deploy

### Chat Agent (HuggingFace Space)
The mascot chat is backed by [`Mercy-62/Usman-Portfolio`](https://huggingface.co/spaces/Mercy-62/Usman-Portfolio) — a FastAPI app serving Qwen2.5-1.5B-Instruct on the free CPU tier.

The endpoint is pre-configured in `agent.js`:
```js
'https://mercy-62-usman-portfolio.hf.space/chat'
```

To override it locally, append `?agent=<your-url>` to the page URL.

## Customisation

All content lives in `data.js` — update the `DATA` object to change anything on the site without touching HTML or CSS.

## Related

- [AgenticSystem](https://github.com/Usman-63/AgenticSystem) — the full real-time voice pipeline described in this portfolio (FastAPI + WebSocket + Silero VAD + faster-Whisper + Qwen/QwQ-32B + Piper TTS)
- [HuggingFace Hub](https://huggingface.co/Mercy-62) — fine-tuned adapters
