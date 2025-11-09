import { Router } from 'express';
import { embed } from '../lib/embeddings.js';
import { index } from '../lib/pinecone.js';

const router = Router();

router.post('/', async (req, res) => {
  try {
    const { question, topK = 5 } = req.body || {};
    if (!question) return res.status(400).end('Missing question');

    // 1) Embed & retrieve
    const [qvec] = await embed([question]);
    const results = await index.query({ vector: qvec, topK, includeMetadata: true });

    const context = (results.matches || [])
      .map(m => (m.metadata as any)?.text || '')
      .filter(Boolean)
      .join('\n\n---\n\n');

    // 2) Build prompt — if no context, allow normal helpful chat
    const hasContext = context.trim().length > 0;
    const prompt = hasContext
      ? `You are a helpful assistant. Use ONLY the context when it answers the question.
If the context is insufficient, say you don't know briefly and suggest uploading relevant docs.

Context:
${context}

Question: ${question}
Answer:`
      : `You are a helpful assistant named Jarvis. The user asked a general question without document context.
Answer helpfully and concisely.

User: ${question}
Assistant:`;

    // 3) Stream setup
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Transfer-Encoding', 'chunked');

    // 4) Call Ollama with streaming ON (stronger anti-repeat settings)
    const r = await fetch('http://localhost:11434/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'qwen2.5:7b-instruct', // or 'llama3.2'
        prompt,
        stream: true,
        options: {
          temperature: 0.2,
          repeat_penalty: 1.2,
          presence_penalty: 0.2,
          frequency_penalty: 0.4,
          top_p: 0.9,
          top_k: 40
        }
      })
    });

    if (!r.ok || !r.body) {
      res.status(500).end(`LLM error: ${r.status} ${r.statusText}`);
      return;
    }

    const reader = r.body.getReader();
    const decoder = new TextDecoder();
    let wroteAny = false;

    // 5) Forward ONLY incremental tokens from NDJSON
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });

      for (const line of chunk.split('\n')) {
        const s = line.trim();
        if (!s) continue;
        try {
          const obj = JSON.parse(s);
          if (obj.response) {
            res.write(obj.response); // write only the piece
            wroteAny = true;
          }
        } catch {
          // ignore partial JSON lines
        }
      }
    }

    // 6) Fallback: if no tokens streamed, do a non-stream single call (same anti-repeat)
    if (!wroteAny) {
      const r2 = await fetch('http://localhost:11434/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'qwen2.5:7b-instruct',
          prompt,
          stream: false,
          options: {
            temperature: 0.2,
            repeat_penalty: 1.2,
            presence_penalty: 0.2,
            frequency_penalty: 0.4,
            top_p: 0.9,
            top_k: 40
          }
        })
      });
      if (r2.ok) {
        const j = await r2.json();
        if (j?.response) res.write(j.response);
      }
    }

    res.end();
  } catch (err: any) {
    res.status(500).end(err?.message || 'Streaming failed');
  }
});

export default router;
