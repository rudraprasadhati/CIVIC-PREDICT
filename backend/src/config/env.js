const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const config = {
  port: parseInt(process.env.PORT || '5001', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/civicpredict',
  jwtSecret: process.env.JWT_SECRET || 'civicpredict_dev_fallback_secret_change_in_prod',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  escalationIntervalMs: parseInt(process.env.ESCALATION_CHECK_INTERVAL_MS || '300000', 10),
  useInMemoryDb: process.env.USE_IN_MEMORY_DB === 'true',
};

module.exports = config;

