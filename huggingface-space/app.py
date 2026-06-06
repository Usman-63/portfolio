"""
Usman's Agent — a tiny CPU-friendly chat endpoint for the portfolio.

Deploy on a Hugging Face Space (SDK: Docker). The portfolio frontend POSTs
to /chat with { messages: [...], system: "..." } and expects { reply: "..." }.

Swap the model with the MODEL_ID env var. Defaults to a small instruct model
that runs acceptably on the free CPU tier.
"""
import os
import torch
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from transformers import AutoModelForCausalLM, AutoTokenizer

MODEL_ID = os.environ.get("MODEL_ID", "Qwen/Qwen2.5-1.5B-Instruct")
MAX_NEW_TOKENS = int(os.environ.get("MAX_NEW_TOKENS", "256"))
HISTORY_TURNS = int(os.environ.get("HISTORY_TURNS", "8"))  # keep context small on CPU

print(f"[boot] loading {MODEL_ID} …")
tokenizer = AutoTokenizer.from_pretrained(MODEL_ID)
model = AutoModelForCausalLM.from_pretrained(MODEL_ID, torch_dtype=torch.float32)
model.eval()
torch.set_num_threads(os.cpu_count() or 2)
print("[boot] ready.")

app = FastAPI(title="Usman's Agent")

# CORS so the static portfolio (different origin) can call this Space.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],          # tighten to your portfolio origin in production
    allow_methods=["POST", "GET", "OPTIONS"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    messages: list           # [{ "role": "user"|"assistant", "content": "..." }]
    system: str | None = None


@app.get("/")
def health():
    return {"status": "ok", "model": MODEL_ID}


@app.post("/chat")
def chat(req: ChatRequest):
    msgs = []
    if req.system:
        msgs.append({"role": "system", "content": req.system})
    # keep only the most recent turns so CPU latency stays sane
    msgs += [m for m in req.messages if m.get("role") in ("user", "assistant")][-HISTORY_TURNS:]

    inputs = tokenizer.apply_chat_template(
        msgs, add_generation_prompt=True, return_tensors="pt"
    )
    with torch.no_grad():
        out = model.generate(
            inputs,
            max_new_tokens=MAX_NEW_TOKENS,
            do_sample=True,
            temperature=0.6,
            top_p=0.9,
            repetition_penalty=1.1,
            pad_token_id=tokenizer.eos_token_id,
        )
    reply = tokenizer.decode(out[0][inputs.shape[1]:], skip_special_tokens=True).strip()
    return {"reply": reply}
