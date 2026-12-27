import mongoose from 'mongoose';

import config from './env.js';

mongoose.set('bufferCommands', false);

const CONNECT_OPTIONS = {
  serverSelectionTimeoutMS: 10000,
  maxPoolSize: 10,
};

export async function connectDB() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;

  mongoose.set('strictQuery', true);

  const options = { ...CONNECT_OPTIONS };
  if (config.mongoDbName) options.dbName = config.mongoDbName;

  await mongoose.connect(config.mongoUri, options);
  console.log(`[db] MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
  return mongoose.connection;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState === 0) return;
  await mongoose.disconnect();
  console.log('[db] MongoDB disconnected');
}

export async function runInTransaction(work) {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => work(session));
  } finally {
    await session.endSession();
  }
}
