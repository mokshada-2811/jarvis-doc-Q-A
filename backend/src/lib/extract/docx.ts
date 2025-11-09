import mammoth from 'mammoth';

export async function extractDocx(buffer: Buffer) {
  const { value } = await mammoth.extractRawText({ buffer });
  return value || '';
}
