import { Router } from 'express';
import { embed } from '../lib/embeddings.js';
import { index } from '../lib/pinecone.js';
import { askLlama } from '../lib/llm.js';

const router = Router();

// Simple heuristic thresholds
const MIN_MATCHES = 2;
const MIN_SCORE = 0.75; // cosine similarity threshold (adjust to taste)

function isCasual(question: string) {
  const q = question.toLowerCase();
  return /^(hi|hello|hey|yo|sup|what'?s up|who are you|what can you do)/.test(q);
}

router.post('/', async (req, res) => {
  try {
    const { question, topK = 5 } = req.body as { question: string; topK?: number };
    if (!question) return res.status(400).json({ error: 'Missing question' });

    // If the user is just chatting, skip retrieval entirely
    if (isCasual(question)) {
      const prompt = `You are Jarvis, a helpful assistant for document Q&A and casual chat.

User: ${question}
Assistant:`;
      const answer = await askLlama(prompt); // direct chat
      return res.json({ answer, mode: 'chat' });
    }

    // Normal RAG path
    const [qvec] = await embed([question]);
    const results = await index.query({ vector: qvec, topK, includeMetadata: true });

    const matches = (results.matches || []).filter(m => (m.score ?? 0) >= MIN_SCORE);
    const context = matches.map(m => (m.metadata as any)?.text || '').join('\n\n---\n\n');

    // If retrieval is weak, fall back to general chat
    if (matches.length < MIN_MATCHES || !context.trim()) {
      const prompt = `You are Jarvis. The user asked a question that isn't clearly answered by uploaded documents.
Answer helpfully and concisely using your general knowledge.

User: ${question}
Assistant:`;
      const answer = await askLlama(prompt);
      return res.json({ answer, mode: 'chat-fallback' });
    }

    // RAG answer
    const prompt = `You are Jarvis. Use ONLY the context when it answers the question. 
If the context is insufficient, say so briefly and offer a next step.

Context:
${context}

Question: ${question}
Answer:`;
    const answer = await askLlama(prompt);
    res.json({
      answer,
      mode: 'rag',
      citations: matches.map(m => ({ score: m.score, source: (m.metadata as any)?.source })),
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Query failed' });
  }
});

export default router;
