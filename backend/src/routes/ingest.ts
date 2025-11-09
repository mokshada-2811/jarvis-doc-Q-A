import { Router } from 'express';
import multer from 'multer';
import crypto from 'crypto';
import { extractPdf } from '../lib/extract/pdf.js';
import { extractDocx } from '../lib/extract/docx.js';
import { extractPptx } from '../lib/extract/pptx.js';
import { chunkText } from '../lib/chunk.js';
import { embed } from '../lib/embeddings.js';
import { index } from '../lib/pinecone.js';

const upload = multer();
const router = Router();

router.post('/', upload.single('file'), async (req, res) => {
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ error: 'No file uploaded' });

    let text = '';
    const name = file.originalname.toLowerCase();

    if (file.mimetype.includes('pdf') || name.endsWith('.pdf')) {
      text = await extractPdf(file.buffer);
    } else if (file.mimetype.includes('word') || name.endsWith('.docx')) {
      text = await extractDocx(file.buffer);
    } else if (file.mimetype.includes('powerpoint') || name.endsWith('.pptx')) {
      text = await extractPptx(file.buffer);
    } else {
      return res.status(400).json({ error: 'Unsupported file type' });
    }

    const chunks = chunkText(text);
    const vectors = await embed(chunks);

    await index.upsert(
      vectors.map((v, i) => ({
        id: crypto.randomUUID(),
        values: v,
        metadata: { text: chunks[i], source: file.originalname, order: i }
      }))
    );

    res.json({ ok: true, message: 'Indexed', chunks: chunks.length });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Ingest failed' });
  }
});

export default router;
