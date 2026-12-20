import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { env } from './env.ts';

let memoryServer: MongoMemoryServer | null = null;
let connectionPromise: Promise<typeof mongoose> | null = null;

export type DbMode = 'external' | 'embedded';
let currentMode: DbMode = 'external';

export function getDbMode(): DbMode {
  return currentMode;
}

export async function connectDatabase(): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }
  if (connectionPromise) {
    return connectionPromise;
  }

  connectionPromise = (async () => {
    mongoose.set('strictQuery', true);

    if (env.mongodbUri) {
      currentMode = 'external';
      console.log('Connecting to MongoDB via MONGODB_URI...');
      await mongoose.connect(env.mongodbUri, {
        serverSelectionTimeoutMS: 8000,
      });
      console.log('Connected to external MongoDB.');
      return mongoose;
    }

    // Embedded real MongoDB server for instant MERN preview without external Atlas setup
    currentMode = 'embedded';
    console.log('MONGODB_URI not set — starting embedded MongoDB server for MERN runtime...');
    memoryServer = await MongoMemoryServer.create({
      instance: {
        dbName: 'smart_grocery',
      },
    });
    const uri = memoryServer.getUri();
    await mongoose.connect(uri);
    console.log('Connected to embedded MongoDB server.');
    return mongoose;
  })();

  try {
    return await connectionPromise;
  } catch (err) {
    connectionPromise = null;
    throw err;
  }
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
  connectionPromise = null;
}
