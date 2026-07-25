const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const { env } = require('./config/env');
const { createContainer } = require('./container');
const { buildRoutes } = require('./presentation/http/routes');
const {
  errorHandler,
  notFoundHandler,
} = require('./presentation/http/middleware/errorHandler');

function createApp() {
  const app = express();
  const container = createContainer();

  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigin === '*' ? true : env.corsOrigin,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));
  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 300,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  app.get('/health', (_req, res) => {
    res.json({
      success: true,
      data: { service: 'ecosmart-api', status: 'ok' },
    });
  });

  app.use('/api', buildRoutes(container));
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
