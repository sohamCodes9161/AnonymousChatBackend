import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

// A replica set (not a standalone mongod) because the app uses multi-document
// transactions (Incognito cleanup, blocking, group changes).
let replSet;

export async function startTestDb() {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replSet.getUri(), { dbName: 'chat-test' });
  // Build the unique / partial indexes the app relies on.
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
}

export async function clearTestDb() {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
}

export async function stopTestDb() {
  await mongoose.disconnect();
  await replSet?.stop();
}
