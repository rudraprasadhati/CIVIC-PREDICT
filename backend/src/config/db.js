const mongoose = require('mongoose');
const config = require('./env');

let memoryServer = null;

async function connectDatabase(options = {}) {
  const useMemory = options.useMemory ?? config.useInMemoryDb;

  mongoose.set('strictQuery', true);

  if (useMemory) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    const memUri = memoryServer.getUri();
    await mongoose.connect(memUri, { serverSelectionTimeoutMS: 5000 });
    return { mode: 'in-memory', uri: memUri };
  }

  try {
    await mongoose.connect(config.mongodbUri, {
      serverSelectionTimeoutMS: 5000,
    });
    return { mode: 'mongodb', uri: config.mongodbUri };
  } catch (err) {
    throw new Error(
      `Failed to connect to MongoDB at ${config.mongodbUri}. Ensure MongoDB is running or configure MONGODB_URI in backend/.env. Original error: ${err.message}`
    );
  }
}

async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = {
  connectDatabase,
  disconnectDatabase,
};

