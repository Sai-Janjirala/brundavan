import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import morgan from 'morgan';

import config from './config/env.js';
import { getNimbusPostStatus } from './config/nimbuspost.js';
import { globalLimiter } from './middleware/rateLimit.middleware.js';
import sanitizeBody from './middleware/sanitize.middleware.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import apiRouter from './routes/index.js';
import ApiError from './utils/ApiError.js';

const app = express();

const DB_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

if (config.trustProxy) {
  app.set('trust proxy', 1);
}

app.disable('x-powered-by');
app.use(helmet());
app.use(compression());

if (config.nodeEnv !== 'test') {
  app.use(morgan(config.isProd ? 'combined' : 'dev'));
}

const corsOptions = {
  origin(origin, callback) {
    if (!origin || config.corsOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new ApiError(403, 'Origin is not allowed by CORS.'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 86400,
};

app.use(cors(corsOptions));
app.use(
  express.json({
    limit: '2mb',
    verify: (req, _res, buffer) => {
      req.rawBody = buffer;
    },
  }),
);
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(cookieParser());
app.use(sanitizeBody);

function healthCheck(_req, res) {
  const shipping = getNimbusPostStatus();
  return res.status(200).json({
    success: true,
    message: 'OK',
    data: {
      status: 'ok',
      uptimeSeconds: Math.round(process.uptime()),
      revision: /^[a-f0-9]{40}$/i.test(process.env.RENDER_GIT_COMMIT || '')
        ? process.env.RENDER_GIT_COMMIT
        : undefined,
      environment: config.nodeEnv,
      db: DB_STATES[mongoose.connection.readyState] || 'unknown',
      shipping: {
        provider: 'nimbuspost',
        configured: shipping.configured,
        warehouseConfigured: shipping.warehouseConfigured,
      },
      timestamp: new Date().toISOString(),
    },
  });
}

app.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'Brundavan Fashions API',
    data: {
      name: 'Brundavan Fashions API',
      version: '2.0.0',
      environment: config.nodeEnv,
      health: '/api/health',
      endpoints: {
        auth: '/api/auth',
        categories: '/api/categories',
        products: '/api/products',
        orders: '/api/orders',
        payments: '/api/payments',
        shipping: '/api/shipping',
        users: '/api/users',
        admin: '/api/admin',
      },
    },
  });
});

app.get('/health', healthCheck);
app.get('/api/health', healthCheck);

app.use('/api', globalLimiter, apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
