import officeParser from 'officeparser';

export async function extractPptx(buffer: Buffer) {
  const text: string = await officeParser.parseOfficeAsync(buffer);
  return text || '';
}
