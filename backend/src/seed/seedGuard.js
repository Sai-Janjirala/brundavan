const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export class SeedRefusedError extends Error {
  constructor(message) {
    super(message);
    this.name = 'SeedRefusedError';
  }
}

export function getMongoHosts(uri) {
  const match = String(uri || '').match(/^mongodb(?:\+srv)?:\/\/(?:[^@/?#]*@)?([^/?#]+)/i);
  if (!match) return [];

  return match[1]
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      if (entry.startsWith('[')) {
        const end = entry.indexOf(']');
        return end === -1 ? entry.toLowerCase() : entry.slice(0, end + 1).toLowerCase();
      }
      return entry.split(':')[0].toLowerCase();
    });
}

export function isLocalMongoUri(uri) {
  const hosts = getMongoHosts(uri);
  if (hosts.length === 0) return false;
  return hosts.every((host) => LOCAL_HOSTNAMES.has(host) || host.startsWith('127.'));
}

export function assertSeedAllowed({
  argv = process.argv.slice(2),
  env = process.env,
} = {}) {
  const problems = [];
  const confirmed = Array.isArray(argv) && argv.includes('--confirm-seed');
  const nodeEnv = String(env.NODE_ENV || 'development').trim().toLowerCase();
  const mongoUri = String(env.MONGODB_URI || env.MONGO_URI || '').trim();
  const allowRemote = String(env.SEED_ALLOW_REMOTE_DB || '').trim().toLowerCase() === 'true';

  if (!confirmed) {
    problems.push('missing explicit --confirm-seed flag');
  }
  if (nodeEnv === 'production') {
    problems.push('NODE_ENV=production is never allowed for seeding');
  }
  if (
    String(env.RENDER || '').trim().toLowerCase() === 'true' ||
    String(env.RENDER_SERVICE_ID || '').trim() !== ''
  ) {
    problems.push('Render runtime is never allowed for seeding');
  }
  if (!mongoUri) {
    problems.push('MONGODB_URI is missing');
  } else if (!isLocalMongoUri(mongoUri) && !allowRemote) {
    problems.push(
      'MONGODB_URI is not a local database (set SEED_ALLOW_REMOTE_DB=true only for an explicit non-production staging database)',
    );
  }

  if (problems.length > 0) {
    throw new SeedRefusedError(
      `Refusing to run seed: ${problems.join('; ')}. Use "npm run seed -- --confirm-seed" only against a local or temporary non-production database.`,
    );
  }
}

export default assertSeedAllowed;
