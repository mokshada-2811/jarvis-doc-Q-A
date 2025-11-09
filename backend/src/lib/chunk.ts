export function chunkText(text: string, chunkSize = 800, overlap = 120) {
  const words = text.split(/\s+/);
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += chunkSize - overlap) {
    const slice = words.slice(i, i + chunkSize).join(' ');
    if (slice.trim().length) chunks.push(slice);
  }
  return chunks;
}
