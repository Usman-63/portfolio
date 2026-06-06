---
title: Usman's Agent
emoji: 🎙️
colorFrom: green
colorTo: gray
sdk: docker
app_port: 7860
pinned: false
---

# Usman's Agent — portfolio chat endpoint

A tiny CPU-friendly chat API that powers the **Agent** module on the portfolio.
The site POSTs the conversation; this returns a reply from a small instruct model.

## Deploy

1. Create a new Space at https://huggingface.co/new-space
   - **SDK:** Docker
   - **Hardware:** CPU basic (free) is fine for a 0.5B–1.5B model
2. Upload the four files in this folder: `app.py`, `requirements.txt`, `Dockerfile`, `README.md`.
3. First boot downloads the model (a few minutes). When the log prints `ready.`, it's live.
4. Your endpoint is: `https://<your-username>-<space-name>.hf.space/chat`

### Pick a model (optional)
Set a **Space variable** `MODEL_ID` to swap the model. CPU-friendly options:
- `Qwen/Qwen2.5-1.5B-Instruct` (default — good quality/speed balance)
- `Qwen/Qwen2.5-0.5B-Instruct` (fastest)
- `HuggingFaceTB/SmolLM2-1.7B-Instruct`
- a model **you fine-tuned** — point `MODEL_ID` at your repo

Other tunables (Space variables): `MAX_NEW_TOKENS` (default 256), `HISTORY_TURNS` (default 8).

## Wire it to the portfolio

Pick any one:
- **Quick test** — append `?agent=https://<your-username>-<space-name>.hf.space/chat` to the portfolio URL.
- **Persist on this browser** — run once in the dev console:
  `localStorage.setItem('agentEndpoint', 'https://<your-username>-<space-name>.hf.space/chat')`
- **Permanent** — set `endpoint` in `agent.js` (the `AGENT` object at the top).

When no endpoint is set, the portfolio uses a built-in fallback so the agent is never dead.

## Contract

`POST /chat`
```json
{
  "messages": [{ "role": "user", "content": "What does Usman build?" }],
  "system": "You are Usman's portfolio agent. ..."
}
```
Response:
```json
{ "reply": "Usman builds production voice agents …" }
```

`GET /` returns `{ "status": "ok", "model": "..." }` for a health check.

## Notes
- `allow_origins=["*"]` is open for convenience — tighten it to your portfolio's
  origin once you know it.
- The portfolio already sends a rich `system` prompt describing Usman's
  background, so even a small model answers on-topic.
