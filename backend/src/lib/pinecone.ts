import { Pinecone } from '@pinecone-database/pinecone';

// v3 SDK: only pass apiKey (no environment)
export const pinecone = new Pinecone({
  apiKey: process.env.PINECONE_API_KEY!,
});

// Use your index name from .env (e.g., "docs")
export const index = pinecone.index(process.env.PINECONE_INDEX!);
