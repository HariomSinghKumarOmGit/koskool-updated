import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const pkg = require('./index.js');

export const {
  createKeepAlive,
  getOrCreateKeepAlive,
  resetKeepAliveSingleton,
  initNextJsKeepAlive,
  createNextRouteHandler,
  createExpressStatusHandler,
  createExpressTriggerHandler,
  CoreKeepAlive,
  resolveConfig,
  validateConfig,
  performHealthCheck,
  createLogger
} = pkg;

export default pkg;
