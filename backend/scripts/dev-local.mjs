import { spawn } from 'node:child_process';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(backendDir);
dotenv.config({ path: path.join(backendDir, '.env') });

let replSet = null;
let apiProcess = null;
let shuttingDown = false;

function runNode(args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      cwd: backendDir,
      env,
      stdio: 'inherit',
    });
    child.on('error', reject);
    child.on('exit', (code, signal) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`${args.join(' ')} exited with ${code ?? signal}`));
      }
    });
  });
}

async function stop() {
  if (shuttingDown) return;
  shuttingDown = true;
  if (apiProcess && !apiProcess.killed) {
    apiProcess.kill('SIGTERM');
  }
  if (replSet) {
    const instance = replSet;
    replSet = null;
    await instance.stop().catch(() => {});
  }
}

process.on('SIGINT', () => {
  void stop().finally(() => process.exit(0));
});
process.on('SIGTERM', () => {
  void stop().finally(() => process.exit(0));
});

async function main() {
  // Explicit local-only mode: never used by the production start command.
  process.env.NODE_ENV = 'development';
  process.env.COOKIE_SAME_SITE = process.env.COOKIE_SAME_SITE || 'lax';
  process.env.COOKIE_SECURE = process.env.COOKIE_SECURE || 'false';

  console.log('[local] Starting temporary MongoDB replica set for local development...');
  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger', name: 'brundavanlocal' },
  });
  const uri = replSet.getUri('brundavan_local');
  process.env.MONGODB_URI = uri;
  process.env.MONGODB_DB_NAME = 'brundavan_local';
  console.log(`[local] Temporary MongoDB ready: ${uri}`);

  // Temporary local MongoDB only: pass the explicit confirmation flag that
  // normal "npm run seed" requires, and keep NODE_ENV non-production.
  await runNode(['src/seed/seed.js', '--confirm-seed'], process.env);

  console.log('[local] Starting API with local environment...');
  apiProcess = spawn(process.execPath, ['src/server.js'], {
    cwd: backendDir,
    env: process.env,
    stdio: 'inherit',
  });
  apiProcess.on('error', async (error) => {
    console.error('[local] Failed to start API:', error);
    await stop();
    process.exit(1);
  });
  apiProcess.on('exit', async (code) => {
    if (shuttingDown) return;
    console.log(`[local] API exited (${code ?? 'signal'}). Stopping temporary MongoDB...`);
    await stop();
    process.exit(code ?? 0);
  });
}

main().catch(async (error) => {
  console.error('[local] Failed:', error?.message || error);
  await stop();
  process.exit(1);
});
