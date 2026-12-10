import mongoose from 'mongoose';
import { env } from './env.js';

let memoryServer = null;
let usingInMemoryFallback = false;

export function isUsingInMemoryDb() {
  return usingInMemoryFallback;
}

async function startInMemoryReplSet() {
  const { MongoMemoryReplSet } = await import('mongodb-memory-server');
  memoryServer = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  usingInMemoryFallback = true;
  const uri = memoryServer.getUri('edunexus_erp');
  console.log('[DB] Using MongoMemoryReplSet:', uri);
  return uri;
}

export async function connectDB(uriOverride = null) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  let uri = uriOverride || env.mongodbUri;
  mongoose.set('strictQuery', true);

  if (env.useInMemoryDb && !uriOverride) {
    uri = await startInMemoryReplSet();
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
    return mongoose.connection;
  }

  const isLocalUri = uri.includes('127.0.0.1') || uri.includes('localhost');
  const timeoutMs = env.nodeEnv === 'development' && isLocalUri ? 3500 : 10000;

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: timeoutMs });
    return mongoose.connection;
  } catch (err) {
    if (env.nodeEnv === 'development' && isLocalUri && !uriOverride) {
      console.warn(
        `[DB] Local MongoDB not reachable at ${uri} (${err.message}). Falling back to embedded MongoMemoryReplSet for development.`
      );
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect().catch(() => {});
      }
      const memUri = await startInMemoryReplSet();
      await mongoose.connect(memUri, { serverSelectionTimeoutMS: 10000 });
      return mongoose.connection;
    }
    throw err;
  }
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
  usingInMemoryFallback = false;
}

export async function runInTransaction(fn) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } catch (err) {
    if (
      err?.message?.includes('Transaction numbers are only allowed on a replica set') ||
      err?.codeName === 'IllegalOperation'
    ) {
      return fn(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}
