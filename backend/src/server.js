const app = require('./app');
const config = require('./config/env');
const { connectDatabase, disconnectDatabase } = require('./config/db');
const { runScheduledSlaAndRiskSweep } = require('./services/escalationEngine');
const User = require('./models/User');
const { seedDatabase } = require('./seed/seedData');

let sweepTimer = null;

async function startServer() {
  try {
    const dbInfo = await connectDatabase();
    console.log(`[CivicPredict] Connected to database (${dbInfo.mode})`);

    if (dbInfo.mode === 'in-memory') {
      const existingUsers = await User.countDocuments();
      if (existingUsers === 0) {
        console.log('[CivicPredict] Empty in-memory DB detected — loading synthetic demo data...');
        const summary = await seedDatabase({ clearExisting: false });
        console.log('[CivicPredict] Demo seed ready:', summary);
      }
    }

    const server = app.listen(config.port, () => {
      console.log(`[CivicPredict] Backend API running on http://localhost:${config.port}`);
    });

    // Periodic idempotent SLA breach & predictive risk sweep
    sweepTimer = setInterval(async () => {
      try {
        const result = await runScheduledSlaAndRiskSweep({ triggerEvent: 'scheduled_interval' });
        if (result.newlyBreached > 0 || result.newEscalations > 0) {
          console.log('[CivicPredict Scheduler]', result);
        }
      } catch (err) {
        console.error('[CivicPredict Scheduler Error]', err.message);
      }
    }, config.escalationIntervalMs);

    const gracefulShutdown = async (signal) => {
      console.log(`\n[CivicPredict] ${signal} received. Shutting down gracefully...`);
      if (sweepTimer) clearInterval(sweepTimer);
      server.close(async () => {
        await disconnectDatabase();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  } catch (err) {
    console.error('[CivicPredict Startup Failure]', err.message);
    process.exit(1);
  }
}

startServer();
