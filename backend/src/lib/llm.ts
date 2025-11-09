export async function askLlama(prompt: string): Promise<string> {
  const r = await fetch('http://localhost:11434/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'qwen2.5:7b-instruct',
      prompt,
      stream: false,
      options: { temperature: 0.2 }
    })
  });
  if (!r.ok) throw new Error(`LLM failed: ${r.status} ${r.statusText}`);
  const j = await r.json();
  return j.response as string;
}
