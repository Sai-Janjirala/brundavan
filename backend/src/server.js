import app from './app.js';
import { isCloudinaryConfigured } from './config/cloudinary.js';
import { connectDB, disconnectDB } from './config/db.js';
import config from './config/env.js';
import { getNimbusPostStatus } from './config/nimbuspost.js';
import { safeErrorText } from './utils/redact.js';

let server = null;
let shuttingDown = false;

async function start() {
  try {
    await connectDB();

    // Never mutate catalog data on startup. Seeding/cleanup is explicit and
    // guarded by src/seed/seedGuard.js; production startup only connects and serves.
    server = app.listen(config.port, () => {
      const shipping = getNimbusPostStatus();
      let shippingSummary;
      if (!shipping.configured) {
        shippingSummary = 'disabled (NIMBUSPOST_API_KEY / NIMBUSPOST_API_SECRET missing)';
      } else if (!shipping.warehouseConfigured) {
        shippingSummary = 'credentials loaded, NIMBUSPOST_WAREHOUSE_NAME missing';
      } else {
        shippingSummary = `enabled (warehouse: ${shipping.warehouseName})`;
      }
      const storageSummary = isCloudinaryConfigured()
        ? 'cloudinary (configured)'
        : config.imageStorage;

      console.log(
        `[server] Brundavan Fashions API listening on port ${config.port} (${config.nodeEnv})`,
      );
      console.log(
        `[server] OTP provider: ${config.otp.provider}${config.otp.devMode ? ' (dev OTP enabled)' : ''} | Image storage: ${storageSummary} | Google sign-in: ${config.google.clientId ? 'enabled' : 'disabled'}`,
      );
      console.log(`[server] NimbusPost shipping: ${shippingSummary}`);
    });

    server.on('error', (error) => {
      console.error('[server] HTTP server error:', safeErrorText(error));
      process.exitCode = 1;
    });
  } catch (error) {
    console.error('[server] Failed to start:', safeErrorText(error));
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
    console.error('[server] Error during shutdown:', safeErrorText(error));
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
  console.error('[server] Unhandled promise rejection:', safeErrorText(reason));
});
process.on('uncaughtException', (error) => {
  console.error('[server] Uncaught exception:', safeErrorText(error));
  shutdown('uncaughtException');
});

start();
