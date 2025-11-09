export async function embed(texts: string[]): Promise<number[][]> {
  const out: number[][] = [];
  for (const input of texts) {
    const r = await fetch('http://localhost:11434/api/embeddings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'nomic-embed-text', prompt: input })
    });
    if (!r.ok) throw new Error(`Embeddings failed: ${r.status} ${r.statusText}`);
    const j = await r.json();
    out.push(j.embedding);
  }
  return out;
}
