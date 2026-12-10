import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { ensureDefaultRbacSeed } from '../src/services/rbac.service.js';

let replSet = null;

export async function setupTestDb() {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  const uri = replSet.getUri('edunexus_test');
  await mongoose.connect(uri);
  await ensureDefaultRbacSeed();
  return uri;
}

export async function teardownTestDb() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (replSet) {
    await replSet.stop();
    replSet = null;
  }
}
