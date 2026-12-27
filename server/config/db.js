import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { DATA_DIR, MONGODB_URI } from './env.js';

let localServer;

export async function connectDb(uri = MONGODB_URI) {
  if (/<[^>]*>/.test(uri)) throw new Error('MONGODB_URI in .env still has a <placeholder>. Replace it, including the < and >.');
  if (!uri) {
    const { MongoMemoryServer } = await import('mongodb-memory-server-core');
    const dbPath = path.join(DATA_DIR, 'db');
    fs.mkdirSync(dbPath, { recursive: true });
    console.log('MONGODB_URI is empty: starting a local MongoDB (the first run downloads it once).');
    try {
      localServer = await MongoMemoryServer.create({
        instance: { dbPath, storageEngine: 'wiredTiger', dbName: 'bcs_prep', launchTimeout: 60_000 },
        binary: { downloadDir: path.join(DATA_DIR, 'mongodb-binaries') },
      });
    } catch (e) {
      // Windows reports a program stopped by its security features as UNKNOWN, EPERM or EACCES.
      if (process.platform === 'win32' && ['UNKNOWN', 'EPERM', 'EACCES'].includes(e.code)) {
        throw new Error('Windows did not allow the downloaded MongoDB program to run. Set MONGODB_URI in .env to use an online or installed MongoDB instead.');
      }
      throw e;
    }
    uri = localServer.getUri('bcs_prep');
  }
  mongoose.set('strictQuery', true);
  // Atlas gives a connection string without a database name; without this, data would land in "test".
  const named = /^mongodb(\+srv)?:\/\/[^/]+\/[^?]/.test(uri);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15_000, ...(named ? {} : { dbName: 'bcs_prep' }) });
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}

export async function disconnectDb() {
  await mongoose.disconnect();
  await localServer?.stop({ doCleanup: false });
}
