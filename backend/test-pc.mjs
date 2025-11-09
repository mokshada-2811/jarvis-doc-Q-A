import 'dotenv/config';
import { Pinecone } from '@pinecone-database/pinecone';

const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });

console.log('Listing indexes for this API key/project...');
console.log(await pc.listIndexes()); // should include "docs"
