import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import streamRouter from './routes/stream.js';
import ingestRouter from './routes/ingest.js';
import queryRouter from './routes/query.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Mount your main routes
app.use('/ingest', ingestRouter);
app.use('/query', queryRouter);
app.use('/stream', streamRouter);

// ✅ Add this just before app.listen
app.get('/', (req, res) => {
  res.send('✅ Jarvis backend is running');
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`✅ Backend running on port ${PORT}`));
