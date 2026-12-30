import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(backendDir, '..');
dotenv.config({ path: path.join(backendDir, '.env') });

function parseArgs(argv) {
  const args = { outDir: '' };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--out' && argv[index + 1]) {
      args.outDir = argv[index + 1];
      index += 1;
    } else if (arg.startsWith('--out=')) {
      args.outDir = arg.slice('--out='.length);
    }
  }
  return args;
}

function timestamp(date = new Date()) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function serializeProduct(doc) {
  const raw = typeof doc?.toJSON === 'function' ? doc.toJSON() : { ...doc };
  if (raw._id && !raw.id) raw.id = String(raw._id);
  delete raw.__v;
  return raw;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const mongoUri = (process.env.MONGODB_URI || process.env.MONGO_URI || '').trim();
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required to export products.');
  }

  const dbName = (process.env.MONGODB_DB_NAME || '').trim() || undefined;
  const outDir = path.resolve(
    args.outDir || process.env.EXPORT_DIR || path.join(repoRoot, 'backups'),
  );

  const { default: Product } = await import('../src/models/Product.js');

  await mongoose.connect(mongoUri, dbName ? { dbName } : {});
  try {
    const products = await Product.find({}).sort({ createdAt: 1, _id: 1 }).lean();
    const exportedAt = new Date();
    const payload = {
      exportedAt: exportedAt.toISOString(),
      collection: 'products',
      database: dbName || mongoose.connection.name || '',
      count: products.length,
      products: products.map(serializeProduct),
    };

    await fs.mkdir(outDir, { recursive: true });
    const filePath = path.join(outDir, `products-export-${timestamp(exportedAt)}.json`);
    await fs.writeFile(filePath, `${JSON.stringify(payload, null, 2)}\n`, {
      encoding: 'utf8',
      flag: 'wx',
    });

    console.log(`[export] Exported ${products.length} product(s) to ${filePath}`);
    console.log('[export] Read-only export complete. No secrets or customer data included.');
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
}

main().catch((error) => {
  console.error('[export] Failed:', error?.message || error);
  process.exitCode = 1;
});
