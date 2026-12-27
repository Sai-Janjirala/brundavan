import app from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import config from './config/env.js';

let server = null;
let shuttingDown = false;

async function start() {
  try {
    await connectDB();

    server = app.listen(config.port, () => {
      console.log(
        `[server] Brundavan Fashions API listening on port ${config.port} (${config.nodeEnv})`,
      );
      console.log(
        `[server] OTP provider: ${config.otp.provider}${config.otp.devMode ? ' (dev OTP enabled)' : ''} | Image storage: ${config.imageStorage} | Google sign-in: ${config.google.clientId ? 'enabled' : 'disabled'}`,
      );
    });

    server.on('error', (error) => {
      console.error('[server] HTTP server error:', error);
      process.exitCode = 1;
    });
  } catch (error) {
    console.error('[server] Failed to start:', error);
    process.exit(1);
  }
}

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[server] ${signal} received. Shutting down gracefully...`);

  const forceExitTimer = setTimeout(() => {
    console.error('[server] Forced shutdown after timeout.');
    process.exit(1);
  }, 10000);
  forceExitTimer.unref();

  try {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
    await disconnectDB();
    clearTimeout(forceExitTimer);
    process.exit(0);
  } catch (error) {
    console.error('[server] Error during shutdown:', error);
    process.exit(1);
  }
}

process.on('SIGINT', () => {
  shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  shutdown('SIGTERM');
});
process.on('unhandledRejection', (reason) => {
  console.error('[server] Unhandled promise rejection:', reason);
});
process.on('uncaughtException', (error) => {
  console.error('[server] Uncaught exception:', error);
  shutdown('uncaughtException');
});

start();
