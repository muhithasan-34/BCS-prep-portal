import { connectDb, disconnectDb } from '../config/db.js';
import { seed } from './seed.js';

await connectDb();
console.log('Seeded:', await seed());
await disconnectDb();
