---
'@cavemem/embedding': patch
'cavemem': patch
---

fix(embedding): call Ollama's `/api/embed` so text longer than the model context is truncated instead of failing its whole batch (#71)
