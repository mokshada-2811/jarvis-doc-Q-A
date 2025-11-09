// Fix for CommonJS compatibility (so pdf-parse works in ESM)
import pkg from 'pdf-parse';
const pdf: any = pkg;

export async function extractPdf(buffer: Buffer) {
  const data = await pdf(buffer);
  return data.text || '';
}
